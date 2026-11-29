import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { beforeAll, afterAll, afterEach, expect, it, vi } from 'vitest'
import { editPolicy } from './generation'
import { AppServer } from './appServer'
import { closeCodex, runCodex } from './codex'

let bin: string
beforeAll(async () => {
  bin = await mkdtemp(join(tmpdir(), 'graphait-test-bin-'))
  // 手元の Codex ログインを使わずに stdio の要求・通知・切断を検証する。
  const cli = `const threads = new Map()
const reply = obj => console.log(JSON.stringify(obj))
require('node:readline').createInterface({ input:process.stdin }).on('line', line => {
  const {id, method, params:p} = JSON.parse(line)
  if (id === undefined) return
  if (['thread/start','thread/resume','thread/fork'].includes(method) &&
      (p.developerInstructions !== ${JSON.stringify(editPolicy)} || p.sandbox !== undefined || p.config !== undefined)) {
    reply({id,error:{message:'Missing Graphait edit policy'}})
    return
  }
  let result = {}
  if (method === 'thread/start' || method === 'thread/fork') {
    const key = 'thread' + threads.size
    const prev = threads.get(p.threadId) || []
    const end = prev.findIndex(t => t.id === p.lastTurnId)
    threads.set(key, prev.slice(0,end+1))
    result = {thread:{id:key}}
  }
  if (method === 'thread/turns/list') result = {data:threads.get(p.threadId).slice(-1)}
  if (method === 'thread/items/list') result = {data:[{item:{type:'commandExecution',aggregatedOutput:'tool-result'}}],nextCursor:null}
  if (method === 'thread/inject_items') threads.get(p.threadId).push({injected:p.items})
  if (method === 'turn/interrupt' && process.env.GRAPHAIT_TEST_LOG) require('node:fs').appendFileSync(process.env.GRAPHAIT_TEST_LOG, JSON.stringify(p)+'\\n')
  if (method === 'turn/start') {
    const prompt = p.input[0].text
    if (prompt === 'hold') {
      const fs = require('node:fs')
      const log = process.env.GRAPHAIT_TEST_LOG
      fs.writeFileSync(log+'.started','sent')
      const timer = setInterval(() => {
        if (!fs.existsSync(log+'.release')) return
        clearInterval(timer)
        reply({id,result:{turn:{id:'late-id'}}})
      },5)
      return
    }
    if (prompt === 'exit') process.exit(1)
    const turns = threads.get(p.threadId)
    const turn = {id:'t'+turns.length,status:'completed',prompt}
    const output = JSON.stringify([...turns,turn])
    turns.push(turn)
    reply({id,result:{turn}})
    if (prompt === 'stream') {
      const notify = (method, data) => reply({method, params:{threadId:p.threadId,turnId:turn.id,...data}})
      const start = (id, phase) => notify('item/started', {item:{type:'agentMessage',id,phase,text:''}})
      const delta = (itemId, delta, extra={}) => notify('item/agentMessage/delta', {itemId,delta,...extra})
      start('progress','commentary')
      delta('progress','status')
      notify('item/started',{item:{type:'commandExecution',id:'cmd',command:'git status'}})
      notify('item/commandExecution/outputDelta',{itemId:'cmd',delta:'live output'})
      notify('item/commandExecution/outputDelta',{itemId:'cmd',delta:'foreign',turnId:'other'})
      notify('item/completed',{item:{type:'commandExecution',id:'cmd',command:'git status',exitCode:1,status:'failed',aggregatedOutput:'live output'}})
      start('answer','final_answer')
      delta('answer','foreign', {threadId:'another'})
      delta('answer','foreign', {turnId:'another'})
      delta('answer','first')
      delta('progress','status')
      delta('answer',' chunk')
    }
    if (prompt !== 'wait') {
      reply({method:'item/completed',params:{threadId:p.threadId,turnId:turn.id,item:{type:'agentMessage',text:output}}})
      reply({method:'turn/completed',params:{threadId:p.threadId,turn}})
    }
    return
  }
  reply({id,result})
})`
  if (process.platform === 'win32') {
    await writeFile(join(bin, 'codex.cmd'), '@"' + process.execPath + '" "%~dp0fake.cjs" %*\r\n')
    await writeFile(join(bin, 'fake.cjs'), cli)
  } else {
    await writeFile(join(bin, 'codex'), '#!/usr/bin/env node\n' + cli, { mode: 0o755 })
  }
  vi.stubEnv('PATH', bin + delimiter + process.env.PATH)
})
afterEach(closeCodex)
afterAll(async () => {
  vi.unstubAllEnvs()
  await rm(bin, { recursive: true, force: true })
})
const answer = (
  instruction: string,
  parent?: { threadId: string; turnId: string }
): ReturnType<typeof runCodex> => runCodex({ context: [], instruction, parent }, 'answer')

it('直列は継続し、並列の兄弟と過去からの枝は親ターンまでを引き継ぐ', async () => {
  const a = (await answer('A')).codex!
  const [b, c] = await Promise.all([answer('B', a), answer('C', a)])
  expect(b.codex?.threadId).toBe(a.threadId)
  expect(c.codex?.threadId).not.toBe(a.threadId)
  expect(c.output).not.toContain('"B"')
  const d = await answer('D', a)
  expect(d.output).toContain('"A"')
  expect(d.output).not.toContain('"B"')
})
it('別の枝の操作と明示的な言及を合流先に渡し、文書生成は元のスレッドに加えない', async () => {
  const a = (await answer('A')).codex!
  const b = (await answer('B', a)).codex!
  const merged = await runCodex(
    {
      parent: a,
      instruction: 'merge',
      context: [
        { id: 2, parents: [1], instruction: 'B', output: 'output', codex: b },
        { mention: 1, instruction: 'A', output: 'reply' }
      ]
    },
    'answer'
  )
  expect(merged.output).toContain('tool-result')
  expect(merged.output).toContain('今回明示的')
  await runCodex({ parent: b, context: [] }, 'document')
  const next = await answer('next', b)
  expect(next.codex?.threadId).toBe(b.threadId)
  expect(next.output).not.toContain('設計文書')
})
it('CLI が終了したら次の要求で起動し直す', async () => {
  await expect(answer('exit')).rejects.toThrow('接続')
  expect((await answer('again')).output).toContain('again')
})
it('応答を待ち続けるターンを打ち切る', async () => {
  await expect(
    runCodex({ context: [], instruction: 'wait' }, 'answer', undefined, 300)
  ).rejects.toThrow('タイムアウト')
})

it('開始応答を待つ間に中断しても、遅れて届いたターンだけを停止する', async () => {
  const log = join(bin, 'interrupt-log')
  vi.stubEnv('GRAPHAIT_TEST_LOG', log)
  const client = new AppServer()
  try {
    await client.ready
    const controller = new AbortController()
    const turn = client.turn('original', 'hold', controller.signal)
    await vi.waitFor(async () => expect(await readFile(log + '.started', 'utf8')).toBe('sent'))
    controller.abort(new Error('cancelled'))
    await expect(turn).rejects.toThrow('cancelled')
    await writeFile(log + '.release', '')
    await vi.waitFor(async () =>
      expect((await readFile(log, 'utf8')).trim()).toBe(
        JSON.stringify({ threadId: 'original', turnId: 'late-id' })
      )
    )
  } finally {
    client.close()
  }
})

it('回答と実行ログを分けて配信し、別ターンの通知を除く', async () => {
  const preview = vi.fn()
  const result = await runCodex(
    { context: [], instruction: 'stream' },
    'answer',
    undefined,
    undefined,
    preview
  )
  expect(preview.mock.lastCall).toEqual([
    'first chunk',
    [
      { id: 'progress', label: 'Codex', detail: 'statusstatus', status: 'running' },
      { id: 'cmd', label: '$ git status · exit 1', detail: 'live output', status: 'failed' }
    ]
  ])
  expect(
    preview.mock.calls.some(([, log]) =>
      log.some(
        (entry: { status: string; detail: string }) =>
          entry.status === 'running' && entry.detail === 'live output'
      )
    )
  ).toBe(true)
  expect(JSON.stringify(preview.mock.calls)).not.toContain('foreign')
  expect(result.output).toContain('"prompt":"stream"')
})
