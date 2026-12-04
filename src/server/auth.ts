import { randomBytes } from 'node:crypto'
import {
  deleteCookie,
  getCookie,
  getRequest,
  setCookie,
} from '@tanstack/react-start/server'
import { signValue } from './crypto'
import { exec, newId, nowIso, queryOne } from './db'

const SESSION_COOKIE = 'sf_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000

export interface AuthUser {
  id: string
  email: string
  name: string
  avatarUrl: string | null
}

export interface AuthInfo {
  authenticated: boolean
  user: AuthUser | null
  googleEnabled: boolean
}

function hashToken(token: string): string {
  return signValue(token)
}

function sessionExpiryIso(): string {
  return new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString()
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await exec(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [newId(), userId, hashToken(token), sessionExpiryIso(), nowIso()],
  )
  return token
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = getCookie(SESSION_COOKIE)
  if (!token) return null

  const row = await queryOne<{
    user_id: string
    email: string
    name: string
    avatar_url: string | null
    expires_at: string
  }>(
    `SELECT s.user_id, s.expires_at, u.email, u.name, u.avatar_url
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
     LIMIT 1`,
    [hashToken(token)],
  )

  if (!row) return null
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await exec('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
    return null
  }

  return {
    id: row.user_id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
  }
}

export async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Sessão expirada. Entre novamente para continuar.')
  }
  return user
}

// Backward-compatible name used across handlers
export async function assertAdmin(): Promise<AuthUser> {
  return requireUser()
}

export async function getAuthInfo(): Promise<AuthInfo> {
  const user = await getCurrentUser()
  return {
    authenticated: !!user,
    user,
    googleEnabled: isGoogleAuthConfigured(),
  }
}

export async function handleLogout(): Promise<{ ok: true }> {
  const token = getCookie(SESSION_COOKIE)
  if (token) {
    await exec('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
  }
  deleteCookie(SESSION_COOKIE, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  })
  return { ok: true }
}

export function setSessionCookie(token: string): void {
  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export function getAppUrl(): string {
  const configured = process.env.APP_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')

  const req = getRequest()
  const url = new URL(req.url)
  return url.origin
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
}

export async function createOAuthState(redirectTo?: string | null): Promise<{ state: string; codeVerifier: string }> {
  const state = randomBytes(24).toString('base64url')
  const codeVerifier = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS).toISOString()
  await exec(
    `INSERT INTO oauth_states (state, code_verifier, redirect_to, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [state, codeVerifier, redirectTo ?? null, expiresAt, nowIso()],
  )
  return { state, codeVerifier }
}

export async function consumeOAuthState(state: string): Promise<{ codeVerifier: string; redirectTo: string | null } | null> {
  const row = await queryOne<{ code_verifier: string; redirect_to: string | null; expires_at: string }>(
    'SELECT code_verifier, redirect_to, expires_at FROM oauth_states WHERE state = ?',
    [state],
  )
  if (!row) return null
  await exec('DELETE FROM oauth_states WHERE state = ?', [state])
  if (new Date(row.expires_at).getTime() <= Date.now()) return null
  return { codeVerifier: row.code_verifier, redirectTo: row.redirect_to }
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  return Buffer.from(buffer).toString('base64url')
}

export async function createPkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return base64UrlEncode(digest)
}

export interface GoogleProfile {
  sub: string
  email: string
  email_verified?: boolean
  name?: string
  picture?: string
}

export async function findOrCreateGoogleUser(profile: GoogleProfile): Promise<AuthUser> {
  if (!profile.email || profile.email_verified === false) {
    throw new Error('O Google não confirmou o e-mail desta conta.')
  }

  const existingAccount = await queryOne<{ user_id: string }>(
    'SELECT user_id FROM user_accounts WHERE provider = ? AND provider_account_id = ?',
    ['google', profile.sub],
  )

  let userId = existingAccount?.user_id ?? null

  if (!userId) {
    const byEmail = await queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [profile.email.toLowerCase()])
    if (byEmail) {
      userId = byEmail.id
    } else {
      userId = newId()
      await exec(
        `INSERT INTO users (id, email, name, avatar_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, profile.email.toLowerCase(), profile.name?.trim() || profile.email, profile.picture ?? null, nowIso(), nowIso()],
      )
    }

    await exec(
      `INSERT OR IGNORE INTO user_accounts (id, user_id, provider, provider_account_id, email, created_at)
       VALUES (?, ?, 'google', ?, ?, ?)`,
      [newId(), userId, profile.sub, profile.email.toLowerCase(), nowIso()],
    )
  } else {
    await exec('UPDATE users SET name = ?, avatar_url = ?, updated_at = ? WHERE id = ?', [
      profile.name?.trim() || profile.email,
      profile.picture ?? null,
      nowIso(),
      userId,
    ])
  }

  // Claim orphan events (pre-multiuser data) for the first logged in user
  const orphan = await queryOne<{ count: number }>('SELECT COUNT(*) as count FROM events WHERE owner_user_id IS NULL')
  if (Number(orphan?.count ?? 0) > 0) {
    // assign only if this is the first/only user scenario; safe default: assign to this user
    await exec('UPDATE events SET owner_user_id = ? WHERE owner_user_id IS NULL', [userId])
  }

  const user = await queryOne<{ id: string; email: string; name: string; avatar_url: string | null }>(
    'SELECT id, email, name, avatar_url FROM users WHERE id = ?',
    [userId],
  )
  if (!user) throw new Error('Falha ao criar usuário.')

  return { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatar_url }
}

export async function cleanupAuthArtifacts(): Promise<void> {
  await exec('DELETE FROM sessions WHERE expires_at <= ?', [nowIso()])
  await exec('DELETE FROM oauth_states WHERE expires_at <= ?', [nowIso()])
}

