import { normalizePhone } from '#/lib/phone'
import { createEventRecord } from '../repositories/events'
import { createFamilyRecord } from '../repositories/families'
import { createParticipantRecord } from '../repositories/participants'

interface DemoFamily {
  name: string
  allowSameFamily: boolean
  participants: Array<{ name: string; phone: string }>
}

export async function createDemoEvent(ownerUserId: string): Promise<{ eventId: string }> {
  const event = await createEventRecord({
    ownerUserId,
    name: 'Amigo Secreto 2026',
    description:
      'Evento de exemplo com três famílias e nove participantes. Personalize ou exclua quando quiser.',
    eventDate: `${new Date().getFullYear() + 1}-12-20`,
    suggestedGiftCents: 15000,
  })

  const families: Array<DemoFamily> = [
    {
      name: 'Família Silva',
      allowSameFamily: true,
      participants: [
        { name: 'João Silva', phone: '11999990001' },
        { name: 'Maria Silva', phone: '11999990002' },
        { name: 'Pedro Silva', phone: '11999990003' },
      ],
    },
    {
      name: 'Família Santos',
      allowSameFamily: false,
      participants: [
        { name: 'Carlos Santos', phone: '11999990004' },
        { name: 'Ana Santos', phone: '11999990005' },
        { name: 'Lucas Santos', phone: '11999990006' },
      ],
    },
    {
      name: 'Família Oliveira',
      allowSameFamily: true,
      participants: [
        { name: 'Roberto Oliveira', phone: '11999990007' },
        { name: 'Fernanda Oliveira', phone: '11999990008' },
        { name: 'Gabriel Oliveira', phone: '11999990009' },
      ],
    },
  ]

  for (const family of families) {
    const familyRecord = await createFamilyRecord({
      eventId: event.id,
      name: family.name,
      allowSameFamily: family.allowSameFamily,
    })

    for (const participant of family.participants) {
      await createParticipantRecord({
        eventId: event.id,
        familyId: familyRecord.id,
        name: participant.name,
        phone: normalizePhone(participant.phone),
      })
    }
  }

  return { eventId: event.id }
}
