import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const messageIdSchema = z.object({
  messageId: z.string().min(1),
})

export const sendMessage = createServerFn({ method: 'POST' })
  .validator(messageIdSchema)
  .handler(async ({ data }) => {
    const { handleSendMessage } = await import('#/server/handlers/messaging')
    return handleSendMessage(data.messageId)
  })

export const getMessageHistory = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      eventId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    const { handleGetMessageHistory } =
      await import('#/server/handlers/messaging')
    return handleGetMessageHistory(data.eventId)
  })

export const getManualSendData = createServerFn({ method: 'POST' })
  .validator(messageIdSchema)
  .handler(async ({ data }) => {
    const { handleGetManualSendData } =
      await import('#/server/handlers/messaging')
    return handleGetManualSendData(data.messageId)
  })

export const markMessageSentManually = createServerFn({ method: 'POST' })
  .validator(messageIdSchema)
  .handler(async ({ data }) => {
    const { handleMarkMessageSentManually } =
      await import('#/server/handlers/messaging')
    return handleMarkMessageSentManually(data.messageId)
  })

export const getPublicDrawResult = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      token: z.string().min(10),
    }),
  )
  .handler(async ({ data }) => {
    const { handleGetPublicDrawResult } =
      await import('#/server/handlers/messaging')
    return handleGetPublicDrawResult(data.token)
  })
