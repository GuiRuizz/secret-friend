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
    await assertAdmin()
    await setSetting('color-theme', data.value)
    return { ok: true as const }
  })

const providerSchema = z.object({
  provider: z.enum(['manual', 'baileys']),
})

export const getMessagingSettings = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('#/server/auth')
  await requireUser()
  const { getWhatsAppProviderInfo, getProviderOptions } = await import('#/server/whatsapp')
  const info = await getWhatsAppProviderInfo()
  return { current: info, options: getProviderOptions() }
})

export const setMessagingProvider = createServerFn({ method: 'POST' })
  .validator(providerSchema)
  .handler(async ({ data }) => {
    const { requireUser } = await import('#/server/auth')
    const { setSetting } = await import('#/server/repositories/settings')
    await requireUser()
    await setSetting('whatsapp-provider', data.provider)
    return { ok: true as const }
  })

async function workerRequest(path: string, userId: string, method = 'GET') {
  const { getBaileysWorkerConfig } = await import('#/server/env')
  const { url, secret } = getBaileysWorkerConfig()
  if (!url) {
    throw new Error('BAILEYS_WORKER_URL não configurada.')
  }
  const res = await fetch(`${url}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(secret ? { authorization: `Bearer ${secret}` } : {}),
    },
    body: method === 'GET' ? undefined : JSON.stringify({ userId }),
  })
  const text = await res.text()
  let payload: any = null
  try { payload = text ? JSON.parse(text) : null } catch {}
  if (!res.ok) {
    throw new Error(payload?.error || payload?.message || text || `HTTP ${res.status}`)
  }
  return payload
}

export const getBaileysStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('#/server/auth')
  const user = await requireUser()
  try {
    return await workerRequest(`/status?userId=${encodeURIComponent(user.id)}`, user.id, 'GET')
  } catch (error) {
    return { status: 'unavailable', error: error instanceof Error ? error.message : 'Worker indisponível' }
  }
})

export const startBaileysSession = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireUser } = await import('#/server/auth')
  const user = await requireUser()
  return await workerRequest('/session/start', user.id, 'POST')
})

export const logoutBaileysSession = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireUser } = await import('#/server/auth')
  const user = await requireUser()
  return await workerRequest('/session/logout', user.id, 'POST')
})
