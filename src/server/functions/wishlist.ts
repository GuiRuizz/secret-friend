import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const tokenSchema = z.string().min(10)

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .refine(
    (value) => !value || /^https?:\/\//i.test(value),
    'Informe um link começando com http:// ou https://.',
  )
  .refine((value) => {
    if (!value) return true
    try {
      new URL(value)
      return true
    } catch {
      return false
    }
  }, 'Link inválido.')

const addWishlistItemSchema = z.object({
  token: tokenSchema,
  title: z.string().trim().min(1, 'Informe o nome do presente.').max(120),
  url: optionalUrlSchema,
  notes: z.string().trim().max(300).optional(),
})

const deleteWishlistItemSchema = z.object({
  token: tokenSchema,
  itemId: z.string().min(1),
})

export const addWishlistItem = createServerFn({ method: 'POST' })
  .validator(addWishlistItemSchema)
  .handler(async ({ data }) => {
    const { addWishlistItemForToken } = await import('#/server/services/wishlist')
    return addWishlistItemForToken(data)
  })

export const deleteWishlistItem = createServerFn({ method: 'POST' })
  .validator(deleteWishlistItemSchema)
  .handler(async ({ data }) => {
    const { deleteWishlistItemForToken } = await import(
      '#/server/services/wishlist'
    )
    return deleteWishlistItemForToken(data.token, data.itemId)
  })
