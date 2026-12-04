import { assertAdmin } from '../auth'
import {
  getManualSendData,
  getMessageHistory,
  getPublicDrawResult,
  markMessageSentManually,
  sendMessage,
} from '../services/messaging'

export function handleSendMessage(messageId: string) {
  assertAdmin()
  return sendMessage(messageId)
}

export function handleGetMessageHistory(eventId: string) {
  assertAdmin()
  return getMessageHistory(eventId)
}

export function handleGetManualSendData(messageId: string) {
  assertAdmin()
  return getManualSendData(messageId)
}

export function handleMarkMessageSentManually(messageId: string) {
  assertAdmin()
  return markMessageSentManually(messageId)
}

export function handleGetPublicDrawResult(token: string) {
  return getPublicDrawResult(token)
}
