import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { decryptSecret, encryptSecret, hashSecret } from './crypto'
import { closeDb, resetDbForTests } from './db'
import { executeDraw, resetDraw, revealDraw } from './services/draw'
import { getMessageHistory, sendMessage } from './services/messaging'
import { getWhatsAppProviderInfo } from './whatsapp'
import { createEventRecord } from './repositories/events'
import { createFamilyRecord } from './repositories/families'
import { createParticipantRecord } from './repositories/participants'
import {
  getDrawRecordByEvent,
  listAssignmentRecords,
} from './repositories/draws'
import { listMessageRecords } from './repositories/messages'

function seedEvent(restrictFamily = false) {
  const event = createEventRecord({
    name: 'Amigo Secreto Teste',
    description: '',
    eventDate: '2026-12-20',
    suggestedGiftCents: null,
  })

  const family = createFamilyRecord({
    eventId: event.id,
    name: 'Família Teste',
    allowSameFamily: !restrictFamily,
  })

  const participants = ['Ana', 'Bruno', 'Carla'].map((name, index) =>
    createParticipantRecord({
      eventId: event.id,
      familyId: family.id,
      name,
      phone: `55119123456${index.toString().padStart(2, '0')}`,
    }),
  )

  return { event, family, participants }
}

beforeEach(() => {
  resetDbForTests(':memory:')
  delete process.env.WHATSAPP_PROVIDER
  delete process.env.MOCK_WHATSAPP_FAIL_PHONE
})

describe('crypto', () => {
  it('criptografa e descriptografa o resultado', () => {
    const encrypted = encryptSecret('participante-123')
    expect(encrypted.ciphertext).not.toContain('participante-123')
    expect(decryptSecret(encrypted)).toBe('participante-123')
  })

  it('detecta adulteração do conteúdo', () => {
    const encrypted = encryptSecret('participante-123')
    expect(() =>
      decryptSecret({ ...encrypted, ciphertext: 'conteudo-adulterado' }),
    ).toThrow()
  })

  it('gera hashes determinísticos para unicidade', () => {
    expect(hashSecret('a')).toBe(hashSecret('a'))
    expect(hashSecret('a')).not.toBe(hashSecret('b'))
  })
})

describe('draw service', () => {
  it('persiste o sorteio, cria mensagens pendentes e permite revelar ciclos', () => {
    const { event, participants } = seedEvent()
    const result = executeDraw(event.id)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.draw.participantCount).toBe(3)
    expect(result.draw.cycleCount).toBeGreaterThanOrEqual(1)

    const storedDraw = getDrawRecordByEvent(event.id)
    expect(storedDraw).not.toBeNull()

    const assignments = listAssignmentRecords(storedDraw!.id)
    expect(assignments).toHaveLength(participants.length)
    for (const assignment of assignments) {
      expect(assignment.receiverCiphertext).not.toContain('participant')
    }

    const messages = listMessageRecords(storedDraw!.id)
    expect(messages).toHaveLength(participants.length)
    expect(messages.every((message) => message.status === 'pending')).toBe(true)

    const reveal = revealDraw(event.id)
    expect(reveal.cycles.length).toBeGreaterThanOrEqual(1)
    for (const cycle of reveal.cycles) {
      expect(cycle.names.length).toBeGreaterThanOrEqual(3)
      expect(cycle.startName).toBe(cycle.names[0])
    }
  })

  it('bloqueia um segundo sorteio para o mesmo evento', () => {
    const { event } = seedEvent()
    expect(executeDraw(event.id).ok).toBe(true)

    const second = executeDraw(event.id)
    expect(second.ok).toBe(false)
  })

  it('permite refazer o sorteio mesmo depois de enviar mensagens', async () => {
    const { event } = seedEvent()
    executeDraw(event.id)

    const draw = getDrawRecordByEvent(event.id)!
    const message = listMessageRecords(draw.id)[0]
    await sendMessage(message.id)

    expect(resetDraw(event.id).ok).toBe(true)
    expect(getDrawRecordByEvent(event.id)).toBeNull()
  })

  it('permite refazer quando nenhuma mensagem foi enviada', () => {
    const { event } = seedEvent()
    expect(executeDraw(event.id).ok).toBe(true)
    expect(resetDraw(event.id).ok).toBe(true)
    expect(getDrawRecordByEvent(event.id)).toBeNull()
    expect(executeDraw(event.id).ok).toBe(true)
  })
})

describe('messaging service', () => {
  it('envia a mensagem individual pelo simulador e não duplica o envio', async () => {
    const { event } = seedEvent()
    executeDraw(event.id)

    const draw = getDrawRecordByEvent(event.id)!
    const message = listMessageRecords(draw.id)[0]

    expect(getWhatsAppProviderInfo().simulated).toBe(true)

    const first = await sendMessage(message.id)
    expect(first.ok).toBe(true)
    expect(first.message.status).toBe('sent')
    expect(first.message.attempts).toBe(1)

    const second = await sendMessage(message.id)
    expect(second.ok).toBe(true)
    expect(second.alreadySent).toBe(true)
    expect(second.message.attempts).toBe(1)

    const history = getMessageHistory(event.id)
    expect(history.some((item) => item.status === 'sent')).toBe(true)
  })

  it('permite reenviar uma mensagem que falhou', async () => {
    const { event, participants } = seedEvent()
    executeDraw(event.id)

    const draw = getDrawRecordByEvent(event.id)!
    const message = listMessageRecords(draw.id).find(
      (item) => item.participantId === participants[0].id,
    )!

    process.env.MOCK_WHATSAPP_FAIL_PHONE = participants[0].phone

    const failed = await sendMessage(message.id)
    expect(failed.ok).toBe(false)
    expect(failed.message.status).toBe('failed')
    expect(failed.message.attempts).toBe(1)

    delete process.env.MOCK_WHATSAPP_FAIL_PHONE

    const retried = await sendMessage(message.id)
    expect(retried.ok).toBe(true)
    expect(retried.message.status).toBe('sent')
    expect(retried.message.attempts).toBe(2)
  })
})

describe('participants', () => {
  it('permite cadastrar o mesmo número de WhatsApp para participantes diferentes', () => {
    const { event, family, participants } = seedEvent()
    const sharedPhone = participants[0].phone

    const minor = createParticipantRecord({
      eventId: event.id,
      familyId: family.id,
      name: 'Criança',
      phone: sharedPhone,
    })

    expect(minor.phone).toBe(sharedPhone)
  })
})

afterAll(() => {
  closeDb()
})
