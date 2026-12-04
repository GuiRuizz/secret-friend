import { exec, newId, nowIso, queryAll, queryOne } from '../db'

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

export async function listParticipantRecords(
  eventId: string,
): Promise<Array<ParticipantRecord>> {
  const rows = await queryAll<ParticipantRow>(
    `SELECT p.*, f.name AS family_name, f.allow_same_family AS family_allow_same_family
     FROM participants p
     JOIN families f ON f.id = p.family_id
     WHERE p.event_id = ?
     ORDER BY p.name COLLATE NOCASE ASC`,
    [eventId],
  )
  return rows.map(mapParticipant)
}

export async function getParticipantRecord(
  id: string,
): Promise<ParticipantRecord | null> {
  const row = await queryOne<ParticipantRow>(
    `SELECT p.*, f.name AS family_name, f.allow_same_family AS family_allow_same_family
     FROM participants p
     JOIN families f ON f.id = p.family_id
     WHERE p.id = ?`,
    [id],
  )
  return row ? mapParticipant(row) : null
}

export async function createParticipantRecord(input: {
  eventId: string
  familyId: string
  name: string
  phone: string
}): Promise<ParticipantRecord> {
  const id = newId()
  await exec(
    `INSERT INTO participants (id, event_id, family_id, name, phone, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.eventId, input.familyId, input.name, input.phone, nowIso()],
  )
  return (await getParticipantRecord(id))!
}

export async function updateParticipantRecord(
  id: string,
  input: { familyId: string; name: string; phone: string },
): Promise<ParticipantRecord> {
  await exec(`UPDATE participants SET family_id = ?, name = ?, phone = ? WHERE id = ?`, [
    input.familyId,
    input.name,
    input.phone,
    id,
  ])
  return (await getParticipantRecord(id))!
}

export async function deleteParticipantRecord(id: string): Promise<void> {
  await exec('DELETE FROM participants WHERE id = ?', [id])
}

export async function countParticipants(eventId: string): Promise<number> {
  const row = await queryOne<{ count: number }>(
    'SELECT COUNT(*) AS count FROM participants WHERE event_id = ?',
    [eventId],
  )
  return Number(row?.count ?? 0)
}