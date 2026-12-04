import { assertAdmin } from '../auth'
import {
  getManualSendData,
  getMessageHistory,
  getPublicDrawResult,
  markMessageSentManually,
  sendMessage,
} from '../services/messaging'

export async function handleSendMessage(messageId: string) {
  assertAdmin()
  return sendMessage(messageId)
}

export async function handleGetMessageHistory(eventId: string) {
  assertAdmin()
  return getMessageHistory(eventId)
}

export async function handleGetManualSendData(messageId: string) {
  assertAdmin()
  return getManualSendData(messageId)
}

export async function handleMarkMessageSentManually(messageId: string) {
  assertAdmin()
  return markMessageSentManually(messageId)
}

export async function handleGetPublicDrawResult(token: string) {
  return getPublicDrawResult(token)
}