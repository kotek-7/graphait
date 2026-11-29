import { BrowserWindow, session, protocol, net } from 'electron'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { extname, posix, join } from 'node:path'
import type { ShipSnapshot } from '../renderer/src/domain/node'
import { snapshotBytes, exportSnapshotFile } from './ship'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'artifact',
    privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true }
  }
])
const mime: Record<string, string> = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
}
export function fileMime(path: string): string {
  return mime[extname(path).toLowerCase()] ?? 'application/octet-stream'
}

// A new in-memory session has neither Graphait's preload nor its storage or network access.
export async function previewSnapshot(
  root: string,
  s: ShipSnapshot,
  capture: boolean
): Promise<string | undefined> {
  const ses = session.fromPartition('ship-' + randomUUID())
  const origin = 'artifact://preview'
  const folder = posix.dirname(s.entry)
  const video = s.kind === 'video'
  const entry = posix.basename(s.entry)
  // Chromium's file loader handles byte ranges and seeking without buffering a whole movie per request.
  const mediaDir = video ? await mkdtemp(join(tmpdir(), 'graphait-video-')) : undefined
  const mediaFile = mediaDir ? join(mediaDir, 'preview' + extname(entry)) : undefined
  if (mediaDir && mediaFile) {
    try {
      await exportSnapshotFile(root, s, s.entry, mediaFile)
    } catch (error) {
      await rm(mediaDir, { recursive: true, force: true })
      throw error
    }
  }
  ses.setPermissionRequestHandler((_wc, _permission, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
  ses.webRequest.onBeforeRequest((details, cb) =>
    cb({ cancel: !details.url.startsWith(origin + '/') && !/^(data|blob):/.test(details.url) })
  )
  ses.protocol.handle('artifact', async (request) => {
    const url = new URL(request.url)
    if (url.protocol !== 'artifact:' || url.host !== 'preview')
      return new Response(null, { status: 403 })
    const rel = decodeURIComponent(url.pathname.slice(1))
    const csp =
      "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'self'"
    if (video && rel === '__player__')
      return new Response(
        '<html><body style="margin:0;background:#151515"><video muted controls style="width:100%;height:100%;object-fit:contain" src="./' +
          encodeURIComponent(entry) +
          '"></video></body></html>',
        { headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': csp } }
      )
    const file = posix.join(folder, rel)
    if (!s.files.includes(file) || (folder !== '.' && !file.startsWith(folder + '/')))
      return new Response(null, { status: 404 })
    if (mediaFile && file === s.entry) {
      return net.fetch(pathToFileURL(mediaFile).href, {
        headers: request.headers,
        signal: request.signal
      })
    }
    const bytes = await snapshotBytes(root, s, file)
    const headers: Record<string, string> = {
      'Content-Type': fileMime(file),
      'Content-Security-Policy': csp,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff'
    }
    return new Response(new Uint8Array(bytes), { headers })
  })
  const win = new BrowserWindow({
    width: 1000,
    height: 660,
    show: !capture,
    title: s.entry,
    autoHideMenuBar: true,
    webPreferences: {
      session: ses,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => {
    if (!event.url.startsWith(origin + '/')) event.preventDefault()
  })
  win.once('closed', () => {
    ses.protocol.unhandle('artifact')
    if (mediaDir) void rm(mediaDir, { recursive: true, force: true }).catch(() => {})
  })
  try {
    await win.loadURL(origin + '/' + (video ? '__player__' : encodeURIComponent(entry)))
    if (capture) {
      await Promise.race([
        win.webContents.executeJavaScript(
          video
            ? 'new Promise(r=>{const v=document.querySelector("video");if(v.readyState>=2)r();else v.onloadeddata=r})'
            : 'document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))'
        ),
        new Promise((resolve) => setTimeout(resolve, 1800))
      ])
      return (await win.webContents.capturePage())
        .resize({ width: 640 })
        .toJPEG(83)
        .toString('base64')
    }
  } catch (e) {
    if (!win.isDestroyed()) win.destroy()
    throw e
  } finally {
    if (capture && !win.isDestroyed()) win.destroy()
  }
  return undefined
}
