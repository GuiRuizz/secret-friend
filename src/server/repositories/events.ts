import { exec, newId, nowIso, queryAll, queryOne } from '../db'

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

export async function listEventRecords(): Promise<Array<EventRecord>> {
  const rows = await queryAll<EventRow>(
    `SELECT * FROM events
     ORDER BY COALESCE(event_date, created_at) DESC, created_at DESC`,
  )
  return rows.map(mapEvent)
}

export async function getEventRecord(id: string): Promise<EventRecord | null> {
  const row = await queryOne<EventRow>('SELECT * FROM events WHERE id = ?', [id])
  return row ? mapEvent(row) : null
}

export interface CreateEventInput {
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
}

export async function createEventRecord(
  input: CreateEventInput,
): Promise<EventRecord> {
  const timestamp = nowIso()
  const id = newId()

  await exec(
    `INSERT INTO events
     (id, name, description, event_date, suggested_gift_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      timestamp,
      timestamp,
    ],
  )

  return (await getEventRecord(id))!
}

export async function updateEventRecord(
  id: string,
  input: CreateEventInput,
): Promise<EventRecord> {
  await exec(
    `UPDATE events SET
       name = ?,
       description = ?,
       event_date = ?,
       suggested_gift_cents = ?,
       updated_at = ?
     WHERE id = ?`,
    [
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      nowIso(),
      id,
    ],
  )

  return (await getEventRecord(id))!
}

export async function deleteEventRecord(id: string): Promise<void> {
  await exec('DELETE FROM events WHERE id = ?', [id])
}