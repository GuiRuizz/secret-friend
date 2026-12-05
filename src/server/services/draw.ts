import { randomBytes } from 'node:crypto'
import {
  buildCycles,
  DrawNotPossibleError,
  drawSecretFriends,
  validateDraw,
} from '#/lib/draw/engine'
import { maskPhone } from '#/lib/phone'
import type { DrawRevealDto, ExecuteDrawResult } from '#/lib/types'
import { decryptSecret, encryptSecret, hashSecret } from '../crypto'
import { getDb, newId, nowIso, txExec } from '../db'
import { toDrawSummaryDto } from '../dto'
import {
  deleteDrawByEvent,
  getDrawRecordByEvent,
  listAssignmentRecords,
} from '../repositories/draws'
import { getEventRecord } from '../repositories/events'
import { listParticipantRecords } from '../repositories/participants'
import { getWhatsAppProviderInfo } from '../whatsapp'

export async function executeDraw(eventId: string, ownerUserId: string): Promise<ExecuteDrawResult> {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) {
    throw new Error('Evento não encontrado.')
  }

  const existing = await getDrawRecordByEvent(eventId)
  if (existing) {
    return {
      ok: false,
      message:
        'Este evento já possui um sorteio. Refaça o sorteio para gerar uma nova combinação.',
      issues: [],
    }
  }

  const participants = await listParticipantRecords(eventId)
  const drawParticipants = participants.map((participant) => ({
    id: participant.id,
    name: participant.name,
    familyId: participant.familyId,
    familyName: participant.familyName,
    allowSameFamily: participant.familyAllowSameFamily,
  }))

  const validation = validateDraw(drawParticipants)
  if (!validation.feasible) {
    return {
      ok: false,
      message:
        validation.issues[0]?.message ??
        'As regras atuais não permitem um sorteio válido.',
      issues: validation.issues,
    }
  }

  let solution
  try {
    solution = drawSecretFriends(drawParticipants)
  } catch (error) {
    if (error instanceof DrawNotPossibleError) {
      return {
        ok: false,
        message: error.issues[0]?.message ?? error.message,
        issues: error.issues,
      }
    }
    throw error
  }

  const byId = new Map(
    participants.map((participant) => [participant.id, participant]),
  )
  const provider = await getWhatsAppProviderInfo()

  const db = await getDb()
  const tx = await db.transaction('write')
  try {
    const drawId = newId()
    const createdAt = nowIso()

    await txExec(
      tx,
      `INSERT INTO draws
        (id, event_id, algorithm_version, participant_count, cycle_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [drawId, eventId, 'cycle-cover-v1', participants.length, solution.cycles.length, createdAt],
    )

    for (const assignment of solution.assignments) {
      const giver = byId.get(assignment.giverId)
      if (!giver) {
        throw new Error('Participante do sorteio não encontrado.')
      }

      const assignmentId = newId()
      const encryptedReceiver = encryptSecret(assignment.receiverId)
      await txExec(
        tx,
        `INSERT INTO assignments
          (id, draw_id, giver_id, receiver_hash, receiver_ciphertext, receiver_iv, receiver_tag)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          assignmentId,
          drawId,
          assignment.giverId,
          hashSecret(assignment.receiverId),
          encryptedReceiver.ciphertext,
          encryptedReceiver.iv,
          encryptedReceiver.tag,
        ],
      )

      const timestamp = nowIso()
      await txExec(
        tx,
        `INSERT INTO messages
          (id, draw_id, assignment_id, participant_id, public_token, status, provider, phone_masked,
           attempts, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, 0, ?, ?)`,
        [
          newId(),
          drawId,
          assignmentId,
          assignment.giverId,
          randomBytes(24).toString('base64url'),
          provider.id,
          maskPhone(giver.phone),
          timestamp,
          timestamp,
        ],
      )
    }

    await tx.commit()

    return {
      ok: true,
      draw: toDrawSummaryDto({
        id: drawId,
        eventId,
        algorithmVersion: 'cycle-cover-v1',
        participantCount: participants.length,
        cycleCount: solution.cycles.length,
        createdAt,
      }),
    }
  } catch (error) {
    await tx.rollback()
    throw error
  }
}

export async function revealDraw(eventId: string, ownerUserId: string): Promise<DrawRevealDto> {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) {
    throw new Error('Evento não encontrado.')
  }
  const draw = await getDrawRecordByEvent(eventId)
  if (!draw) {
    throw new Error('Este evento ainda não possui um sorteio.')
  }

  const participants = await listParticipantRecords(eventId)
  const byId = new Map(participants.map((participant) => [participant.id, participant]))

  const assignments = (await listAssignmentRecords(draw.id)).map((assignment) => ({
    giverId: assignment.giverId,
    receiverId: decryptSecret({
      ciphertext: assignment.receiverCiphertext,
      iv: assignment.receiverIv,
      tag: assignment.receiverTag,
    }),
  }))

  const cycles = buildCycles(
    participants.map((participant) => ({
      id: participant.id,
      name: participant.name,
      familyId: participant.familyId,
      familyName: participant.familyName,
      allowSameFamily: participant.familyAllowSameFamily,
    })),
    assignments,
  )

  return {
    drawId: draw.id,
    createdAt: draw.createdAt,
    cycles: cycles.map((cycle) => {
      const names = cycle.participantIds.map(
        (participantId) => byId.get(participantId)?.name ?? 'Participante',
      )
      return {
        index: cycle.index,
        startName: byId.get(cycle.startParticipantId)?.name ?? names[0],
        names,
      }
    }),
  }
}

export async function resetDraw(eventId: string, ownerUserId: string): Promise<{ ok: true }> {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) {
    throw new Error('Evento não encontrado.')
  }
  const draw = await getDrawRecordByEvent(eventId)
  if (!draw) return { ok: true }

  await deleteDrawByEvent(eventId)
  return { ok: true }
}

