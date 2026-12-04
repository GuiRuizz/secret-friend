import { getDb, newId, nowIso } from '../db'

export interface ParticipantRecord {
  id: string
  eventId: string
  familyId: string
  familyName: string
  familyAllowSameFamily: boolean
  name: string
  phone: string
  createdAt: string
}

interface ParticipantRow {
  id: string
  event_id: string
  family_id: string
  family_name: string
  family_allow_same_family: number
  name: string
  phone: string
  created_at: string
}

function mapParticipant(row: ParticipantRow): ParticipantRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    familyId: row.family_id,
    familyName: row.family_name,
    familyAllowSameFamily: Boolean(row.family_allow_same_family),
    name: row.name,
    phone: row.phone,
    createdAt: row.created_at,
  }
}

export function listParticipantRecords(
  eventId: string,
): Array<ParticipantRecord> {
  const rows = getDb()
    .prepare(
      `SELECT p.*, f.name AS family_name, f.allow_same_family AS family_allow_same_family
       FROM participants p
       JOIN families f ON f.id = p.family_id
       WHERE p.event_id = ?
       ORDER BY p.name COLLATE NOCASE ASC`,
    )
    .all(eventId) as unknown as Array<ParticipantRow>

  return rows.map(mapParticipant)
}

export function getParticipantRecord(id: string): ParticipantRecord | null {
  const row = getDb()
    .prepare(
      `SELECT p.*, f.name AS family_name, f.allow_same_family AS family_allow_same_family
       FROM participants p
       JOIN families f ON f.id = p.family_id
       WHERE p.id = ?`,
    )
    .get(id) as ParticipantRow | undefined

  return row ? mapParticipant(row) : null
}

export function createParticipantRecord(input: {
  eventId: string
  familyId: string
  name: string
  phone: string
}): ParticipantRecord {
  const id = newId()
  getDb()
    .prepare(
      `INSERT INTO participants (id, event_id, family_id, name, phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(id, input.eventId, input.familyId, input.name, input.phone, nowIso())

  return getParticipantRecord(id)!
}

export function updateParticipantRecord(
  id: string,
  input: { familyId: string; name: string; phone: string },
): ParticipantRecord {
  getDb()
    .prepare(
      `UPDATE participants SET family_id = ?, name = ?, phone = ? WHERE id = ?`,
    )
    .run(input.familyId, input.name, input.phone, id)

  return getParticipantRecord(id)!
}

export function deleteParticipantRecord(id: string): void {
  getDb().prepare('DELETE FROM participants WHERE id = ?').run(id)
}

export function countParticipants(eventId: string): number {
  const row = getDb()
    .prepare('SELECT COUNT(*) AS count FROM participants WHERE event_id = ?')
    .get(eventId) as { count: number } | undefined
  return Number(row?.count ?? 0)
}
