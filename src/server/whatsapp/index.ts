import type { MessagingProviderDto } from '#/lib/types'
import { getWhatsAppProviderId } from '../env'
import { cloudApiWhatsAppProvider } from './cloud-api'
import { manualWhatsAppProvider } from './manual'
import { mockWhatsAppProvider } from './mock'
import { twilioWhatsAppProvider } from './twilio'
import type { WhatsAppProvider } from './types'

export function getWhatsAppProviderInfo(): MessagingProviderDto {
  const id = getWhatsAppProviderId()

  if (id === 'cloud-api') {
    return {
      id: cloudApiWhatsAppProvider.id,
      label: cloudApiWhatsAppProvider.label,
      simulated: cloudApiWhatsAppProvider.simulated,
    }
  }

  if (id === 'twilio') {
    return {
      id: twilioWhatsAppProvider.id,
      label: twilioWhatsAppProvider.label,
      simulated: twilioWhatsAppProvider.simulated,
    }
  }

  if (id === 'manual') {
    return {
      id: manualWhatsAppProvider.id,
      label: manualWhatsAppProvider.label,
      simulated: manualWhatsAppProvider.simulated,
    }
  }

  return {
    id: mockWhatsAppProvider.id,
    label: mockWhatsAppProvider.label,
    simulated: mockWhatsAppProvider.simulated,
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  const id = getWhatsAppProviderId()

  if (id === 'cloud-api') {
    return cloudApiWhatsAppProvider
  }

  if (id === 'twilio') {
    return twilioWhatsAppProvider
  }

  if (id === 'manual') {
    return manualWhatsAppProvider
  }

  if (id !== 'mock') {
    throw new Error(
      `Provedor de WhatsApp desconhecido: "${id}". Use "mock", "cloud-api", "twilio" ou "manual".`,
    )
  }

  return mockWhatsAppProvider
}
