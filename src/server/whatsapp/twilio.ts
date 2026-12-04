import {
  buildTemplateParameters,
  buildWhatsAppMessage,
} from '#/lib/message-template'
import { getTwilioConfig } from '../env'
import type {
  WhatsAppProvider,
  WhatsAppSendInput,
  WhatsAppSendResult,
} from './types'

interface TwilioMessageResponse {
  sid?: string
  status?: string
  code?: number
  message?: string
  more_info?: string
}

function normalizeWhatsAppAddress(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return trimmed
  if (trimmed.startsWith('whatsapp:')) return trimmed
  const digits = trimmed.replace(/[^\d+]/g, '')
  return `whatsapp:${digits.startsWith('+') ? digits : `+${digits}`}`
}

export const twilioWhatsAppProvider: WhatsAppProvider = {
  id: 'twilio',
  label: 'Twilio WhatsApp',
  simulated: false,

  async send(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    const config = getTwilioConfig()

    if (!config.accountSid || !config.authToken || !config.from) {
      throw new Error(
        'Twilio não configurado. Defina TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN e TWILIO_WHATSAPP_FROM.',
      )
    }

    const messageText = buildWhatsAppMessage(input)
    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`

    const body = new URLSearchParams({
      From: normalizeWhatsAppAddress(config.from),
      To: `whatsapp:+${input.to}`,
    })

    if (config.contentSid) {
      body.set('ContentSid', config.contentSid)
      body.set(
        'ContentVariables',
        JSON.stringify(
          Object.fromEntries(
            buildTemplateParameters(input).map((value, index) => [
              String(index + 1),
              value,
            ]),
          ),
        ),
      )
    } else {
      body.set('Body', messageText)
    }

    let response: Response
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      })
    } catch {
      throw new Error('Não foi possível conectar à API do Twilio.')
    }

    let payload: TwilioMessageResponse = {}
    try {
      payload = (await response.json()) as TwilioMessageResponse
    } catch {
      payload = {}
    }

    if (!response.ok) {
      const detail =
        payload.message ??
        (payload.code
          ? `Erro Twilio ${payload.code}`
          : `HTTP ${response.status}`)
      throw new Error(`Falha no envio pelo Twilio: ${detail}`)
    }

    return {
      providerMessageId: payload.sid ?? null,
      messageText,
    }
  },
}
