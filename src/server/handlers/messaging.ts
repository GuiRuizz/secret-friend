import { requireUser } from '../auth'
import {
  getManualSendData,
  getMessageHistory,
  getPublicDrawResult,
  markMessageSentManually,
  sendMessage,
} from '../services/messaging'

export async function handleSendMessage(messageId: string) {
  const user = await requireUser()
  return sendMessage(messageId, user.id)
}

export async function handleGetMessageHistory(eventId: string) {
  const user = await requireUser()
  return getMessageHistory(eventId, user.id)
}

export async function handleGetManualSendData(messageId: string) {
  const user = await requireUser()
  return getManualSendData(messageId, user.id)
}

export async function handleMarkMessageSentManually(messageId: string) {
  const user = await requireUser()
  return markMessageSentManually(messageId, user.id)
}

export async function handleGetPublicDrawResult(token: string) {
  return getPublicDrawResult(token)
}
