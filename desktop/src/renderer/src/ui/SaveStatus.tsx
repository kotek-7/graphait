import { useSyncExternalStore } from 'react'
import { Panel } from '@xyflow/react'
import { useSpace } from '../persistence'
import { Icon } from './Icon'

// 保存に失敗して自動の再試行も尽きたときだけ、隅に出る。押すと再試行する。操作は止めない。
export function SaveStatus(): React.JSX.Element | null {
  const { queue: writeQueue } = useSpace()
  const status = useSyncExternalStore(writeQueue.subscribe, writeQueue.status)
  if (status !== 'error') return null

  return (
    <Panel position="top-right">
      <button
        type="button"
        title="保存できていません。押すと再試行します"
        aria-label="保存できていません。再試行"
        className="grid size-9 place-items-center rounded-full border border-accent bg-chrome text-accent hover:bg-button"
        onClick={() => writeQueue.retry()}
      >
        <Icon name="warning" />
      </button>
    </Panel>
  )
}
