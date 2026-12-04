import { exec, newId, nowIso, queryAll, queryOne } from '../db'

export interface DrawRecord {
  id: string
  eventId: string
  algorithmVersion: string
  participantCount: number
  cycleCount: number
  createdAt: string
}

interface DrawRow {
  id: string
  event_id: string
  algorithm_version: string
  participant_count: number
  cycle_count: number
  created_at: string
}

function mapDraw(row: DrawRow): DrawRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    algorithmVersion: row.algorithm_version,
    participantCount: Number(row.participant_count),
    cycleCount: Number(row.cycle_count),
    createdAt: row.created_at,
  }
}

export async function getDrawRecordByEvent(
  eventId: string,
): Promise<DrawRecord | null> {
  const row = await queryOne<DrawRow>('SELECT * FROM draws WHERE event_id = ?', [
    eventId,
  ])
  return row ? mapDraw(row) : null
}

export async function getDrawRecordById(id: string): Promise<DrawRecord | null> {
  const row = await queryOne<DrawRow>('SELECT * FROM draws WHERE id = ?', [id])
  return row ? mapDraw(row) : null
}

export async function insertDrawRecord(input: {
  eventId: string
  algorithmVersion: string
  participantCount: number
  cycleCount: number
}): Promise<DrawRecord> {
  const id = newId()
  const createdAt = nowIso()

  await exec(
    `INSERT INTO draws
      (id, event_id, algorithm_version, participant_count, cycle_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.eventId,
      input.algorithmVersion,
      input.participantCount,
      input.cycleCount,
      createdAt,
    ],
  )

  return {
    id,
    eventId: input.eventId,
    algorithmVersion: input.algorithmVersion,
    participantCount: input.participantCount,
    cycleCount: input.cycleCount,
    createdAt,
  }
}

export interface AssignmentRecord {
  id: string
  drawId: string
  giverId: string
  receiverHash: string
  receiverCiphertext: string
  receiverIv: string
  receiverTag: string
}

interface AssignmentRow {
  id: string
  draw_id: string
  giver_id: string
  receiver_hash: string
  receiver_ciphertext: string
  receiver_iv: string
  receiver_tag: string
}

function mapAssignment(row: AssignmentRow): AssignmentRecord {
  return {
    id: row.id,
    drawId: row.draw_id,
    giverId: row.giver_id,
    receiverHash: row.receiver_hash,
    receiverCiphertext: row.receiver_ciphertext,
    receiverIv: row.receiver_iv,
    receiverTag: row.receiver_tag,
  }
}

export async function listAssignmentRecords(
  drawId: string,
): Promise<Array<AssignmentRecord>> {
  const rows = await queryAll<AssignmentRow>(
    'SELECT * FROM assignments WHERE draw_id = ?',
    [drawId],
  )
  return rows.map(mapAssignment)
}

export async function insertAssignmentRecord(input: {
  drawId: string
  giverId: string
  receiverHash: string
  receiverCiphertext: string
  receiverIv: string
  receiverTag: string
}): Promise<AssignmentRecord> {
  const id = newId()
  await exec(
    `INSERT INTO assignments
      (id, draw_id, giver_id, receiver_hash, receiver_ciphertext, receiver_iv, receiver_tag)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.drawId,
      input.giverId,
      input.receiverHash,
      input.receiverCiphertext,
      input.receiverIv,
      input.receiverTag,
    ],
  )

  return { id, ...input }
}

export async function deleteDrawByEvent(eventId: string): Promise<void> {
  await exec('DELETE FROM draws WHERE event_id = ?', [eventId])
}