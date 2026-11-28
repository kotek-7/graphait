import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { loadAgentSettings } from './agentSettings'
import type { AgentName } from '../preload/settings'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { closeCodex, codexAgent } from './codex'
import icon from '../../resources/icon.png?asset'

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
  const bound = new WeakMap<
    Electron.WebContents,
    { agent: AgentName; pending: number; generated: boolean }
  >()
  function fromApp(event: Electron.IpcMainInvokeEvent): boolean {
    return (
      !!BrowserWindow.fromWebContents(event.sender) && event.senderFrame === event.sender.mainFrame
    )
  }
  ipcMain.handle('settings:get', (event) => {
    if (!fromApp(event)) throw new Error('設定を読み込めません。')
    return settings.get(bound.get(event.sender)?.agent)
  })
  ipcMain.handle('settings:set', (event, value) => {
    if (!fromApp(event)) throw new Error('設定を変更できません。')
    settings.set(value)
    return settings.get(bound.get(event.sender)?.agent)
  })
  for (const [channel, kind] of [
    ['graphait:generate', 'generate'],
    ['graphait:document', 'createArtifact']
  ] as const) {
    ipcMain.handle(channel, async (event, input) => {
      if (!fromApp(event)) {
        return { error: 'この画面から生成を開始できません。' }
      }
      const controller = new AbortController()
      const cancel = (): void => controller.abort()
      event.sender.once('destroyed', cancel)
      const binding = bound.get(event.sender) ?? {
        agent: settings.get().active,
        pending: 0,
        generated: false
      }
      bound.set(event.sender, binding)
      binding.pending++
      try {
        const agent =
          binding.agent === 'claude' ? (await import('./claude')).claudeAgent : codexAgent
        const result = await agent[kind](input, controller.signal)
        binding.generated = true
        return result
      } catch (error) {
        return { error: error instanceof Error ? error.message : '生成できませんでした。' }
      } finally {
        binding.pending--
        if (!binding.generated && !binding.pending) bound.delete(event.sender)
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
app.on('before-quit', closeCodex)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
