import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import { importFile } from './fileImport'

it('同名のファイルを別々に保存し、元ファイルの変更から切り離す', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'graphait-import-'))
  try {
    const source = join(dir, '資料')
    const root = join(dir, 'attachments')
    await writeFile(source, '最初の内容')
    const first = await importFile(root, source)
    await writeFile(source, Buffer.from([0, 255, 1]))
    const second = await importFile(root, source)
    expect(first.text).toBe('最初の内容')
    expect(second.text).toBeUndefined()
    expect(second.path).not.toBe(first.path)
    expect(await readFile(first.path, 'utf8')).toBe(first.text)
    expect(await readFile(second.path)).toEqual(Buffer.from([0, 255, 1]))
    await expect(importFile(root, dir)).rejects.toThrow('フォルダー')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

it('パスを持たないドロップの内容を保存し、保存先から外れる名前は拒否する', async () => {
  const root = await mkdtemp(join(tmpdir(), 'graphait-drop-bytes-'))
  try {
    const bytes = new TextEncoder().encode('資料')
    const file = await importFile(root, { name: 'メモ.txt', bytes })
    expect(file.text).toBe('資料')
    expect(await readFile(file.path, 'utf8')).toBe('資料')
    await expect(importFile(root, { name: '../outside', bytes })).rejects.toThrow('ファイル名')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
