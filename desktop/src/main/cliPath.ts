import { homedir } from 'node:os'
import { delimiter, join, isAbsolute } from 'node:path'
import { constants } from 'node:fs'
import { access } from 'node:fs/promises'

export function cliPath(): string {
  return [
    process.env.PATH,
    join(homedir(), '.local/bin'),
    join(process.env.MISE_DATA_DIR || join(homedir(), '.local/share/mise'), 'shims'),
    ...(process.platform === 'win32'
      ? [join(process.env.APPDATA || homedir(), 'npm')]
      : ['/opt/homebrew/bin', '/usr/local/bin'])
  ]
    .filter(Boolean)
    .join(delimiter)
}

export async function claudeExecutable(): Promise<string> {
  if (process.env.GRAPHAIT_CLAUDE_PATH) return process.env.GRAPHAIT_CLAUDE_PATH
  const name = process.platform === 'win32' ? 'claude.exe' : 'claude'
  for (const dir of cliPath().split(delimiter).filter(isAbsolute)) {
    const file = join(dir, name)
    try {
      await access(file, constants.X_OK)
      return file
    } catch {
      // 次の PATH エントリを調べる。
    }
  }
  throw new Error('Claude Code が見つかりません。インストール先を確認してください。')
}
