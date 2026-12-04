import { assertAdmin } from '../auth'
import { executeDraw, resetDraw, revealDraw } from '../services/draw'

export async function handleExecuteDraw(eventId: string) {
  assertAdmin()
  return executeDraw(eventId)
}

export async function handleRevealDraw(eventId: string, confirm: boolean) {
  assertAdmin()
  if (!confirm) {
    throw new Error('A visualiza��o dos nomes precisa ser confirmada explicitamente.')
  }
  return revealDraw(eventId)
}

export async function handleResetDraw(eventId: string) {
  assertAdmin()
  return resetDraw(eventId)
}
