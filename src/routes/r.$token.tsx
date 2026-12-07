import { useState } from 'react'
import type { FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { getPublicDrawResult } from '#/server/functions/messaging'
import {
  addWishlistItem,
  deleteWishlistItem,
} from '#/server/functions/wishlist'
import { formatCurrency } from '#/lib/format'
import { amazonSearchUrl, isAmazonUrl } from '#/lib/wishlist'
import type { WishlistItemDto } from '#/lib/types'
import {
  ArrowRightIcon,
  GiftIcon,
  LockIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  TrashIcon,
} from '#/components/icons'
import { Button, Field, IconButton, Input, Textarea } from '#/components/ui'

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
  const { token } = Route.useParams()

  const [myWishlist, setMyWishlist] = useState<Array<WishlistItemDto>>(
    result?.myWishlist ?? [],
  )
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!result) return

    if (!title.trim()) {
      setFormError('Dê um nome ao presente que você gostaria de ganhar.')
      return
    }

    setSaving(true)
    setFormError(null)
    setFeedback(null)
    try {
      const item = await addWishlistItem({
        data: {
          token,
          title: title.trim(),
          url: url.trim(),
          notes: notes.trim(),
        },
      })
      setMyWishlist((current) => [...current, item])
      setTitle('')
      setUrl('')
      setNotes('')
      setFeedback('Desejo adicionado!')
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Não foi possível adicionar o desejo.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: WishlistItemDto) {
    setDeletingId(item.id)
    setFormError(null)
    setFeedback(null)
    try {
      await deleteWishlistItem({ data: { token, itemId: item.id } })
      setMyWishlist((current) =>
        current.filter((entry) => entry.id !== item.id),
      )
      setFeedback('Desejo removido.')
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Não foi possível remover o desejo.',
      )
    } finally {
      setDeletingId(null)
    }
  }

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

        {result ? (
          <>
            <section className="mt-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--panel-shadow)] sm:p-8">
              <h2 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-bold">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  <SparklesIcon size={18} />
                </span>
                Desejos de {result.receiverName}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Quem tirou {result.receiverName} pode usar esta lista como
                inspiração. 🤫
              </p>

              {result.receiverWishlist.length > 0 ? (
                <ul className="mt-5 space-y-3">
                  {result.receiverWishlist.map((item) => (
                    <WishlistItemRow key={item.id} item={item} />
                  ))}
                </ul>
              ) : (
                <p className="mt-5 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-4 text-center text-sm text-[var(--sea-ink-soft)]">
                  {result.receiverName} ainda não cadastrou desejos.
                </p>
              )}
            </section>

            <section className="mt-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[var(--panel-shadow)] sm:p-8">
              <h2 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-bold">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  <GiftIcon size={18} />
                </span>
                Meus desejos
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Cadastre o que você gostaria de ganhar. A pessoa que tirou você
                verá esta lista na página do resultado dela.
              </p>

              <form onSubmit={handleAdd} className="mt-5 space-y-3">
                <Field
                  label="O que você quer ganhar?"
                  htmlFor="wishlist-title"
                >
                  <Input
                    id="wishlist-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Fone Bluetooth"
                    maxLength={120}
                    disabled={saving}
                  />
                </Field>

                <Field
                  label="Link do presente (opcional)"
                  hint="Cole o link do produto (Amazon, Mercado Livre...)."
                  htmlFor="wishlist-url"
                >
                  <Input
                    id="wishlist-url"
                    type="url"
                    inputMode="url"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="https://..."
                    maxLength={500}
                    disabled={saving}
                  />
                </Field>

                <Field label="Observações (opcional)" htmlFor="wishlist-notes">
                  <Textarea
                    id="wishlist-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Cor, tamanho, modelo..."
                    maxLength={300}
                    disabled={saving}
                  />
                </Field>

                {formError ? (
                  <p className="text-sm font-medium text-[var(--danger)]">
                    {formError}
                  </p>
                ) : null}
                {feedback ? (
                  <p className="text-sm font-medium text-[var(--success)]">
                    {feedback}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  loading={saving}
                  leftIcon={<PlusIcon size={16} />}
                  className="w-full sm:w-auto"
                >
                  Adicionar desejo
                </Button>
              </form>

              {myWishlist.length > 0 ? (
                <ul className="mt-6 space-y-3">
                  {myWishlist.map((item) => (
                    <WishlistItemRow
                      key={item.id}
                      item={item}
                      deleting={deletingId === item.id}
                      onDelete={() => handleDelete(item)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-5 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-4 text-center text-sm text-[var(--sea-ink-soft)]">
                  Você ainda não cadastrou nenhum desejo.
                </p>
              )}
            </section>
          </>
        ) : null}

        <p className="mt-4 text-center text-xs text-[var(--sea-ink-soft)]">
          Este link é pessoal. Não compartilhe com outras pessoas.
        </p>
      </div>
    </main>
  )
}

function WishlistItemRow({
  item,
  onDelete,
  deleting = false,
}: {
  item: WishlistItemDto
  onDelete?: () => void
  deleting?: boolean
}) {
  const isAmazon = item.url ? isAmazonUrl(item.url) : false

  return (
    <li className="rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-[var(--sea-ink)]">{item.title}</p>
          {item.notes ? (
            <p className="mt-1 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
              {item.notes}
            </p>
          ) : null}
        </div>

        {onDelete ? (
          <IconButton
            label={`Remover ${item.title}`}
            variant="danger"
            onClick={onDelete}
            loading={deleting}
          >
            {!deleting ? <TrashIcon size={16} /> : null}
          </IconButton>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] transition hover:border-[var(--lagoon-deep)]"
          >
            {isAmazon ? 'Ver na Amazon' : 'Abrir link'}
            <ArrowRightIcon size={13} />
          </a>
        ) : null}

        {!isAmazon ? (
          <a
            href={amazonSearchUrl(item.title)}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink-soft)] transition hover:border-[var(--lagoon-deep)] hover:text-[var(--sea-ink)]"
          >
            <SearchIcon size={13} />
            Buscar na Amazon
          </a>
        ) : null}
      </div>
    </li>
  )
}
