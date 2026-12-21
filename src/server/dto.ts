import { maskPhone } from '#/lib/phone'
import type {
  DrawSummaryDto,
  EventDto,
  FamilyDto,
  MessageDto,
  ParticipantDto,
  WishlistItemDto,
} from '#/lib/types'
import type { DrawRecord } from './repositories/draws'
import type { EventRecord } from './repositories/events'
import type { FamilyRecord } from './repositories/families'
import type { MessageRecord } from './repositories/messages'
import type { ParticipantRecord } from './repositories/participants'
import type { WishlistItemRecord } from './repositories/wishlist'

export function toEventDto(record: EventRecord): EventDto {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    eventDate: record.eventDate,
    suggestedGiftCents: record.suggestedGiftCents,
    signupToken: record.signupToken,
    signupDeadline: record.signupDeadline,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

export function toFamilyDto(record: FamilyRecord): FamilyDto {
  return {
    id: record.id,
    eventId: record.eventId,
    name: record.name,
    allowSameFamily: record.allowSameFamily,
    participantCount: record.participantCount,
    createdAt: record.createdAt,
  }
}

export function toParticipantDto(record: ParticipantRecord): ParticipantDto {
  return {
    id: record.id,
    eventId: record.eventId,
    familyId: record.familyId,
    familyName: record.familyName,
    name: record.name,
    phone: record.phone,
    phoneMasked: maskPhone(record.phone),
    createdAt: record.createdAt,
  }
}

export function toDrawSummaryDto(record: DrawRecord): DrawSummaryDto {
  return {
    id: record.id,
    eventId: record.eventId,
    createdAt: record.createdAt,
    participantCount: record.participantCount,
    cycleCount: record.cycleCount,
    algorithmVersion: record.algorithmVersion,
  }
}

export function toWishlistItemDto(
  record: WishlistItemRecord,
): WishlistItemDto {
  return {
    id: record.id,
    title: record.title,
    url: record.url,
    notes: record.notes,
    createdAt: record.createdAt,
  }
}

export function toMessageDto(record: MessageRecord): MessageDto {
  return {
    id: record.id,
    participantId: record.participantId,
    participantName: record.participantName,
    phoneMasked: record.phoneMasked,
    status: record.status,
    attempts: record.attempts,
    error: record.error,
    provider: record.provider,
    providerMessageId: record.providerMessageId,
    sentAt: record.sentAt,
    lastAttemptAt: record.lastAttemptAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}
