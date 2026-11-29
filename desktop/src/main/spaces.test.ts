import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SpaceDatabase } from './spaces'

describe('Space の保存', () => {
  it('同名の Space、同じノード番号、現在の選択とエージェントを再起動後に復元する', () => {
    const dir = mkdtempSync(join(tmpdir(), 'graphait-spaces-'))
    const file = join(dir, 'spaces.sqlite')
    let db = new SpaceDatabase(file)
    try {
      const initial = db.list()
      expect(initial.spaces).toEqual([{ id: initial.selected, name: '最初の Space' }])
      expect(db.load(initial.selected)).toEqual({
        nodes: [{ id: 1, parents: [], x: 0, y: 0, instruction: '', output: '' }],
        needsLayout: false
      })
      expect(() => db.create('  ')).toThrow()
      const a = db.create('  A  ')
      const b = db.create('A')
      db.setDirectory(a.id, dir)
      const node = {
        ...db.load(a.id).nodes[0],
        instruction: '質問',
        output: '回答',
        checkpoint: { agent: 'codex' as const, threadId: 't', turnId: 'u' }
      }
      const child = {
        ...node,
        id: 2,
        parents: [1],
        artifact: { kind: 'design' as const, markdown: '文書' }
      }
      const draft = { ...node, output: '', checkpoint: undefined }
      db.apply(a.id, [{ type: 'upsert-node', node: draft }])
      db.saveAnswer(a.id, { targetId: 1, instruction: node.instruction, context: [] }, node)
      db.apply(a.id, [
        { type: 'upsert-node', node: { ...draft, id: 2, parents: [1] } },
        { type: 'move-nodes', positions: [{ id: 1, x: 4, y: 9 }] }
      ])
      db.saveAnswer(
        a.id,
        { targetId: 2, instruction: child.instruction, sourceIds: [1], context: [] },
        child
      )
      db.saveDocument(
        a.id,
        { targetId: 2, sourceIds: [2], context: [] },
        { output: '文書' },
        'codex'
      )
      const documentPosition = { x: 320, y: 840 }
      db.apply(a.id, [{ type: 'upsert-node', node: { ...child, documentPosition } }])
      db.select(b.id)
      db.close()
      db = new SpaceDatabase(file)
      expect(db.list()).toMatchObject({
        selected: b.id,
        spaces: [...initial.spaces, a, b]
      })
      expect(db.directory(a.id)).toBe(dir)
      expect(db.directory(b.id)).toBeUndefined()
      db.setDirectory(a.id, null)
      expect(db.directory(a.id)).toBeUndefined()
      expect(a.name).toBe('A')
      expect(db.load(a.id).nodes).toEqual([
        { ...node, x: 4, y: 9 },
        { ...child, documentPosition }
      ])
      expect(db.load(b.id).nodes).toMatchObject([{ id: 1, instruction: '', output: '' }])
      expect(db.agent(a.id)).toBe('codex')
      expect(db.agent(b.id)).toBeNull()
      expect(() => db.select('missing')).toThrow()
      expect(db.list().selected).toBe(b.id)
    } finally {
      db.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

it('回答・文書の書き込みが失敗したら初回のエージェント固定も取り消す', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphait-rollback-'))
  const file = join(dir, 'spaces.sqlite')
  const spaces = new SpaceDatabase(file)
  const connection = new DatabaseSync(file)
  try {
    const { id } = spaces.create('test')
    const documentSpace = spaces.create('文書')
    spaces.apply(documentSpace.id, [
      { type: 'upsert-node', node: { ...spaces.load(documentSpace.id).nodes[0], output: '回答' } }
    ])
    connection.exec(
      "CREATE TRIGGER refuse BEFORE UPDATE ON nodes BEGIN SELECT RAISE(ABORT,'write failed'); END"
    )
    expect(() =>
      spaces.saveAnswer(
        id,
        { targetId: 1, instruction: '', context: [] },
        {
          output: '回答',
          checkpoint: { agent: 'claude', sessionId: 's', messageId: 'm' },
          tools: ['record']
        }
      )
    ).toThrow('write failed')
    expect(spaces.agent(id)).toBeNull()
    expect(spaces.load(id).nodes[0]).toMatchObject({ output: '' })
    expect(spaces.readTools(id, 1)).toEqual([])
    expect(() =>
      spaces.saveDocument(
        documentSpace.id,
        { targetId: 1, sourceIds: [1], context: [] },
        { output: '文書' },
        'codex'
      )
    ).toThrow('write failed')
    expect(spaces.agent(documentSpace.id)).toBeNull()
    expect(spaces.load(documentSpace.id).nodes[0].artifact).toBeUndefined()
  } finally {
    connection.close()
    spaces.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

it('旧形式の Claude 履歴をノードから移し、再起動や遅延書き込みでも失わない', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphait-tools-'))
  const file = join(dir, 'spaces.sqlite')
  const checkpoint = { agent: 'claude' as const, sessionId: 's', messageId: 'm' }
  const tools = [{ type: 'tool_result', content: 'record' }]
  const draft = { id: 1, parents: [], x: 0, y: 0, instruction: '質問', output: '' }
  const legacy = new DatabaseSync(file)
  legacy.exec('CREATE TABLE nodes(space TEXT,id INTEGER,data TEXT,PRIMARY KEY(space,id))')
  const insertLegacy = legacy.prepare('INSERT INTO nodes VALUES (?,?,?)')
  insertLegacy.run(
    'legacy',
    1,
    JSON.stringify({
      ...draft,
      output: '旧回答',
      checkpoint: { ...checkpoint, toolHistory: tools }
    })
  )
  legacy.exec(
    "CREATE TABLE spaces(id TEXT PRIMARY KEY,name TEXT,agent TEXT,needs_layout INTEGER); INSERT INTO spaces VALUES ('legacy','旧版','claude',0)"
  )
  legacy.close()
  const db = new SpaceDatabase(file)
  try {
    expect(db.load('legacy').nodes[0].checkpoint).toEqual(checkpoint)
    expect(db.readTools('legacy', 1)).toEqual(tools)
    const { id } = db.create('new')
    db.apply(id, [{ type: 'upsert-node', node: draft }])
    const result = db.saveAnswer(
      id,
      { targetId: 1, instruction: '質問', context: [] },
      { output: '新回答', checkpoint, tools }
    )
    expect(result).toEqual({ output: '新回答', checkpoint })
    db.apply(id, [{ type: 'upsert-node', node: draft }])
    expect(db.load(id).nodes[0]).toEqual({ ...draft, output: '新回答', checkpoint })
    expect(db.readTools(id, 1)).toEqual(tools)
    db.apply(id, [
      { type: 'upsert-node', node: { ...draft, output: result.output, width: 700, x: 12 } }
    ])
    expect(db.load(id).nodes[0]).toMatchObject({ checkpoint, width: 700, x: 12 })
    expect(
      db.saveAnswer(
        id,
        { targetId: 1, instruction: '質問', context: [] },
        { output: '再送', checkpoint }
      )
    ).toEqual(result)
    expect(db.readTools(id, 1)).toEqual(tools)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

it('Space の名前だけを更新し、再起動後も選択とノードを復元する', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphait-rename-'))
  const file = join(dir, 'spaces.sqlite')
  let db = new SpaceDatabase(file)
  try {
    const selected = db.list().selected
    const before = db.load(selected)
    const other = db.create('別の Space')
    db.rename(other.id, '同じ名前')
    expect(db.rename(selected, '  同じ名前  ')).toEqual({ id: selected, name: '同じ名前' })
    expect(() => db.rename(selected, '　')).toThrow('Space 名')
    expect(() => db.rename('missing', '新しい名前')).toThrow('見つかりません')
    db.close()
    db = new SpaceDatabase(file)
    expect(db.list()).toEqual({
      selected,
      spaces: [
        { id: selected, name: '同じ名前' },
        { id: other.id, name: '同じ名前' }
      ]
    })
    expect(db.load(selected)).toEqual(before)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
