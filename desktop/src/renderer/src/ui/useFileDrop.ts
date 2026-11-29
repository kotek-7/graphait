import { useState, type DragEventHandler } from 'react'
import { useReactFlow } from '@xyflow/react'
import { CARD_WIDTH, COLUMN_GAP } from '../domain/layout'
import { useSpace } from '../persistence'

async function fileThumbnail(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) return undefined
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.9)
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function useFileDrop(): {
  onDrop: DragEventHandler
  onDragOver: DragEventHandler
  dropError: string
} {
  const { store, imports } = useSpace()
  const { screenToFlowPosition } = useReactFlow()
  const [dropError, setDropError] = useState('')

  const onDragOver: DragEventHandler = (event) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }
  const onDrop: DragEventHandler = (event) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    if (typeof window.spaces?.importFile !== 'function') {
      setDropError('ファイル取り込みを使うには、Graphait を再起動してください。')
      return
    }
    const files = Array.from(event.dataTransfer.files)
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    setDropError('')

    async function addFiles(): Promise<void> {
      const failed: string[] = []
      let x = position.x
      for (const file of files) {
        try {
          const [imported, preview] = await Promise.all([
            window.spaces.importFile(file),
            fileThumbnail(file)
          ])
          store.getState().addFile({ ...imported, preview }, { x, y: position.y })
          x += CARD_WIDTH + COLUMN_GAP
        } catch (error) {
          const reason =
            error instanceof Error
              ? error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
              : '読み込みに失敗しました。'
          failed.push(file.name + '（' + reason + '）')
        }
      }
      if (failed.length) setDropError('取り込めませんでした：' + failed.join('、'))
    }
    const task = addFiles()
    imports.add(task)
    void task.finally(() => imports.delete(task))
  }
  return { onDrop, onDragOver, dropError }
}
