import type { DrawIssue } from './draw/types'

export type MessageStatus = 'pending' | 'sending' | 'sent' | 'failed'

export interface EventDto {
  id: string
  name: string
  description: string
  eventDate: string | null
  suggestedGiftCents: number | null
  signupToken: string | null
  signupDeadline: string | null
  createdAt: string
  updatedAt: string
}

export interface FamilyDto {
  id: string
  eventId: string
  name: string
  allowSameFamily: boolean
  participantCount: number
  createdAt: string
}

export interface ParticipantDto {
  id: string
  eventId: string
  familyId: string
  familyName: string
  name: string
  phone: string
  phoneMasked: string
  createdAt: string
}

export interface DrawSummaryDto {
  id: string
  eventId: string
  createdAt: string
  participantCount: number
  cycleCount: number
  algorithmVersion: string
}

export interface MessageDto {
  id: string
  participantId: string
  participantName: string
  phoneMasked: string
  status: MessageStatus
  attempts: number
  error: string | null
  provider: string
  providerMessageId: string | null
  sentAt: string | null
  lastAttemptAt: string | null
  createdAt: string
  updatedAt: string
}

export interface MessageStatsDto {
  total: number
  sent: number
  pending: number
  sending: number
  failed: number
}

export interface EventListItemDto extends EventDto {
  participantCount: number
  familyCount: number
  restrictedFamilyCount: number
  draw: DrawSummaryDto | null
  messageStats: MessageStatsDto
}

export interface DrawRevealCycleDto {
  index: number
  startName: string
  names: Array<string>
}

export interface DrawRevealDto {
  drawId: string
  createdAt: string
  cycles: Array<DrawRevealCycleDto>
}

export interface MessagingProviderDto {
  id: string
  label: string
  simulated: boolean
}

export interface EventWorkspaceDto {
  event: EventDto
  families: Array<FamilyDto>
  participants: Array<ParticipantDto>
  draw: DrawSummaryDto | null
  messages: Array<MessageDto>
  messageStats: MessageStatsDto
  drawPreview: {
    feasible: boolean
    conclusive: boolean
    issues: Array<DrawIssue>
    participantCount: number
    familyCount: number
    restrictedFamilyCount: number
    blockedPairCount: number
    minOptions: number
  }
  provider: MessagingProviderDto
}

export interface MessageHistoryItemDto {
  id: string
  messageId: string
  participantName: string
  status: MessageStatus | 'attempt'
  detail: string | null
  createdAt: string
}

export interface ExecuteDrawSuccess {
  ok: true
  draw: DrawSummaryDto
}

export interface ExecuteDrawFailure {
  ok: false
  message: string
  issues: Array<DrawIssue>
}

export type ExecuteDrawResult = ExecuteDrawSuccess | ExecuteDrawFailure

export interface SendMessageResult {
  ok: boolean
  alreadySent: boolean
  message: MessageDto
  error: string | null
}

export interface WishlistItemDto {
  id: string
  title: string
  url: string | null
  notes: string
  createdAt: string
}
