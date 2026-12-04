import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

export const getAuthInfo = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { getAuthInfo: getInfo } = await import('#/server/auth')
    return getInfo()
  },
)

export const login = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      password: z.string().min(1, 'Informe a senha.'),
    }),
  )
  .handler(async ({ data }) => {
    const { handleLogin } = await import('#/server/auth')
    return handleLogin(data.password)
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  const { handleLogout } = await import('#/server/auth')
  return handleLogout()
})
