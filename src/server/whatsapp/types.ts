export interface WhatsAppSendInput {
  to: string
  giverName: string
  receiverName: string
  userId?: string
  resultUrl?: string
}

export interface WhatsAppSendResult {
  providerMessageId: string | null
  messageText: string
}

export interface WhatsAppProvider {
  id: string
  label: string
  simulated: boolean
  send: (input: WhatsAppSendInput) => Promise<WhatsAppSendResult>
}
