import type {
  MessageHistoryItemDto,
  SendMessageResult,
  WishlistItemDto,
} from '#/lib/types'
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
import { getEventRecord } from '../repositories/events'
import { getParticipantRecord } from '../repositories/participants'
import { getWhatsAppProvider } from '../whatsapp'
import { listWishlistForParticipant } from './wishlist'

const STALE_SENDING_MS = 2 * 60 * 1000

async function assertEventOwner(eventId: string, ownerUserId: string) {
  const event = await getEventRecord(eventId, ownerUserId)
  if (!event) throw new Error('Evento não encontrado.')
  return event
}

export async function sendMessage(
  messageId: string,
  ownerUserId: string,
): Promise<SendMessageResult> {
  const context = await getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }

  await assertEventOwner(context.eventId, ownerUserId)

  if (context.status === 'sent') {
    return {
      ok: true,
      alreadySent: true,
      message: toMessageDto(context),
      error: null,
    }
  }

  const provider = await getWhatsAppProvider()
  if (provider.id === 'manual') {
    throw new Error(
      'Este evento usa envio manual. Use “Abrir no WhatsApp” e depois “Marcar como enviada”.',
    )
  }

  const staleBefore = new Date(Date.now() - STALE_SENDING_MS).toISOString()
  const claimed = await claimMessageForSending(messageId, staleBefore)

  if (!claimed) {
    const current = await getMessageContext(messageId)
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

  await insertMessageLog({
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

    const receiver = await getParticipantRecord(receiverId)
    if (!receiver || receiver.eventId !== context.eventId) {
      throw new Error('Destinatário do sorteio não encontrado neste evento.')
    }
    // O Baileys envia o link secreto (o participante abre e vê o resultado),
    // em vez de revelar o nome do amigo secreto diretamente na mensagem.
    let resultUrl: string | undefined
    if (provider.id === 'baileys') {
      if (!context.publicToken) {
        throw new Error('Link secreto não encontrado para esta mensagem.')
      }
      const { getAppUrl } = await import('../auth')
      resultUrl = `${getAppUrl()}/r/${context.publicToken}`
    }

    const result = await provider.send({
      to: context.phone,
      giverName: context.participantName,
      receiverName: receiver.name,
      userId: ownerUserId,
      resultUrl,
    })

    const sent = await markMessageSent(claimed.id, result.providerMessageId)
    await insertMessageLog({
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
    const failed = await markMessageFailed(claimed.id, message)
    await insertMessageLog({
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

export async function getMessageHistory(
  eventId: string,
  ownerUserId: string,
): Promise<Array<MessageHistoryItemDto>> {
  await assertEventOwner(eventId, ownerUserId)
  return (await listMessageLogs(eventId)).map((log) => ({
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
  suggestedGiftCents: number | null
}

export async function getManualSendData(messageId: string, ownerUserId: string): Promise<ManualSendData> {
  const context = await getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }

  const event = await assertEventOwner(context.eventId, ownerUserId)

  return {
    messageId,
    participantName: context.participantName,
    phone: context.phone,
    publicToken: context.publicToken,
    suggestedGiftCents: event.suggestedGiftCents ?? null,
  }
}

export interface PublicDrawResult {
  giverName: string
  eventName: string
  receiverName: string
  suggestedGiftCents: number | null
  receiverWishlist: Array<WishlistItemDto>
  myWishlist: Array<WishlistItemDto>
}

export async function getPublicDrawResult(
  token: string,
): Promise<PublicDrawResult | null> {
  const context = await getMessageByPublicToken(token)
  if (!context) return null

  const receiverId = decryptSecret({
    ciphertext: context.receiverCiphertext,
    iv: context.receiverIv,
    tag: context.receiverTag,
  })

  const receiver = await getParticipantRecord(receiverId)
  if (!receiver) return null

  const [receiverWishlist, myWishlist] = await Promise.all([
    listWishlistForParticipant(receiver.id),
    listWishlistForParticipant(context.giverId),
  ])

  return {
    giverName: context.giverName,
    eventName: context.eventName,
    receiverName: receiver.name,
    suggestedGiftCents: context.suggestedGiftCents ?? null,
    receiverWishlist,
    myWishlist,
  }
}

export async function markMessageSentManually(
  messageId: string,
  ownerUserId: string,
): Promise<SendMessageResult> {
  const context = await getMessageContext(messageId)
  if (!context) {
    throw new Error('Mensagem não encontrada.')
  }
  await assertEventOwner(context.eventId, ownerUserId)

  if (context.status === 'sent') {
    return {
      ok: true,
      alreadySent: true,
      message: toMessageDto(context),
      error: null,
    }
  }

  const staleBefore = new Date(Date.now() - STALE_SENDING_MS).toISOString()
  const claimed = await claimMessageForSending(messageId, staleBefore)

  if (!claimed) {
    const current = await getMessageContext(messageId)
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

  const sent = await markMessageSent(claimed.id, 'manual')
  await insertMessageLog({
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


