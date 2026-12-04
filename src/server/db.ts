import { randomBytes, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT,
  suggested_gift_cents INTEGER,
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

CREATE INDEX IF NOT EXISTS idx_families_event ON families(event_id);
CREATE INDEX IF NOT EXISTS idx_participants_event ON participants(event_id);
CREATE INDEX IF NOT EXISTS idx_participants_family ON participants(family_id);
CREATE INDEX IF NOT EXISTS idx_messages_draw ON messages(draw_id);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_message_logs_message ON message_logs(message_id);
`

let singleton: DatabaseSync | null = null

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH
  if (configured && configured.trim()) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured)
  }
  return path.join(process.cwd(), 'data', 'secret-friend.db')
}

function migrateParticipantsPhoneUnique(database: DatabaseSync): void {
  const row = database
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'participants'",
    )
    .get() as { sql: string } | undefined

  if (!row || !row.sql.includes('UNIQUE (event_id, phone)')) return

  database.exec('PRAGMA foreign_keys = OFF;')
  try {
    database.exec(`
      BEGIN;
      CREATE TABLE participants_new (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO participants_new (id, event_id, family_id, name, phone, created_at)
        SELECT id, event_id, family_id, name, phone, created_at FROM participants;
      DROP TABLE participants;
      ALTER TABLE participants_new RENAME TO participants;
      CREATE INDEX IF NOT EXISTS idx_participants_event ON participants(event_id);
      CREATE INDEX IF NOT EXISTS idx_participants_family ON participants(family_id);
      COMMIT;
    `)
  } catch (error) {
    try {
      database.exec('ROLLBACK;')
    } catch {
      // ignore
    }
    throw error
  } finally {
    database.exec('PRAGMA foreign_keys = ON;')
  }
}

function migrateMessagesPublicToken(database: DatabaseSync): void {
  const columns = database.prepare("PRAGMA table_info('messages')").all() as Array<{
    name: string
  }>
  const hasColumn = columns.some((column) => column.name === 'public_token')
  if (!hasColumn) {
    database.exec('ALTER TABLE messages ADD COLUMN public_token TEXT;')
  }
  database.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_public_token ON messages(public_token);',
  )

  const rows = database
    .prepare("SELECT id FROM messages WHERE public_token IS NULL OR public_token = ''")
    .all() as Array<{ id: string }>
  if (rows.length === 0) return

  const update = database.prepare('UPDATE messages SET public_token = ? WHERE id = ?')
  for (const row of rows) {
    update.run(randomBytes(24).toString('base64url'), row.id)
  }
}

export function createDatabase(databasePath: string): DatabaseSync {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true })
  }

  const database = new DatabaseSync(databasePath)
  database.exec('PRAGMA foreign_keys = ON;')
  if (databasePath !== ':memory:') {
    database.exec('PRAGMA journal_mode = WAL;')
  }
  database.exec(SCHEMA)
  migrateParticipantsPhoneUnique(database)
  migrateMessagesPublicToken(database)
  return database
}

export function getDb(): DatabaseSync {
  if (!singleton) {
    singleton = createDatabase(resolveDatabasePath())
  }
  return singleton
}

export function resetDbForTests(databasePath = ':memory:'): DatabaseSync {
  if (singleton) {
    singleton.close()
  }
  singleton = createDatabase(databasePath)
  return singleton
}

export function closeDb(): void {
  if (singleton) {
    singleton.close()
    singleton = null
  }
}

export function withTransaction<T>(callback: () => T): T {
  const db = getDb()
  db.exec('BEGIN IMMEDIATE;')
  try {
    const result = callback()
    db.exec('COMMIT;')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK;')
    } catch {
      // A transação já pode ter sido encerrada pelo SQLite.
    }
    throw error
  }
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function newId(): string {
  return randomUUID()
}

export interface CountRow {
  count: number
}

export function getCount(
  sql: string,
  ...params: Array<string | number>
): number {
  const row = getDb()
    .prepare(sql)
    .get(...params) as { count: number } | undefined
  return Number(row?.count ?? 0)
}
