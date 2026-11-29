import type { ImportedFile } from '../domain/node'
import { Icon } from './Icon'
import { ghostButtonClass } from './styles'
import { Tooltip } from './Tooltip'

export function FileContent({ file }: { file: ImportedFile }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 break-all font-semibold">{file.name}</p>
        <Tooltip label="保存場所を表示">
          <button
            type="button"
            aria-label="保存場所を表示"
            className={`nodrag shrink-0 ${ghostButtonClass}`}
            onClick={() => window.spaces.revealFile(file.path)}
          >
            <Icon name="folder" />
          </button>
        </Tooltip>
      </div>
      <small className="text-ink-muted">{file.size.toLocaleString()} B</small>
      {file.preview ? (
        <img
          src={file.preview}
          alt={file.name}
          draggable={false}
          className="mt-2 max-w-full rounded"
        />
      ) : file.text ? (
        <pre className="nodrag mt-2 cursor-text whitespace-pre-wrap break-all select-text">
          {file.text}
        </pre>
      ) : null}
    </div>
  )
}
