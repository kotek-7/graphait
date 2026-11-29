import { generateShipFiles } from './shipFiles'
import { afterEach, expect, test } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from 'node:fs/promises'
import { join } from 'node:path'
import { realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import {
  captureInput,
  shipSnapshot,
  snapshotBytes,
  checkoutSnapshot,
  checkoutChanged,
  importCheckout,
  exportSnapshot
} from './ship'

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((p) => rm(p, { recursive: true, force: true })))
})
test('captures the working copy, isolated siblings and an ignored static build', async () => {
  const root = await mkdtemp(join(tmpdir(), 'graphait-test-'))
  roots.push(root)
  const project = join(root, 'project'),
    storage = join(root, 'snapshots')
  await mkdir(project)
  const git = async (...args: string[]): Promise<void> => {
    await promisify(execFile)('git', args, { cwd: project })
  }
  await git('init')
  await writeFile(join(project, 'index.ts'), 'old')
  await git('add', 'index.ts')
  await git('-c', 'user.name=test', '-c', 'user.email=test@localhost', 'commit', '-m', 'initial')
  await writeFile(join(project, 'index.ts'), 'uncommitted')
  await writeFile(join(project, '.gitignore'), 'dist/\n')
  await writeFile(join(project, 'note'), 'untracked')
  const initial = await shipSnapshot(
    storage,
    await captureInput(storage, project),
    async (work) => {
      expect(await readFile(join(work, 'index.ts'), 'utf8')).toBe('uncommitted')
      expect(await readFile(join(work, 'note'), 'utf8')).toBe('untracked')
      await mkdir(join(work, 'dist'))
      await writeFile(join(work, 'dist/index.html'), '<h1>snapshot</h1>')
      return JSON.stringify({ entry: 'dist/index.html', source: 'index.ts' })
    }
  )
  expect(initial.kind).toBe('ui')
  await expect(access(join(project, 'dist'))).rejects.toThrow()
  const children = await Promise.all(
    ['one', 'two'].map((value) =>
      shipSnapshot(storage, initial, async (work) => {
        await writeFile(join(work, 'index.ts'), value)
        return JSON.stringify({ entry: 'index.ts', source: 'index.ts' })
      })
    )
  )
  expect(children.map((c) => c.base)).toEqual([initial.revision, initial.revision])
  for (const [n, child] of children.entries())
    expect((await snapshotBytes(storage, child, 'index.ts')).toString()).toBe(['one', 'two'][n])
  expect((await snapshotBytes(storage, initial, 'index.ts')).toString()).toBe('uncommitted')
  await expect(snapshotBytes(storage, initial, '../x')).rejects.toThrow()
  const checkout = await checkoutSnapshot(storage, initial)
  expect(await checkoutChanged(storage, initial)).toBe(false)
  await writeFile(join(checkout, 'index.ts'), 'local edit')
  const edited = await importCheckout(storage, initial)
  expect(edited.base).toBe(initial.revision)
  expect((await snapshotBytes(storage, edited, 'index.ts')).toString()).toBe('local edit')
  expect((await snapshotBytes(storage, initial, 'index.ts')).toString()).toBe('uncommitted')
})

test('can implement from existing sources without a shell and rejects writes outside the checkout', async () => {
  const project = await mkdtemp(join(tmpdir(), 'graphait-file-mode-'))
  roots.push(project)
  const input = join(project, 'input.ts')
  await promisify(execFile)('git', ['init'], { cwd: project })
  await writeFile(input, 'export const count = 1')
  await promisify(execFile)('git', ['add', 'input.ts'], { cwd: project })
  let turns = 0
  const response = await generateShipFiles(project, 'Increment the count', async (prompt) => {
    if (++turns === 1) return JSON.stringify({ read: ['input.ts'] })
    expect(prompt).toContain('export const count = 1')
    return JSON.stringify({
      entry: 'input.ts',
      source: 'input.ts',
      files: [{ path: 'input.ts', text: 'export const count = 2' }]
    })
  })
  expect(JSON.parse(response)).toEqual({ entry: 'input.ts', source: 'input.ts' })
  expect(await readFile(input, 'utf8')).toBe('export const count = 2')
  for (const path of ['../outside', '.git/config', '.git /config']) {
    await expect(
      generateShipFiles(project, '', async () =>
        JSON.stringify({ entry: 'input.ts', source: 'input.ts', files: [{ path, text: 'x' }] })
      )
    ).rejects.toThrow()
  }
})

test('exports a snapshot into a new subfolder of the chosen start folder without touching its files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'graphait-export-'))
  roots.push(root)
  const project = join(root, 'project'),
    storage = join(root, 'snapshots')
  await mkdir(project)
  await writeFile(join(project, 'keep.txt'), 'mine')
  const input = await captureInput(storage, project)
  const first = await shipSnapshot(storage, input, async (work) => {
    await mkdir(join(work, 'dist'))
    await writeFile(join(work, 'dist/index.html'), '<h1>built</h1>')
    await writeFile(join(work, 'keep.txt'), 'changed by ship')
    return JSON.stringify({ entry: 'dist/index.html', source: 'keep.txt' })
  })
  // 子の実装でも、開始フォルダを引き継ぐ。
  const child = await shipSnapshot(storage, first, async (work) => {
    await writeFile(join(work, 'dist/index.html'), '<h1>child</h1>')
    return JSON.stringify({ entry: 'dist/index.html', source: 'keep.txt' })
  })
  const at = new Date(2026, 10, 29, 13, 45, 6)
  const dest = await exportSnapshot(storage, child, at)
  expect(dest).toBe(join(await realpath(project), 'ship-20261129-134506'))
  expect(await readFile(join(dest, 'dist/index.html'), 'utf8')).toBe('<h1>child</h1>')
  expect(await readFile(join(dest, 'keep.txt'), 'utf8')).toBe('changed by ship')
  expect(await readFile(join(project, 'keep.txt'), 'utf8')).toBe('mine')
  await expect(access(join(project, 'dist'))).rejects.toThrow()
  await expect(exportSnapshot(storage, child, at)).rejects.toThrow()
  expect(await readFile(join(dest, 'dist/index.html'), 'utf8')).toBe('<h1>child</h1>')
})

test('keeps the original start folder when local edits are imported', async () => {
  const root = await mkdtemp(join(tmpdir(), 'graphait-export-edit-'))
  roots.push(root)
  const project = join(root, 'project'),
    storage = join(root, 'snapshots')
  await mkdir(project)
  const shipped = await shipSnapshot(
    storage,
    await captureInput(storage, project),
    async (work) => {
      await writeFile(join(work, 'a.ts'), 'one')
      return JSON.stringify({ entry: 'a.ts', source: 'a.ts' })
    }
  )
  await writeFile(join(await checkoutSnapshot(storage, shipped), 'a.ts'), 'edited')
  const edited = await importCheckout(storage, shipped)
  const dest = await exportSnapshot(storage, edited)
  expect(await readFile(join(dest, 'a.ts'), 'utf8')).toBe('edited')
  expect(dest.startsWith(await realpath(project))).toBe(true)
})
