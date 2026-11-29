import { useReactFlow, useViewport } from '@xyflow/react'
import { useGuideStore } from '../commands/guideStore'
import { Icon } from './Icon'
import { buttonClass } from './styles'

// 下部の帯。縮小・倍率・拡大と、グラフ全体の表示。
export function ZoomFooter(): React.JSX.Element {
  const { zoomTo, fitView } = useReactFlow()
  const { zoom } = useViewport()
  const small = `size-[27px] p-0! ${buttonClass}`
  const toggleGuide = useGuideStore((state) => state.toggle)

  return (
    <footer className="flex h-[38px] shrink-0 items-center gap-5 bg-chrome px-5 text-xs text-ink-muted">
      <button
        type="button"
        title="キーの一覧"
        aria-label="キーの一覧"
        aria-haspopup="dialog"
        className={small}
        onClick={toggleGuide}
      >
        <span aria-hidden="true" className="text-[17px] leading-none font-semibold">
          ?
        </span>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          title="縮小"
          aria-label="縮小"
          className={small}
          onClick={() => void zoomTo(zoom * 0.8, { duration: 150 })}
        >
          <Icon name="minus" className="size-3.5" />
        </button>
        <output className="ui-digits min-w-[37px] text-center tabular-nums">{Math.round(zoom * 100)}%</output>
        <button
          type="button"
          title="拡大"
          aria-label="拡大"
          className={small}
          onClick={() => void zoomTo(zoom * 1.25, { duration: 150 })}
        >
          <Icon name="plus" className="size-3.5" />
        </button>
        <button
          type="button"
          title="グラフ全体を表示"
          aria-label="グラフ全体を表示"
          className={small}
          onClick={() => void fitView({ padding: 0.12, duration: 200 })}
        >
          <Icon name="fit" className="size-3.5" />
        </button>
      </div>
    </footer>
  )
}
