import { getBaileysWorkerConfig } from '../env'
import type { WhatsAppProvider, WhatsAppSendInput, WhatsAppSendResult } from './types'

function buildMessage(giverName: string, resultUrl: string): string {
  return [
    `Olá, ${giverName}! 🎁`,
    '',
    'Veja quem você tirou no amigo secreto e cadastre seus desejos no link abaixo:',
    resultUrl,
    '',
    'Lá você também vê a lista de desejos do seu amigo. 🤫',
    'Boas festas!',
  ].join('\n')
}

export const baileysWhatsAppProvider: WhatsAppProvider = {
  id: 'baileys',
  label: 'WhatsApp conectado (Baileys / QR Code)',
  simulated: false,

  async send(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    const { url, secret } = getBaileysWorkerConfig()
    if (!url) {
      throw new Error('BAILEYS_WORKER_URL não configurada. Configure o worker do Baileys para enviar por QR Code.')
    }
    if (!input.userId) {
      throw new Error('Usuário não identificado para envio via Baileys.')
    }
    if (!input.resultUrl) {
      throw new Error(
        'Link secreto não disponível para esta mensagem. Refaça o sorteio para gerar os links.',
      )
    }

    const messageText = buildMessage(input.giverName, input.resultUrl)
    const response = await fetch(`${url}/send`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(secret ? { authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        userId: input.userId,
        to: input.to,
        message: messageText,
      }),
    })

    const text = await response.text()
    let payload: any = null
    try { payload = text ? JSON.parse(text) : null } catch {}

    if (!response.ok) {
      const detail = payload?.error || payload?.message || text || `HTTP ${response.status}`
      throw new Error(`Baileys: ${detail}`)
    }

    return {
      providerMessageId: payload?.id ?? payload?.messageId ?? null,
      messageText,
    }
  },
}
