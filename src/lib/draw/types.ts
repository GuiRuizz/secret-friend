export interface DrawParticipant {
  id: string
  name: string
  familyId: string
  familyName: string
  allowSameFamily: boolean
}

export interface DrawAssignment {
  giverId: string
  receiverId: string
}

export interface DrawCycle {
  index: number
  participantIds: string[]
  startParticipantId: string
}

export interface DrawSolution {
  assignments: DrawAssignment[]
  cycles: DrawCycle[]
  nodesVisited: number
  attempts: number
}

export type DrawIssueCode =
  | 'TOO_FEW_PARTICIPANTS'
  | 'PARTICIPANT_WITHOUT_OPTIONS'
  | 'NO_PERFECT_MATCHING'
  | 'NO_VALID_SOLUTION'
  | 'SEARCH_LIMIT'

export interface DrawIssue {
  code: DrawIssueCode
  message: string
  participantIds?: string[]
  familyIds?: string[]
}

export interface DrawValidation {
  feasible: boolean
  conclusive: boolean
  issues: DrawIssue[]
  participantCount: number
  familyCount: number
  restrictedFamilyCount: number
  blockedPairCount: number
  minOptions: number
}

export interface DrawPreview extends DrawValidation {
  familySummaries: Array<{
    id: string
    name: string
    participantCount: number
    allowSameFamily: boolean
  }>
}
