import type { PreviewListener } from '../renderer/src/api/types'
import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { SpaceDatabase } from './spaces'
import { loadAgentSettings } from './agentSettings'
import type { AgentName } from '../preload/settings'
import { dirname, join, resolve } from 'node:path'
import { registerShip, type WithAgent } from './shipService'
import { importFile } from './fileImport'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { closeCodex, codexAgent } from './codex'
import icon from '../../resources/icon.png?asset'

const appContents = new WeakSet<Electron.WebContents>()

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true
    }
  })

  appContents.add(mainWindow.webContents)
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())
  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (/^https?:/i.test(details.url)) void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => {
  const win = BrowserWindow.getAllWindows()[0]
  if (win?.isMinimized()) win.restore()
  win?.focus()
})
app.whenReady().then(async () => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const settings = loadAgentSettings(
    join(app.getPath('userData'), 'agent-settings.json'),
    process.env.GRAPHAIT_AGENT
  )
  let database: SpaceDatabase | undefined
  const db = (): SpaceDatabase =>
    (database ??= new SpaceDatabase(join(app.getPath('userData'), 'spaces.sqlite')))
  app.on('will-quit', () => database?.close())
  const pending = new Map<string, { agent: AgentName; count: number }>()

  function fromApp(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent): boolean {
    return appContents.has(event.sender) && event.senderFrame === event.sender.mainFrame
  }
  function handle<T extends unknown[]>(channel: string, handler: (...args: T) => unknown): void {
    ipcMain.handle(channel, (event, ...args) => {
      if (!fromApp(event)) throw new Error('この画面から操作できません。')
      return handler(...(args as T))
    })
  }
  const files = join(app.getPath('userData'), 'attachments')
  handle('spaces:import-file', (source: Parameters<typeof importFile>[1]) =>
    importFile(files, source)
  )
  handle('spaces:reveal-file', (path: string) => {
    if (dirname(dirname(resolve(path))) !== files)
      throw new Error('取り込んだファイルを選んでください。')
    shell.showItemInFolder(path)
  })
  handle('spaces:directory', (id: string) => db().directory(id))
  handle('spaces:clear-directory', (id: string) => db().setDirectory(id, null))
  handle('spaces:choose-directory', async (id: string) => {
    const picked = await dialog.showOpenDialog({
      title: 'Space の作業フォルダを選択',
      defaultPath: db().directory(id),
      properties: ['openDirectory', 'createDirectory']
    })
    if (!picked.canceled && picked.filePaths[0]) db().setDirectory(id, picked.filePaths[0])
    return db().directory(id)
  })
  handle('spaces:list', () => db().list())
  handle('spaces:create', (name: string) => db().create(name))
  handle('spaces:rename', (id: string, name: string) => db().rename(id, name))
  handle('spaces:select', (id: string) => db().select(id))
  handle('spaces:load', (id: string) => db().load(id))
  handle('spaces:apply', (...args: Parameters<SpaceDatabase['apply']>) => db().apply(...args))
  const activeAgent = (id: string): AgentName | undefined =>
    db().agent(id) ?? pending.get(id)?.agent
  handle('settings:get', (id: string) => settings.get(activeAgent(id)))
  handle('settings:set', (id: string, value: unknown) => {
    const active = activeAgent(id)
    settings.set(value)
    return settings.get(active)
  })

  const withAgent: WithAgent = async (id, run) => {
    const binding = pending.get(id) ?? { agent: activeAgent(id) ?? settings.get().active, count: 0 }
    pending.set(id, binding)
    binding.count++
    try {
      const agent = binding.agent === 'claude' ? (await import('./claude')).claudeAgent : codexAgent
      return await run(binding.agent, agent)
    } finally {
      if (--binding.count === 0) pending.delete(id)
    }
  }
  const shutdown = new AbortController()
  app.once('will-quit', () => shutdown.abort())
  const ship = registerShip(
    handle,
    join(app.getPath('userData'), 'snapshots'),
    db,
    withAgent,
    shutdown.signal
  )
  let quitting = false
  app.on('before-quit', () => {
    quitting = true
  })
  const ready = new WeakSet<Electron.WebContents>()
  const closing = new WeakSet<Electron.WebContents>()
  ipcMain.on('spaces:ready', (event) => {
    if (fromApp(event)) ready.add(event.sender)
  })
  app.on('browser-window-created', (_, win) => {
    const contents = win.webContents
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) ready.delete(contents)
    })
    win.on('close', (event) => {
      if (!ready.has(contents) || contents.isCrashed()) return
      event.preventDefault()
      if (closing.has(contents)) return
      closing.add(contents)
      win.setEnabled(false)
      contents.send('spaces:closing')
    })
  })
  ipcMain.on('spaces:flushed', (event, saved) => {
    if (!fromApp(event) || !closing.delete(event.sender)) return
    const win = BrowserWindow.fromWebContents(event.sender)!
    if (!saved) {
      quitting = false
      win.setEnabled(true)
      dialog.showErrorBox(
        '保存できませんでした',
        'Space の変更を保存できませんでした。もう一度閉じると保存を再試行します。'
      )
      return
    }
    ready.delete(event.sender)
    if (quitting) app.quit()
    else win.close()
  })
  for (const [channel, kind] of [
    ['ship:run', 'ship'],
    ['graphait:generate', 'generate'],
    ['graphait:document', 'createArtifact']
  ] as const) {
    ipcMain.handle(channel, async (event, id: string, input, previewId?: string) => {
      if (!fromApp(event)) {
        return { error: 'この画面から生成を開始できません。' }
      }
      const controller = new AbortController()
      const cancel = (): void => controller.abort()
      let timer: ReturnType<typeof setTimeout> | undefined
      let latest: Parameters<PreviewListener> = ['']
      const onPreview =
        typeof previewId === 'string'
          ? (...args: Parameters<PreviewListener>): void => {
              latest = args
              if (timer) return
              timer = setTimeout(() => {
                timer = undefined
                if (!controller.signal.aborted && !event.sender.isDestroyed())
                  event.sender.send('graphait:preview:' + previewId, ...latest)
              }, 32)
            }
          : undefined
      event.sender.once('destroyed', cancel)
      try {
        if (kind === 'ship') return await ship(id, input, onPreview)
        const saved =
          kind === 'generate' ? db().savedAnswer(id, input) : db().savedDocument(id, input)
        if (saved) return saved
        return await withAgent(id, async (name, agent) => {
          const readTools = (node: number): unknown[] => db().readTools(id, node)
          if (kind === 'generate') {
            const answer = await agent.generate(
              input,
              controller.signal,
              readTools,
              onPreview,
              db().directory(id)
            )
            controller.signal.throwIfAborted()
            return db().saveAnswer(id, input, answer)
          }
          const document = await agent.createArtifact(
            input,
            controller.signal,
            readTools,
            onPreview,
            db().directory(id)
          )
          controller.signal.throwIfAborted()
          return db().saveDocument(id, input, document, name)
        })
      } catch (error) {
        return { error: error instanceof Error ? error.message : '生成できませんでした。' }
      } finally {
        clearTimeout(timer)
        event.sender.removeListener('destroyed', cancel)
      }
    })
  }

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('will-quit', closeCodex)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
