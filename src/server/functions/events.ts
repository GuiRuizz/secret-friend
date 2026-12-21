import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const eventIdSchema = z.object({
  eventId: z.string().min(1),
})

const eventInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do evento precisa ter pelo menos 2 caracteres.')
    .max(120, 'O nome do evento pode ter no máximo 120 caracteres.'),
  description: z
    .string()
    .trim()
    .max(2000, 'A descrição pode ter no máximo 2000 caracteres.')
    .default(''),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
    .nullable(),
  suggestedGiftCents: z.number().int().min(0).max(100_000_000).nullable(),
  copyFamiliesFromEventId: z.string().min(1).nullable().optional(),
  copyParticipants: z.boolean().optional(),
})

const familyInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome da família precisa ter pelo menos 2 caracteres.')
    .max(80, 'O nome da família pode ter no máximo 80 caracteres.'),
  allowSameFamily: z.boolean(),
})

const participantInputSchema = z.object({
  familyId: z.string().min(1, 'Selecione uma família.'),
  name: z
    .string()
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 caracteres.')
    .max(120, 'O nome pode ter no máximo 120 caracteres.'),
  phone: z.string().min(8, 'Informe um número de WhatsApp válido.'),
})

export const listEvents = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { handleListEvents } = await import('#/server/handlers/events')
    return handleListEvents()
  },
)

export const getEventWorkspace = createServerFn({ method: 'GET' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleGetEventWorkspace } = await import('#/server/handlers/events')
    return handleGetEventWorkspace(data.eventId)
  })

export const createEvent = createServerFn({ method: 'POST' })
  .validator(eventInputSchema)
  .handler(async ({ data }) => {
    const { handleCreateEvent } = await import('#/server/handlers/events')
    return handleCreateEvent(data)
  })

export const updateEvent = createServerFn({ method: 'POST' })
  .validator(z.object({ eventId: z.string().min(1), input: eventInputSchema }))
  .handler(async ({ data }) => {
    const { handleUpdateEvent } = await import('#/server/handlers/events')
    return handleUpdateEvent(data.eventId, data.input)
  })

export const deleteEvent = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleDeleteEvent } = await import('#/server/handlers/events')
    return handleDeleteEvent(data.eventId)
  })

export const createFamily = createServerFn({ method: 'POST' })
  .validator(z.object({ eventId: z.string().min(1), input: familyInputSchema }))
  .handler(async ({ data }) => {
    const { handleCreateFamily } = await import('#/server/handlers/events')
    return handleCreateFamily(data.eventId, data.input)
  })

export const updateFamily = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      familyId: z.string().min(1),
      input: familyInputSchema,
    }),
  )
  .handler(async ({ data }) => {
    const { handleUpdateFamily } = await import('#/server/handlers/events')
    return handleUpdateFamily(data.eventId, data.familyId, data.input)
  })

export const deleteFamily = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      familyId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const { handleDeleteFamily } = await import('#/server/handlers/events')
    return handleDeleteFamily(data.eventId, data.familyId)
  })

export const createParticipant = createServerFn({ method: 'POST' })
  .validator(
    z.object({ eventId: z.string().min(1), input: participantInputSchema }),
  )
  .handler(async ({ data }) => {
    const { handleCreateParticipant } = await import('#/server/handlers/events')
    return handleCreateParticipant(data.eventId, data.input)
  })

export const updateParticipant = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      participantId: z.string().min(1),
      input: participantInputSchema,
    }),
  )
  .handler(async ({ data }) => {
    const { handleUpdateParticipant } = await import('#/server/handlers/events')
    return handleUpdateParticipant(data.eventId, data.participantId, data.input)
  })

export const deleteParticipant = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      participantId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const { handleDeleteParticipant } = await import('#/server/handlers/events')
    return handleDeleteParticipant(data.eventId, data.participantId)
  })

export const seedDemoEvent = createServerFn({ method: 'POST' }).handler(
  async () => {
    const { handleSeedDemoEvent } = await import('#/server/handlers/events')
    return handleSeedDemoEvent()
  },
)

export const listFamilyTemplates = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { handleListFamilyTemplates } =
      await import('#/server/handlers/events')
    return handleListFamilyTemplates()
  },
)

export const enableSignupLink = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleEnableSignupLink } = await import('#/server/handlers/events')
    return handleEnableSignupLink(data.eventId)
  })

export const regenerateSignupLink = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleRegenerateSignupLink } = await import('#/server/handlers/events')
    return handleRegenerateSignupLink(data.eventId)
  })

export const setSignupDeadline = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      deadline: z.iso.datetime({ offset: true }).nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { handleSetSignupDeadline } = await import('#/server/handlers/events')
    return handleSetSignupDeadline(data.eventId, data.deadline)
  })

export const disableSignupLink = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleDisableSignupLink } = await import('#/server/handlers/events')
    return handleDisableSignupLink(data.eventId)
  })
