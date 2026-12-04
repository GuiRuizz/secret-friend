import {
  deleteCookie,
  getCookie,
  getRequestHeader,
  setCookie,
} from '@tanstack/react-start/server'
import { getAdminPassword, getDefaultDevPassword } from './env'
import { safeCompare, signValue, timingSafeEqualText } from './crypto'

const SESSION_COOKIE = 'sf_admin_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7
const MAX_LOGIN_ATTEMPTS = 8
const LOGIN_WINDOW_MS = 10 * 60 * 1000

interface SessionPayload {
  v: 1
  iat: number
  exp: number
}

interface LoginAttempt {
  count: number
  resetAt: number
}

const loginAttempts = new Map<string, LoginAttempt>()

function encodePayload(payload: SessionPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
}

function decodePayload(value: string): SessionPayload | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<SessionPayload>

    if (parsed.v !== 1) return null
    if (typeof parsed.iat !== 'number' || typeof parsed.exp !== 'number') {
      return null
    }
    return { v: 1, iat: parsed.iat, exp: parsed.exp }
  } catch {
    return null
  }
}

export function createSessionToken(): string {
  const now = Date.now()
  const payload: SessionPayload = {
    v: 1,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
  }
  const encoded = encodePayload(payload)
  return `${encoded}.${signValue(encoded)}`
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false

  const [encoded, signature] = token.split('.')
  if (!encoded || !signature) return false

  const expected = signValue(encoded)
  if (!safeCompare(signature, expected)) return false

  const payload = decodePayload(encoded)
  if (!payload) return false

  return payload.exp > Date.now()
}

export function isAuthenticated(): boolean {
  return verifySessionToken(getCookie(SESSION_COOKIE))
}

export function assertAdmin(): void {
  if (!isAuthenticated()) {
    throw new Error('Sessão expirada. Entre novamente para continuar.')
  }
}

function requestKey(): string {
  const forwarded = getRequestHeader('x-forwarded-for')
  const realIp = getRequestHeader('x-real-ip')
  return forwarded?.split(',')[0]?.trim() || realIp || 'local'
}

function isRateLimited(key: string): boolean {
  const entry = loginAttempts.get(key)
  if (!entry) return false
  if (Date.now() > entry.resetAt) {
    loginAttempts.delete(key)
    return false
  }
  return entry.count >= MAX_LOGIN_ATTEMPTS
}

function registerFailedAttempt(key: string): void {
  const now = Date.now()
  const entry = loginAttempts.get(key)

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS })
    return
  }

  entry.count += 1
}

export interface LoginResult {
  ok: true
}

export function handleLogin(password: string): LoginResult {
  const key = requestKey()

  if (isRateLimited(key)) {
    throw new Error(
      'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
    )
  }

  if (!timingSafeEqualText(password, getAdminPassword())) {
    registerFailedAttempt(key)
    throw new Error('Senha incorreta.')
  }

  loginAttempts.delete(key)

  setCookie(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })

  return { ok: true }
}

export function handleLogout(): { ok: true } {
  deleteCookie(SESSION_COOKIE, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  })
  return { ok: true }
}

export interface AuthInfo {
  authenticated: boolean
  demoPassword: string | null
}

export function getAuthInfo(): AuthInfo {
  return {
    authenticated: isAuthenticated(),
    demoPassword: getDefaultDevPassword(),
  }
}
