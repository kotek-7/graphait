import { generateShipFiles } from './shipFiles'
import { afterEach, expect, test } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import {
  captureInput,
  shipSnapshot,
  snapshotBytes,
  checkoutSnapshot,
  checkoutChanged,
  importCheckout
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
