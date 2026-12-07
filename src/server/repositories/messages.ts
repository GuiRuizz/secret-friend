import { exec, newId, nowIso, queryAll, queryOne } from '../db'
import type { MessageStatus, MessageStatsDto } from '#/lib/types'

export interface MessageRecord {
  id: string
  drawId: string
  assignmentId: string
  participantId: string
  participantName: string
  publicToken: string | null
  status: MessageStatus
  provider: string
  phoneMasked: string
  providerMessageId: string | null
  error: string | null
  attempts: number
  sentAt: string | null
  lastAttemptAt: string | null
  createdAt: string
  updatedAt: string
}

interface MessageRow {
  id: string
  draw_id: string
  assignment_id: string
  participant_id: string
  participant_name: string
  public_token: string | null
  status: MessageStatus
  provider: string
  phone_masked: string
  provider_message_id: string | null
  error: string | null
  attempts: number
  sent_at: string | null
  last_attempt_at: string | null
  created_at: string
  updated_at: string
}

function mapMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    drawId: row.draw_id,
    assignmentId: row.assignment_id,
    participantId: row.participant_id,
    participantName: row.participant_name,
    publicToken: row.public_token,
    status: row.status,
    provider: row.provider,
    phoneMasked: row.phone_masked,
    providerMessageId: row.provider_message_id,
    error: row.error,
    attempts: Number(row.attempts),
    sentAt: row.sent_at,
    lastAttemptAt: row.last_attempt_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const SELECT_MESSAGE = `
  SELECT m.*, p.name AS participant_name
  FROM messages m
  JOIN participants p ON p.id = m.participant_id
`

export async function listMessageRecords(
  drawId: string,
): Promise<Array<MessageRecord>> {
  const rows = await queryAll<MessageRow>(
    `${SELECT_MESSAGE} WHERE m.draw_id = ? ORDER BY p.name COLLATE NOCASE ASC`,
    [drawId],
  )
  return rows.map(mapMessage)
}

export async function getMessageRecord(
  id: string,
): Promise<MessageRecord | null> {
  const row = await queryOne<MessageRow>(`${SELECT_MESSAGE} WHERE m.id = ?`, [id])
  return row ? mapMessage(row) : null
}

export interface MessageContext extends MessageRecord {
  eventId: string
  phone: string
  receiverCiphertext: string
  receiverIv: string
  receiverTag: string
}

export async function getMessageContext(
  id: string,
): Promise<MessageContext | null> {
  const row = await queryOne<
    MessageRow & {
      phone: string
      event_id: string
      receiver_ciphertext: string
      receiver_iv: string
      receiver_tag: string
    }
  >(
    `SELECT m.*, p.name AS participant_name, p.phone,
            d.event_id,
            a.receiver_ciphertext, a.receiver_iv, a.receiver_tag
     FROM messages m
     JOIN assignments a ON a.id = m.assignment_id
     JOIN draws d ON d.id = m.draw_id
     JOIN participants p ON p.id = m.participant_id
     WHERE m.id = ?`,
    [id],
  )

  if (!row) return null

  return {
    ...mapMessage(row),
    eventId: row.event_id,
    phone: row.phone,
    receiverCiphertext: row.receiver_ciphertext,
    receiverIv: row.receiver_iv,
    receiverTag: row.receiver_tag,
  }
}

export interface PublicMessageContext {
  giverId: string
  giverName: string
  eventName: string
  suggestedGiftCents: number | null
  receiverCiphertext: string
  receiverIv: string
  receiverTag: string
}

export async function getMessageByPublicToken(
  token: string,
): Promise<PublicMessageContext | null> {
  const row = await queryOne<{
    giver_id: string
    giver_name: string
    event_name: string
    suggested_gift_cents: number | null
    receiver_ciphertext: string
    receiver_iv: string
    receiver_tag: string
  }>(
    `SELECT p.id AS giver_id, p.name AS giver_name, e.name AS event_name,
            e.suggested_gift_cents,
            a.receiver_ciphertext, a.receiver_iv, a.receiver_tag
     FROM messages m
     JOIN assignments a ON a.id = m.assignment_id
     JOIN draws d ON d.id = m.draw_id
     JOIN events e ON e.id = d.event_id
     JOIN participants p ON p.id = m.participant_id
     WHERE m.public_token = ?`,
    [token],
  )

  if (!row) return null

  return {
    giverId: row.giver_id,
    giverName: row.giver_name,
    eventName: row.event_name,
    suggestedGiftCents:
      row.suggested_gift_cents === null ? null : Number(row.suggested_gift_cents),
    receiverCiphertext: row.receiver_ciphertext,
    receiverIv: row.receiver_iv,
    receiverTag: row.receiver_tag,
  }
}

export async function insertMessageRecord(input: {
  drawId: string
  assignmentId: string
  participantId: string
  provider: string
  phoneMasked: string
  publicToken: string
}): Promise<MessageRecord> {
  const id = newId()
  const timestamp = nowIso()

  await exec(
    `INSERT INTO messages
      (id, draw_id, assignment_id, participant_id, public_token, status, provider, phone_masked,
       attempts, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, 0, ?, ?)`,
    [
      id,
      input.drawId,
      input.assignmentId,
      input.participantId,
      input.publicToken,
      input.provider,
      input.phoneMasked,
      timestamp,
      timestamp,
    ],
  )

  return (await getMessageRecord(id))!
}

export async function claimMessageForSending(
  id: string,
  staleBefore: string,
): Promise<MessageRecord | null> {
  const timestamp = nowIso()
  const result = await exec(
    `UPDATE messages SET
       status = 'sending',
       attempts = attempts + 1,
       last_attempt_at = ?,
       updated_at = ?,
       error = NULL
     WHERE id = ?
       AND (
         status IN ('pending', 'failed')
         OR (status = 'sending' AND (last_attempt_at IS NULL OR last_attempt_at < ?))
       )`,
    [timestamp, timestamp, id, staleBefore],
  )

  if (result.rowsAffected === 0) return null
  return getMessageRecord(id)
}

export async function markMessageSent(
  id: string,
  providerMessageId: string | null,
): Promise<MessageRecord> {
  const timestamp = nowIso()
  await exec(
    `UPDATE messages SET
       status = 'sent',
       provider_message_id = ?,
       error = NULL,
       sent_at = ?,
       updated_at = ?
     WHERE id = ?`,
    [providerMessageId, timestamp, timestamp, id],
  )
  return (await getMessageRecord(id))!
}

export async function markMessageFailed(
  id: string,
  error: string,
): Promise<MessageRecord> {
  await exec(`UPDATE messages SET status = 'failed', error = ?, updated_at = ? WHERE id = ?`, [
    error,
    nowIso(),
    id,
  ])
  return (await getMessageRecord(id))!
}

export async function insertMessageLog(input: {
  messageId: string
  status: string
  detail?: string | null
}): Promise<void> {
  await exec(
    `INSERT INTO message_logs (id, message_id, status, detail, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [newId(), input.messageId, input.status, input.detail ?? null, nowIso()],
  )
}

export async function getMessageStats(
  drawId: string | null,
): Promise<MessageStatsDto> {
  if (!drawId) {
    return { total: 0, sent: 0, pending: 0, sending: 0, failed: 0 }
  }

  const rows = await queryAll<{ status: MessageStatus; count: number }>(
    `SELECT status, COUNT(*) AS count
     FROM messages
     WHERE draw_id = ?
     GROUP BY status`,
    [drawId],
  )

  const stats: MessageStatsDto = {
    total: 0,
    sent: 0,
    pending: 0,
    sending: 0,
    failed: 0,
  }

  for (const row of rows) {
    const count = Number(row.count)
    stats[row.status] = count
    stats.total += count
  }

  return stats
}

export async function hasBlockingMessages(drawId: string): Promise<boolean> {
  const row = await queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM messages
     WHERE draw_id = ? AND status IN ('sent', 'sending')`,
    [drawId],
  )
  return Number(row?.count ?? 0) > 0
}

export interface MessageLogRecord {
  id: string
  messageId: string
  participantName: string
  status: MessageStatus | 'attempt'
  detail: string | null
  createdAt: string
}

export async function listMessageLogs(
  eventId: string,
  limit = 200,
): Promise<Array<MessageLogRecord>> {
  const rows = await queryAll<{
    id: string
    message_id: string
    participant_name: string
    status: MessageStatus | 'attempt'
    detail: string | null
    created_at: string
  }>(
    `SELECT l.id, l.message_id, p.name AS participant_name, l.status, l.detail, l.created_at
     FROM message_logs l
     JOIN messages m ON m.id = l.message_id
     JOIN draws d ON d.id = m.draw_id
     JOIN participants p ON p.id = m.participant_id
     WHERE d.event_id = ?
     ORDER BY l.created_at DESC
     LIMIT ?`,
    [eventId, limit],
  )

  return rows.map((row) => ({
    id: row.id,
    messageId: row.message_id,
    participantName: row.participant_name,
    status: row.status,
    detail: row.detail,
    createdAt: row.created_at,
  }))
}