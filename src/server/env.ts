const DEV_SESSION_SECRET = 'secret-friend-dev-session-secret-change-me'
const DEV_ADMIN_PASSWORD = 'amigo-secreto'

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production'
}

export function getAdminPassword(): string {
  const configured = process.env.ADMIN_PASSWORD?.trim()
  if (configured) return configured

  if (isProduction()) {
    throw new Error(
      'ADMIN_PASSWORD não configurada. Defina a variável de ambiente antes de iniciar em produção.',
    )
  }

  return DEV_ADMIN_PASSWORD
}

export function usesDefaultAdminPassword(): boolean {
  return !process.env.ADMIN_PASSWORD?.trim() && !isProduction()
}

export function getDefaultDevPassword(): string | null {
  return usesDefaultAdminPassword() ? DEV_ADMIN_PASSWORD : null
}

export function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim()
  if (configured) return configured

  if (isProduction()) {
    throw new Error(
      'SESSION_SECRET não configurada. Defina a variável de ambiente antes de iniciar em produção.',
    )
  }

  return DEV_SESSION_SECRET
}

export function getWhatsAppProviderId(): string {
  return (process.env.WHATSAPP_PROVIDER ?? 'mock').trim().toLowerCase()
}

export function getBaileysWorkerConfig() {
  return {
    url: (process.env.BAILEYS_WORKER_URL ?? '').trim().replace(/\/$/, ''),
    secret: (process.env.BAILEYS_WORKER_SECRET ?? '').trim(),
  }
}

export function getWhatsAppCloudConfig() {
  return {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '',
    apiVersion: process.env.WHATSAPP_API_VERSION?.trim() || 'v23.0',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME?.trim() ?? '',
    templateLanguage: process.env.WHATSAPP_TEMPLATE_LANG?.trim() || 'pt_BR',
  }
}

export function getTwilioConfig() {
  return {
    accountSid: process.env.TWILIO_ACCOUNT_SID?.trim() ?? '',
    authToken: process.env.TWILIO_AUTH_TOKEN?.trim() ?? '',
    from: process.env.TWILIO_WHATSAPP_FROM?.trim() ?? '',
    contentSid: process.env.TWILIO_CONTENT_SID?.trim() ?? '',
  }
}
