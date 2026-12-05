import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'
import pino from 'pino'
import makeWASocket, { DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState } from '@whiskeysockets/baileys'

const PORT = Number(process.env.PORT || 3333)
const SECRET = (process.env.BAILEYS_WORKER_SECRET || '').trim()
const DATA_DIR = process.env.BAILEYS_DATA_DIR || path.join(process.cwd(), 'data')

fs.mkdirSync(DATA_DIR, { recursive: true })
const log = pino({ level: process.env.LOG_LEVEL || 'info' })

/** @type {Map<string, {sock:any, status:string, qr?:string, qrDataUrl?:string, updatedAt:number}>} */
const sessions = new Map()

function authDir(userId) {
  const safe = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_')
  const dir = path.join(DATA_DIR, safe)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function getSession(userId) {
  return sessions.get(userId) || { status: 'disconnected', updatedAt: Date.now() }
}

function setSession(userId, patch) {
  const prev = sessions.get(userId) || { status: 'disconnected', updatedAt: Date.now() }
  const next = { ...prev, ...patch, updatedAt: Date.now() }
  sessions.set(userId, next)
  return next
}

async function startSession(userId, forceNew = false) {
  const existing = sessions.get(userId)
  if (existing?.sock && existing.status === 'connected') return getSession(userId)
  if (existing?.sock && existing.status === 'qr') return getSession(userId)

  const { state, saveCreds } = await useMultiFileAuthState(authDir(userId))
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['SecretFriend', 'Chrome', '1.0.0'],
  })

  setSession(userId, { sock, status: 'connecting', qr: undefined, qrDataUrl: undefined, error: undefined })

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update
    if (qr) {
      const qrDataUrl = await QRCode.toDataURL(qr)
      setSession(userId, { status: 'qr', qr, qrDataUrl, error: undefined })
      log.info({ userId }, 'qr updated')
    }
    if (connection === 'open') {
      setSession(userId, { status: 'connected', qr: undefined, qrDataUrl: undefined, error: undefined })
      log.info({ userId }, 'connected')
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      const loggedOut = code === DisconnectReason.loggedOut
      setSession(userId, { status: loggedOut ? 'logged_out' : 'disconnected', qr: undefined, qrDataUrl: undefined, error: String(code || 'closed') })
      try { sock.ev.removeAllListeners() } catch {}
      if (!loggedOut) {
        // simple reconnect
        setTimeout(() => { startSession(userId).catch((e) => log.error(e)) }, 1500)
      } else {
        // clear auth on logout
        try { fs.rmSync(authDir(userId), { recursive: true, force: true }) } catch {}
      }
    }
  })

  return getSession(userId)
}

async function logoutSession(userId) {
  const s = sessions.get(userId)
  try { await s?.sock?.logout() } catch {}
  try { s?.sock?.end?.() } catch {}
  sessions.delete(userId)
  try { fs.rmSync(authDir(userId), { recursive: true, force: true }) } catch {}
  return { ok: true, status: 'logged_out' }
}

function normalizePhone(phone) {
  const digits = String(phone).replace(/D/g, '')
  return digits.includes('@') ? digits : `${digits}@s.whatsapp.net`
}

async function sendMessage(userId, to, message) {
  let s = sessions.get(userId)
  if (!s?.sock || s.status !== 'connected') {
    await startSession(userId)
    s = sessions.get(userId)
  }
  if (!s?.sock || s.status !== 'connected') {
    throw new Error('WhatsApp não conectado. Escaneie o QR Code primeiro.')
  }
  const jid = normalizePhone(to)
  const result = await s.sock.sendMessage(jid, { text: message })
  return { ok: true, id: result?.key?.id || null }
}

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try { return JSON.parse(raw) } catch { return {} }
}

function unauthorized(req) {
  if (!SECRET) return false
  const auth = req.headers.authorization || ''
  return auth !== `Bearer ${SECRET}`
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`)
    if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true })

    if (unauthorized(req)) return json(res, 401, { error: 'unauthorized' })

    if (req.method === 'GET' && url.pathname === '/status') {
      const userId = url.searchParams.get('userId')
      if (!userId) return json(res, 400, { error: 'userId obrigatório' })
      const s = getSession(userId)
      return json(res, 200, { status: s.status, qrDataUrl: s.qrDataUrl, error: s.error, updatedAt: s.updatedAt })
    }

    if (req.method === 'POST' && url.pathname === '/session/start') {
      const body = await readBody(req)
      if (!body.userId) return json(res, 400, { error: 'userId obrigatório' })
      const s = await startSession(body.userId)
      return json(res, 200, { ok: true, status: s.status, qrDataUrl: s.qrDataUrl })
    }

    if (req.method === 'POST' && url.pathname === '/session/logout') {
      const body = await readBody(req)
      if (!body.userId) return json(res, 400, { error: 'userId obrigatório' })
      return json(res, 200, await logoutSession(body.userId))
    }

    if (req.method === 'POST' && url.pathname === '/send') {
      const body = await readBody(req)
      const { userId, to, message } = body || {}
      if (!userId || !to || !message) return json(res, 400, { error: 'userId, to e message são obrigatórios' })
      const result = await sendMessage(userId, to, message)
      return json(res, 200, result)
    }

    return json(res, 404, { error: 'not found' })
  } catch (error) {
    log.error(error)
    return json(res, 500, { error: error instanceof Error ? error.message : 'internal error' })
  }
})

server.listen(PORT, () => {
  log.info({ port: PORT }, 'baileys worker listening')
})
