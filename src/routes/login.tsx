import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { getAuthInfo, login } from '#/server/functions/auth'
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  GiftIcon,
  KeyIcon,
  LockIcon,
  ShieldIcon,
  SparklesIcon,
  WhatsAppIcon,
} from '#/components/icons'
import { Alert, Button, Card, Field, Input } from '#/components/ui'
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
    return { demoPassword: auth.demoPassword }
  },
  component: LoginPage,
})

function LoginPage() {
  const router = useRouter()
  const search = Route.useSearch()
  const { demoPassword } = Route.useRouteContext()
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await login({ data: { password } })
      await router.invalidate()
      await router.navigate({ to: search.redirect || '/' })
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Não foi possível entrar. Tente novamente.',
      )
    } finally {
      setLoading(false)
    }
  }

  const devPassword = demoPassword

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:py-16">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(79,184,178,0.35),transparent_68%)]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(47,106,74,0.22),transparent_68%)]" />

      <div className="relative grid w-full max-w-5xl gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <section className="hidden lg:block">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3.5 py-1.5 text-xs font-bold tracking-wide text-[var(--kicker)]">
            <GiftIcon size={15} />
            AMIGO SECRETO
          </div>
          <h1 className="display-title max-w-lg text-5xl font-bold leading-[1.02] tracking-tight text-[var(--sea-ink)]">
            Sorteio justo, mensagens no WhatsApp e zero dor de cabeça.
          </h1>
          <p className="mt-5 max-w-md text-base text-[var(--sea-ink-soft)]">
            Cadastre as famílias, defina quem pode tirar quem e deixe o sorteio
            inteligente cuidar do resto. Cada pessoa recebe apenas o próprio
            resultado.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              {
                icon: <SparklesIcon size={17} />,
                text: 'Sorteio com restrições por família e sem ciclos de duas pessoas.',
              },
              {
                icon: <WhatsAppIcon size={17} />,
                text: 'Envio individual pelo WhatsApp, com histórico e reenvio.',
              },
              {
                icon: <ShieldIcon size={17} />,
                text: 'Resultados criptografados e painel protegido por senha.',
              },
            ].map((item) => (
              <li
                key={item.text}
                className="flex items-start gap-3 text-sm text-[var(--sea-ink-soft)]"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  {item.icon}
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </section>

        <Card className="rise-in p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="island-kicker">Painel do organizador</p>
              <h2 className="display-title mt-2 text-3xl font-bold text-[var(--sea-ink)]">
                Entrar
              </h2>
              <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">
                Acesso restrito a quem organiza o amigo secreto.
              </p>
            </div>
            <ThemeToggle />
          </div>

          <form className="mt-7 space-y-4" onSubmit={onSubmit}>
            <Field label="Senha do organizador" htmlFor="admin-password">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sea-ink-soft)]">
                  <LockIcon size={17} />
                </span>
                <Input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pl-10 pr-11"
                  placeholder="Digite a senha"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--sea-ink-soft)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--sea-ink)]"
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? (
                    <EyeOffIcon size={17} />
                  ) : (
                    <EyeIcon size={17} />
                  )}
                </button>
              </div>
            </Field>

            {error ? (
              <Alert tone="danger" title="Não foi possível entrar">
                {error}
              </Alert>
            ) : null}

            {devPassword ? (
              <Alert tone="info" title="Ambiente de desenvolvimento">
                A senha padrão é{' '}
                <code className="font-bold">{devPassword}</code>. Defina{' '}
                <code>ADMIN_PASSWORD</code> no ambiente para alterá-la.
              </Alert>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
              leftIcon={!loading ? <KeyIcon size={18} /> : undefined}
            >
              Entrar no painel
            </Button>
          </form>

          <p className="mt-6 flex items-start gap-2 border-t border-[var(--line)] pt-5 text-xs text-[var(--sea-ink-soft)]">
            <AlertCircleIcon size={15} className="mt-0.5 shrink-0" />
            Nenhum participante tem acesso a este painel. Os resultados são
            enviados somente para o WhatsApp de cada pessoa.
          </p>
        </Card>
      </div>
    </main>
  )
}
