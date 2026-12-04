import type {
  DrawAssignment,
  DrawCycle,
  DrawIssue,
  DrawParticipant,
  DrawSolution,
  DrawValidation,
} from './types'

const ALGORITHM_VERSION = 'cycle-cover-v1'
const DEFAULT_NODE_BUDGET = 5_000_000
const RANDOM_ATTEMPTS = 40
const RANDOM_ATTEMPT_BUDGET = 350_000

export class DrawNotPossibleError extends Error {
  readonly issues: DrawIssue[]

  constructor(issues: DrawIssue[]) {
    super(issues[0]?.message ?? 'Não foi possível realizar o sorteio.')
    this.name = 'DrawNotPossibleError'
    this.issues = issues
  }
}

export interface SolverOptions {
  random?: () => number
  randomized?: boolean
  nodeBudget?: number
  matchingPruneLimit?: number
}

export type SolverStatus = 'found' | 'impossible' | 'limit'

export interface SolverOutcome {
  status: SolverStatus
  solution: Array<number> | null
  nodes: number
}

export function buildAllowedMatrix(
  participants: Array<DrawParticipant>,
): Array<Array<boolean>> {
  return participants.map((giver) =>
    participants.map(
      (receiver) =>
        giver.id !== receiver.id &&
        (giver.allowSameFamily || giver.familyId !== receiver.familyId),
    ),
  )
}

function shuffle<T>(items: Array<T>, random: () => number): Array<T> {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1))
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
  }
  return copy
}

function createMatchingState(count: number) {
  return {
    giverToReceiver: new Array<number>(count).fill(-1),
    receiverToGiver: new Array<number>(count).fill(-1),
  }
}

function canAssign(
  giver: number,
  receiver: number,
  matrix: Array<Array<boolean>>,
  usedReceivers: Array<boolean>,
  giverToReceiver: Array<number>,
): boolean {
  return (
    matrix[giver][receiver] &&
    !usedReceivers[receiver] &&
    giverToReceiver[receiver] !== giver
  )
}

function availableCandidates(
  giver: number,
  matrix: Array<Array<boolean>>,
  usedReceivers: Array<boolean>,
  giverToReceiver: Array<number>,
): Array<number> {
  const candidates: Array<number> = []
  for (let receiver = 0; receiver < matrix.length; receiver += 1) {
    if (canAssign(giver, receiver, matrix, usedReceivers, giverToReceiver)) {
      candidates.push(receiver)
    }
  }
  return candidates
}

/**
 * Verificação necessária (não suficiente) para podar o backtracking.
 * Resolve um emparelhamento bipartido entre quem ainda precisa sortear e
 * quem ainda pode ser sorteado, ignorando apenas a regra de ciclos de 2.
 */
function hasPerfectMatching(
  matrix: Array<Array<boolean>>,
  givers: Array<number>,
  receivers: Array<number>,
  giverToReceiver: Array<number>,
): boolean {
  const receiverOwner = new Map<number, number>()

  const tryMatch = (giver: number, visited: Set<number>): boolean => {
    for (const receiver of receivers) {
      if (!matrix[giver][receiver] || visited.has(receiver)) continue
      if (giverToReceiver[receiver] === giver) continue

      visited.add(receiver)
      const owner = receiverOwner.get(receiver)
      if (owner === undefined || tryMatch(owner, visited)) {
        receiverOwner.set(receiver, giver)
        return true
      }
    }
    return false
  }

  for (const giver of givers) {
    if (!tryMatch(giver, new Set<number>())) return false
  }

  return receiverOwner.size === givers.length
}

function solve(
  matrix: Array<Array<boolean>>,
  options: SolverOptions = {},
): SolverOutcome {
  const size = matrix.length
  const workspace = createMatchingState(size)
  const usedReceivers = new Array<boolean>(size).fill(false)
  const usedGivers = new Array<boolean>(size).fill(false)
  const randomized = options.randomized ?? false
  const random = options.random ?? Math.random
  const nodeBudget = options.nodeBudget ?? DEFAULT_NODE_BUDGET
  const matchingPruneLimit = options.matchingPruneLimit ?? 36

  let nodes = 0
  const state = { limitReached: false }

  const forwardCheck = (remaining: number): boolean => {
    if (remaining === 0) return true

    const unassignedGivers: Array<number> = []
    const unusedReceivers: Array<number> = []

    for (let index = 0; index < size; index += 1) {
      if (!usedGivers[index]) unassignedGivers.push(index)
      if (!usedReceivers[index]) unusedReceivers.push(index)
    }

    if (remaining === 2) {
      const giverSet = new Set(unassignedGivers)
      const receiverSet = new Set(unusedReceivers)
      if (
        unassignedGivers.every((giver) => receiverSet.has(giver)) &&
        unusedReceivers.every((receiver) => giverSet.has(receiver))
      ) {
        // Os dois participantes restantes só podem formar um ciclo de 2.
        return false
      }
    }

    for (const giver of unassignedGivers) {
      const candidates = availableCandidates(
        giver,
        matrix,
        usedReceivers,
        workspace.giverToReceiver,
      )
      if (candidates.length === 0) return false
    }

    if (remaining <= matchingPruneLimit) {
      return hasPerfectMatching(
        matrix,
        unassignedGivers,
        unusedReceivers,
        workspace.giverToReceiver,
      )
    }

    return true
  }

  const search = (remaining: number): boolean => {
    nodes += 1
    if (nodes > nodeBudget) {
      state.limitReached = true
      return false
    }
    if (remaining === 0) return true

    let bestGiver = -1
    let bestCandidates: Array<number> | null = null
    let tiedGivers: Array<{ giver: number; candidates: Array<number> }> = []

    for (let giver = 0; giver < size; giver += 1) {
      if (usedGivers[giver]) continue

      const candidates = availableCandidates(
        giver,
        matrix,
        usedReceivers,
        workspace.giverToReceiver,
      )

      if (candidates.length === 0) return false

      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestCandidates = candidates
        bestGiver = giver
        tiedGivers = [{ giver, candidates }]
      } else if (candidates.length === bestCandidates.length) {
        tiedGivers.push({ giver, candidates })
      }
    }

    if (!bestCandidates || bestGiver < 0) return false

    if (randomized && tiedGivers.length > 1) {
      const chosen = tiedGivers[Math.floor(random() * tiedGivers.length)]
      bestGiver = chosen.giver
      bestCandidates = chosen.candidates
    }

    const candidates = randomized
      ? shuffle(bestCandidates, random)
      : [...bestCandidates].sort(
          (left, right) => matrix[right].length - matrix[left].length,
        )

    for (const receiver of candidates) {
      workspace.giverToReceiver[bestGiver] = receiver
      workspace.receiverToGiver[receiver] = bestGiver
      usedReceivers[receiver] = true
      usedGivers[bestGiver] = true

      if (forwardCheck(remaining - 1) && search(remaining - 1)) {
        return true
      }

      usedGivers[bestGiver] = false
      usedReceivers[receiver] = false
      workspace.receiverToGiver[receiver] = -1
      workspace.giverToReceiver[bestGiver] = -1

      if (state.limitReached) return false
    }

    return false
  }

  const found = search(size)

  return {
    status: found ? 'found' : state.limitReached ? 'limit' : 'impossible',
    solution: found ? [...workspace.giverToReceiver] : null,
    nodes,
  }
}

/**
 * Exposto para testes e para reutilização em cenários que já têm a matriz
 * de combinações permitidas calculada.
 */
export function solveAllowedMatrix(
  matrix: Array<Array<boolean>>,
  options: SolverOptions = {},
): SolverOutcome {
  return solve(matrix, options)
}

function countFamilies(participants: Array<DrawParticipant>): number {
  return new Set(participants.map((participant) => participant.familyId)).size
}

function countRestrictedFamilies(participants: Array<DrawParticipant>): number {
  return new Set(
    participants
      .filter((participant) => !participant.allowSameFamily)
      .map((participant) => participant.familyId),
  ).size
}

function countBlockedPairs(participants: Array<DrawParticipant>): number {
  let blocked = 0
  for (let left = 0; left < participants.length; left += 1) {
    for (let right = left + 1; right < participants.length; right += 1) {
      if (
        participants[left].familyId === participants[right].familyId &&
        !participants[left].allowSameFamily
      ) {
        blocked += 1
      }
    }
  }
  return blocked
}

export function validateDraw(
  participants: Array<DrawParticipant>,
): DrawValidation {
  const participantCount = participants.length
  const issues: DrawIssue[] = []
  const matrix = buildAllowedMatrix(participants)

  if (participantCount < 3) {
    issues.push({
      code: 'TOO_FEW_PARTICIPANTS',
      message:
        'É necessário ter pelo menos 3 participantes para realizar um sorteio sem ciclos de duas pessoas.',
    })
  }

  const participantsWithoutOptions = participants
    .map((participant, index) => ({ participant, index }))
    .filter(({ index }) => !matrix[index].some(Boolean))

  if (participantsWithoutOptions.length > 0) {
    issues.push({
      code: 'PARTICIPANT_WITHOUT_OPTIONS',
      message: `Sem opções de sorteio: ${participantsWithoutOptions
        .map(({ participant }) => participant.name)
        .join(', ')}. Revise as restrições de família desses participantes.`,
      participantIds: participantsWithoutOptions.map(
        ({ participant }) => participant.id,
      ),
      familyIds: [
        ...new Set(
          participantsWithoutOptions.map(
            ({ participant }) => participant.familyId,
          ),
        ),
      ],
    })
  }

  if (participantCount >= 3) {
    const everyone = participants.map((_, index) => index)
    const matching = hasPerfectMatching(
      matrix,
      everyone,
      everyone,
      new Array<number>(participantCount).fill(-1),
    )

    if (!matching) {
      issues.push({
        code: 'NO_PERFECT_MATCHING',
        message:
          'As restrições atuais impedem que cada participante seja sorteado exatamente uma vez. Adicione participantes ou permita mais combinações entre as famílias.',
      })
    } else {
      const outcome = solve(matrix, {
        randomized: false,
        nodeBudget: DEFAULT_NODE_BUDGET,
      })

      if (outcome.status === 'impossible') {
        issues.push({
          code: 'NO_VALID_SOLUTION',
          message:
            'Existe uma combinação possível de pares, mas todas as opções válidas formam ciclos de duas pessoas. Adicione participantes, inclua outra família ou flexibilize as restrições.',
        })
      } else if (outcome.status === 'limit') {
        issues.push({
          code: 'SEARCH_LIMIT',
          message:
            'A combinação de regras é muito complexa para ser analisada por completo. Tente reduzir o número de famílias com restrição ou dividir o evento.',
        })
      }
    }
  }

  return {
    feasible: issues.length === 0,
    conclusive: !issues.some((issue) => issue.code === 'SEARCH_LIMIT'),
    issues,
    participantCount,
    familyCount: countFamilies(participants),
    restrictedFamilyCount: countRestrictedFamilies(participants),
    blockedPairCount: countBlockedPairs(participants),
    minOptions: matrix.length
      ? Math.min(...matrix.map((row) => row.filter(Boolean).length))
      : 0,
  }
}

export function buildCycles(
  participants: Array<DrawParticipant>,
  assignments: Array<DrawAssignment>,
): Array<DrawCycle> {
  const byGiver = new Map(
    assignments.map((assignment) => [
      assignment.giverId,
      assignment.receiverId,
    ]),
  )
  const visited = new Set<string>()
  const cycles: Array<DrawCycle> = []

  for (const participant of participants) {
    if (visited.has(participant.id)) continue

    const participantIds: Array<string> = []
    let current: string | undefined = participant.id

    while (current && !visited.has(current)) {
      visited.add(current)
      participantIds.push(current)
      current = byGiver.get(current)
    }

    if (participantIds.length > 0) {
      const ordered = [...participantIds]
      const startIndex = ordered
        .map((id) => participants.findIndex((item) => item.id === id))
        .reduce(
          (best, value, index) =>
            value >= 0 && (best === -1 || value < best) ? index : best,
          -1,
        )
      const rotated =
        startIndex > 0
          ? [...ordered.slice(startIndex), ...ordered.slice(0, startIndex)]
          : ordered

      cycles.push({
        index: cycles.length + 1,
        participantIds: rotated,
        startParticipantId: rotated[0],
      })
    }
  }

  return cycles
}

export function drawSecretFriends(
  participants: Array<DrawParticipant>,
  options: { random?: () => number } = {},
): DrawSolution {
  const random = options.random ?? Math.random
  const validation = validateDraw(participants)

  if (!validation.feasible) {
    throw new DrawNotPossibleError(validation.issues)
  }

  const matrix = buildAllowedMatrix(participants)
  let nodesVisited = 0

  for (let attempt = 1; attempt <= RANDOM_ATTEMPTS; attempt += 1) {
    const outcome = solve(matrix, {
      randomized: true,
      random,
      nodeBudget: RANDOM_ATTEMPT_BUDGET,
    })

    nodesVisited += outcome.nodes

    if (outcome.status === 'found' && outcome.solution) {
      const assignments = participants.map((participant, giverIndex) => ({
        giverId: participant.id,
        receiverId: participants[outcome.solution![giverIndex]].id,
      }))

      const cycles = buildCycles(participants, assignments)

      deliverValidSolution(participants, assignments, cycles)

      return {
        assignments,
        cycles,
        nodesVisited,
        attempts: attempt,
      }
    }
  }

  // Fallback determinístico: garante que um problema de performance não
  // transforme um sorteio viável em erro para o administrador.
  const fallback = solve(matrix, {
    randomized: false,
    nodeBudget: DEFAULT_NODE_BUDGET,
  })
  nodesVisited += fallback.nodes

  if (fallback.status === 'found' && fallback.solution) {
    const assignments = participants.map((participant, giverIndex) => ({
      giverId: participant.id,
      receiverId: participants[fallback.solution![giverIndex]].id,
    }))
    const cycles = buildCycles(participants, assignments)
    deliverValidSolution(participants, assignments, cycles)

    return {
      assignments,
      cycles,
      nodesVisited,
      attempts: RANDOM_ATTEMPTS + 1,
    }
  }

  throw new DrawNotPossibleError(validation.issues)
}

function deliverValidSolution(
  participants: Array<DrawParticipant>,
  assignments: Array<DrawAssignment>,
  cycles: Array<DrawCycle>,
): void {
  // Camada de segurança: nunca devolva uma combinação que viole as regras,
  // mesmo que o solver seja alterado no futuro.
  const byId = new Map(
    participants.map((participant) => [participant.id, participant]),
  )
  const receivers = new Set<string>()

  if (assignments.length !== participants.length) {
    throw new Error('Sorteio inválido: quantidade de combinações incorreta.')
  }

  for (const assignment of assignments) {
    const giver = byId.get(assignment.giverId)
    const receiver = byId.get(assignment.receiverId)

    if (!giver || !receiver) {
      throw new Error('Sorteio inválido: participante desconhecido.')
    }
    if (giver.id === receiver.id) {
      throw new Error('Sorteio inválido: participante tirou a si mesmo.')
    }
    if (!giver.allowSameFamily && giver.familyId === receiver.familyId) {
      throw new Error('Sorteio inválido: restrição de família desrespeitada.')
    }
    if (receivers.has(receiver.id)) {
      throw new Error(
        'Sorteio inválido: participante sorteado mais de uma vez.',
      )
    }
    receivers.add(receiver.id)
  }

  for (const cycle of cycles) {
    if (cycle.participantIds.length < 3) {
      throw new Error('Sorteio inválido: ciclo de duas pessoas detectado.')
    }
  }
}

export { ALGORITHM_VERSION }
