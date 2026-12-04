import { createFileRoute, redirect } from '@tanstack/react-router'
import { completeGoogleLogin } from '#/server/functions/google-auth'

export const Route = createFileRoute('/auth/google/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    code: typeof search.code === 'string' ? search.code : undefined,
    state: typeof search.state === 'string' ? search.state : undefined,
    error: typeof search.error === 'string' ? search.error : undefined,
  }),
  loaderDeps: ({ search }) => search,
  
  loader: async ({ deps }) => {
    let result

    try {
      result = await completeGoogleLogin({ data: deps })
    } catch (error) {
      console.error('[Google Login] Erro ao autenticar:', error)

      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Não foi possível entrar com Google.'

      return { error: message }
    }

    throw redirect({
      to: result.redirectTo || '/',
    })
  },

  component: GoogleCallbackPage,
})

function GoogleCallbackPage() {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
  const { error } = Route.useLoaderData() as { error?: string }
  return (
    <main className="min-h-screen bg-[var(--page-bg)] px-4 py-10 text-[var(--sea-ink)]">
      <div className="mx-auto max-w-md rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--panel-shadow)]">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--kicker)]">
          Entrando
        </p>
        <h1 className="mt-2 text-xl font-semibold">Login com Google</h1>
        <p className="mt-3 text-sm text-[var(--sea-ink-soft)]">
          {error ?? 'Concluindo seu acesso...'}
        </p>
        {error ? (
          <a
            href="/login"
            className="mt-4 inline-flex rounded-xl bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-white"
          >
            Voltar para o login
          </a>
        ) : null}
      </div>
    </main>
  )
}
