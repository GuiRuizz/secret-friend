import { exec, newId, nowIso, queryAll, queryOne } from '../db'

export interface EventRecord {
  id: string
  ownerUserId: string | null
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
  signupToken: string | null
  signupDeadline: string | null
  createdAt: string
  updatedAt: string
}

interface EventRow {
  id: string
  owner_user_id: string | null
  name: string
  description: string
  event_date: string | null
  suggested_gift_cents: number | null
  signup_token: string | null
  signup_deadline: string | null
  created_at: string
  updated_at: string
}

function mapEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id ?? null,
    name: row.name,
    description: row.description,
    eventDate: row.event_date,
    suggestedGiftCents:
      row.suggested_gift_cents === null
        ? null
        : Number(row.suggested_gift_cents),
    signupToken: row.signup_token ?? null,
    signupDeadline: row.signup_deadline ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listEventRecords(ownerUserId: string): Promise<Array<EventRecord>> {
  const rows = await queryAll<EventRow>(
    `SELECT * FROM events
     WHERE owner_user_id = ?
     ORDER BY COALESCE(event_date, created_at) DESC, created_at DESC`,
    [ownerUserId],
  )
  return rows.map(mapEvent)
}

export async function getEventRecord(
  id: string,
  ownerUserId?: string,
): Promise<EventRecord | null> {
  const row = ownerUserId
    ? await queryOne<EventRow>('SELECT * FROM events WHERE id = ? AND owner_user_id = ?', [id, ownerUserId])
    : await queryOne<EventRow>('SELECT * FROM events WHERE id = ?', [id])
  return row ? mapEvent(row) : null
}

export interface CreateEventInput {
  ownerUserId: string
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
     (id, owner_user_id, name, description, event_date, suggested_gift_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.ownerUserId,
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      timestamp,
      timestamp,
    ],
  )

  return (await getEventRecord(id, input.ownerUserId))!
}

export async function updateEventRecord(
  id: string,
  ownerUserId: string,
  input: Omit<CreateEventInput, 'ownerUserId'>,
): Promise<EventRecord> {
  await exec(
    `UPDATE events SET
       name = ?,
       description = ?,
       event_date = ?,
       suggested_gift_cents = ?,
       updated_at = ?
     WHERE id = ? AND owner_user_id = ?`,
    [
      input.name,
      input.description,
      input.eventDate,
      input.suggestedGiftCents,
      nowIso(),
      id,
      ownerUserId,
    ],
  )

  return (await getEventRecord(id, ownerUserId))!
}

export async function deleteEventRecord(id: string, ownerUserId: string): Promise<void> {
  await exec('DELETE FROM events WHERE id = ? AND owner_user_id = ?', [id, ownerUserId])
}

export async function getEventBySignupToken(
  token: string,
): Promise<EventRecord | null> {
  const row = await queryOne<EventRow>(
    'SELECT * FROM events WHERE signup_token = ?',
    [token],
  )
  return row ? mapEvent(row) : null
}

export async function setEventSignupToken(
  eventId: string,
  ownerUserId: string,
  token: string | null,
): Promise<EventRecord> {
  await exec(
    'UPDATE events SET signup_token = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?',
    [token, nowIso(), eventId, ownerUserId],
  )
  return (await getEventRecord(eventId, ownerUserId))!
}

export async function setEventSignupDeadline(
  eventId: string,
  ownerUserId: string,
  deadline: string | null,
): Promise<EventRecord> {
  await exec(
    'UPDATE events SET signup_deadline = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?',
    [deadline, nowIso(), eventId, ownerUserId],
  )
  return (await getEventRecord(eventId, ownerUserId))!
}
