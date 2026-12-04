import { createFileRoute, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import { getAuthInfo, getGoogleLoginUrl } from '#/server/functions/auth'
import { GiftIcon, ShieldIcon, SparklesIcon, WhatsAppIcon } from '#/components/icons'
import { Alert, Button, Card } from '#/components/ui'
import ThemeToggle from '#/components/ThemeToggle'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const target =
      typeof search.redirect === 'string' &&
      search.redirect.startsWith('/') &&
      !search.redirect.startsWith('//')
        ? search.redirect
        : undefined
    return target ? { redirect: target } : {}
  },
  beforeLoad: async ({ search }) => {
    const auth = await getAuthInfo()
    if (auth.authenticated) {
      throw redirect({ to: search.redirect || '/' })
    }
    return { googleEnabled: auth.googleEnabled }
  },
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const { googleEnabled } = Route.useRouteContext()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onGoogleLogin() {
    setError(null)
    setLoading(true)
    try {
      const { url } = await getGoogleLoginUrl({ data: { redirectTo: search.redirect } })
      window.location.href = url
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Não foi possível iniciar o login com Google.',
      )
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[var(--page-bg)] px-4 py-6 text-[var(--sea-ink)] sm:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex justify-end sm:mb-6">
          <ThemeToggle />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
          <Card className="relative overflow-hidden p-6 sm:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(79,184,178,0.22),transparent_34%),radial-gradient(circle_at_82%_24%,rgba(247,201,72,0.18),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.5),transparent)]" />
            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--surface-strong)] px-3 py-2 text-sm font-semibold text-[var(--lagoon-deep)] shadow-[0_8px_20px_rgba(30,90,72,0.08)]">
                <GiftIcon size={16} className="text-[var(--terracotta)]" />
                Amigo Secreto da Família
              </div>

              <h1 className="mt-6 max-w-xl font-[var(--font-display)] text-4xl leading-[1.05] font-bold tracking-tight text-[var(--sea-ink)] sm:text-5xl">
                Organize o sorteio sem{' '}
                <span className="text-[var(--lagoon-deep)]">dor de cabeça</span>.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--sea-ink-soft)] sm:text-lg">
                Entre com sua conta Google para criar seus eventos, cadastrar famílias,
                fazer o sorteio e enviar os resultados pelo WhatsApp.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <Feature
                  icon={<ShieldIcon size={18} />}
                  title="Sorteio protegido"
                  text="Restrições por família, sem auto-sorteio e sem ciclos de duas pessoas."
                />
                <Feature
                  icon={<WhatsAppIcon size={18} />}
                  title="Envio pelo WhatsApp"
                  text="Cada participante recebe o próprio resultado, com link secreto no modo manual."
                />
                <Feature
                  icon={<SparklesIcon size={18} />}
                  title="Rápido de montar"
                  text="Copie famílias de eventos anteriores e refaça o sorteio quando precisar."
                />
                <Feature
                  icon={<GiftIcon size={18} />}
                  title="Seus eventos"
                  text="Cada conta possui apenas os próprios eventos e participantes."
                />
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <p className="text-xs font-bold tracking-[0.18em] text-[var(--kicker)] uppercase">
              Acesso
            </p>
            <h2 className="mt-2 font-[var(--font-display)] text-2xl font-bold text-[var(--sea-ink)]">
              Entrar
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
              Use sua conta Google para acessar seu painel.
            </p>

            {error ? (
              <Alert tone="danger" className="mt-5">
                {error}
              </Alert>
            ) : null}

            {!googleEnabled ? (
              <Alert tone="warning" className="mt-5">
                Login com Google não configurado. Defina <code>GOOGLE_CLIENT_ID</code> e{' '}
                <code>GOOGLE_CLIENT_SECRET</code> no ambiente.
              </Alert>
            ) : null}

            <div className="mt-6 space-y-4">
              <Button
                type="button"
                onClick={onGoogleLogin}
                loading={loading}
                disabled={!googleEnabled}
                className="w-full"
                size="lg"
              >
                <GoogleIcon />
                Entrar com Google
              </Button>

              <p className="text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                Ao entrar, sua conta será criada automaticamente no primeiro acesso.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </main>
  )
}

function Feature({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode
  title: string
  text: string
}) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] p-4">
      <div className="flex items-center gap-2 text-[var(--lagoon-deep)]">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
          {icon}
        </span>
        <p className="text-sm font-semibold text-[var(--sea-ink)]">{title}</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">{text}</p>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.41 3.04-7.45Z"/>
      <path fill="#34A853" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.92.62-2.1.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.997 9.997 0 0 0 12 22Z"/>
      <path fill="#FBBC05" d="M6.3 13.75A6 6 0 0 1 5.99 12c0-.61.11-1.2.31-1.75V7.61H2.89A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.39l3.22-2.64Z"/>
      <path fill="#EA4335" d="M12 5.96c1.5 0 2.85.52 3.91 1.53l2.93-2.93C16.96 2.9 14.65 2 12 2A9.997 9.997 0 0 0 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.29 5.7-4.29Z"/>
    </svg>
  )
}

