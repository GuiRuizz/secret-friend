import { assertAdmin } from '../auth'
import { executeDraw, resetDraw, revealDraw } from '../services/draw'

export function handleExecuteDraw(eventId: string) {
  assertAdmin()
  return executeDraw(eventId)
}

export function handleRevealDraw(eventId: string, confirm: boolean) {
  assertAdmin()
  if (!confirm) {
    throw new Error(
      'A visualização dos nomes precisa ser confirmada explicitamente.',
    )
  }
  return revealDraw(eventId)
}

export function handleResetDraw(eventId: string) {
  assertAdmin()
  return resetDraw(eventId)
}
