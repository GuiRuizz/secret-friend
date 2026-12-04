import { buildWhatsAppMessage } from '#/lib/message-template'
import type {
  WhatsAppProvider,
  WhatsAppSendInput,
  WhatsAppSendResult,
} from './types'

export const manualWhatsAppProvider: WhatsAppProvider = {
  id: 'manual',
  label: 'Manual (wa.me)',
  simulated: false,

  async send(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    // O envio manual é tratado pelo fluxo dedicado (abrir WhatsApp + marcar como enviada).
    return {
      providerMessageId: null,
      messageText: buildWhatsAppMessage(input),
    }
  },
}
