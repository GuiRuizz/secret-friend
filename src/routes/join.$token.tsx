import { useState } from 'react'
import type { FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { getSignupEvent, submitSignup } from '#/server/functions/signup'
import { formatCurrency, formatDateTime } from '#/lib/format'
import { amazonSearchUrl } from '#/lib/wishlist'
import { PhoneInput } from '#/components/PhoneInput'
import {
  GiftIcon,
  LockIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
  UserIcon,
} from '#/components/icons'
import {
  Button,
  Field,
  IconButton,
  Input,
  Select,
} from '#/components/ui'

interface WishDraft {
  id: string
  title: string
  url: string
}

function newWish(): WishDraft {
  return { id: Math.random().toString(36).slice(2), title: '', url: '' }
}

export const Route = createFileRoute('/join/$token')({
  loader: async ({ params }) => {
    const event = await getSignupEvent({ data: { token: params.token } })
    return { event }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.event
          ? `Participar — ${loaderData.event.eventName}`
          : 'Cadastro no Amigo Secreto',
      },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: JoinPage,
})

function JoinPage() {
  const { event } = Route.useLoaderData()
  const { token } = Route.useParams()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [familyId, setFamilyId] = useState(event?.families[0]?.id ?? '')
  const [wishes, setWishes] = useState<Array<WishDraft>>([newWish()])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [doneName, setDoneName] = useState<string | null>(null)

  function updateWish(id: string, patch: Partial<WishDraft>) {
    setWishes((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  function removeWish(id: string) {
    setWishes((current) => current.filter((item) => item.id !== id))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!event) return
    setError(null)

    if (name.trim().length < 2) {
      setError('Informe seu nome (pelo menos 2 caracteres).')
      return
    }
    if (!phone.trim()) {
      setError('Informe seu número de WhatsApp.')
      return
    }
    if (!familyId) {
      setError('Selecione sua família/grupo.')
      return
    }

    const wishlist = wishes
      .filter((item) => item.title.trim())
      .map((item) => ({
        title: item.title.trim(),
        url: item.url.trim() || undefined,
        notes: '',
      }))

    setSaving(true)
    try {
      const result = await submitSignup({
        data: { token, name: name.trim(), phone: phone.trim(), familyId, wishlist },
      })
      setDoneName(result.participantName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir o cadastro.')
    } finally {
      setSaving(false)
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
          {!event ? (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
                <LockIcon size={24} />
              </p>
              <h1 className="mt-4 font-[var(--font-display)] text-2xl font-bold">
                Link inválido ou desativado
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Este link de cadastro não está disponível. Peça um novo link ao
                organizador do evento.
              </p>
            </div>
          ) : doneName ? (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
                <SparklesIcon size={24} />
              </p>
              <h1 className="mt-4 font-[var(--font-display)] text-2xl font-bold">
                Tudo certo, {doneName}!
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Você foi cadastrado(a) no <strong>{event.eventName}</strong>.
                Quando o sorteio acontecer, você vai receber o resultado no
                WhatsApp.
              </p>
              {wishes.some((w) => w.title.trim()) ? (
                <p className="mt-3 text-sm text-[var(--sea-ink-soft)]">
                  Seus desejos foram salvos. 🎁
                </p>
              ) : null}
            </div>
          ) : !event.acceptingSignups ? (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
                <LockIcon size={24} />
              </p>
              <h1 className="mt-4 font-[var(--font-display)] text-2xl font-bold">
                Inscrições encerradas
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                {event.closedReason === 'deadline' ? (
                  <>
                    O prazo para entrar no <strong>{event.eventName}</strong>{' '}
                    terminou em {formatDateTime(event.signupDeadline)}. Fale com
                    o organizador se ainda quiser participar.
                  </>
                ) : (
                  <>
                    O sorteio do <strong>{event.eventName}</strong> já foi
                    realizado, então novas inscrições não são mais aceitas.
                  </>
                )}
              </p>
            </div>
          ) : event.families.length === 0 ? (
            <div className="text-center">
              <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)]">
                <UserIcon size={24} />
              </p>
              <h1 className="mt-4 font-[var(--font-display)] text-2xl font-bold">
                Cadastro indisponível
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                O organizador ainda não configurou os grupos/famílias deste
                evento. Tente novamente mais tarde.
              </p>
            </div>
          ) : (
            <>
              <div className="text-center">
                <p className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  <SparklesIcon size={24} />
                </p>
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-[var(--sea-ink-soft)]">
                  {event.eventName}
                </p>
                <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold">
                  Participe do amigo secreto
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                  Preencha seus dados para entrar no sorteio.
                  {event.suggestedGiftCents ? (
                    <>
                      {' '}Valor sugerido do presente:{' '}
                      <strong>{formatCurrency(event.suggestedGiftCents)}</strong>.
                    </>
                  ) : null}
                </p>
                {event.signupDeadline ? (
                  <p className="mt-2 text-sm font-semibold text-[var(--lagoon-deep)]">
                    Inscrições até {formatDateTime(event.signupDeadline)}
                  </p>
                ) : null}
              </div>

              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <Field label="Seu nome" htmlFor="join-name">
                  <Input
                    id="join-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Maria Silva"
                    maxLength={120}
                    required
                    disabled={saving}
                  />
                </Field>

                <Field
                  label="Seu WhatsApp"
                  htmlFor="join-phone"
                  hint="Escolha o país e digite o número com DDD/código de área."
                >
                  <PhoneInput
                    id="join-phone"
                    value={phone}
                    onChange={setPhone}
                    disabled={saving}
                  />
                </Field>

                <Field
                  label="Família / grupo"
                  htmlFor="join-family"
                  hint="Selecione o grupo ao qual você pertence."
                >
                  <Select
                    id="join-family"
                    value={familyId}
                    onChange={(e) => setFamilyId(e.target.value)}
                    required
                    disabled={saving}
                  >
                    {event.families.map((family) => (
                      <option key={family.id} value={family.id}>
                        {family.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                <div className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--sea-ink)]">
                        O que você gostaria de ganhar? (opcional)
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                        Quem tirar você vai ver essa lista. Você pode colar um
                        link da Amazon ou de outra loja.
                      </p>
                    </div>
                    <a
                      href={amazonSearchUrl(name || 'presente')}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="shrink-0 text-xs font-semibold text-[var(--lagoon-deep)] underline"
                    >
                      Ver na Amazon
                    </a>
                  </div>

                  <div className="mt-4 space-y-3">
                    {wishes.map((wish, index) => (
                      <div
                        key={wish.id}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-3"
                      >
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1 space-y-2">
                            <Input
                              value={wish.title}
                              onChange={(e) =>
                                updateWish(wish.id, { title: e.target.value })
                              }
                              placeholder={`Desejo ${index + 1} (ex.: Fone Bluetooth)`}
                              maxLength={120}
                              disabled={saving}
                              aria-label={`Nome do desejo ${index + 1}`}
                            />
                            <Input
                              value={wish.url}
                              onChange={(e) =>
                                updateWish(wish.id, { url: e.target.value })
                              }
                              placeholder="Link do produto (opcional, https://...)"
                              maxLength={500}
                              disabled={saving}
                              aria-label={`Link do desejo ${index + 1}`}
                              inputMode="url"
                            />
                          </div>
                          {wishes.length > 1 ? (
                            <IconButton
                              label="Remover desejo"
                              variant="danger"
                              onClick={() => removeWish(wish.id)}
                              disabled={saving}
                            >
                              <TrashIcon size={16} />
                            </IconButton>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  {wishes.length < 10 ? (
                    <button
                      type="button"
                      onClick={() => setWishes((c) => [...c, newWish()])}
                      disabled={saving}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--lagoon-deep)] hover:underline disabled:opacity-50"
                    >
                      <PlusIcon size={15} />
                      Adicionar outro desejo
                    </button>
                  ) : null}
                </div>

                {error ? (
                  <p className="rounded-xl border border-[var(--danger-line)] bg-[var(--danger-soft)] p-3 text-sm font-medium text-[var(--danger)]">
                    {error}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  loading={saving}
                  className="w-full"
                  leftIcon={<SparklesIcon size={16} />}
                >
                  Entrar no amigo secreto
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-[var(--sea-ink-soft)]">
          Seus dados são usados só para o sorteio deste evento.
        </p>
      </div>
    </main>
  )
}
