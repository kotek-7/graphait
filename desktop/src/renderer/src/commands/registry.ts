import { matchCombo, parseCombo, type KeyEventLike } from './keys'

// どの場面で有効か。拡大表示やガイドを開いている間は、グラフの操作を止め、その場面の操作だけを受ける。
export type Scope = 'graph' | 'reader' | 'guide'

export interface Command<Ctx> {
  id: string
  title: string
  // 一覧で見出しにするまとまり。
  group: string
  scope: Scope
  keys: string[]
  // 有効な条件。満たさないときは、同じキーの次のコマンドに回る。
  when?: (ctx: Ctx) => boolean
  // 一覧に載せる、条件の説明。
  condition?: string
  // 入力欄にフォーカスがあるときも受けるか。
  allowInInput?: boolean
  // 参考にした Codex CLI の操作。
  reference?: string
  run: (ctx: Ctx) => void
}

export interface Registry<Ctx> {
  commands: Command<Ctx>[]
  // 先に登録されたコマンドから順に、キー・場面・条件が合う最初の一つを返す。
  find: (
    event: KeyEventLike,
    scope: Scope,
    ctx: Ctx,
    options?: { editable?: boolean }
  ) => Command<Ctx> | undefined
}

// 同じ場面で同じキーを複数のコマンドが持つのは、条件つきの特別扱いと、最後の既定の組だけ。
// 最後以外のコマンドが条件を持たなければ、後ろのコマンドには永久に届かないので、登録時に弾く。
export function createRegistry<Ctx>(commands: Command<Ctx>[]): Registry<Ctx> {
  const ids = new Set<string>()
  const byKey = new Map<string, Command<Ctx>[]>()

  for (const command of commands) {
    if (ids.has(command.id)) throw new Error(`コマンドの id が重複しています: ${command.id}`)
    ids.add(command.id)
    for (const spec of command.keys) {
      const combo = parseCombo(spec)
      const slot = `${command.scope}|${combo.ctrl}|${combo.alt}|${combo.meta}|${combo.key}|${
        combo.key.length === 1 && combo.key !== ' ' ? '' : combo.shift
      }`
      byKey.set(slot, [...(byKey.get(slot) ?? []), command])
    }
  }

  for (const [slot, group] of byKey) {
    const shadowed = group.slice(0, -1).filter((command) => !command.when)
    if (shadowed.length) {
      const key = slot.split('|')[4]
      throw new Error(
        `キー「${key}」が重複しています: ${group.map((command) => command.id).join('、')}`
      )
    }
  }

  const parsed = commands.map((command) => ({ command, combos: command.keys.map(parseCombo) }))

  return {
    commands,
    find: (event, scope, ctx, { editable = false } = {}) =>
      parsed.find(
        ({ command, combos }) =>
          command.scope === scope &&
          (!editable || command.allowInInput) &&
          combos.some((combo) => matchCombo(event, combo)) &&
          (command.when?.(ctx) ?? true)
      )?.command
  }
}
