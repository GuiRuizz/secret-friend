import { createFileRoute } from '@tanstack/react-router'
import { getPublicDrawResult } from '#/server/functions/messaging'
import { formatCurrency } from '#/lib/format'
import { GiftIcon, LockIcon, SparklesIcon } from '#/components/icons'

export const Route = createFileRoute('/r/$token')({
  loader: async ({ params }) => {
    const result = await getPublicDrawResult({ data: { token: params.token } })
    return { result }
  },
  head: () => ({
    meta: [
      { title: 'Seu amigo secreto' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: PublicResultPage,
})

function PublicResultPage() {
  const { result } = Route.useLoaderData()

  return (
    <main className="min-h-screen bg-[var(--page-bg)] px-4 py-10 text-[var(--sea-ink)] sm:py-16">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2 text-[var(--lagoon-deep)]">
          <GiftIcon size={22} />
          <span className="text-sm font-bold tracking-wide uppercase">
            Amigo Secreto
          </span>
        </div>

        <div className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--panel-shadow)] sm:p-8">
          {!result ? (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
                <LockIcon size={24} />
              </p>
              <h1 className="mt-4 font-[var(--font-display)] text-2xl font-bold">
                Link inválido ou expirado
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Não encontramos este resultado. Confira se você abriu o link
                completo que recebeu no WhatsApp.
              </p>
            </div>
          ) : (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                <SparklesIcon size={24} />
              </p>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-[var(--sea-ink-soft)]">
                {result.eventName}
              </p>
              <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold sm:text-4xl">
                Olá, {result.giverName}!
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Você tirou no amigo secreto:
              </p>

                            <div className="mt-6 rounded-3xl border border-[var(--chip-line)] bg-[linear-gradient(180deg,var(--accent-soft),white)] px-5 py-7">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--lagoon-deep)]">
                  Seu amigo secreto é
                </p>
                <p className="mt-3 font-[var(--font-display)] text-3xl font-bold text-[var(--sea-ink)] sm:text-4xl">
                  {result.receiverName}
                </p>
                {result.suggestedGiftCents ? (
                  <p className="mt-4 inline-flex rounded-full border border-[var(--chip-line)] bg-[var(--surface-strong)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink-soft)]">
                    Valor sugerido: {formatCurrency(result.suggestedGiftCents)}
                  </p>
                ) : null}
              </div>

              <p className="mt-6 text-sm text-[var(--sea-ink-soft)]">
                Guarde segredo e prepare um presente especial. 🎁
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-[var(--sea-ink-soft)]">
          Este link é pessoal. Não compartilhe com outras pessoas.
        </p>
      </div>
    </main>
  )
}
