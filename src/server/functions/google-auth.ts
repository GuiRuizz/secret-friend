import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const callbackSchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
})

export const completeGoogleLogin = createServerFn({ method: 'POST' })
  .validator(callbackSchema)
  .handler(async ({ data }) => {
    const {
      consumeOAuthState,
      createSession,
      findOrCreateGoogleUser,
      getAppUrl,
      isGoogleAuthConfigured,
      setSessionCookie,
    } = await import('#/server/auth')

    if (data.error) {
      throw new Error('Login com Google cancelado ou não autorizado.')
    }
    if (!data.code || !data.state) {
      throw new Error('Resposta inválida do Google.')
    }
    if (!isGoogleAuthConfigured()) {
      throw new Error('Login com Google não configurado.')
    }

    const oauthState = await consumeOAuthState(data.state)
    if (!oauthState) {
      throw new Error('Sessão de login expirada. Tente novamente.')
    }

    const appUrl = getAppUrl()
    const callbackUrl = new URL('/auth/google/callback', appUrl)

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: data.code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: callbackUrl.toString(),
        grant_type: 'authorization_code',
        code_verifier: oauthState.codeVerifier,
      }),
    })

    if (!tokenRes.ok) {
      throw new Error('Não foi possível validar o login com Google.')
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string }
    if (!tokenJson.access_token) {
      throw new Error('Resposta de token inválida do Google.')
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    })
    if (!profileRes.ok) {
      throw new Error('Não foi possível obter seu perfil do Google.')
    }

    const profile = (await profileRes.json()) as {
      sub: string
      email: string
      email_verified?: boolean
      name?: string
      picture?: string
    }

    const user = await findOrCreateGoogleUser(profile)
    const sessionToken = await createSession(user.id)
    setSessionCookie(sessionToken)

    const redirectTo =
      oauthState.redirectTo && oauthState.redirectTo.startsWith('/') && !oauthState.redirectTo.startsWith('//')
        ? oauthState.redirectTo
        : '/'
    return { ok: true as const, redirectTo }
  })
