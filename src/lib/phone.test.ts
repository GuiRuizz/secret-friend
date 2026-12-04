import { describe, expect, it } from 'vitest'
import { formatPhone, maskPhone, normalizePhone } from './phone'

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
