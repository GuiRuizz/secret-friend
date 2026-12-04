import { describe, expect, it } from 'vitest'
import {
  buildCycles,
  drawSecretFriends,
  solveAllowedMatrix,
  validateDraw,
} from './engine'
import type { DrawParticipant } from './types'

function makeParticipant(
  id: string,
  familyId: string,
  allowSameFamily = true,
  name = id,
): DrawParticipant {
  return {
    id,
    name,
    familyId,
    familyName: `Família ${familyId}`,
    allowSameFamily,
  }
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

describe('validateDraw', () => {
  it('aceita três participantes da mesma família quando a família permite', () => {
    const participants = [
      makeParticipant('a', 'f1'),
      makeParticipant('b', 'f1'),
      makeParticipant('c', 'f1'),
    ]

    const result = validateDraw(participants)

    expect(result.feasible).toBe(true)
    expect(result.issues).toHaveLength(0)
    expect(result.blockedPairCount).toBe(0)
  })

  it('rejeita menos de três participantes', () => {
    const result = validateDraw([
      makeParticipant('a', 'f1'),
      makeParticipant('b', 'f1'),
    ])

    expect(result.feasible).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain(
      'TOO_FEW_PARTICIPANTS',
    )
  })

  it('identifica participantes sem nenhuma opção', () => {
    const result = validateDraw([
      makeParticipant('a', 'f1', false),
      makeParticipant('b', 'f1', false),
      makeParticipant('c', 'f1', false),
    ])

    expect(result.feasible).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain(
      'PARTICIPANT_WITHOUT_OPTIONS',
    )
  })

  it('detecta quando o emparelhamento é impossível', () => {
    const result = validateDraw([
      makeParticipant('a', 'f1', false),
      makeParticipant('b', 'f1', false),
      makeParticipant('c', 'f2'),
    ])

    expect(result.feasible).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain(
      'NO_PERFECT_MATCHING',
    )
  })

  it('rejeita uma matriz em que só existem ciclos de duas pessoas', () => {
    // a <-> b e c <-> d: é um emparelhamento perfeito, mas só forma 2-ciclos.
    const outcome = solveAllowedMatrix([
      [false, true, false, false],
      [true, false, false, false],
      [false, false, false, true],
      [false, false, true, false],
    ])

    expect(outcome.status).toBe('impossible')
  })

  it('aceita seis participantes em três famílias restritas', () => {
    const result = validateDraw([
      makeParticipant('a', 'f1', false),
      makeParticipant('b', 'f1', false),
      makeParticipant('c', 'f2', false),
      makeParticipant('d', 'f2', false),
      makeParticipant('e', 'f3', false),
      makeParticipant('f', 'f3', false),
    ])

    expect(result.feasible).toBe(true)
    expect(result.restrictedFamilyCount).toBe(3)
    expect(result.blockedPairCount).toBe(3)
  })
})

describe('drawSecretFriends', () => {
  it('gera uma permutação válida, sem autossorteio e sem ciclos de dois', () => {
    const participants = Array.from({ length: 12 }, (_, index) =>
      makeParticipant(`p${index}`, `f${index % 3}`, index % 3 !== 0),
    )

    const result = drawSecretFriends(participants, {
      random: mulberry32(42),
    })

    expect(result.assignments).toHaveLength(participants.length)
    expect(
      new Set(result.assignments.map((item) => item.receiverId)).size,
    ).toBe(participants.length)

    for (const assignment of result.assignments) {
      const giver = participants.find((item) => item.id === assignment.giverId)!
      const receiver = participants.find(
        (item) => item.id === assignment.receiverId,
      )!

      expect(giver.id).not.toBe(receiver.id)
      if (!giver.allowSameFamily) {
        expect(giver.familyId).not.toBe(receiver.familyId)
      }
    }

    for (const cycle of result.cycles) {
      expect(cycle.participantIds.length).toBeGreaterThanOrEqual(3)
      expect(cycle.startParticipantId).toBe(cycle.participantIds[0])
    }
  })

  it('respeita as restrições configuradas por família', () => {
    const participants = [
      makeParticipant('a', 'f1', false),
      makeParticipant('b', 'f1', true),
      makeParticipant('c', 'f2', true),
      makeParticipant('d', 'f2', false),
      makeParticipant('e', 'f3', true),
      makeParticipant('f', 'f3', true),
    ]

    for (let seed = 1; seed <= 25; seed += 1) {
      const result = drawSecretFriends(participants, {
        random: mulberry32(seed),
      })

      for (const assignment of result.assignments) {
        const giver = participants.find(
          (item) => item.id === assignment.giverId,
        )!
        const receiver = participants.find(
          (item) => item.id === assignment.receiverId,
        )!

        if (!giver.allowSameFamily) {
          expect(giver.familyId).not.toBe(receiver.familyId)
        }
      }
    }
  })

  it('produz resultados diferentes com sementes diferentes', () => {
    const participants = Array.from({ length: 8 }, (_, index) =>
      makeParticipant(`p${index}`, `f${index % 4}`),
    )

    const signatures = new Set<string>()

    for (let seed = 1; seed <= 12; seed += 1) {
      const result = drawSecretFriends(participants, {
        random: mulberry32(seed),
      })
      signatures.add(
        result.assignments
          .map((item) => `${item.giverId}:${item.receiverId}`)
          .sort()
          .join('|'),
      )
    }

    expect(signatures.size).toBeGreaterThan(1)
  })

  it('lança erro com os problemas encontrados quando é impossível', () => {
    expect(() =>
      drawSecretFriends(
        [
          makeParticipant('a', 'f1', false),
          makeParticipant('b', 'f1', false),
          makeParticipant('c', 'f2'),
        ],
        { random: mulberry32(1) },
      ),
    ).toThrow(/exatamente uma vez|sem opções/i)
  })

  it('consegue sortear um grupo maior com restrições', () => {
    const participants = Array.from({ length: 30 }, (_, index) =>
      makeParticipant(`p${index}`, `f${index % 6}`, index % 2 === 0),
    )

    const result = drawSecretFriends(participants, {
      random: mulberry32(7),
    })

    expect(result.assignments).toHaveLength(30)
    expect(result.cycles.length).toBeGreaterThanOrEqual(1)
  })
})

describe('buildCycles', () => {
  it('reconstrói os ciclos a partir das combinações', () => {
    const participants = [
      makeParticipant('a', 'f1'),
      makeParticipant('b', 'f1'),
      makeParticipant('c', 'f1'),
      makeParticipant('d', 'f2'),
      makeParticipant('e', 'f2'),
      makeParticipant('f', 'f2'),
    ]

    const assignments = [
      { giverId: 'a', receiverId: 'b' },
      { giverId: 'b', receiverId: 'c' },
      { giverId: 'c', receiverId: 'a' },
      { giverId: 'd', receiverId: 'e' },
      { giverId: 'e', receiverId: 'f' },
      { giverId: 'f', receiverId: 'd' },
    ]

    const cycles = buildCycles(participants, assignments)

    expect(cycles).toHaveLength(2)
    expect(cycles[0].participantIds).toEqual(['a', 'b', 'c'])
    expect(cycles[1].participantIds).toEqual(['d', 'e', 'f'])
  })
})
