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

export interface PhoneCountry {
  code: string
  name: string
  ddi: string
  /** `#` = dígito. `null` = sem máscara (número internacional livre). */
  mask: string | null
}

// shortcut: lista curta dos países mais comuns; adicionar aqui quando precisar de outro.
export const PHONE_COUNTRIES: Array<PhoneCountry> = [
  { code: 'BR', name: 'Brasil', ddi: '55', mask: '(##) #####-####' },
  { code: 'PT', name: 'Portugal', ddi: '351', mask: '### ### ###' },
  { code: 'US', name: 'EUA / Canadá', ddi: '1', mask: '(###) ###-####' },
  { code: 'AR', name: 'Argentina', ddi: '54', mask: '# ## ####-####' },
  { code: 'UY', name: 'Uruguai', ddi: '598', mask: '## ### ###' },
  { code: 'PY', name: 'Paraguai', ddi: '595', mask: '### ### ###' },
  { code: 'CL', name: 'Chile', ddi: '56', mask: '# #### ####' },
  { code: 'MX', name: 'México', ddi: '52', mask: '## #### ####' },
  { code: 'ES', name: 'Espanha', ddi: '34', mask: '### ## ## ##' },
  { code: 'IT', name: 'Itália', ddi: '39', mask: '### ### ####' },
  { code: 'FR', name: 'França', ddi: '33', mask: '# ## ## ## ##' },
  { code: 'DE', name: 'Alemanha', ddi: '49', mask: '#### ########' },
  { code: 'GB', name: 'Reino Unido', ddi: '44', mask: '#### ######' },
  { code: 'JP', name: 'Japão', ddi: '81', mask: '## #### ####' },
  { code: 'OTHER', name: 'Outro país', ddi: '', mask: null },
]

/** Aplica a máscara aos dígitos, parando no último dígito digitado. */
export function applyPhoneMask(input: string, country: PhoneCountry): string {
  if (!country.mask) return input
  let digits = input.replace(/\D/g, '')
  // Colou o número completo (+55 11 9...): descarta o DDI do país escolhido.
  if (input.trim().startsWith('+') && digits.startsWith(country.ddi)) {
    digits = digits.slice(country.ddi.length)
  }
  // Brasil: fixo (10 dígitos) usa 4+4; celular (11) usa 5+4.
  const mask =
    country.code === 'BR' && digits.length <= 10
      ? '(##) ####-####'
      : country.mask
  let out = ''
  for (const char of mask) {
    if (!digits) break
    if (char === '#') {
      out += digits[0]
      digits = digits.slice(1)
    } else {
      out += char
    }
  }
  return out
}

/**
 * Valor enviado ao servidor: Brasil vai sem DDI (o servidor valida DDD);
 * os outros vão com `+DDI`, que o `normalizePhone` trata como internacional.
 */
export function phoneFieldValue(
  national: string,
  country: PhoneCountry,
): string {
  if (!country.mask) return national
  const masked = applyPhoneMask(national, country)
  if (!masked || country.code === 'BR') return masked
  return `+${country.ddi} ${masked}`
}

/** Parte nacional de um valor gerado por `phoneFieldValue`, para exibir no campo. */
export function phoneFieldNational(
  value: string,
  country: PhoneCountry,
): string {
  if (!country.mask || country.code === 'BR') return value
  const prefix = `+${country.ddi} `
  return value.startsWith(prefix) ? value.slice(prefix.length) : value
}
