import { beforeEach, describe, expect, it } from 'vitest'
import { decryptSecret, encryptSecret, hashSecret } from './crypto'
import { exec, newId, nowIso, resetDbForTests } from './db'
import { executeDraw, resetDraw, revealDraw } from './services/draw'
import {
  getMessageHistory,
  getPublicDrawResult,
  sendMessage,
} from './services/messaging'
import {
  addWishlistItemForToken,
  deleteWishlistItemForToken,
} from './services/wishlist'
import { getSignupEvent, submitSignup } from './services/signup'
import { getWhatsAppProviderInfo } from './whatsapp'
import {
  createEventRecord,
  setEventSignupDeadline,
  setEventSignupToken,
} from './repositories/events'
import { createFamilyRecord } from './repositories/families'
import { createParticipantRecord } from './repositories/participants'
import {
  getDrawRecordByEvent,
  listAssignmentRecords,
} from './repositories/draws'
import { listMessageRecords } from './repositories/messages'

async function seedUser() {
  const id = newId()
  await exec(
    `INSERT INTO users (id, email, name, avatar_url, created_at, updated_at)
     VALUES (?, ?, ?, NULL, ?, ?)`,
    [id, `user-${id}@test.local`, 'Usuário Teste', nowIso(), nowIso()],
  )
  return { id }
}

async function seedEvent(restrictFamily = false) {
  const user = await seedUser()
  const event = await createEventRecord({
    ownerUserId: user.id,
    name: 'Amigo Secreto Teste',
    description: '',
    eventDate: '2026-12-20',
    suggestedGiftCents: null,
  })

  const family = await createFamilyRecord({
    eventId: event.id,
    name: 'Família Teste',
    allowSameFamily: !restrictFamily,
  })

  const participants = []
  for (const [index, name] of ['Ana', 'Bruno', 'Carla'].entries()) {
    participants.push(
      await createParticipantRecord({
        eventId: event.id,
        familyId: family.id,
        name,
        phone: `55119123456${index.toString().padStart(2, '0')}`,
      }),
    )
  }

  return { event, family, participants, ownerUserId: user.id }
}

beforeEach(async () => {
  await resetDbForTests(':memory:')
  // Força o simulador nos testes (a interface padrão agora é manual/baileys).
  process.env.WHATSAPP_PROVIDER = 'mock'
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
  it('persiste o sorteio, cria mensagens pendentes e permite revelar ciclos', async () => {
    const { event, participants, ownerUserId } = await seedEvent()
    const result = await executeDraw(event.id, ownerUserId)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.draw.participantCount).toBe(3)
    expect(result.draw.cycleCount).toBeGreaterThanOrEqual(1)

    const storedDraw = await getDrawRecordByEvent(event.id)
    expect(storedDraw).not.toBeNull()

    const assignments = await listAssignmentRecords(storedDraw!.id)
    expect(assignments).toHaveLength(participants.length)
    for (const assignment of assignments) {
      expect(assignment.receiverCiphertext).not.toContain('participant')
    }

    const messages = await listMessageRecords(storedDraw!.id)
    expect(messages).toHaveLength(participants.length)
    expect(messages.every((message) => message.status === 'pending')).toBe(true)

    const reveal = await revealDraw(event.id, ownerUserId)
    expect(reveal.cycles.length).toBeGreaterThanOrEqual(1)
    for (const cycle of reveal.cycles) {
      expect(cycle.names.length).toBeGreaterThanOrEqual(3)
      expect(cycle.startName).toBe(cycle.names[0])
    }
  })

  it('bloqueia um segundo sorteio para o mesmo evento', async () => {
    const { event, ownerUserId } = await seedEvent()
    expect((await executeDraw(event.id, ownerUserId)).ok).toBe(true)

    const second = await executeDraw(event.id, ownerUserId)
    expect(second.ok).toBe(false)
  })

  it('permite refazer o sorteio mesmo depois de enviar mensagens', async () => {
    const { event, ownerUserId } = await seedEvent()
    await executeDraw(event.id, ownerUserId)

    const draw = (await getDrawRecordByEvent(event.id))!
    const message = (await listMessageRecords(draw.id))[0]
    await sendMessage(message.id, ownerUserId)

    expect((await resetDraw(event.id, ownerUserId)).ok).toBe(true)
    expect(await getDrawRecordByEvent(event.id)).toBeNull()
  })

  it('permite refazer quando nenhuma mensagem foi enviada', async () => {
    const { event, ownerUserId } = await seedEvent()
    expect((await executeDraw(event.id, ownerUserId)).ok).toBe(true)
    expect((await resetDraw(event.id, ownerUserId)).ok).toBe(true)
    expect(await getDrawRecordByEvent(event.id)).toBeNull()
    expect((await executeDraw(event.id, ownerUserId)).ok).toBe(true)
  })
})

describe('messaging service', () => {
  it('envia a mensagem individual pelo simulador e não duplica o envio', async () => {
    const { event, ownerUserId } = await seedEvent()
    await executeDraw(event.id, ownerUserId)

    const draw = (await getDrawRecordByEvent(event.id))!
    const message = (await listMessageRecords(draw.id))[0]

    expect((await getWhatsAppProviderInfo()).simulated).toBe(true)

    const first = await sendMessage(message.id, ownerUserId)
    expect(first.ok).toBe(true)
    expect(first.message.status).toBe('sent')
    expect(first.message.attempts).toBe(1)

    const second = await sendMessage(message.id, ownerUserId)
    expect(second.ok).toBe(true)
    expect(second.alreadySent).toBe(true)
    expect(second.message.attempts).toBe(1)

    const history = await getMessageHistory(event.id, ownerUserId)
    expect(history.some((item) => item.status === 'sent')).toBe(true)
  })

  it('permite reenviar uma mensagem que falhou', async () => {
    const { event, participants, ownerUserId } = await seedEvent()
    await executeDraw(event.id, ownerUserId)

    const draw = (await getDrawRecordByEvent(event.id))!
    const message = (await listMessageRecords(draw.id)).find(
      (item) => item.participantId === participants[0].id,
    )!

    process.env.MOCK_WHATSAPP_FAIL_PHONE = participants[0].phone

    const failed = await sendMessage(message.id, ownerUserId)
    expect(failed.ok).toBe(false)
    expect(failed.message.status).toBe('failed')
    expect(failed.message.attempts).toBe(1)

    delete process.env.MOCK_WHATSAPP_FAIL_PHONE

    const retried = await sendMessage(message.id, ownerUserId)
    expect(retried.ok).toBe(true)
    expect(retried.message.status).toBe('sent')
    expect(retried.message.attempts).toBe(2)
  })
})

describe('wishlist', () => {
  it('permite cadastrar desejos e mostra para quem tirou a pessoa', async () => {
    const { event, ownerUserId } = await seedEvent()
    await executeDraw(event.id, ownerUserId)

    const draw = (await getDrawRecordByEvent(event.id))!
    const messages = await listMessageRecords(draw.id)
    const giverMessage = messages[0]

    const giverResult = (await getPublicDrawResult(giverMessage.publicToken!))!
    expect(giverResult.receiverWishlist).toHaveLength(0)
    expect(giverResult.myWishlist).toHaveLength(0)

    // Mensagem do participante que foi tirado pelo giver (para editar os desejos dele).
    const receiverMessage = messages.find(
      (message) => message.participantName === giverResult.receiverName,
    )!

    const item = await addWishlistItemForToken({
      token: receiverMessage.publicToken!,
      title: 'Fone Bluetooth',
      url: 'https://www.amazon.com.br/dp/B000TESTE',
      notes: 'Cor preta',
    })
    expect(item.title).toBe('Fone Bluetooth')

    const updatedGiverResult = (await getPublicDrawResult(
      giverMessage.publicToken!,
    ))!
    expect(updatedGiverResult.receiverWishlist).toHaveLength(1)
    expect(updatedGiverResult.receiverWishlist[0].title).toBe('Fone Bluetooth')
    expect(updatedGiverResult.myWishlist).toHaveLength(0)

    const receiverOwnResult = (await getPublicDrawResult(
      receiverMessage.publicToken!,
    ))!
    expect(receiverOwnResult.myWishlist).toHaveLength(1)

    await deleteWishlistItemForToken(receiverMessage.publicToken!, item.id)
    const afterDelete = (await getPublicDrawResult(
      receiverMessage.publicToken!,
    ))!
    expect(afterDelete.myWishlist).toHaveLength(0)
  })

  it('rejeita token inválido e links com esquema perigoso', async () => {
    await expect(
      addWishlistItemForToken({ token: 'token-invalido-123', title: 'X' }),
    ).rejects.toThrow()

    const { event, ownerUserId } = await seedEvent()
    await executeDraw(event.id, ownerUserId)
    const messages = await listMessageRecords(
      (await getDrawRecordByEvent(event.id))!.id,
    )

    await expect(
      addWishlistItemForToken({
        token: messages[0].publicToken!,
        title: 'Perigoso',
        url: 'javascript:alert(1)',
      }),
    ).rejects.toThrow()
  })
})

describe('signup link', () => {
  it('permite cadastro público por link e salva desejos', async () => {
    const { event, family } = await seedEvent()
    const token = 'signup-token-test-1234567890'
    await setEventSignupToken(event.id, event.ownerUserId!, token)

    const info = await getSignupEvent(token)
    expect(info).not.toBeNull()
    expect(info!.eventName).toBe('Amigo Secreto Teste')
    expect(info!.acceptingSignups).toBe(true)
    expect(info!.families.map((f) => f.id)).toContain(family.id)

    const result = await submitSignup(token, {
      name: 'Novo Participante',
      phone: '5511999990000',
      familyId: family.id,
      wishlist: [
        { title: 'Livro', url: 'https://www.amazon.com.br/dp/123' },
        { title: 'Caneca', notes: 'Azul' },
      ],
    })
    expect(result.ok).toBe(true)

    // participante foi criado
    const draw = await executeDraw(event.id, event.ownerUserId!)
    expect(draw.ok).toBe(true)
    const stored = await getDrawRecordByEvent(event.id)
    const messages = await listMessageRecords(stored!.id)
    const novo = messages.find((m) => m.participantName === 'Novo Participante')
    expect(novo).toBeTruthy()

    // desejos foram salvos (token público da mensagem do novo participante)
    const publicResult = await getPublicDrawResult(novo!.publicToken!)
    expect(publicResult).not.toBeNull()
    expect(publicResult!.myWishlist.map((i) => i.title)).toEqual(
      expect.arrayContaining(['Livro', 'Caneca']),
    )
  })

  it('bloqueia cadastro quando o link é inválido ou o sorteio já existe', async () => {
    expect(await getSignupEvent('token-inexistente-123')).toBeNull()

    const { event, family, ownerUserId } = await seedEvent()
    const token = 'signup-token-test-9999999999'
    await setEventSignupToken(event.id, ownerUserId, token)
    await executeDraw(event.id, ownerUserId)

    const info = await getSignupEvent(token)
    expect(info?.acceptingSignups).toBe(false)

    await expect(
      submitSignup(token, {
        name: 'Tarde',
        phone: '5511988880000',
        familyId: family.id,
        wishlist: [],
      }),
    ).rejects.toThrow()
  })

  it('aceita cadastro antes do prazo e bloqueia depois', async () => {
    const { event, family, ownerUserId } = await seedEvent()
    const token = 'signup-token-test-prazo-123456'
    await setEventSignupToken(event.id, ownerUserId, token)

    const future = new Date(Date.now() + 60_000).toISOString()
    await setEventSignupDeadline(event.id, ownerUserId, future)
    const open = await getSignupEvent(token)
    expect(open?.acceptingSignups).toBe(true)
    expect(open?.signupDeadline).toBe(future)

    const past = new Date(Date.now() - 60_000).toISOString()
    await setEventSignupDeadline(event.id, ownerUserId, past)
    const closed = await getSignupEvent(token)
    expect(closed?.acceptingSignups).toBe(false)
    expect(closed?.closedReason).toBe('deadline')

    await expect(
      submitSignup(token, {
        name: 'Atrasado',
        phone: '5511977770000',
        familyId: family.id,
        wishlist: [],
      }),
    ).rejects.toThrow('prazo')
  })
})

describe('participants', () => {
  it('permite cadastrar o mesmo numero de WhatsApp para participantes diferentes', async () => {
    const { event, family, participants } = await seedEvent()
    const sharedPhone = participants[0].phone

    const minor = await createParticipantRecord({
      eventId: event.id,
      familyId: family.id,
      name: 'Crianca',
      phone: sharedPhone,
    })

    expect(minor.phone).toBe(sharedPhone)
  })
})

