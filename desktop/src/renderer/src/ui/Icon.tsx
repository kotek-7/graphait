// 旧版のアイコン定義。意味は文章ではなく形で伝える。
const glyphs = {
  check: 'M4 12l5 5L20 6',
  cancel: 'M6 6l12 12M18 6L6 18',
  links: 'M4 5h3c5 0 4 7 9 7h4M4 19h3c5 0 4-7 9-7',
  pickSources: 'M9 4H4v5m0 6v5h5m6-16h5v5M9 12h8m-4-4v8',
  warning: 'M12 3l10 18H2zM12 10v5m0 3v.1',
  send: 'M5 12h14m-6-6 6 6-6 6',
  wait: 'M12 3a9 9 0 1 1-9 9'
} as const

export type IconName = keyof typeof glyphs

export function Icon({
  name,
  className
}: {
  name: IconName
  className?: string
}): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-[17px] fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round] ${className ?? ''}`}
    >
      <path d={glyphs[name]} />
    </svg>
  )
}
