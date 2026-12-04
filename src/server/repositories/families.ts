import { exec, newId, nowIso, queryAll, queryOne } from '../db'

export interface FamilyRecord {
  id: string
  eventId: string
  name: string
  allowSameFamily: boolean
  participantCount: number
  createdAt: string
}

interface FamilyRow {
  id: string
  event_id: string
  name: string
  allow_same_family: number
  participant_count: number
  created_at: string
}

function mapFamily(row: FamilyRow): FamilyRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    name: row.name,
    allowSameFamily: Boolean(row.allow_same_family),
    participantCount: Number(row.participant_count),
    createdAt: row.created_at,
  }
}

export async function listFamilyRecords(
  eventId: string,
): Promise<Array<FamilyRecord>> {
  const rows = await queryAll<FamilyRow>(
    `SELECT f.*,
      (SELECT COUNT(*) FROM participants p WHERE p.family_id = f.id) AS participant_count
     FROM families f
     WHERE f.event_id = ?
     ORDER BY f.name COLLATE NOCASE ASC`,
    [eventId],
  )
  return rows.map(mapFamily)
}

export async function getFamilyRecord(id: string): Promise<FamilyRecord | null> {
  const row = await queryOne<FamilyRow>(
    `SELECT f.*,
      (SELECT COUNT(*) FROM participants p WHERE p.family_id = f.id) AS participant_count
     FROM families f
     WHERE f.id = ?`,
    [id],
  )
  return row ? mapFamily(row) : null
}

export async function createFamilyRecord(input: {
  eventId: string
  name: string
  allowSameFamily: boolean
}): Promise<FamilyRecord> {
  const id = newId()
  await exec(
    `INSERT INTO families (id, event_id, name, allow_same_family, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, input.eventId, input.name, input.allowSameFamily ? 1 : 0, nowIso()],
  )
  return (await getFamilyRecord(id))!
}

export async function updateFamilyRecord(
  id: string,
  input: { name: string; allowSameFamily: boolean },
): Promise<FamilyRecord> {
  await exec(`UPDATE families SET name = ?, allow_same_family = ? WHERE id = ?`, [
    input.name,
    input.allowSameFamily ? 1 : 0,
    id,
  ])
  return (await getFamilyRecord(id))!
}

export async function deleteFamilyRecord(id: string): Promise<void> {
  await exec('DELETE FROM families WHERE id = ?', [id])
}

export interface FamilyTemplateGroup {
  eventId: string
  eventName: string
  families: Array<{ name: string; allowSameFamily: boolean }>
}

export async function listFamilyTemplateGroups(ownerUserId: string): Promise<
  Array<FamilyTemplateGroup>
> {
  const rows = await queryAll<{
    event_id: string
    event_name: string
    name: string
    allow_same_family: number
  }>(
    `SELECT f.event_id, e.name AS event_name, f.name, f.allow_same_family
     FROM families f
     JOIN events e ON e.id = f.event_id
     WHERE e.owner_user_id = ?
     ORDER BY e.created_at DESC, f.name COLLATE NOCASE ASC`,
    [ownerUserId],
  )

  const groups = new Map<string, FamilyTemplateGroup>()
  for (const row of rows) {
    const existing = groups.get(row.event_id)
    const family = {
      name: row.name,
      allowSameFamily: Boolean(row.allow_same_family),
    }
    if (existing) {
      existing.families.push(family)
    } else {
      groups.set(row.event_id, {
        eventId: row.event_id,
        eventName: row.event_name,
        families: [family],
      })
    }
  }

  return [...groups.values()]
}