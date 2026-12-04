import { requireUser } from '../auth'
import { executeDraw, resetDraw, revealDraw } from '../services/draw'

export async function handleExecuteDraw(eventId: string) {
  const user = await requireUser()
  return executeDraw(eventId, user.id)
}

export async function handleRevealDraw(eventId: string, confirm: boolean) {
  const user = await requireUser()
  if (!confirm) {
    throw new Error('A visualização dos nomes precisa ser confirmada explicitamente.')
  }
  return revealDraw(eventId, user.id)
}

export async function handleResetDraw(eventId: string) {
  const user = await requireUser()
  return resetDraw(eventId, user.id)
}
