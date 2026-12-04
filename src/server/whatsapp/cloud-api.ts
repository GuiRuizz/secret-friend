import {
  buildTemplateParameters,
  buildWhatsAppMessage,
} from '#/lib/message-template'
import { getWhatsAppCloudConfig } from '../env'
import type {
  WhatsAppProvider,
  WhatsAppSendInput,
  WhatsAppSendResult,
} from './types'

interface CloudApiResponse {
  messages?: Array<{ id?: string }>
  error?: {
    message?: string
    type?: string
    code?: number
    error_data?: { details?: string }
  }
}

export const cloudApiWhatsAppProvider: WhatsAppProvider = {
  id: 'cloud-api',
  label: 'WhatsApp Business Cloud API',
  simulated: false,

  async send(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    const config = getWhatsAppCloudConfig()

    if (!config.accessToken || !config.phoneNumberId) {
      throw new Error(
        'WhatsApp Cloud API não configurada. Defina WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID.',
      )
    }

    const messageText = buildWhatsAppMessage(input)
    const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`

    const body = config.templateName
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: input.to,
          type: 'template',
          template: {
            name: config.templateName,
            language: { code: config.templateLanguage },
            components: [
              {
                type: 'body',
                parameters: buildTemplateParameters(input).map((text) => ({
                  type: 'text',
                  text,
                })),
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: input.to,
          type: 'text',
          text: {
            preview_url: false,
            body: messageText,
          },
        }

    let response: Response
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })
    } catch {
      throw new Error('Não foi possível conectar à API do WhatsApp.')
    }

    let payload: CloudApiResponse = {}
    try {
      payload = (await response.json()) as CloudApiResponse
    } catch {
      payload = {}
    }

    if (!response.ok) {
      const detail =
        payload.error?.error_data?.details ??
        payload.error?.message ??
        `HTTP ${response.status}`
      throw new Error(`Falha no envio pelo WhatsApp: ${detail}`)
    }

    return {
      providerMessageId: payload.messages?.[0]?.id ?? null,
      messageText,
    }
  },
}
