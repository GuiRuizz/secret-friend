import { normalizePhone } from '#/lib/phone'
import { getDrawRecordByEvent } from '../repositories/draws'
import { getEventBySignupToken } from '../repositories/events'
import { getFamilyRecord, listFamilyRecords } from '../repositories/families'
import { createParticipantRecord } from '../repositories/participants'
import { insertWishlistItem } from '../repositories/wishlist'

export interface PublicSignupEvent {
  eventName: string
  eventDate: string | null
  suggestedGiftCents: number | null
  families: Array<{ id: string; name: string }>
  acceptingSignups: boolean
  closedReason: 'draw' | 'deadline' | null
  signupDeadline: string | null
}

function deadlinePassed(deadline: string | null): boolean {
  return deadline !== null && Date.parse(deadline) <= Date.now()
}

export interface SignupWishlistItemInput {
  title: string
  url?: string
  notes?: string
}

export interface SubmitSignupInput {
  name: string
  phone: string
  familyId: string
  wishlist: Array<SignupWishlistItemInput>
}

function normalizeUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Link do desejo inválido. Use http:// ou https://.')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Link do desejo inválido. Use http:// ou https://.')
  }
  return parsed.toString()
}

export async function getSignupEvent(
  token: string,
): Promise<PublicSignupEvent | null> {
  const event = await getEventBySignupToken(token)
  if (!event) return null

  const draw = await getDrawRecordByEvent(event.id)
  const families = await listFamilyRecords(event.id)

  const closedReason = draw
    ? 'draw'
    : deadlinePassed(event.signupDeadline)
      ? 'deadline'
      : null

  return {
    eventName: event.name,
    eventDate: event.eventDate,
    suggestedGiftCents: event.suggestedGiftCents,
    families: families.map((family) => ({ id: family.id, name: family.name })),
    acceptingSignups: closedReason === null,
    closedReason,
    signupDeadline: event.signupDeadline,
  }
}

export async function submitSignup(
  token: string,
  input: SubmitSignupInput,
): Promise<{ ok: true; participantName: string }> {
  const event = await getEventBySignupToken(token)
  if (!event) {
    throw new Error('Link de cadastro inválido ou desativado.')
  }

  const draw = await getDrawRecordByEvent(event.id)
  if (draw) {
    throw new Error(
      'Este evento já realizou o sorteio e não aceita novas inscrições.',
    )
  }
  if (deadlinePassed(event.signupDeadline)) {
    throw new Error('O prazo de inscrição deste evento terminou.')
  }

  const name = input.name.trim()
  if (name.length < 2) {
    throw new Error('Informe seu nome (pelo menos 2 caracteres).')
  }

  const phone = normalizePhone(input.phone)

  const family = await getFamilyRecord(input.familyId)
  if (!family || family.eventId !== event.id) {
    throw new Error('Selecione uma família válida.')
  }

  const participant = await createParticipantRecord({
    eventId: event.id,
    familyId: family.id,
    name,
    phone,
  })

  const wishlist = input.wishlist.slice(0, 20)
  for (const item of wishlist) {
    const title = item.title.trim()
    if (!title) continue
    await insertWishlistItem({
      participantId: participant.id,
      title: title.slice(0, 120),
      url: normalizeUrl(item.url),
      notes: (item.notes?.trim() ?? '').slice(0, 300),
    })
  }

  return { ok: true, participantName: participant.name }
}
