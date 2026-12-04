import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const eventIdSchema = z.object({
  eventId: z.string().min(1),
})

export const executeDraw = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleExecuteDraw } = await import('#/server/handlers/draw')
    return handleExecuteDraw(data.eventId)
  })

export const revealDraw = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      eventId: z.string().min(1),
      confirm: z.literal(true),
    }),
  )
  .handler(async ({ data }) => {
    const { handleRevealDraw } = await import('#/server/handlers/draw')
    return handleRevealDraw(data.eventId, data.confirm)
  })

export const resetDraw = createServerFn({ method: 'POST' })
  .validator(eventIdSchema)
  .handler(async ({ data }) => {
    const { handleResetDraw } = await import('#/server/handlers/draw')
    return handleResetDraw(data.eventId)
  })
