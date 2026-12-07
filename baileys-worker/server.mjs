import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'
import pino from 'pino'
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys'

const PORT = Number(process.env.PORT || 3333)
const SECRET = (process.env.BAILEYS_WORKER_SECRET || '').trim()
const DATA_DIR = process.env.BAILEYS_DATA_DIR || path.join(process.cwd(), 'data')

fs.mkdirSync(DATA_DIR, { recursive: true })
const log = pino({ level: process.env.LOG_LEVEL || 'info' })

if (!SECRET) {
  log.warn(
    'BAILEYS_WORKER_SECRET não definido: o worker está SEM autenticação. Use apenas localmente.',
  )
}

/** @type {Map<string, {sock:any, status:string, qr?:string, qrDataUrl?:string, error?:string, updatedAt:number}>} */
const sessions = new Map()
/** @type {Map<string, NodeJS.Timeout>} */
const reconnectTimers = new Map()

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
  const prev = sessions.get(userId) || {
    status: 'disconnected',
    updatedAt: Date.now(),
  }
  const next = { ...prev, ...patch, updatedAt: Date.now() }
  sessions.set(userId, next)
  return next
}

function clearReconnect(userId) {
  const timer = reconnectTimers.get(userId)
  if (timer) {
    clearTimeout(timer)
    reconnectTimers.delete(userId)
  }
}

async function startSession(userId) {
  const existing = sessions.get(userId)
  if (
    existing?.sock &&
    (existing.status === 'connected' ||
      existing.status === 'qr' ||
      existing.status === 'connecting')
  ) {
    return getSession(userId)
  }

  clearReconnect(userId)

  // Encerra um socket antigo (ex.: reconexão) antes de criar outro.
  if (existing?.sock) {
    try {
      existing.sock.ev.removeAllListeners()
    } catch {}
    try {
      existing.sock.end?.(undefined)
    } catch {}
  }

  const { state, saveCreds } = await useMultiFileAuthState(authDir(userId))
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['SecretFriend', 'Chrome', '1.0.0'],
    markOnlineOnConnect: false,
  })

  setSession(userId, {
    sock,
    status: 'connecting',
    qr: undefined,
    qrDataUrl: undefined,
    error: undefined,
  })

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      try {
        const qrDataUrl = await QRCode.toDataURL(qr)
        setSession(userId, { status: 'qr', qr, qrDataUrl, error: undefined })
        log.info({ userId }, 'qr updated')
      } catch (error) {
        log.error({ userId, error }, 'failed to render qr')
      }
    }

    if (connection === 'open') {
      setSession(userId, {
        status: 'connected',
        qr: undefined,
        qrDataUrl: undefined,
        error: undefined,
      })
      log.info({ userId }, 'connected')
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      const loggedOut = code === DisconnectReason.loggedOut
      setSession(userId, {
        status: loggedOut ? 'logged_out' : 'disconnected',
        qr: undefined,
        qrDataUrl: undefined,
        error: String(code || 'closed'),
      })
      try {
        sock.ev.removeAllListeners()
      } catch {}

      if (loggedOut) {
        try {
          fs.rmSync(authDir(userId), { recursive: true, force: true })
        } catch {}
        log.info({ userId }, 'logged out; auth removed')
        return
      }

      // Reconexão automática (inclusive após reboot/queda de rede).
      clearReconnect(userId)
      const timer = setTimeout(() => {
        reconnectTimers.delete(userId)
        startSession(userId).catch((error) =>
          log.error({ userId, error }, 'reconnect failed'),
        )
      }, 2000)
      reconnectTimers.set(userId, timer)
    }
  })

  return getSession(userId)
}

async function logoutSession(userId) {
  clearReconnect(userId)
  const session = sessions.get(userId)
  try {
    await session?.sock?.logout?.()
  } catch {}
  try {
    session?.sock?.end?.(undefined)
  } catch {}
  sessions.delete(userId)
  try {
    fs.rmSync(authDir(userId), { recursive: true, force: true })
  } catch {}
  return { ok: true, status: 'logged_out' }
}

function normalizePhone(phone) {
  const digits = String(phone).replace(/\D/g, '')
  return digits.includes('@') ? digits : `${digits}@s.whatsapp.net`
}

async function sendMessage(userId, to, message) {
  let session = sessions.get(userId)
  if (!session?.sock || session.status !== 'connected') {
    await startSession(userId)
    session = sessions.get(userId)
  }
  if (!session?.sock || session.status !== 'connected') {
    throw new Error('WhatsApp não conectado. Escaneie o QR Code primeiro.')
  }
  const jid = normalizePhone(to)
  const result = await session.sock.sendMessage(jid, { text: message })
  return { ok: true, id: result?.key?.id || null }
}

function json(res, code, body) {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
  })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1_000_000) throw new Error('payload muito grande')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function unauthorized(req) {
  if (!SECRET) return false
  const auth = req.headers.authorization || ''
  return auth !== `Bearer ${SECRET}`
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`)

    if (req.method === 'GET' && url.pathname === '/health') {
      return json(res, 200, {
        ok: true,
        sessions: sessions.size,
        uptime: Math.round(process.uptime()),
      })
    }

    if (unauthorized(req)) return json(res, 401, { error: 'unauthorized' })

    if (req.method === 'GET' && url.pathname === '/status') {
      const userId = url.searchParams.get('userId')
      if (!userId) return json(res, 400, { error: 'userId obrigatório' })
      const session = getSession(userId)
      return json(res, 200, {
        status: session.status,
        qrDataUrl: session.qrDataUrl,
        error: session.error,
        updatedAt: session.updatedAt,
      })
    }

    if (req.method === 'POST' && url.pathname === '/session/start') {
      const body = await readBody(req)
      if (!body.userId) return json(res, 400, { error: 'userId obrigatório' })
      const session = await startSession(body.userId)
      return json(res, 200, {
        ok: true,
        status: session.status,
        qrDataUrl: session.qrDataUrl,
      })
    }

    if (req.method === 'POST' && url.pathname === '/session/logout') {
      const body = await readBody(req)
      if (!body.userId) return json(res, 400, { error: 'userId obrigatório' })
      return json(res, 200, await logoutSession(body.userId))
    }

    if (req.method === 'POST' && url.pathname === '/send') {
      const body = await readBody(req)
      const { userId, to, message } = body || {}
      if (!userId || !to || !message) {
        return json(res, 400, {
          error: 'userId, to e message são obrigatórios',
        })
      }
      const result = await sendMessage(userId, to, message)
      return json(res, 200, result)
    }

    return json(res, 404, { error: 'not found' })
  } catch (error) {
    log.error(error)
    return json(res, 500, {
      error: error instanceof Error ? error.message : 'internal error',
    })
  }
})

// Restaura automaticamente as sessões já pareadas (creds.json) após reboot.
async function restoreSessions() {
  let restored = 0
  for (const entry of fs.readdirSync(DATA_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const creds = path.join(DATA_DIR, entry.name, 'creds.json')
    if (!fs.existsSync(creds)) continue
    try {
      await startSession(entry.name)
      restored += 1
      log.info({ userId: entry.name }, 'session restored')
    } catch (error) {
      log.error({ userId: entry.name, error }, 'failed to restore session')
    }
  }
  log.info({ restored }, 'session restore finished')
}

server.listen(PORT, async () => {
  log.info({ port: PORT }, 'baileys worker listening')
  await restoreSessions()
})

function shutdown(signal) {
  log.info({ signal }, 'shutting down')
  clearReconnect('*')
  for (const timer of reconnectTimers.values()) clearTimeout(timer)
  reconnectTimers.clear()
  for (const session of sessions.values()) {
    try {
      session.sock?.end?.(undefined)
    } catch {}
  }
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 3000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
