import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const tokenSchema = z.string().min(10)

const wishlistItemSchema = z.object({
  title: z.string().trim().max(120).optional().default(''),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((value) => !value || /^https?:\/\//i.test(value), {
      message: 'Use um link começando com http:// ou https://.',
    }),
  notes: z.string().trim().max(300).optional().default(''),
})

const submitSignupSchema = z.object({
  token: tokenSchema,
  name: z
    .string()
    .trim()
    .min(2, 'Informe seu nome (pelo menos 2 caracteres).')
    .max(120),
  phone: z.string().trim().min(8, 'Informe um número de WhatsApp válido.'),
  familyId: z.string().min(1, 'Selecione uma família.'),
  wishlist: z.array(wishlistItemSchema).max(20).optional().default([]),
})

export const getSignupEvent = createServerFn({ method: 'GET' })
  .validator(z.object({ token: tokenSchema }))
  .handler(async ({ data }) => {
    const { getSignupEvent: getSignupEventService } = await import(
      '#/server/services/signup'
    )
    return getSignupEventService(data.token)
  })

export const submitSignup = createServerFn({ method: 'POST' })
  .validator(submitSignupSchema)
  .handler(async ({ data }) => {
    const { submitSignup: submitSignupService } = await import(
      '#/server/services/signup'
    )
    return submitSignupService(data.token, {
      name: data.name,
      phone: data.phone,
      familyId: data.familyId,
      wishlist: data.wishlist,
    })
  })
