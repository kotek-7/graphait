import type { Registry, Scope } from './registry'

const isElement = (target: EventTarget | null): target is Element =>
  typeof Element !== 'undefined' && target instanceof Element

// 文字を入力する場所。ここでは、キーを文字として受け取らせる。
export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    isElement(target) &&
    target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !==
      null
  )
}

// Enter と Space は、ボタンやリンクを押す操作でもあるので、それらにフォーカスがあるときは譲る。
function isActivation(event: KeyboardEvent): boolean {
  return (
    (event.key === 'Enter' || event.key === ' ') &&
    isElement(event.target) &&
    event.target.closest('button, a[href], summary, [role="button"]') !== null
  )
}

// キー入力を受けて、登録されたコマンドを実行する。実行したら true を返す。
// 日本語入力の変換中は、何もしない。
export function dispatchKey<Ctx>(
  event: KeyboardEvent,
  registry: Registry<Ctx>,
  scope: Scope,
  ctx: Ctx
): boolean {
  if (event.defaultPrevented || event.isComposing || isActivation(event)) return false
  const command = registry.find(event, scope, ctx, { editable: isEditableTarget(event.target) })
  if (!command) return false
  event.preventDefault()
  command.run(ctx)
  return true
}
