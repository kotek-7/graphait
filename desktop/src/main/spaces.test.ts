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
      expect(db.list().spaces).toHaveLength(1)
      expect(() => db.create('  ')).toThrow()
      const a = db.create('  A  ')
      const b = db.create('A')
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
      db.apply(a.id, [
        { type: 'upsert-node', node },
        { type: 'upsert-node', node: child },
        { type: 'move-nodes', positions: [{ id: 1, x: 4, y: 9 }] }
      ])
      db.bind(a.id, 'codex')
      db.bind(a.id, 'claude')
      db.select(b.id)
      db.close()
      db = new SpaceDatabase(file)
      expect(db.list()).toMatchObject({
        selected: b.id,
        spaces: [{ name: 'ロボ研の工具貸出' }, a, b]
      })
      expect(a.name).toBe('A')
      expect(db.load(a.id).nodes).toEqual([{ ...node, x: 4, y: 9 }, child])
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
