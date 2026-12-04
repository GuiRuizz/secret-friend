export interface MessageTemplateInput {
  giverName: string
  receiverName: string
}

/**
 * A mensagem contém apenas o resultado individual do participante.
 * Nunca inclua a lista completa de sorteios nesta função.
 */
export function buildWhatsAppMessage({
  giverName,
  receiverName,
}: MessageTemplateInput): string {
  return [
    `Olá, ${giverName}! 🎉`,
    '',
    'Seu amigo secreto foi sorteado!',
    '',
    `Você tirou: *${receiverName}*.`,
    '',
    'Prepare seu presente e mantenha o segredo! 🤫🎁',
    '',
    'Feliz Amigo Secreto!',
  ].join('\n')
}

export function buildTemplateParameters({
  giverName,
  receiverName,
}: MessageTemplateInput): Array<string> {
  return [giverName, receiverName]
}
