import type { MessageHistoryItemDto, SendMessageResult } from '#/lib/types'
import { decryptSecret } from '../crypto'
import { toMessageDto } from '../dto'
import {
  claimMessageForSending,
  getMessageByPublicToken,
  getMessageContext,
  insertMessageLog,
  listMessageLogs,
  markMessageFailed,
  markMessageSent,
} from '../repositories/messages'
import { getParticipantRecord } from '../repositories/participants'
import { getWhatsAppProvider } from '../whatsapp'

const STALE_SENDING_MS = 2 * 60 * 1000

export async function sendMessage(
  messageId: string,
): Promise<SendMessageResult> {
  const context = getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }

  if (context.status === 'sent') {
    return {
      ok: true,
      alreadySent: true,
      message: toMessageDto(context),
      error: null,
    }
  }

  const provider = getWhatsAppProvider()
  if (provider.id === 'manual') {
    throw new Error(
      'Este evento usa envio manual. Use “Abrir no WhatsApp” e depois “Marcar como enviada”.',
    )
  }

  const staleBefore = new Date(Date.now() - STALE_SENDING_MS).toISOString()
  const claimed = claimMessageForSending(messageId, staleBefore)

  if (!claimed) {
    const current = getMessageContext(messageId)
    if (!current) throw new Error('Mensagem não encontrada.')
    if (current.status === 'sent') {
      return {
        ok: true,
        alreadySent: true,
        message: toMessageDto(current),
        error: null,
      }
    }
    throw new Error(
      'Esta mensagem já está sendo enviada. Aguarde alguns instantes.',
    )
  }

  insertMessageLog({
    messageId,
    status: 'attempt',
    detail: `Tentativa ${claimed.attempts}`,
  })

  try {
    const receiverId = decryptSecret({
      ciphertext: context.receiverCiphertext,
      iv: context.receiverIv,
      tag: context.receiverTag,
    })

    const receiver = getParticipantRecord(receiverId)
    if (!receiver || receiver.eventId !== context.eventId) {
      throw new Error('Destinatário do sorteio não encontrado neste evento.')
    }
    const result = await provider.send({
      to: context.phone,
      giverName: context.participantName,
      receiverName: receiver.name,
    })

    const sent = markMessageSent(claimed.id, result.providerMessageId)
    insertMessageLog({
      messageId,
      status: 'sent',
      detail: result.providerMessageId
        ? `Enviada (${result.providerMessageId})`
        : 'Enviada',
    })

    return {
      ok: true,
      alreadySent: false,
      message: toMessageDto(sent),
      error: null,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido no envio.'
    const failed = markMessageFailed(claimed.id, message)
    insertMessageLog({
      messageId,
      status: 'failed',
      detail: message.slice(0, 500),
    })

    return {
      ok: false,
      alreadySent: false,
      message: toMessageDto(failed),
      error: message,
    }
  }
}

export function getMessageHistory(
  eventId: string,
): Array<MessageHistoryItemDto> {
  return listMessageLogs(eventId).map((log) => ({
    id: log.id,
    messageId: log.messageId,
    participantName: log.participantName,
    status: log.status,
    detail: log.detail,
    createdAt: log.createdAt,
  }))
}

export interface ManualSendData {
  messageId: string
  participantName: string
  phone: string
  publicToken: string | null
}

export function getManualSendData(messageId: string): ManualSendData {
  const context = getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }

  return {
    messageId,
    participantName: context.participantName,
    phone: context.phone,
    publicToken: context.publicToken,
  }
}

export interface PublicDrawResult {
  giverName: string
  eventName: string
  receiverName: string
}

export function getPublicDrawResult(token: string): PublicDrawResult | null {
  const context = getMessageByPublicToken(token)
  if (!context) return null

  const receiverId = decryptSecret({
    ciphertext: context.receiverCiphertext,
    iv: context.receiverIv,
    tag: context.receiverTag,
  })

  const receiver = getParticipantRecord(receiverId)
  if (!receiver) return null

  return {
    giverName: context.giverName,
    eventName: context.eventName,
    receiverName: receiver.name,
  }
}

export async function markMessageSentManually(
  messageId: string,
): Promise<SendMessageResult> {
  const context = getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }

  if (context.status === 'sent') {
    return {
      ok: true,
      alreadySent: true,
      message: toMessageDto(context),
      error: null,
    }
  }

  const staleBefore = new Date(Date.now() - STALE_SENDING_MS).toISOString()
  const claimed = claimMessageForSending(messageId, staleBefore)

  if (!claimed) {
    const current = getMessageContext(messageId)
    if (!current) throw new Error('Mensagem não encontrada.')
    if (current.status === 'sent') {
      return {
        ok: true,
        alreadySent: true,
        message: toMessageDto(current),
        error: null,
      }
    }
    throw new Error(
      'Esta mensagem já está sendo atualizada. Aguarde alguns instantes.',
    )
  }

  const sent = markMessageSent(claimed.id, 'manual')
  insertMessageLog({
    messageId,
    status: 'sent',
    detail: 'Marcada como enviada manualmente (wa.me)',
  })

  return {
    ok: true,
    alreadySent: false,
    message: toMessageDto(sent),
    error: null,
  }
}
