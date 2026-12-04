import { getDb, newId, nowIso } from '../db'

export interface EventRecord {
  id: string
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
  createdAt: string
  updatedAt: string
}

interface EventRow {
  id: string
  name: string
  description: string
  event_date: string | null
  suggested_gift_cents: number | null
  created_at: string
  updated_at: string
}

function mapEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    eventDate: row.event_date,
    suggestedGiftCents:
      row.suggested_gift_cents === null
        ? null
        : Number(row.suggested_gift_cents),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function listEventRecords(): Array<EventRecord> {
  const rows = getDb()
    .prepare(
      `SELECT * FROM events
       ORDER BY COALESCE(event_date, created_at) DESC, created_at DESC`,
    )
    .all() as unknown as Array<EventRow>

  return rows.map(mapEvent)
}

export function getEventRecord(id: string): EventRecord | null {
  const row = getDb().prepare('SELECT * FROM events WHERE id = ?').get(id) as
    EventRow | undefined
  return row ? mapEvent(row) : null
}

export interface CreateEventInput {
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
}

export function createEventRecord(input: CreateEventInput): EventRecord {
  const timestamp = nowIso()
  const id = newId()

  getDb()
    .prepare(
      `INSERT INTO events
       (id, name, description, event_date, suggested_gift_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      timestamp,
      timestamp,
    )

  return getEventRecord(id)!
}

export function updateEventRecord(
  id: string,
  input: CreateEventInput,
): EventRecord {
  getDb()
    .prepare(
      `UPDATE events SET
         name = ?,
         description = ?,
         event_date = ?,
         suggested_gift_cents = ?,
         updated_at = ?
       WHERE id = ?`,
    )
    .run(
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      nowIso(),
      id,
    )

  return getEventRecord(id)!
}

export function deleteEventRecord(id: string): void {
  getDb().prepare('DELETE FROM events WHERE id = ?').run(id)
}
