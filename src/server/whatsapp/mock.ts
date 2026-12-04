import { randomUUID } from 'node:crypto'
import { buildWhatsAppMessage } from '#/lib/message-template'
import { maskPhone } from '#/lib/phone'
import type {
  WhatsAppProvider,
  WhatsAppSendInput,
  WhatsAppSendResult,
} from './types'

/**
 * Provedor de desenvolvimento. Não faz chamadas externas, mas registra o
 * envio e permite simular falhas para testar o fluxo de reenvio.
 */
export const mockWhatsAppProvider: WhatsAppProvider = {
  id: 'mock',
  label: 'Simulador local',
  simulated: true,

  async send(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    const messageText = buildWhatsAppMessage(input)
    const failPhone = process.env.MOCK_WHATSAPP_FAIL_PHONE?.replace(/\D/g, '')

    if (failPhone && input.to === failPhone) {
      throw new Error('Falha simulada pelo simulador local.')
    }

    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[whatsapp:mock] mensagem para ${maskPhone(input.to)} registrada (${messageText.length} caracteres)`,
      )
    }

    await Promise.resolve()

    return {
      providerMessageId: `mock_${randomUUID()}`,
      messageText,
    }
  },
}
