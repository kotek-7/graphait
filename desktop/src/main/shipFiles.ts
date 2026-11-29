import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { lstat, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { safePath } from './ship'

const exec = promisify(execFile)
let shellProbe: Promise<boolean> | undefined
export function supportsShipShell(): Promise<boolean> {
  if (process.platform !== 'linux') return Promise.resolve(true)
  // Probe namespaces before selecting the agent's execution mode. Never run a build without its sandbox.
  return (shellProbe ??= exec(
    'bwrap',
    ['--unshare-user', '--unshare-net', '--ro-bind', '/', '/', '--', '/bin/true'],
    { timeout: 3000 }
  ).then(
    () => true,
    () => false
  ))
}

async function projectFile(cwd: string, path: unknown, create: boolean): Promise<string> {
  if (!safePath(path)) throw new Error('作業フォルダ内の相対パスを指定してください。')
  const parts = path.split('/')
  let directory = cwd
  for (const part of parts.slice(0, -1)) {
    directory = join(directory, part)
    if (create)
      await mkdir(directory).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'EEXIST') throw error
      })
    if (!(await lstat(directory)).isDirectory()) throw new Error('リンク先は編集できません。')
  }
  const file = join(cwd, path)
  const info = await lstat(file).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (info && !info.isFile()) throw new Error('通常のファイルを選んでください。')
  return file
}

export async function generateShipFiles(
  cwd: string,
  design: string,
  compose: (prompt: string) => Promise<string>
): Promise<string> {
  const paths = (await exec('git', ['ls-files', '-z'], { cwd, maxBuffer: 32 * 1024 * 1024 })).stdout
    .split('\0')
    .filter(Boolean)
  const instruction =
    `あなたはファイルを返すコード生成器です。ツールやシェルは使用しないでください。ビルドやテストを実行したとは報告しないでください。設計書を実装し、この JSON のみを返してください：
{"entry":"プレビューのパス","source":"主要なソースのパス","files":[{"path":"相対パス","text":"ファイルの全文"}]}。
画像・動画のバイナリには text の代わりに base64 を使えます。Web UI は外部依存のない表示可能な HTML/CSS/JS を含めてください。既存のコードを読む必要があれば {"read":["相対パス"]} を返してください。実装にシェルでのビルドが必須で用意できない場合は {"error":"理由"} を返してください。
設計書：\n` +
    design +
    '\n開始時のファイル：\n' +
    JSON.stringify(paths)
  const sources: Record<string, string> = Object.create(null)
  for (let turn = 0; turn < 8; turn++) {
    const raw = await compose(instruction + '\n参照済みファイル：\n' + JSON.stringify(sources))
    const result = JSON.parse(raw.trim().replace(/^`{3}(?:json)?\s*|\s*`{3}$/g, ''))
    if (typeof result.error === 'string') throw new Error(result.error)
    if (Array.isArray(result.read)) {
      for (const path of result.read) {
        if (!paths.includes(path)) throw new Error('指定されたファイルが見つかりません。')
        const file = await projectFile(cwd, path, false)
        if ((await lstat(file)).size > 256 * 1024) throw new Error('参照するソースが大きすぎます。')
        const bytes = await readFile(file)
        sources[path] = bytes.includes(0) ? '（バイナリファイル）' : bytes.toString('utf8')
      }
      continue
    }
    if (!safePath(result.entry) || !safePath(result.source) || !Array.isArray(result.files))
      throw new Error('生成結果からファイルを読み取れませんでした。')
    for (const change of result.files) {
      const file = await projectFile(cwd, change.path, true)
      const bytes =
        typeof change.text === 'string'
          ? Buffer.from(change.text)
          : typeof change.base64 === 'string'
            ? Buffer.from(change.base64, 'base64')
            : undefined
      if (!bytes) throw new Error('ファイルの内容がありません。')
      const tmp = file + '.' + randomUUID()
      const mode = (await lstat(file).catch(() => undefined))?.mode
      await writeFile(tmp, bytes, { flag: 'wx', mode })
      await rename(tmp, file)
    }
    return JSON.stringify({ entry: result.entry, source: result.source })
  }
  throw new Error('ソースの参照が完了しませんでした。')
}
