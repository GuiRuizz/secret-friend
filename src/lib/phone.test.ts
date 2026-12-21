import { describe, expect, it } from 'vitest'
import {
  PHONE_COUNTRIES,
  applyPhoneMask,
  formatPhone,
  maskPhone,
  normalizePhone,
  phoneFieldNational,
  phoneFieldValue,
} from './phone'

describe('normalizePhone', () => {
  it('adiciona o DDI do Brasil para números nacionais', () => {
    expect(normalizePhone('(11) 91234-5678')).toBe('5511912345678')
    expect(normalizePhone('11912345678')).toBe('5511912345678')
    expect(normalizePhone('5511912345678')).toBe('5511912345678')
  })

  it('aceita números internacionais', () => {
    expect(normalizePhone('+1 415 555 2671')).toBe('14155552671')
  })

  it('rejeita DDD inválido', () => {
    expect(() => normalizePhone('01912345678')).toThrow(/DDD/i)
  })

  it('rejeita números vazios ou curtos', () => {
    expect(() => normalizePhone('')).toThrow()
    expect(() => normalizePhone('123')).toThrow()
  })
})

describe('formatPhone / maskPhone', () => {
  it('formata celular brasileiro', () => {
    expect(formatPhone('5511912345678')).toBe('+55 (11) 91234-5678')
  })

  it('mascara o número para exibição', () => {
    expect(maskPhone('5511912345678')).toBe('+55 (11) 9****-5678')
  })
})

describe('máscara por país', () => {
  const country = (code: string) =>
    PHONE_COUNTRIES.find((item) => item.code === code)!

  it('Brasil alterna entre fixo e celular', () => {
    expect(applyPhoneMask('1132345678', country('BR'))).toBe('(11) 3234-5678')
    expect(applyPhoneMask('11912345678', country('BR'))).toBe('(11) 91234-5678')
    expect(applyPhoneMask('119', country('BR'))).toBe('(11) 9')
    expect(applyPhoneMask('+55 11 91234-5678', country('BR'))).toBe(
      '(11) 91234-5678',
    )
    expect(applyPhoneMask('119123456789999', country('BR'))).toBe(
      '(11) 91234-5678',
    )
  })

  it('gera um valor que o servidor normaliza', () => {
    const br = phoneFieldValue('11912345678', country('BR'))
    expect(normalizePhone(br)).toBe('5511912345678')

    const pt = phoneFieldValue('912345678', country('PT'))
    expect(pt).toBe('+351 912 345 678')
    expect(normalizePhone(pt)).toBe('351912345678')
    expect(phoneFieldNational(pt, country('PT'))).toBe('912 345 678')

    const us = phoneFieldValue('4155552671', country('US'))
    expect(normalizePhone(us)).toBe('14155552671')
  })

  it('outro país não aplica máscara', () => {
    expect(phoneFieldValue('+33 6 12 34 56 78', country('OTHER'))).toBe(
      '+33 6 12 34 56 78',
    )
  })
})
