import type { MessagingProviderDto } from '#/lib/types'
import { getSetting } from '../repositories/settings'
import { baileysWhatsAppProvider } from './baileys'
import { cloudApiWhatsAppProvider } from './cloud-api'
import { manualWhatsAppProvider } from './manual'
import { mockWhatsAppProvider } from './mock'
import { twilioWhatsAppProvider } from './twilio'
import type { WhatsAppProvider } from './types'

// Provedores que aparecem no seletor da interface.
const OPTION_PROVIDER_IDS = ['manual', 'baileys'] as const

// Implementações mantidas para compatibilidade (uso via env/legado),
// mas ocultas no seletor da interface.
const PROVIDERS: Record<string, WhatsAppProvider> = {
  manual: manualWhatsAppProvider,
  baileys: baileysWhatsAppProvider,
  mock: mockWhatsAppProvider,
  'cloud-api': cloudApiWhatsAppProvider,
  twilio: twilioWhatsAppProvider,
}

const DEFAULT_PROVIDER_ID = 'manual'
const KNOWN_PROVIDER_IDS = new Set(Object.keys(PROVIDERS))

export async function resolveWhatsAppProviderId(): Promise<string> {
  const fromDb = (await getSetting('whatsapp-provider'))?.trim().toLowerCase()
  if (fromDb && KNOWN_PROVIDER_IDS.has(fromDb)) return fromDb

  // Só considera a variável quando explicitamente definida.
  const fromEnv = process.env.WHATSAPP_PROVIDER?.trim().toLowerCase()
  if (fromEnv && KNOWN_PROVIDER_IDS.has(fromEnv)) return fromEnv

  return DEFAULT_PROVIDER_ID
}

export async function getWhatsAppProviderInfo(): Promise<MessagingProviderDto> {
  const id = await resolveWhatsAppProviderId()
  const provider = PROVIDERS[id] ?? manualWhatsAppProvider
  return { id: provider.id, label: provider.label, simulated: provider.simulated }
}

export async function getWhatsAppProvider(): Promise<WhatsAppProvider> {
  const id = await resolveWhatsAppProviderId()
  return PROVIDERS[id] ?? manualWhatsAppProvider
}

export function getProviderOptions(): Array<
  MessagingProviderDto & { available: boolean }
> {
  return OPTION_PROVIDER_IDS.map((id) => PROVIDERS[id]).map((p) => ({
    id: p.id,
    label: p.label,
    simulated: p.simulated,
    available: true,
  }))
}
