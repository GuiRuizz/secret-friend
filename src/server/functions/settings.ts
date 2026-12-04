import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const colorThemeSchema = z.object({
  value: z
    .string()
    .max(40)
    .regex(/^(green|ocean|violet|amber|rose|custom:#[0-9a-fA-F]{6})$/),
})

export const getSiteColorTheme = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { getSetting } = await import('#/server/repositories/settings')
    return (await getSetting('color-theme')) ?? 'green'
  },
)

export const setSiteColorTheme = createServerFn({ method: 'POST' })
  .validator(colorThemeSchema)
  .handler(async ({ data }) => {
    const { assertAdmin } = await import('#/server/auth')
    const { setSetting } = await import('#/server/repositories/settings')
    assertAdmin()
    await setSetting('color-theme', data.value)
    return { ok: true as const }
  })
