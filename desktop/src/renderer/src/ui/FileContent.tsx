import type { ImportedFile } from '../domain/node'

export function FileContent({ file }: { file: ImportedFile }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <p className="break-all font-semibold">{file.name}</p>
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
      <button
        type="button"
        className="nodrag block text-xs text-link underline"
        onClick={() => window.spaces.revealFile(file.path)}
      >
        保存場所を表示
      </button>
    </div>
  )
}
