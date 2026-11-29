import { execFile } from 'node:child_process'
import { execa } from 'execa'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, stat, lstat, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, isAbsolute, sep } from 'node:path'
import type { ShipSnapshot } from '../renderer/src/domain/node'

const exec = promisify(execFile)
async function git(args: string[], cwd: string, env?: NodeJS.ProcessEnv): Promise<string> {
  const { stdout } = await exec(
    'git',
    ['-c', 'core.hooksPath=' + (process.platform === 'win32' ? 'NUL' : '/dev/null'), ...args],
    {
      cwd,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Graphait',
        GIT_AUTHOR_EMAIL: 'graphait@localhost',
        GIT_COMMITTER_NAME: 'Graphait',
        GIT_COMMITTER_EMAIL: 'graphait@localhost',
        ...env
      },
      maxBuffer: 32 * 1024 * 1024
    }
  )
  return stdout
}

export const shipPrompt = `設計書を実装し、作業ディレクトリに成果物を作成してください。UI は実際の画面を静的にビルドし、HTML とその依存ファイルを同じ配布用ディレクトリにまとめてください。外部サービスが必要ならローカルの固定データでプレビューできるようにしてください。最後の回答は JSON オブジェクト {"entry":"表示するファイルの相対パス","source":"主なソースファイルの相対パス"} のみ。entry はコード、画像、動画、またはビルドした HTML。git 操作は不要です。実装できなかった場合は {"error":"失敗した理由"} を返してください。`

export function safePath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    path.length > 0 &&
    !/[:\\]/.test(path) &&
    [...path].every((c) => c.charCodeAt(0) >= 32) &&
    path
      .split('/')
      .every(
        (p) =>
          p &&
          !/[ .]$/.test(p) &&
          !/^(?:\.git|git~1)$/i.test(p) &&
          !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)
      )
  )
}

export function snapshotRepo(root: string, id: string): string {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('成果物が見つかりません。')
  return join(root, id)
}
const image = /\.(png|jpe?g|webp|gif|avif|svg)$/i
const video = /\.(mp4|webm|mov|m4v)$/i
export type SnapshotRef = Pick<ShipSnapshot, 'id' | 'revision'>

// 実装の開始フォルダの場所。スナップショットの保存領域に記録しておき、成果物をそこへ書き出すのに使う。
// 開始フォルダは読み取り専用の入力なので、Ship の実行中には書き込まない。
const originFile = 'graphait-origin'
async function readOrigin(root: string, id: string): Promise<string | null> {
  const text = await readFile(join(snapshotRepo(root, id), originFile), 'utf8').catch(() => '')
  return text.trim() || null
}
async function copyOrigin(root: string, from: string, to: string): Promise<void> {
  const origin = await readOrigin(root, from)
  if (origin) await writeFile(join(snapshotRepo(root, to), originFile), origin)
}

export async function captureInput(
  root: string,
  start: string,
  parent?: SnapshotRef
): Promise<SnapshotRef> {
  await mkdir(root, { recursive: true })
  const id = randomUUID(),
    repo = snapshotRepo(root, id)
  const temp = await mkdtemp(join(tmpdir(), 'graphait-input-'))
  const cmd = (...args: string[]): Promise<string> => git(['--git-dir', repo, ...args], temp)
  try {
    await cmd('init', '--bare')
    const nested = relative(await realpath(start), await realpath(root))
    if (!nested || (!isAbsolute(nested) && nested !== '..' && !nested.startsWith('..' + sep)))
      throw new Error('Graphait の保存領域を含まないフォルダを選んでください。')
    const stage = (...args: string[]): Promise<string> =>
      git(['--git-dir', repo, '--work-tree', start, ...args], start, {
        GIT_INDEX_FILE: join(temp, 'index')
      })
    await stage('add', '-A', '--', '.')
    // A fresh index omits ignored files even if the source repository already tracks them.
    const inside = await git(['rev-parse', '--is-inside-work-tree'], start).catch(() => '')
    if (inside.trim() === 'true') {
      const ignored = (
        await git(
          ['ls-files', '-z', '--cached', '--ignored', '--exclude-standard', '--', '.'],
          start
        )
      )
        .split('\0')
        .filter(Boolean)
      const present: string[] = []
      for (const path of ignored)
        if (await lstat(join(start, path)).catch(() => null)) present.push(path)
      if (present.length) {
        const list = join(temp, 'tracked-paths')
        await writeFile(list, present.join('\0') + '\0')
        await stage(
          '--literal-pathspecs',
          'add',
          '-f',
          '--pathspec-from-file=' + list,
          '--pathspec-file-nul'
        )
      }
    }
    if (parent) await cmd('fetch', '--no-tags', snapshotRepo(root, parent.id), parent.revision)
    const revision = (
      await cmd(
        'commit-tree',
        (await stage('write-tree')).trim(),
        ...(parent ? ['-p', parent.revision] : []),
        '-m',
        parent ? 'Local edits' : 'Input'
      )
    ).trim()
    await cmd('update-ref', 'refs/heads/result', revision)
    // ローカルの変更の取り込みでは、取り込み元のチェックアウトではなく、親の開始フォルダを引き継ぐ。
    if (parent) await copyOrigin(root, parent.id, id)
    else await writeFile(join(repo, originFile), await realpath(start))
    return { id, revision }
  } catch (error) {
    await rm(repo, { recursive: true, force: true })
    throw error
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

export async function shipSnapshot(
  root: string,
  start: SnapshotRef,
  build: (cwd: string) => Promise<string>
): Promise<ShipSnapshot> {
  await mkdir(root, { recursive: true })
  const id = randomUUID(),
    repo = snapshotRepo(root, id)
  const temp = await mkdtemp(join(tmpdir(), 'graphait-ship-')),
    work = join(temp, 'work')
  const cmd = (...args: string[]): Promise<string> => git(['--git-dir', repo, ...args], temp)
  try {
    await cmd('init', '--bare')
    await cmd('fetch', '--no-tags', snapshotRepo(root, start.id), 'refs/heads/result')
    const base = (await cmd('rev-parse', 'FETCH_HEAD')).trim()
    if (base !== start.revision) throw new Error('開始時点の成果物が一致しません。')
    await cmd('update-ref', 'refs/heads/input', base)
    await copyOrigin(root, start.id, id)
    await cmd('worktree', 'add', '--detach', work, base)
    const answer = (await build(work))
      .trim()
      .replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, '')
    let manifest
    try {
      manifest = JSON.parse(answer)
    } catch {
      throw new Error('生成結果から表示対象を読み取れませんでした。' + answer.slice(0, 450))
    }
    const { entry, source, error } = manifest
    if (typeof error === 'string' && error) throw new Error(error)
    if (!safePath(entry) || !safePath(source))
      throw new Error('生成結果に表示対象のパスがありません。')
    await git(['add', '-A'], work)
    const kind = /\.html?$/i.test(entry)
      ? 'ui'
      : image.test(entry)
        ? 'image'
        : video.test(entry)
          ? 'video'
          : 'code'
    // Include the designated static build even when its output directory is ignored.
    const bundle =
      kind === 'ui' && entry.includes('/') ? entry.slice(0, entry.lastIndexOf('/')) : entry
    await git(['--literal-pathspecs', 'add', '-f', '--', bundle, source], work)
    const tree = (await git(['write-tree'], work)).trim()
    const revision = (await cmd('commit-tree', tree, '-p', base, '-m', 'Ship')).trim()
    await cmd('update-ref', 'refs/heads/result', revision)
    const files = await snapshotFiles(root, { id, revision }, entry, source)
    await cmd('worktree', 'remove', '--force', work)
    return { id, base, revision, files, entry, source, kind }
  } catch (error) {
    await rm(repo, { recursive: true, force: true })
    throw error
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

export async function exportSnapshotFile(
  root: string,
  s: ShipSnapshot,
  path: string,
  dest: string
): Promise<void> {
  if (
    !safePath(path) ||
    !s.files.includes(path) ||
    !/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(s.revision)
  )
    throw new Error('ファイルが見つかりません。')
  await execa(
    'git',
    ['--git-dir', snapshotRepo(root, s.id), 'cat-file', 'blob', s.revision + ':' + path],
    { stdout: { file: dest }, buffer: false }
  )
}

export async function snapshotBytes(root: string, s: ShipSnapshot, path: string): Promise<Buffer> {
  if (
    !safePath(path) ||
    !s.files.includes(path) ||
    !/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(s.revision)
  )
    throw new Error('ファイルが見つかりません。')
  const repo = snapshotRepo(root, s.id)
  return (
    await exec('git', ['--git-dir', repo, 'cat-file', 'blob', s.revision + ':' + path], {
      encoding: 'buffer',
      maxBuffer: 256 * 1024 * 1024
    })
  ).stdout
}

export async function snapshotContext(root: string, s: ShipSnapshot): Promise<string> {
  const repo = snapshotRepo(root, s.id)
  const size = Number(
    await git(['--git-dir', repo, 'cat-file', '-s', s.revision + ':' + s.source], root)
  )
  const bytes = size <= 64 * 1024 ? await snapshotBytes(root, s, s.source) : undefined
  return JSON.stringify({
    kind: s.kind,
    entry: s.entry,
    source: s.source,
    revision: s.revision,
    repository: repo,
    ...(bytes && !bytes.includes(0) ? { sourceText: bytes.toString('utf8') } : {})
  })
}

// A checkout is a disposable, editable copy. Preview reads always use the pinned commit.
export async function checkoutSnapshot(root: string, s: ShipSnapshot): Promise<string> {
  const repo = snapshotRepo(root, s.id),
    dest = join(root, 'checkouts', s.id)
  if (await stat(dest).catch(() => null)) return dest
  await mkdir(join(root, 'checkouts'), { recursive: true })
  await git(['clone', '--no-local', '--branch', 'result', '--', repo, dest], root)
  return dest
}

// 成果物を、実装の開始フォルダの直下に、新しいサブフォルダとして書き出す。
// 開始フォルダの既存のファイルには触れず、同名のフォルダがあれば中止する。
export async function exportSnapshot(
  root: string,
  s: ShipSnapshot,
  now: Date = new Date()
): Promise<string> {
  const origin = await readOrigin(root, s.id)
  if (!origin || !(await stat(origin).catch(() => null))?.isDirectory())
    throw new Error('書き出し先の開始フォルダが見つかりません。')
  const pad = (n: number): string => String(n).padStart(2, '0')
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const dest = join(origin, 'ship-' + stamp)
  if (await stat(dest).catch(() => null))
    throw new Error('同じ名前のフォルダがあります。少し待ってからやり直してください。')
  const temp = await mkdtemp(join(tmpdir(), 'graphait-export-'))
  const env = { GIT_INDEX_FILE: join(temp, 'index') }
  // ベアリポジトリで checkout-index を使うには、作業ツリーの指定が要る（書き出し先は --prefix で指定する）。
  const repo = ['--git-dir', snapshotRepo(root, s.id), '--work-tree', temp]
  try {
    await git([...repo, 'read-tree', s.revision], temp, env)
    // -f を付けないので、既存のファイルは上書きされない。
    await git([...repo, 'checkout-index', '-a', '--prefix=' + dest + sep], temp, env)
  } catch (error) {
    await rm(dest, { recursive: true, force: true })
    throw error
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  return dest
}

async function snapshotFiles(
  root: string,
  ref: SnapshotRef,
  entry: string,
  source: string
): Promise<string[]> {
  const { revision } = ref,
    repo = snapshotRepo(root, ref.id)
  const files = (await git(['--git-dir', repo, 'ls-tree', '-rz', revision], root))
    .split('\0')
    .filter((r) => /^100(644|755) blob /.test(r))
    .map((r) => r.slice(r.indexOf('\t') + 1))
    .filter(safePath)
  if (!files.includes(entry) || !files.includes(source))
    throw new Error('表示対象は通常のファイルを選んでください。')
  return files
}
export async function checkoutChanged(root: string, s: ShipSnapshot): Promise<boolean> {
  const dir = join(root, 'checkouts', s.id)
  if (!(await stat(dir).catch(() => null))) return false
  const tracked = await git(['diff', '--name-only', s.revision, '--'], dir)
  return !!tracked || !!(await git(['ls-files', '--others', '--exclude-standard'], dir))
}
export async function importCheckout(root: string, parent: ShipSnapshot): Promise<ShipSnapshot> {
  if (!(await checkoutChanged(root, parent))) throw new Error('取り込む変更がありません。')
  const ref = await captureInput(root, join(root, 'checkouts', parent.id), parent)
  try {
    const files = await snapshotFiles(root, ref, parent.entry, parent.source)
    return {
      ...ref,
      base: parent.revision,
      entry: parent.entry,
      source: parent.source,
      kind: parent.kind,
      files
    }
  } catch (e) {
    await rm(snapshotRepo(root, ref.id), { recursive: true, force: true })
    throw e
  }
}
