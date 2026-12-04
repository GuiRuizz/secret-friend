import { getDb, newId, nowIso } from '../db'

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

export function listFamilyRecords(eventId: string): Array<FamilyRecord> {
  const rows = getDb()
    .prepare(
      `SELECT f.*,
        (SELECT COUNT(*) FROM participants p WHERE p.family_id = f.id) AS participant_count
       FROM families f
       WHERE f.event_id = ?
       ORDER BY f.name COLLATE NOCASE ASC`,
    )
    .all(eventId) as unknown as Array<FamilyRow>

  return rows.map(mapFamily)
}

export function getFamilyRecord(id: string): FamilyRecord | null {
  const row = getDb()
    .prepare(
      `SELECT f.*,
        (SELECT COUNT(*) FROM participants p WHERE p.family_id = f.id) AS participant_count
       FROM families f
       WHERE f.id = ?`,
    )
    .get(id) as FamilyRow | undefined
  return row ? mapFamily(row) : null
}

export function createFamilyRecord(input: {
  eventId: string
  name: string
  allowSameFamily: boolean
}): FamilyRecord {
  const id = newId()
  getDb()
    .prepare(
      `INSERT INTO families (id, event_id, name, allow_same_family, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(id, input.eventId, input.name, input.allowSameFamily ? 1 : 0, nowIso())

  return getFamilyRecord(id)!
}

export function updateFamilyRecord(
  id: string,
  input: { name: string; allowSameFamily: boolean },
): FamilyRecord {
  getDb()
    .prepare(`UPDATE families SET name = ?, allow_same_family = ? WHERE id = ?`)
    .run(input.name, input.allowSameFamily ? 1 : 0, id)

  return getFamilyRecord(id)!
}

export function deleteFamilyRecord(id: string): void {
  getDb().prepare('DELETE FROM families WHERE id = ?').run(id)
}

export interface FamilyTemplateGroup {
  eventId: string
  eventName: string
  families: Array<{ name: string; allowSameFamily: boolean }>
}

export function listFamilyTemplateGroups(): Array<FamilyTemplateGroup> {
  const rows = getDb()
    .prepare(
      `SELECT f.event_id, e.name AS event_name, f.name, f.allow_same_family
       FROM families f
       JOIN events e ON e.id = f.event_id
       ORDER BY e.created_at DESC, f.name COLLATE NOCASE ASC`,
    )
    .all() as Array<{
    event_id: string
    event_name: string
    name: string
    allow_same_family: number
  }>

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
