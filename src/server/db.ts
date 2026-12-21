import { randomBytes, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@libsql/client'
import type { Client, InArgs, Transaction } from '@libsql/client'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT,
  suggested_gift_cents INTEGER,
  signup_token TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  allow_same_family INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (event_id, name)
);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS draws (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE REFERENCES events(id) ON DELETE CASCADE,
  algorithm_version TEXT NOT NULL,
  participant_count INTEGER NOT NULL,
  cycle_count INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  draw_id TEXT NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  giver_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  receiver_hash TEXT NOT NULL,
  receiver_ciphertext TEXT NOT NULL,
  receiver_iv TEXT NOT NULL,
  receiver_tag TEXT NOT NULL,
  UNIQUE (draw_id, giver_id),
  UNIQUE (draw_id, receiver_hash)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  draw_id TEXT NOT NULL REFERENCES draws(id) ON DELETE CASCADE,
  assignment_id TEXT NOT NULL UNIQUE REFERENCES assignments(id) ON DELETE CASCADE,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  public_token TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  provider TEXT NOT NULL,
  phone_masked TEXT NOT NULL,
  provider_message_id TEXT,
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT,
  last_attempt_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS message_logs (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_families_event ON families(event_id);
CREATE INDEX IF NOT EXISTS idx_participants_event ON participants(event_id);
CREATE INDEX IF NOT EXISTS idx_participants_family ON participants(family_id);
CREATE INDEX IF NOT EXISTS idx_messages_draw ON messages(draw_id);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_message_logs_message ON message_logs(message_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_participant ON wishlist_items(participant_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(provider, provider_account_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  code_verifier TEXT NOT NULL,
  redirect_to TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_accounts_user ON user_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`

let singleton: Client | null = null
let initPromise: Promise<Client> | null = null

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH
  if (configured && configured.trim()) {
    const value = configured.trim()
    if (value === ':memory:') return value
    return path.isAbsolute(value) ? value : path.join(process.cwd(), value)
  }
  return path.join(process.cwd(), 'data', 'secret-friend.db')
}

function createDbClient(): Client {
  const url = process.env.TURSO_DATABASE_URL?.trim()
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim()

  if (url) {
    return createClient({ url, authToken })
  }

  const databasePath = resolveDatabasePath()
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true })
  }

  const fileUrl =
    databasePath === ':memory:'
      ? ':memory:'
      : `file:${databasePath.replace(/\\/g, '/')}`

  return createClient({ url: fileUrl })
}

async function migrateParticipantsPhoneUnique(db: Client): Promise<void> {
  const result = await db.execute({
    sql: "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'participants'",
    args: [],
  })
  const row = result.rows[0] as { sql?: string } | undefined
  if (!row?.sql?.includes('UNIQUE (event_id, phone)')) return

  const tx = await db.transaction('write')
  try {
    await tx.execute('PRAGMA foreign_keys = OFF')
    await tx.execute(`
      CREATE TABLE participants_new (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `)
    await tx.execute(`
      INSERT INTO participants_new (id, event_id, family_id, name, phone, created_at)
        SELECT id, event_id, family_id, name, phone, created_at FROM participants
    `)
    await tx.execute('DROP TABLE participants')
    await tx.execute('ALTER TABLE participants_new RENAME TO participants')
    await tx.execute('CREATE INDEX IF NOT EXISTS idx_participants_event ON participants(event_id)')
    await tx.execute('CREATE INDEX IF NOT EXISTS idx_participants_family ON participants(family_id)')
    await tx.execute('PRAGMA foreign_keys = ON')
    await tx.commit()
  } catch (error) {
    try {
      await tx.rollback()
    } catch {
      // ignore
    }
    try {
      await db.execute('PRAGMA foreign_keys = ON')
    } catch {
      // ignore
    }
    throw error
  }
}

async function migrateMessagesPublicToken(db: Client): Promise<void> {
  const columns = await db.execute("PRAGMA table_info('messages')")
  const hasColumn = columns.rows.some(
    (column) => (column as { name?: string }).name === 'public_token',
  )
  if (!hasColumn) {
    await db.execute('ALTER TABLE messages ADD COLUMN public_token TEXT')
  }
  await db.execute(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_public_token ON messages(public_token)',
  )

  const rows = await db.execute(
    "SELECT id FROM messages WHERE public_token IS NULL OR public_token = ''",
  )
  for (const row of rows.rows) {
    const id = String((row as unknown as { id: string }).id)
    await db.execute({
      sql: 'UPDATE messages SET public_token = ? WHERE id = ?',
      args: [randomBytes(24).toString('base64url'), id],
    })
  }
}

async function migrateEventsOwner(db: Client): Promise<void> {
  const columns = await db.execute("PRAGMA table_info('events')")
  const hasOwner = columns.rows.some(
    (column) => (column as { name?: string }).name === 'owner_user_id',
  )
  if (!hasOwner) {
    await db.execute('ALTER TABLE events ADD COLUMN owner_user_id TEXT REFERENCES users(id)')
  }
  await db.execute('CREATE INDEX IF NOT EXISTS idx_events_owner ON events(owner_user_id)')
}

async function migrateEventsSignupToken(db: Client): Promise<void> {
  const columns = await db.execute("PRAGMA table_info('events')")
  const hasColumn = columns.rows.some(
    (column) => (column as { name?: string }).name === 'signup_token',
  )
  if (!hasColumn) {
    await db.execute('ALTER TABLE events ADD COLUMN signup_token TEXT')
  }
  await db.execute(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_events_signup_token ON events(signup_token)',
  )
}

async function migrateEventsSignupDeadline(db: Client): Promise<void> {
  const columns = await db.execute("PRAGMA table_info('events')")
  const hasColumn = columns.rows.some(
    (column) => (column as { name?: string }).name === 'signup_deadline',
  )
  if (!hasColumn) {
    await db.execute('ALTER TABLE events ADD COLUMN signup_deadline TEXT')
  }
}

async function initDatabase(db: Client): Promise<void> {
  await db.execute('PRAGMA foreign_keys = ON')
  await db.executeMultiple(SCHEMA)
  await migrateParticipantsPhoneUnique(db)
  await migrateMessagesPublicToken(db)
  await migrateEventsOwner(db)
  await migrateEventsSignupToken(db)
  await migrateEventsSignupDeadline(db)
}

export async function getDb(): Promise<Client> {
  if (singleton) return singleton
  if (!initPromise) {
    initPromise = (async () => {
      const client = createDbClient()
      await initDatabase(client)
      singleton = client
      return client
    })().catch((error) => {
      initPromise = null
      throw error
    })
  }
  return initPromise
}

export async function closeDb(): Promise<void> {
  if (singleton) {
    singleton.close()
    singleton = null
  }
  initPromise = null
}

export async function withTransaction<T>(
  callback: (tx: Client) => Promise<T>,
): Promise<T> {
  const db = await getDb()
  const tx = await db.transaction('write')
  try {
    const result = await callback(tx as unknown as Client)
    await tx.commit()
    return result
  } catch (error) {
    await tx.rollback()
    throw error
  }
}

export function newId(): string {
  return randomUUID()
}

export function nowIso(): string {
  return new Date().toISOString()
}

export type DbExecutor = Client
export type DbArgs = InArgs

export async function queryAll<T>(
  sql: string,
  args: InArgs = [],
  db?: Client,
): Promise<T[]> {
  const conn = db ?? (await getDb())
  const result = await conn.execute({ sql, args })
  return result.rows as unknown as T[]
}

export async function queryOne<T>(
  sql: string,
  args: InArgs = [],
  db?: Client,
): Promise<T | undefined> {
  const rows = await queryAll<T>(sql, args, db)
  return rows[0]
}

export async function exec(
  sql: string,
  args: InArgs = [],
  db?: Client,
): Promise<{ rowsAffected: number; lastInsertRowid: bigint | undefined }> {
  const conn = db ?? (await getDb())
  const result = await conn.execute({ sql, args })
  return {
    rowsAffected: Number(result.rowsAffected),
    lastInsertRowid: result.lastInsertRowid,
  }
}

export async function txQueryAll<T>(
  tx: Client | Transaction,
  sql: string,
  args: InArgs = [],
): Promise<T[]> {
  const result = await tx.execute({ sql, args })
  return result.rows as unknown as T[]
}

export async function txQueryOne<T>(
  tx: Client | Transaction,
  sql: string,
  args: InArgs = [],
): Promise<T | undefined> {
  const rows = await txQueryAll<T>(tx, sql, args)
  return rows[0]
}

export async function txExec(
  tx: Client | Transaction,
  sql: string,
  args: InArgs = [],
): Promise<{ rowsAffected: number; lastInsertRowid: bigint | undefined }> {
  const result = await tx.execute({ sql, args })
  return {
    rowsAffected: Number(result.rowsAffected),
    lastInsertRowid: result.lastInsertRowid,
  }
}

export async function resetDbForTests(pathname = ':memory:'): Promise<void> {
  await closeDb()
  process.env.DATABASE_PATH = pathname
  delete process.env.TURSO_DATABASE_URL
  delete process.env.TURSO_AUTH_TOKEN
  await getDb()
}