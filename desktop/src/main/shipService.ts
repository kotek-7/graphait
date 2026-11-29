import { supportsShipShell, generateShipFiles } from './shipFiles'
import { dialog, shell } from 'electron'
import { rm } from 'node:fs/promises'
import { previewSnapshot } from './shipPreview'
import {
  captureInput,
  checkoutSnapshot,
  exportSnapshot,
  checkoutChanged,
  importCheckout,
  shipSnapshot,
  shipPrompt,
  snapshotBytes,
  snapshotContext,
  snapshotRepo,
  type SnapshotRef
} from './ship'
import { conversationPath } from '../renderer/src/domain/conversation'
import type { GraphNode, ShipSnapshot } from '../renderer/src/domain/node'
import type { GenerationAgent } from './generation'
import type { SpaceDatabase } from './spaces'
import type { AgentName } from '../preload/settings'
import type { PreviewListener } from '../renderer/src/api/types'
type Handle = <T extends unknown[]>(channel: string, fn: (...args: T) => unknown) => void

export type WithAgent = <T>(
  space: string,
  run: (name: AgentName, agent: GenerationAgent) => Promise<T>
) => Promise<T>

export function registerShip(
  handle: Handle,
  snapshots: string,
  database: () => SpaceDatabase,
  withAgent: WithAgent,
  shutdown: AbortSignal
): (space: string, target: number, onPreview?: PreviewListener) => Promise<GraphNode> {
  function snapshot(id: string, target: number): ShipSnapshot {
    const result = database().node(id, target).snapshot
    if (!result) throw new Error('実装が見つかりません。')
    return result
  }
  handle('ship:read', async (id: string, target: number, path: string, image: boolean = false) => {
    const s = snapshot(id, target)
    const data = await snapshotBytes(snapshots, s, path)
    if (image && s.kind === 'image' && path === s.entry) return data.toString('base64')
    if (data.includes(0)) throw new Error('バイナリファイルです。')
    return data.toString('utf8')
  })
  handle('ship:changed', (id: string, target: number) =>
    checkoutChanged(snapshots, snapshot(id, target))
  )
  handle('ship:checkout', async (id: string, target: number) => {
    const path = await checkoutSnapshot(snapshots, snapshot(id, target))
    const error = await shell.openPath(path)
    if (error) throw new Error(error)
  })
  handle('ship:export', async (id: string, target: number) => {
    const path = await exportSnapshot(snapshots, snapshot(id, target))
    const error = await shell.openPath(path)
    if (error) throw new Error(error)
  })
  handle('ship:open', async (id: string, target: number) => {
    const s = snapshot(id, target)
    if (s.kind === 'ui' || s.kind === 'video') await previewSnapshot(snapshots, s, false)
  })
  const inputs = new Map<string, Promise<SnapshotRef>>()
  function inputFor(space: string, parent: GraphNode, attached: boolean): Promise<SnapshotRef> {
    const saved = database().shipInput(space, parent.id, attached)
    if (saved) return Promise.resolve(saved)
    const key = JSON.stringify([space, parent.id, attached])
    const pending = inputs.get(key)
    if (pending) return pending
    async function pin(): Promise<SnapshotRef> {
      // Follow the first selected parent for the working tree. All selected parents remain in the design context.
      let ancestor: GraphNode | undefined = parent
      while (ancestor && !ancestor.snapshot) {
        ancestor = ancestor.parents.length ? database().node(space, ancestor.parents[0]) : undefined
      }
      let ref: SnapshotRef
      if (ancestor?.snapshot) ref = ancestor.snapshot
      else {
        const picked = await dialog.showOpenDialog({
          title: '実装の開始フォルダを選択',
          properties: ['openDirectory', 'createDirectory']
        })
        if (picked.canceled || !picked.filePaths[0])
          throw new Error('開始フォルダが選ばれていません。')
        ref = await captureInput(snapshots, picked.filePaths[0])
      }
      return database().pinShipInput(space, parent.id, attached, ref)
    }
    const pendingInput = pin().finally(() => inputs.delete(key))
    inputs.set(key, pendingInput)
    return pendingInput
  }
  const shipping = new Map<string, Promise<GraphNode>>()
  async function runShip(
    space: string,
    target: number,
    agentName: AgentName,
    agent: GenerationAgent,
    onPreview?: PreviewListener
  ): Promise<GraphNode> {
    const draft = database().node(space, target)
    if (!draft.shipStep || draft.parents.length !== 1)
      throw new Error('Ship のノードを選んでください。')
    if (draft.output) return draft
    const parent = database().node(space, draft.parents[0])
    const lookup = (id: number): GraphNode => database().node(space, id)
    const context = conversationPath(parent, lookup).map((turn) => ({
      ...turn,
      checkpoint: lookup(turn.id).checkpoint
    }))
    const signal = AbortSignal.any([shutdown, AbortSignal.timeout(900_000)])
    if (draft.shipStep === 'design') {
      const design = await agent.createArtifact(
        { sourceIds: [parent.id], context },
        signal,
        (id) => database().readTools(space, id),
        onPreview
      )
      return database().saveShipStep(space, draft, design, agentName)
    }
    async function implement(): Promise<ShipSnapshot> {
      if (draft.shipStep === 'local') {
        if (!parent.snapshot) throw new Error('取り込み元の実装が見つかりません。')
        return importCheckout(snapshots, parent.snapshot)
      }
      const design = draft.fromDocument
        ? parent.artifact?.markdown
        : parent.shipStep === 'design'
          ? parent.output
          : undefined
      if (!design) throw new Error('実装に使う設計書がありません。')
      const attached = !!draft.fromDocument
      const start = await inputFor(space, parent, attached)
      if (!(await supportsShipShell())) {
        return shipSnapshot(snapshots, start, (cwd) =>
          generateShipFiles(cwd, design, (prompt) => agent.composeFiles(prompt, signal, onPreview))
        )
      }
      return shipSnapshot(snapshots, start, (cwd) =>
        agent.implement(shipPrompt + '\n\n設計書：\n' + design, cwd, signal, onPreview)
      )
    }
    const result = await implement()
    try {
      if (result.kind === 'ui' || result.kind === 'video')
        result.poster = await previewSnapshot(snapshots, result, true)
      return database().saveShipStep(
        space,
        draft,
        { snapshot: result, output: await snapshotContext(snapshots, result) },
        agentName
      )
    } catch (error) {
      await rm(snapshotRepo(snapshots, result.id), { recursive: true, force: true })
      throw error
    }
  }
  return (space, target, onPreview) => {
    const key = JSON.stringify([space, target])
    const running = shipping.get(key)
    if (running) return running
    const promise = withAgent(space, (name, agent) =>
      runShip(space, target, name, agent, onPreview)
    ).finally(() => shipping.delete(key))
    shipping.set(key, promise)
    return promise
  }
}
