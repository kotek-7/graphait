import { describe, expect, it } from 'vitest'
import { createRegistry, type Command } from './registry'

type Ctx = { on: boolean }

const command = (patch: Partial<Command<Ctx>> & { id: string }): Command<Ctx> => ({
  title: patch.id,
  group: 'テスト',
  scope: 'graph',
  keys: [],
  run: () => {},
  ...patch
})

const press = (
  key: string,
  patch: Record<string, boolean> = {}
): Parameters<ReturnType<typeof createRegistry<Ctx>>['find']>[0] => ({
  key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...patch
})

describe('createRegistry', () => {
  it('キーと場面が合うコマンドを返す', () => {
    const registry = createRegistry([
      command({ id: 'a', keys: ['h'] }),
      command({ id: 'b', keys: ['h'], scope: 'reader' })
    ])
    expect(registry.find(press('h'), 'graph', { on: true })?.id).toBe('a')
    expect(registry.find(press('h'), 'reader', { on: true })?.id).toBe('b')
    expect(registry.find(press('h'), 'guide', { on: true })).toBeUndefined()
  })

  it('条件を満たさないコマンドは飛ばして、同じキーの次に回る', () => {
    const registry = createRegistry([
      command({ id: 'special', keys: ['Enter'], when: (ctx) => ctx.on }),
      command({ id: 'default', keys: ['Enter'] })
    ])
    expect(registry.find(press('Enter'), 'graph', { on: true })?.id).toBe('special')
    expect(registry.find(press('Enter'), 'graph', { on: false })?.id).toBe('default')
  })

  it('入力欄にいるときは、許可したコマンドだけを返す', () => {
    const registry = createRegistry([
      command({ id: 'blur', keys: ['Escape'], allowInInput: true, when: () => true }),
      command({ id: 'plain', keys: ['Escape'] })
    ])
    expect(registry.find(press('Escape'), 'graph', { on: true }, { editable: true })?.id).toBe(
      'blur'
    )
    const only = createRegistry([command({ id: 'plain', keys: ['k'] })])
    expect(only.find(press('k'), 'graph', { on: true }, { editable: true })).toBeUndefined()
  })

  it('id の重複を弾く', () => {
    expect(() => createRegistry([command({ id: 'a' }), command({ id: 'a' })])).toThrow('id が重複')
  })

  it('条件のない二つが同じキーを持つと弾く（後ろに永久に届かない）', () => {
    expect(() =>
      createRegistry([command({ id: 'a', keys: ['x'] }), command({ id: 'b', keys: ['x'] })])
    ).toThrow('「x」が重複')
  })

  it('条件つきの特別扱いと、最後の既定の組は許す', () => {
    expect(() =>
      createRegistry([
        command({ id: 'a', keys: ['x'], when: () => false }),
        command({ id: 'b', keys: ['x'], when: () => false }),
        command({ id: 'c', keys: ['x'] })
      ])
    ).not.toThrow()
  })

  it('別の場面なら、同じキーを持てる', () => {
    expect(() =>
      createRegistry([
        command({ id: 'a', keys: ['q'], scope: 'reader' }),
        command({ id: 'b', keys: ['q'], scope: 'guide' })
      ])
    ).not.toThrow()
  })

  it('Shift の有無で区別されるキーは、別のキーとして扱う', () => {
    expect(() =>
      createRegistry([
        command({ id: 'page', keys: ['Space'] }),
        command({ id: 'back', keys: ['Shift+Space'] })
      ])
    ).not.toThrow()
    expect(() =>
      createRegistry([command({ id: 'a', keys: ['h'] }), command({ id: 'b', keys: ['H'] })])
    ).not.toThrow()
  })
})
