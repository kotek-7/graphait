import { randomUUID } from 'node:crypto'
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
import demo from '../renderer/src/domain/fixtures/tool-loan.json'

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
        if (!this.db.prepare('SELECT 1 FROM spaces LIMIT 1').get()) {
          this.insertSpace({ id: 'tool-loan', name: 'ロボ研の工具貸出' }, demo as GraphNode[], true)
          this.select('tool-loan')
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

  private insertSpace(space: Space, nodes: GraphNode[], layout: boolean): void {
    this.db
      .prepare('INSERT INTO spaces(id,name,needs_layout) VALUES (?,?,?)')
      .run(space.id, space.name, Number(layout))
    const insert = this.db.prepare('INSERT INTO nodes(space,id,data) VALUES (?,?,?)')
    for (const node of nodes) insert.run(space.id, node.id, JSON.stringify(node))
  }

  create(name: string): Space {
    const space = { id: randomUUID(), name: name.trim() }
    if (!space.name) throw new Error('Space 名を入力してください。')
    this.transaction(() =>
      this.insertSpace(
        space,
        [{ id: 1, parents: [], x: 0, y: 0, instruction: '', output: '' }],
        false
      )
    )
    return space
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

  private node(id: string, target: number): GraphNode {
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
