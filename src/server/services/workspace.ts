import type {
  EventListItemDto,
  EventWorkspaceDto,
  MessageStatsDto,
} from '#/lib/types'
import { validateDraw } from '#/lib/draw/engine'
import {
  toDrawSummaryDto,
  toEventDto,
  toFamilyDto,
  toMessageDto,
  toParticipantDto,
} from '../dto'
import { getDrawRecordByEvent } from '../repositories/draws'
import { getEventRecord, listEventRecords } from '../repositories/events'
import { listFamilyRecords } from '../repositories/families'
import { getMessageStats, listMessageRecords } from '../repositories/messages'
import { listParticipantRecords } from '../repositories/participants'
import { getWhatsAppProviderInfo } from '../whatsapp'

export function listEventSummaries(): Array<EventListItemDto> {
  return listEventRecords().map((event) => {
    const families = listFamilyRecords(event.id)
    const participants = listParticipantRecords(event.id)
    const draw = getDrawRecordByEvent(event.id)
    const messageStats = getMessageStats(draw?.id ?? null)

    return {
      ...toEventDto(event),
      participantCount: participants.length,
      familyCount: families.length,
      restrictedFamilyCount: families.filter(
        (family) => !family.allowSameFamily,
      ).length,
      draw: draw ? toDrawSummaryDto(draw) : null,
      messageStats,
    }
  })
}

export function getEventWorkspace(eventId: string): EventWorkspaceDto | null {
  const event = getEventRecord(eventId)
  if (!event) return null

  const families = listFamilyRecords(eventId)
  const participants = listParticipantRecords(eventId)
  const draw = getDrawRecordByEvent(eventId)
  const messages = draw ? listMessageRecords(draw.id) : []
  const messageStats = getMessageStats(draw?.id ?? null)

  const validation = validateDraw(
    participants.map((participant) => ({
      id: participant.id,
      name: participant.name,
      familyId: participant.familyId,
      familyName: participant.familyName,
      allowSameFamily: participant.familyAllowSameFamily,
    })),
  )

  return {
    event: toEventDto(event),
    families: families.map(toFamilyDto),
    participants: participants.map(toParticipantDto),
    draw: draw ? toDrawSummaryDto(draw) : null,
    messages: messages.map(toMessageDto),
    messageStats,
    drawPreview: {
      feasible: validation.feasible,
      conclusive: validation.conclusive,
      issues: validation.issues,
      participantCount: validation.participantCount,
      familyCount: validation.familyCount,
      restrictedFamilyCount: validation.restrictedFamilyCount,
      blockedPairCount: validation.blockedPairCount,
      minOptions: validation.minOptions,
    },
    provider: getWhatsAppProviderInfo(),
  }
}

export function emptyMessageStats(): MessageStatsDto {
  return { total: 0, sent: 0, pending: 0, sending: 0, failed: 0 }
}
