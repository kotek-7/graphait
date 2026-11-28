import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { execa, ExecaError } from 'execa'
import type { GenerateInput, ArtifactInput } from '../renderer/src/api/types'

const answerGuide =
  'あなたは設計相談の相手です。ツールを使わず、日本語で簡潔に回答してください。context は過去の指示と回答です。mention は今回明示的に選んだ回答の再掲です。'
const documentGuide =
  'context は親から子の順に並ぶ会話で、最後が対象ノードです。各枝の決定を反映し、後の修正を優先してください。目的・確定した仕様・未決事項を区別し、ツールを使わず設計文書の本文だけを Markdown で返してください。'

export async function runCodex(
  input: GenerateInput | ArtifactInput,
  kind: 'answer' | 'document',
  signal?: AbortSignal,
  timeout = 150_000
): Promise<{ output: string }> {
  const instruction =
    kind === 'document'
      ? '日本語の設計文書を作成してください。'
      : 'instruction' in input
        ? input.instruction
        : ''
  if (!Array.isArray(input.context) || typeof instruction !== 'string' || !instruction.trim()) {
    throw new Error('指示または会話履歴を読み取れませんでした。')
  }
  const payload = JSON.stringify({ context: input.context, instruction })
  if (Buffer.byteLength(payload) > 262144) throw new Error('会話履歴が長すぎます。')
  const directory = await mkdtemp(join(tmpdir(), 'graphait-'))
  const file = join(directory, 'answer')
  try {
    // デスクトップからの起動時も、一般的な CLI のインストール先を探索する。
    const path = [
      process.env.PATH,
      join(homedir(), '.local/bin'),
      join(process.env.MISE_DATA_DIR || join(homedir(), '.local/share/mise'), 'shims'),
      ...(process.platform === 'win32'
        ? [join(process.env.APPDATA || homedir(), 'npm')]
        : ['/opt/homebrew/bin', '/usr/local/bin'])
    ]
      .filter(Boolean)
      .join(delimiter)
    await execa(
      'codex',
      [
        'exec',
        '--ignore-user-config',
        '--ephemeral',
        '--skip-git-repo-check',
        '-s',
        'read-only',
        '-o',
        file,
        '-'
      ],
      {
        cwd: directory,
        env: { PATH: path },
        cancelSignal: signal,
        timeout,
        input: (kind === 'answer' ? answerGuide : documentGuide) + '\n' + payload,
        stdout: 'ignore',
        stderr: 'ignore',
        windowsHide: true
      }
    )
    const output = (await readFile(file, 'utf8')).trim()
    if (!output) throw new Error('Codex CLI から空の回答が返りました。')
    return { output }
  } catch (error) {
    if (error instanceof ExecaError) {
      if (error.code === 'ENOENT')
        throw new Error('Codex CLI が見つかりません。インストール先を確認してください。', {
          cause: error
        })
      if (error.timedOut)
        throw new Error('生成がタイムアウトしました。もう一度お試しください。', { cause: error })
      throw new Error('生成できませんでした。Codex CLI のログイン状態と接続を確認してください。', {
        cause: error
      })
    }
    throw error
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
