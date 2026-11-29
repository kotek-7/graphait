// 旧版のアイコン定義。意味は文章ではなく形で伝える。
const glyphs = {
  ship: 'M3 11 21 3l-7 18-3-8-8-2zm8 2L21 3',
  chevronDown: 'M6 9l6 6 6-6',
  edit: 'M4 16L16 4l4 4L8 20l-5 1zM14 6l4 4',
  settings:
    'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  check: 'M4 12l5 5L20 6',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  cancel: 'M6 6l12 12M18 6L6 18',
  links: 'M4 5h3c5 0 4 7 9 7h4M4 19h3c5 0 4-7 9-7',
  pickSources: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M8 12h8m-4-4v8',
  warning: 'M12 3l10 18H2zM12 10v5m0 3v.1',
  enter: 'M20 5v9H4m6-6-6 6 6 6',
  send: 'M5 12h14m-6-6 6 6-6 6',
  wait: 'M12 3a9 9 0 1 1-9 9',
  prompt: 'M3 4h18v12H9l-6 5z',
  expand: 'M4 10V4h6m4 0h6v6M20 14v6h-6M10 20H4v-6',
  collapse: 'M10 4v6H4m10-6v6h6m0 4h-6v6m-4 0v-6H4',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8z',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  help: 'M7.5 8a4.5 4.5 0 1 1 7 3.75C12.5 13 12 14 12 15.5M12 20h.01',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16',
  preview: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  openWindow: 'M12 4H4v16h16v-8M14 3h7v7m0-7-11 11',
  play: 'M7 4l13 8-13 8z',
  folder: 'M3 7V5h6l2 2h10v12H3z',
  document: 'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h8',
  copy: 'M8 8h11v11H8zM5 16V5h11'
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
      width="17"
      height="17"
      className={`block shrink-0 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round] ${className ?? ''}`}
    >
      <path d={glyphs[name]} />
    </svg>
  )
}
