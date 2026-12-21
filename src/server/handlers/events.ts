import { randomBytes } from 'node:crypto'
import { normalizePhone } from '#/lib/phone'
import { requireUser } from '../auth'
import { getDrawRecordByEvent } from '../repositories/draws'
import {
  createEventRecord,
  deleteEventRecord,
  getEventRecord,
  setEventSignupDeadline,
  setEventSignupToken,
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
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
}

async function assertOwnedEvent(eventId: string, ownerUserId: string) {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) throw new Error('Evento não encontrado.')
  return event
}

async function assertNoDraw(eventId: string) {
  const draw = await getDrawRecordByEvent(eventId)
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
  copyParticipants?: boolean
}

export async function handleListEvents() {
  const user = await requireUser()
  return listEventSummaries(user.id)
}

export async function handleGetEventWorkspace(eventId: string) {
  const user = await requireUser()
  const workspace = await getEventWorkspace(eventId, user.id)
  if (!workspace) throw new Error('Evento não encontrado.')
  return workspace
}

export async function handleCreateEvent(input: EventInput) {
  const user = await requireUser()
  const created = await createEventRecord({
    ownerUserId: user.id,
    name: input.name.trim(),
    description: input.description.trim(),
    eventDate: input.eventDate,
    suggestedGiftCents: input.suggestedGiftCents,
  })

  const sourceEventId = input.copyFamiliesFromEventId?.trim()
  if (sourceEventId) {
    const source = await getEventRecord(sourceEventId, user.id)
    if (source) {
      const sourceFamilies = await listFamilyRecords(source.id)
      const familyIdBySourceId = new Map<string, string>()

      for (const family of sourceFamilies) {
        const createdFamily = await createFamilyRecord({
          eventId: created.id,
          name: family.name,
          allowSameFamily: family.allowSameFamily,
        })
        familyIdBySourceId.set(family.id, createdFamily.id)
      }

      if (input.copyParticipants) {
        const sourceParticipants = await listParticipantRecords(source.id)
        for (const participant of sourceParticipants) {
          const newFamilyId = familyIdBySourceId.get(participant.familyId)
          if (!newFamilyId) continue
          await createParticipantRecord({
            eventId: created.id,
            familyId: newFamilyId,
            name: participant.name,
            phone: participant.phone,
          })
        }
      }
    }
  }

  return toEventDto(created)
}

export async function handleListFamilyTemplates() {
  const user = await requireUser()
  return listFamilyTemplateGroups(user.id)
}

export async function handleUpdateEvent(eventId: string, input: EventInput) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  const event = await updateEventRecord(eventId, user.id, {
    name: input.name.trim(),
    description: input.description.trim(),
    eventDate: input.eventDate,
    suggestedGiftCents: input.suggestedGiftCents,
  })
  return toEventDto(event)
}

export async function handleDeleteEvent(eventId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await deleteEventRecord(eventId, user.id)
  return { ok: true as const }
}

export interface FamilyInput {
  name: string
  allowSameFamily: boolean
}

export async function handleListFamilies(eventId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  return (await listFamilyRecords(eventId)).map(toFamilyDto)
}

export async function handleCreateFamily(eventId: string, input: FamilyInput) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)

  try {
    const family = await createFamilyRecord({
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

export async function handleUpdateFamily(
  eventId: string,
  familyId: string,
  input: FamilyInput,
) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)

  const family = await getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Família não encontrada neste evento.')
  }

  try {
    const updated = await updateFamilyRecord(familyId, {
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

export async function handleDeleteFamily(eventId: string, familyId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)

  const family = await getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Família não encontrada neste evento.')
  }
  if (family.participantCount > 0) {
    throw new Error(
      'Esta família ainda possui participantes. Remova ou mova os participantes antes de excluí-la.',
    )
  }

  await deleteFamilyRecord(familyId)
  return { ok: true as const }
}

export interface ParticipantInput {
  familyId: string
  name: string
  phone: string
}

async function assertFamilyFromEvent(eventId: string, familyId: string) {
  const family = await getFamilyRecord(familyId)
  if (!family || family.eventId !== eventId) {
    throw new Error('Selecione uma família válida deste evento.')
  }
  return family
}

export async function handleListParticipants(eventId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  return (await listParticipantRecords(eventId)).map(toParticipantDto)
}

export async function handleCreateParticipant(
  eventId: string,
  input: ParticipantInput,
) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)
  await assertFamilyFromEvent(eventId, input.familyId)

  const phone = normalizePhone(input.phone)
  const participant = await createParticipantRecord({
    eventId,
    familyId: input.familyId,
    name: input.name.trim(),
    phone,
  })
  return toParticipantDto(participant)
}

export async function handleUpdateParticipant(
  eventId: string,
  participantId: string,
  input: ParticipantInput,
) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)
  await assertFamilyFromEvent(eventId, input.familyId)

  const participant = await getParticipantRecord(participantId)
  if (!participant || participant.eventId !== eventId) {
    throw new Error('Participante não encontrado neste evento.')
  }

  const phone = normalizePhone(input.phone)
  const updated = await updateParticipantRecord(participantId, {
    familyId: input.familyId,
    name: input.name.trim(),
    phone,
  })
  return toParticipantDto(updated)
}

export async function handleDeleteParticipant(
  eventId: string,
  participantId: string,
) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await assertNoDraw(eventId)

  const participant = await getParticipantRecord(participantId)
  if (!participant || participant.eventId !== eventId) {
    throw new Error('Participante não encontrado neste evento.')
  }

  await deleteParticipantRecord(participantId)
  return { ok: true as const }
}

export async function handleSeedDemoEvent() {
  const user = await requireUser()
  return createDemoEvent(user.id)
}

export async function handleEnableSignupLink(eventId: string) {
  const user = await requireUser()
  const event = await assertOwnedEvent(eventId, user.id)
  if (event.signupToken) return toEventDto(event)
  const token = randomBytes(24).toString('base64url')
  const updated = await setEventSignupToken(eventId, user.id, token)
  return toEventDto(updated)
}

export async function handleRegenerateSignupLink(eventId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  const token = randomBytes(24).toString('base64url')
  const updated = await setEventSignupToken(eventId, user.id, token)
  return toEventDto(updated)
}

export async function handleDisableSignupLink(eventId: string) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  await setEventSignupDeadline(eventId, user.id, null)
  const updated = await setEventSignupToken(eventId, user.id, null)
  return toEventDto(updated)
}

export async function handleSetSignupDeadline(
  eventId: string,
  deadline: string | null,
) {
  const user = await requireUser()
  await assertOwnedEvent(eventId, user.id)
  if (deadline && Date.parse(deadline) <= Date.now()) {
    throw new Error('O prazo precisa ser uma data e hora no futuro.')
  }
  const updated = await setEventSignupDeadline(eventId, user.id, deadline)
  return toEventDto(updated)
}
