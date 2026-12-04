import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

export const getAuthInfo = createServerFn({ method: 'GET' }).handler(async () => {
  const { getAuthInfo: getInfo, cleanupAuthArtifacts } = await import('#/server/auth')
  await cleanupAuthArtifacts().catch(() => {})
  return getInfo()
})

export const getGoogleLoginUrl = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      redirectTo: z
        .string()
        .optional()
        .refine((value) => !value || (value.startsWith('/') && !value.startsWith('//')), {
          message: 'Redirecionamento inválido.',
        }),
    }),
  )
  .handler(async ({ data }) => {
    const { createOAuthState, createPkceChallenge, getAppUrl, isGoogleAuthConfigured } =
      await import('#/server/auth')

    if (!isGoogleAuthConfigured()) {
      throw new Error(
        'Login com Google não configurado. Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET.',
      )
    }

    const { state, codeVerifier } = await createOAuthState(data.redirectTo ?? null)
    const challenge = await createPkceChallenge(codeVerifier)
    const appUrl = getAppUrl()
    const callbackUrl = new URL('/auth/google/callback', appUrl)

    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!.trim())
    url.searchParams.set('redirect_uri', callbackUrl.toString())
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'openid email profile')
    url.searchParams.set('state', state)
    url.searchParams.set('code_challenge', challenge)
    url.searchParams.set('code_challenge_method', 'S256')
    url.searchParams.set('prompt', 'select_account')
    url.searchParams.set('access_type', 'online')

    return { url: url.toString() }
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  const { handleLogout } = await import('#/server/auth')
  return handleLogout()
})
