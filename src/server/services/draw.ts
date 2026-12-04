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
import { withTransaction } from '../db'
import { toDrawSummaryDto } from '../dto'
import {
  deleteDrawByEvent,
  getDrawRecordByEvent,
  insertAssignmentRecord,
  insertDrawRecord,
  listAssignmentRecords,
} from '../repositories/draws'
import { getEventRecord } from '../repositories/events'
import { insertMessageRecord } from '../repositories/messages'
import { listParticipantRecords } from '../repositories/participants'
import { getWhatsAppProviderInfo } from '../whatsapp'

export function executeDraw(eventId: string): ExecuteDrawResult {
  const event = getEventRecord(eventId)
  if (!event) {
    throw new Error('Evento não encontrado.')
  }

  const existing = getDrawRecordByEvent(eventId)
  if (existing) {
    return {
      ok: false,
      message:
        'Este evento já possui um sorteio. Refaça o sorteio para gerar uma nova combinação.',
      issues: [],
    }
  }

  const participants = listParticipantRecords(eventId)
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
  const provider = getWhatsAppProviderInfo()

  const draw = withTransaction(() => {
    const drawRecord = insertDrawRecord({
      eventId,
      algorithmVersion: 'cycle-cover-v1',
      participantCount: participants.length,
      cycleCount: solution.cycles.length,
    })

    for (const assignment of solution.assignments) {
      const giver = byId.get(assignment.giverId)
      if (!giver) {
        throw new Error('Participante do sorteio não encontrado.')
      }

      const encryptedReceiver = encryptSecret(assignment.receiverId)
      const assignmentRecord = insertAssignmentRecord({
        drawId: drawRecord.id,
        giverId: assignment.giverId,
        receiverHash: hashSecret(assignment.receiverId),
        receiverCiphertext: encryptedReceiver.ciphertext,
        receiverIv: encryptedReceiver.iv,
        receiverTag: encryptedReceiver.tag,
      })

      insertMessageRecord({
        drawId: drawRecord.id,
        assignmentId: assignmentRecord.id,
        participantId: assignment.giverId,
        provider: provider.id,
        phoneMasked: maskPhone(giver.phone),
        publicToken: randomBytes(24).toString('base64url'),
      })
    }

    return drawRecord
  })

  return {
    ok: true,
    draw: toDrawSummaryDto(draw),
  }
}

export function revealDraw(eventId: string): DrawRevealDto {
  const draw = getDrawRecordByEvent(eventId)
  if (!draw) {
    throw new Error('Este evento ainda não possui um sorteio.')
  }

  const participants = listParticipantRecords(eventId)
  const byId = new Map(
    participants.map((participant) => [participant.id, participant]),
  )

  const assignments = listAssignmentRecords(draw.id).map((assignment) => ({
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

export function resetDraw(eventId: string): { ok: true } {
  const draw = getDrawRecordByEvent(eventId)
  if (!draw) return { ok: true }

  deleteDrawByEvent(eventId)
  return { ok: true }
}
