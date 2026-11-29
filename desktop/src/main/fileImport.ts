import { copyFile, mkdir, mkdtemp, open, rm, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { ImportedFile } from '../renderer/src/domain/node'

// 元のファイルが移動・変更されても、同じノードは取り込み時の内容を参照する。
export async function importFile(root: string, source: string): Promise<ImportedFile> {
  if (!(await stat(source)).isFile()) throw new Error('ファイルを選んでください。')
  const name = basename(source)
  await mkdir(root, { recursive: true })
  const directory = await mkdtemp(join(root, 'file-'))
  const path = join(directory, name)
  try {
    await copyFile(source, path)
    const file = await open(path, 'r')
    try {
      const { size } = await file.stat()
      // 小さい UTF-8 文書は、ツールを使わない生成でも本文を参照できるようにする。
      let text: string | undefined
      if (size <= 32 * 1024) {
        const bytes = await file.readFile()
        if (!bytes.includes(0)) {
          try {
            text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
          } catch {
            // バイナリと他の文字コードのファイルは保存したコピーを参照する。
          }
        }
      }
      return { name, size, path, text }
    } finally {
      await file.close()
    }
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
  }
}
