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

export async function listEventSummaries(ownerUserId: string): Promise<Array<EventListItemDto>> {
  const events = await listEventRecords(ownerUserId)
  const items: Array<EventListItemDto> = []
  for (const event of events) {
    const families = await listFamilyRecords(event.id)
    const participants = await listParticipantRecords(event.id)
    const draw = await getDrawRecordByEvent(event.id)
    const messageStats = await getMessageStats(draw?.id ?? null)

    items.push({
      ...toEventDto(event),
      participantCount: participants.length,
      familyCount: families.length,
      restrictedFamilyCount: families.filter((family) => !family.allowSameFamily)
        .length,
      draw: draw ? toDrawSummaryDto(draw) : null,
      messageStats,
    })
  }
  return items
}

export async function getEventWorkspace(
  eventId: string,
  ownerUserId: string,
): Promise<EventWorkspaceDto | null> {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) return null

  const families = await listFamilyRecords(eventId)
  const participants = await listParticipantRecords(eventId)
  const draw = await getDrawRecordByEvent(event.id)
  const messages = draw ? await listMessageRecords(draw.id) : []
  const messageStats = await getMessageStats(draw?.id ?? null)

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
    provider: await getWhatsAppProviderInfo(),
  }
}

export function emptyMessageStats(): MessageStatsDto {
  return { total: 0, sent: 0, pending: 0, sending: 0, failed: 0 }
}

