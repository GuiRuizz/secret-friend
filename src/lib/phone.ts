/**
 * Normaliza um telefone para o formato E.164 sem o "+".
 * Aceita números brasileiros com ou sem DDD/DDI e números internacionais.
 */
export function normalizePhone(input: string): string {
  const trimmed = input.trim()
  const hasInternationalPrefix =
    trimmed.startsWith('+') || trimmed.startsWith('00')
  const digits = trimmed.replace(/\D/g, '').replace(/^00/, '')

  if (!digits) {
    throw new Error('Informe o número de WhatsApp.')
  }

  let normalized = digits

  // Brasil: DDD + número (10 ou 11 dígitos) sem prefixo internacional
  // -> adiciona o DDI 55. Com "+" ou "00" o número é tratado como completo.
  if (
    !hasInternationalPrefix &&
    (digits.length === 10 || digits.length === 11)
  ) {
    normalized = `55${digits}`
  }

  if (hasInternationalPrefix) {
    // Números internacionais têm tamanhos variados (E.164 permite 8 a 15).
    if (normalized.length < 8 || normalized.length > 15) {
      throw new Error(
        'Número de WhatsApp inválido. Use o formato internacional.',
      )
    }
    return normalized
  }

  if (normalized.length < 12 || normalized.length > 15) {
    throw new Error(
      'Celular inválido. Use DDD + número, por exemplo (11) 91234-5678.',
    )
  }

  if (normalized.startsWith('55')) {
    const national = normalized.slice(2)
    if (national.length !== 10 && national.length !== 11) {
      throw new Error(
        'Celular brasileiro inválido. Use DDD + número, por exemplo (11) 91234-5678.',
      )
    }

    const ddd = Number(national.slice(0, 2))
    if (!Number.isInteger(ddd) || ddd < 11 || ddd > 99) {
      throw new Error('DDD inválido. Use um DDD brasileiro válido.')
    }
  }

  return normalized
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')

  if (digits.startsWith('55')) {
    const national = digits.slice(2)
    if (national.length === 11) {
      return `+55 (${national.slice(0, 2)}) ${national.slice(2, 7)}-${national.slice(7)}`
    }
    if (national.length === 10) {
      return `+55 (${national.slice(0, 2)}) ${national.slice(2, 6)}-${national.slice(6)}`
    }
  }

  return `+${digits}`
}

/**
 * Mascara o telefone para exibição em listas, preservando apenas o final.
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')

  if (digits.startsWith('55')) {
    const national = digits.slice(2)
    if (national.length === 11) {
      return `+55 (${national.slice(0, 2)}) ${national.slice(2, 3)}****-${national.slice(7)}`
    }
    if (national.length === 10) {
      return `+55 (${national.slice(0, 2)}) ****-${national.slice(6)}`
    }
  }

  if (digits.length > 4) {
    return `+${digits.slice(0, 2)} **** ${digits.slice(-2)}`
  }

  return `+${digits}`
}

export function phoneToWhatsApp(phone: string): string {
  return phone.replace(/\D/g, '')
}
