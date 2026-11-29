import type { SnapshotRef } from './ship'
import { createHash, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type {
  DocumentRequest,
  AnswerRequest,
  GenerateOutput,
  ArtifactOutput
} from '../renderer/src/api/types'
import type { AgentAnswer } from './generation'
import type { AgentName } from '../preload/settings'
import type { Space } from '../preload/spaces'
import { restoreCheckpoints, type GraphNode } from '../renderer/src/domain/node'
import type { Change } from '../renderer/src/persistence/repository'

export class SpaceDatabase {
  private readonly db: DatabaseSync

  constructor(file: string) {
    this.db = new DatabaseSync(file)
    try {
      this.transaction(() => {
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS spaces (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, agent TEXT, needs_layout INTEGER NOT NULL
          );
          CREATE TABLE IF NOT EXISTS nodes (
            space TEXT NOT NULL REFERENCES spaces(id), id INTEGER NOT NULL, data TEXT NOT NULL,
            PRIMARY KEY(space,id)
          );
          CREATE TABLE IF NOT EXISTS ship_inputs (
            space TEXT NOT NULL REFERENCES spaces(id), owner INTEGER NOT NULL, attached INTEGER NOT NULL,
            snapshot TEXT NOT NULL, PRIMARY KEY(space,owner,attached)
          );
          CREATE TABLE IF NOT EXISTS active_space (
            singleton INTEGER PRIMARY KEY CHECK(singleton=1), space TEXT NOT NULL REFERENCES spaces(id)
          );
        `)
        // 旧形式では Claude のツール履歴がノードの checkpoint に含まれていた。
        if (!this.db.prepare("SELECT 1 FROM pragma_table_info('nodes') WHERE name='tools'").get()) {
          this.db.exec(`
            ALTER TABLE nodes ADD COLUMN tools TEXT;
            UPDATE nodes SET tools=json_extract(data,'$.checkpoint.toolHistory'),
              data=json_remove(data,'$.checkpoint.toolHistory')
            WHERE json_type(data,'$.checkpoint.toolHistory')='array';
          `)
        }
        if (
          !this.db.prepare("SELECT 1 FROM pragma_table_info('spaces') WHERE name='directory'").get()
        ) {
          this.db.exec('ALTER TABLE spaces ADD COLUMN directory TEXT')
        }
        this.removeLegacyExample()
        if (!this.db.prepare('SELECT 1 FROM spaces LIMIT 1').get()) {
          this.select(this.insertEmptySpace('最初の Space').id)
        }
      })
    } catch (error) {
      this.close()
      throw error
    }
  }

  private transaction<T>(action: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = action()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  private space(id: string): { agent: AgentName | null; needsLayout: boolean } {
    const row = this.db.prepare('SELECT agent,needs_layout FROM spaces WHERE id=?').get(id)
    if (!row) throw new Error('Space が見つかりません。')
    return { agent: row.agent as AgentName | null, needsLayout: Boolean(row.needs_layout) }
  }

  list(): { spaces: Space[]; selected: string } {
    const spaces = this.db.prepare('SELECT id,name FROM spaces ORDER BY rowid').all()
    const active = this.db.prepare('SELECT space FROM active_space WHERE singleton=1').get()
    if (!active) throw new Error('選択中の Space を読み込めません。')
    return {
      spaces: spaces.map((row) => ({ id: String(row.id), name: String(row.name) })),
      selected: String(active.space)
    }
  }

  private removeLegacyExample(): void {
    const id = 'tool-loan'
    if (!this.db.prepare('SELECT 1 FROM spaces WHERE id=? AND agent IS NULL').get(id)) return

    // 初期配置で変わる座標を除き、旧版に同梱したグラフと完全に一致する場合だけ取り除く。
    const rows = this.db
      .prepare(
        "SELECT json_remove(data,'$.x','$.y') AS content, tools FROM nodes WHERE space=? ORDER BY id"
      )
      .all(id)
    if (rows.length !== 4 || rows.some((row) => row.tools !== null)) return
    const content = rows.map((row) => JSON.parse(String(row.content)))
    const hash = createHash('sha256').update(JSON.stringify(content)).digest('hex')
    if (hash !== 'bf116ba0630e21680aafca1b591efcfd2b2116499610c32c2c108f33a00e1a91') return

    const active = this.db.prepare('DELETE FROM active_space WHERE space=?').run(id)
    this.db.prepare('DELETE FROM nodes WHERE space=?').run(id)
    this.db.prepare('DELETE FROM spaces WHERE id=?').run(id)
    if (active.changes) {
      const next = this.db.prepare('SELECT id FROM spaces ORDER BY rowid LIMIT 1').get()
      if (next) this.select(String(next.id))
    }
  }

  private insertEmptySpace(name: string): Space {
    const space = { id: randomUUID(), name }
    this.db.prepare('INSERT INTO spaces(id,name,needs_layout) VALUES (?,?,0)').run(space.id, name)
    const node: GraphNode = { id: 1, parents: [], x: 0, y: 0, instruction: '', output: '' }
    this.db
      .prepare('INSERT INTO nodes(space,id,data) VALUES (?,?,?)')
      .run(space.id, node.id, JSON.stringify(node))
    return space
  }

  create(name: string): Space {
    if (!name.trim()) throw new Error('Space 名を入力してください。')
    return this.transaction(() => this.insertEmptySpace(name.trim()))
  }

  rename(id: string, name: string): Space {
    const trimmed = name.trim()
    if (!trimmed) throw new Error('Space 名を入力してください。')
    const updated = this.db.prepare('UPDATE spaces SET name=? WHERE id=?').run(trimmed, id)
    if (!updated.changes) throw new Error('Space が見つかりません。')
    return { id, name: trimmed }
  }

  directory(id: string): string | undefined {
    const row = this.db.prepare('SELECT directory FROM spaces WHERE id=?').get(id)
    if (!row) throw new Error('Space が見つかりません。')
    return typeof row.directory === 'string' ? row.directory : undefined
  }

  setDirectory(id: string, directory: string | null): void {
    const updated = this.db.prepare('UPDATE spaces SET directory=? WHERE id=?').run(directory, id)
    if (!updated.changes) throw new Error('Space が見つかりません。')
  }

  select(id: string): void {
    this.space(id)
    this.db.prepare('INSERT OR REPLACE INTO active_space VALUES (1,?)').run(id)
  }

  load(id: string): { nodes: GraphNode[]; needsLayout: boolean } {
    const { needsLayout } = this.space(id)
    const rows = this.db.prepare('SELECT data FROM nodes WHERE space=? ORDER BY id').all(id)
    return {
      nodes: rows.map((row) => JSON.parse(String(row.data)) as GraphNode),
      needsLayout
    }
  }

  apply(id: string, changes: Change[]): void {
    this.transaction(() => {
      this.space(id)
      const put = this.db.prepare(`INSERT INTO nodes(space,id,data) VALUES (?,?,?)
        ON CONFLICT(space,id) DO UPDATE SET data=CASE WHEN json_extract(nodes.data,'$.output')=''
          THEN excluded.data
          ELSE json_patch(nodes.data,json_object('x',excluded.data->>'$.x','y',excluded.data->>'$.y','width',excluded.data->>'$.width','documentPosition',excluded.data->'$.documentPosition'))
        END WHERE nodes.data->>'$.output'='' OR nodes.data->>'$.output'=excluded.data->>'$.output'`)
      const move = this.db.prepare(
        "UPDATE nodes SET data=json_set(data,'$.x',?,'$.y',?) WHERE space=? AND id=?"
      )
      const remove = this.db.prepare('DELETE FROM nodes WHERE space=? AND id=?')
      for (const change of changes) {
        if (change.type === 'upsert-node') {
          put.run(id, change.node.id, JSON.stringify(change.node))
        } else if (change.type === 'move-nodes') {
          for (const p of change.positions) move.run(p.x, p.y, id, p.id)
          this.db.prepare('UPDATE spaces SET needs_layout=0 WHERE id=?').run(id)
        } else {
          for (const node of change.ids) remove.run(id, node)
        }
      }
    })
  }

  agent(id: string): AgentName | null {
    return this.space(id).agent
  }
  private bind(id: string, agent: AgentName): void {
    const bound = this.agent(id)
    if (bound && bound !== agent) throw new Error('Space の生成エージェントが一致しません。')
    if (!bound) this.db.prepare('UPDATE spaces SET agent=? WHERE id=?').run(agent, id)
  }

  readTools(id: string, node: number): unknown[] {
    const row = this.db.prepare('SELECT tools FROM nodes WHERE space=? AND id=?').get(id, node)
    if (!row) throw new Error('参照したノードが見つかりません。')
    return row.tools ? JSON.parse(String(row.tools)) : []
  }

  node(id: string, target: number): GraphNode {
    const row = this.db.prepare('SELECT data FROM nodes WHERE space=? AND id=?').get(id, target)
    if (!row) throw new Error('対象ノードが見つかりません。')
    return restoreCheckpoints([JSON.parse(String(row.data))])[0]
  }

  savedAnswer(id: string, input: AnswerRequest): GenerateOutput | undefined {
    const node = this.node(id, input.targetId)
    const parents = input.sourceIds ?? []
    if (
      node.instruction !== input.instruction ||
      node.parents.length !== parents.length ||
      !node.parents.every((p, i) => p === parents[i])
    )
      throw new Error('下書きの指示または参照元が変わりました。')
    if (!node.output) return undefined
    if (!node.checkpoint) throw new Error('この回答には再開地点がありません。')
    return { output: node.output, checkpoint: node.checkpoint }
  }

  savedDocument(id: string, input: DocumentRequest): ArtifactOutput | undefined {
    const node = this.node(id, input.targetId)
    if (!node.output || input.sourceIds?.length !== 1 || input.sourceIds[0] !== node.id)
      throw new Error('設計文書の対象ノードが一致しません。')
    return node.artifact ? { output: node.artifact.markdown } : undefined
  }

  shipInput(space: string, owner: number, attached: boolean): SnapshotRef | undefined {
    const row = this.db
      .prepare('SELECT snapshot FROM ship_inputs WHERE space=? AND owner=? AND attached=?')
      .get(space, owner, Number(attached))
    return row ? (JSON.parse(String(row.snapshot)) as SnapshotRef) : undefined
  }
  pinShipInput(space: string, owner: number, attached: boolean, ref: SnapshotRef): SnapshotRef {
    this.db
      .prepare('INSERT OR IGNORE INTO ship_inputs VALUES(?,?,?,?)')
      .run(space, owner, Number(attached), JSON.stringify(ref))
    return this.shipInput(space, owner, attached)!
  }

  saveShipStep(
    id: string,
    draft: GraphNode,
    result: { output: string; snapshot?: GraphNode['snapshot'] },
    agent: AgentName
  ): GraphNode {
    return this.transaction(() => {
      const current = this.node(id, draft.id)
      if (current.output) return current
      if (
        !draft.shipStep ||
        draft.shipStep !== current.shipStep ||
        current.parents.length !== 1 ||
        current.parents[0] !== draft.parents[0] ||
        current.fromDocument !== draft.fromDocument
      )
        throw new Error('生成元が変わりました。')
      this.bind(id, agent)
      const completed = { ...current, ...result }
      this.db
        .prepare('UPDATE nodes SET data=? WHERE space=? AND id=?')
        .run(JSON.stringify(completed), id, draft.id)
      return completed
    })
  }

  saveAnswer(id: string, input: AnswerRequest, result: AgentAnswer): GenerateOutput {
    const { output, checkpoint, tools } = result
    return this.transaction(() => {
      const saved = this.savedAnswer(id, input)
      if (saved) return saved
      this.bind(id, checkpoint.agent)
      this.db
        .prepare(
          `UPDATE nodes SET data=json_set(data,'$.output',?,'$.checkpoint',json(?)),tools=?
        WHERE space=? AND id=?`
        )
        .run(
          output,
          JSON.stringify(checkpoint),
          tools?.length ? JSON.stringify(tools) : null,
          id,
          input.targetId
        )
      return { output, checkpoint }
    })
  }

  saveDocument(
    id: string,
    input: DocumentRequest,
    result: ArtifactOutput,
    agent: AgentName
  ): ArtifactOutput {
    return this.transaction(() => {
      const saved = this.savedDocument(id, input)
      if (saved) return saved
      this.bind(id, agent)
      this.db
        .prepare(
          `UPDATE nodes SET data=json_set(data,'$.artifact',json_object('kind','design','markdown',?))
        WHERE space=? AND id=?`
        )
        .run(result.output, id, input.targetId)
      return { output: result.output }
    })
  }
  close(): void {
    this.db.close()
  }
}
