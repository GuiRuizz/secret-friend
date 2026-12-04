import { normalizePhone } from '#/lib/phone'
import { assertAdmin } from '../auth'
import { withTransaction } from '../db'
import { getDrawRecordByEvent } from '../repositories/draws'
import {
  createEventRecord,
  deleteEventRecord,
  getEventRecord,
  updateEventRecord,
} from '../repositories/events'
import {
  createFamilyRecord,
  deleteFamilyRecord,
  getFamilyRecord,
  listFamilyRecords,
  listFamilyTemplateGroups,
  updateFamilyRecord,
} from '../repositories/families'
import {
  createParticipantRecord,
  deleteParticipantRecord,
  getParticipantRecord,
  listParticipantRecords,
  updateParticipantRecord,
} from '../repositories/participants'
import { toEventDto, toFamilyDto, toParticipantDto } from '../dto'
import { getEventWorkspace, listEventSummaries } from '../services/workspace'
import { createDemoEvent } from '../services/seed'

function isUniqueError(error: unknown): boolean {
  return (
    error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
  )
}

function assertEventExists(eventId: string) {
  const event = getEventRecord(eventId)
  if (!event) throw new Error('Evento não encontrado.')
  return event
}

function assertNoDraw(eventId: string) {
  const draw = getDrawRecordByEvent(eventId)
  if (draw) {
    throw new Error(
      'Este evento já possui um sorteio. Refaça o sorteio antes de alterar famílias ou participantes.',
    )
  }
}

export interface EventInput {
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
  copyFamiliesFromEventId?: string | null
}

export function handleListEvents() {
  assertAdmin()
  return listEventSummaries()
}

export function handleGetEventWorkspace(eventId: string) {
  assertAdmin()
  const workspace = getEventWorkspace(eventId)
  if (!workspace) throw new Error('Evento não encontrado.')
  return workspace
}

export function handleCreateEvent(input: EventInput) {
  assertAdmin()
  const event = withTransaction(() => {
    const created = createEventRecord({
      name: input.name.trim(),
      description: input.description.trim(),
      eventDate: input.eventDate,
      suggestedGiftCents: input.suggestedGiftCents,
    })

    const sourceEventId = input.copyFamiliesFromEventId?.trim()
    if (sourceEventId) {
      const sourceFamilies = listFamilyRecords(sourceEventId)
      for (const family of sourceFamilies) {
        createFamilyRecord({
          eventId: created.id,
          name: family.name,
          allowSameFamily: family.allowSameFamily,
        })
      }
    }

    return created
  })

  return toEventDto(event)
}

export function handleListFamilyTemplates() {
  assertAdmin()
  return listFamilyTemplateGroups()
}

export function handleUpdateEvent(eventId: string, input: EventInput) {
  assertAdmin()
  assertEventExists(eventId)
  const event = updateEventRecord(eventId, {
    name: input.name.trim(),
    description: input.description.trim(),
    eventDate: input.eventDate,
    suggestedGiftCents: input.suggestedGiftCents,
  })
  return toEventDto(event)
}

export function handleDeleteEvent(eventId: string) {
  assertAdmin()
  assertEventExists(eventId)
  deleteEventRecord(eventId)
  return { ok: true as const }
}

export interface FamilyInput {
  name: string
  allowSameFamily: boolean
}

export function handleListFamilies(eventId: string) {
  assertAdmin()
  assertEventExists(eventId)
  return listFamilyRecords(eventId).map(toFamilyDto)
}

export function handleCreateFamily(eventId: string, input: FamilyInput) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)

  try {
    const family = createFamilyRecord({
      eventId,
      name: input.name.trim(),
      allowSameFamily: input.allowSameFamily,
    })
    return toFamilyDto(family)
  } catch (error) {
    if (isUniqueError(error)) {
      throw new Error('Já existe uma família com este nome neste evento.')
    }
    throw error
  }
}

export function handleUpdateFamily(
  eventId: string,
  familyId: string,
  input: FamilyInput,
) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)

  const family = getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Família não encontrada neste evento.')
  }

  try {
    const updated = updateFamilyRecord(familyId, {
      name: input.name.trim(),
      allowSameFamily: input.allowSameFamily,
    })
    return toFamilyDto(updated)
  } catch (error) {
    if (isUniqueError(error)) {
      throw new Error('Já existe uma família com este nome neste evento.')
    }
    throw error
  }
}

export function handleDeleteFamily(eventId: string, familyId: string) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)

  const family = getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Família não encontrada neste evento.')
  }
  if (family.participantCount > 0) {
    throw new Error(
      'Esta família ainda possui participantes. Remova ou mova os participantes antes de excluí-la.',
    )
  }

  deleteFamilyRecord(familyId)
  return { ok: true as const }
}

export interface ParticipantInput {
  familyId: string
  name: string
  phone: string
}

function assertFamilyFromEvent(eventId: string, familyId: string) {
  const family = getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Selecione uma família válida deste evento.')
  }
  return family
}

export function handleListParticipants(eventId: string) {
  assertAdmin()
  assertEventExists(eventId)
  return listParticipantRecords(eventId).map(toParticipantDto)
}

export function handleCreateParticipant(
  eventId: string,
  input: ParticipantInput,
) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)
  assertFamilyFromEvent(eventId, input.familyId)

  const phone = normalizePhone(input.phone)

  const participant = createParticipantRecord({
    eventId,
    familyId: input.familyId,
    name: input.name.trim(),
    phone,
  })
  return toParticipantDto(participant)
}

export function handleUpdateParticipant(
  eventId: string,
  participantId: string,
  input: ParticipantInput,
) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)
  assertFamilyFromEvent(eventId, input.familyId)

  const participant = getParticipantRecord(participantId)
  if (!participant || participant.eventId !== eventId) {
    throw new Error('Participante não encontrado neste evento.')
  }

  const phone = normalizePhone(input.phone)

  const updated = updateParticipantRecord(participantId, {
    familyId: input.familyId,
    name: input.name.trim(),
    phone,
  })
  return toParticipantDto(updated)
}

export function handleDeleteParticipant(
  eventId: string,
  participantId: string,
) {
  assertAdmin()
  assertEventExists(eventId)
  assertNoDraw(eventId)

  const participant = getParticipantRecord(participantId)
  if (!participant || participant.eventId !== eventId) {
    throw new Error('Participante não encontrado neste evento.')
  }

  deleteParticipantRecord(participantId)
  return { ok: true as const }
}

export function handleSeedDemoEvent() {
  assertAdmin()
  return createDemoEvent()
}
