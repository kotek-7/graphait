import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { beforeAll, afterAll, expect, it, vi } from 'vitest'
import { runCodex } from './codex'

let bin: string
beforeAll(async () => {
  bin = await mkdtemp(join(tmpdir(), 'graphait-test-bin-'))
  const cli = `const fs = require('node:fs');
const input = JSON.parse(fs.readFileSync(0, 'utf8').split('\\n').slice(1).join('\\n'));
const file = process.argv[process.argv.indexOf('-o') + 1];
if (input.instruction === 'fail') process.exit(1);
if (input.instruction === 'wait') setTimeout(() => {}, 60000);
else fs.writeFileSync(file, JSON.stringify(input));`
  if (process.platform === 'win32') {
    await writeFile(join(bin, 'codex.cmd'), '@"' + process.execPath + '" "%~dp0fake.cjs" %*\r\n')
    await writeFile(join(bin, 'fake.cjs'), cli)
  } else {
    await writeFile(join(bin, 'codex'), '#!/usr/bin/env node\n' + cli, { mode: 0o755 })
  }
  vi.stubEnv('PATH', bin + delimiter + process.env.PATH)
})
afterAll(async () => {
  vi.unstubAllEnvs()
  await rm(bin, { recursive: true, force: true })
})

it('今回の指示と履歴を標準入力に渡し、最終回答を返す', async () => {
  const input = {
    context: [{ mention: 1, instruction: '前の指示', output: '前の回答' }],
    instruction: '次の指示'
  }
  const { output } = await runCodex(input, 'answer')
  expect(JSON.parse(output)).toEqual(input)
})
it('CLI の異常終了を画面に伝える', async () => {
  await expect(runCodex({ context: [], instruction: 'fail' }, 'answer')).rejects.toThrow(
    'ログイン状態'
  )
})
it('応答しない CLI を打ち切る', async () => {
  await expect(
    runCodex({ context: [], instruction: 'wait' }, 'answer', undefined, 300)
  ).rejects.toThrow('タイムアウト')
})
