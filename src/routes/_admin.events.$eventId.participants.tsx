import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import type { ParticipantDto } from '#/lib/types'
import {
  deleteParticipant,
  disableSignupLink,
  enableSignupLink,
  regenerateSignupLink,
  setSignupDeadline,
} from '#/server/functions/events'
import { formatDateTime } from '#/lib/format'
import {
  ChevronRightIcon,
  CopyIcon,
  LockIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
  UserIcon,
  UsersIcon,
  WhatsAppIcon,
} from '#/components/icons'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from '#/components/ui'
import { ParticipantFormModal } from '#/components/ParticipantFormModal'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/events/$eventId/participants')({
  component: ParticipantsPage,
})

function ParticipantsPage() {
  const router = useRouter()
  const toast = useToast()
  const { workspace } = EventRoute.useLoaderData()
  const { event, families, participants, draw } = workspace
  const locked = Boolean(draw)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ParticipantDto | null>(null)
  const [deleting, setDeleting] = useState<ParticipantDto | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [familyFilter, setFamilyFilter] = useState('all')
  const [signupOpen, setSignupOpen] = useState(false)
  const [signupLoading, setSignupLoading] = useState<
    'enable' | 'regen' | 'disable' | 'deadline' | null
  >(null)
  const [deadlineInput, setDeadlineInput] = useState(() =>
    toLocalInput(event.signupDeadline),
  )
  const deadlinePassed =
    event.signupDeadline !== null &&
    Date.parse(event.signupDeadline) <= Date.now()

  const signupUrl =
    event.signupToken && typeof window !== 'undefined'
      ? `${window.location.origin}/join/${event.signupToken}`
      : event.signupToken
        ? `/join/${event.signupToken}`
        : null

  async function handleEnableSignup() {
    setSignupLoading('enable')
    try {
      await enableSignupLink({ data: { eventId: event.id } })
      toast.success('Link de cadastro ativado')
      await router.invalidate()
    } catch (error) {
      toast.error('Não foi possível gerar o link', error instanceof Error ? error.message : 'Tente novamente.')
    } finally {
      setSignupLoading(null)
    }
  }

  async function handleRegenerateSignup() {
    setSignupLoading('regen')
    try {
      await regenerateSignupLink({ data: { eventId: event.id } })
      toast.success('Novo link gerado', 'O link anterior deixou de funcionar.')
      await router.invalidate()
    } catch (error) {
      toast.error('Não foi possível gerar o link', error instanceof Error ? error.message : 'Tente novamente.')
    } finally {
      setSignupLoading(null)
    }
  }

  async function handleDisableSignup() {
    setSignupLoading('disable')
    try {
      await disableSignupLink({ data: { eventId: event.id } })
      toast.success('Link desativado')
      await router.invalidate()
    } catch (error) {
      toast.error('Não foi possível desativar', error instanceof Error ? error.message : 'Tente novamente.')
    } finally {
      setSignupLoading(null)
    }
  }

  async function handleSaveDeadline(clear: boolean) {
    if (!clear && !deadlineInput) {
      toast.error('Informe a data e hora limite')
      return
    }
    setSignupLoading('deadline')
    try {
      await setSignupDeadline({
        data: {
          eventId: event.id,
          // datetime-local vem no fuso do navegador; salva em UTC.
          deadline: clear ? null : new Date(deadlineInput).toISOString(),
        },
      })
      if (clear) setDeadlineInput('')
      toast.success(clear ? 'Prazo removido' : 'Prazo salvo')
      await router.invalidate()
    } catch (error) {
      toast.error('Não foi possível salvar o prazo', error instanceof Error ? error.message : 'Tente novamente.')
    } finally {
      setSignupLoading(null)
    }
  }

  async function handleCopySignupLink() {
    if (!signupUrl) return
    try {
      await navigator.clipboard.writeText(signupUrl)
      toast.success('Link copiado')
    } catch {
      toast.error('Não foi possível copiar', 'Copie o link manualmente.')
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return participants.filter((participant) => {
      const matchesSearch =
        !term ||
        participant.name.toLowerCase().includes(term) ||
        participant.familyName.toLowerCase().includes(term)
      const matchesFamily =
        familyFilter === 'all' || participant.familyId === familyFilter
      return matchesSearch && matchesFamily
    })
  }, [participants, search, familyFilter])

  const familiesWithCount = families.filter((family) =>
    participants.some((participant) => participant.familyId === family.id),
  ).length

  async function handleDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteParticipant({
        data: { eventId: event.id, participantId: deleting.id },
      })
      toast.success('Participante removido', `${deleting.name} foi removido.`)
      setDeleting(null)
      await router.invalidate()
    } catch (error) {
      toast.error(
        'Não foi possível remover',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setDeleteLoading(false)
    }
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Pessoas"
        title="Participantes"
        description="Cada pessoa recebe uma mensagem individual no WhatsApp com o próprio amigo secreto. Os números aparecem mascarados nas listas."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setSignupOpen(true)}
              disabled={locked || families.length === 0}
              leftIcon={<UserIcon size={18} />}
            >
              Link de cadastro
            </Button>
            <Button
              onClick={openCreate}
              disabled={locked || families.length === 0}
              leftIcon={<PlusIcon size={18} />}
            >
              Novo participante
            </Button>
          </div>
        }
      />

      {locked ? (
        <Alert tone="warning" title="Participantes bloqueados após o sorteio">
          Para preservar o sorteio já realizado, não é possível adicionar,
          editar ou remover participantes. Se ainda não houve envio, refaça o
          sorteio na aba <strong>Sorteio</strong>.
        </Alert>
      ) : null}

      {families.length === 0 ? (
        <Alert tone="info" title="Cadastre uma família primeiro">
          Todo participante precisa pertencer a uma família.{' '}
          <Link
            to="/events/$eventId/families"
            params={{ eventId: event.id }}
            className="font-bold"
          >
            Criar famílias agora
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Participantes"
          value={participants.length}
          icon={<UsersIcon size={19} />}
        />
        <StatCard
          label="Famílias com gente"
          value={familiesWithCount}
          hint={`de ${families.length} famílias`}
          icon={<UserIcon size={19} />}
          tone="info"
        />
        <StatCard
          label="Restrições ativas"
          value={families.filter((family) => !family.allowSameFamily).length}
          hint="famílias que não sorteiam entre si"
          icon={<LockIcon size={19} />}
          tone="warning"
        />
      </div>

      {participants.length === 0 ? (
        <EmptyState
          icon={<UsersIcon size={26} />}
          title="Ninguém cadastrado ainda"
          description={
            families.length === 0
              ? 'Comece criando pelo menos uma família. Depois cadastre os participantes com nome e WhatsApp.'
              : 'Adicione as pessoas que vão participar. São necessários pelo menos 3 participantes para o sorteio.'
          }
          action={
            families.length === 0 ? (
              <Link
                to="/events/$eventId/families"
                params={{ eventId: event.id }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 text-sm font-semibold text-[var(--accent-ink)] no-underline"
              >
                Criar famílias
                <ChevronRightIcon size={16} />
              </Link>
            ) : (
              <Button
                onClick={openCreate}
                disabled={locked}
                leftIcon={<PlusIcon size={17} />}
              >
                Adicionar primeiro participante
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-[var(--line)] p-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sea-ink-soft)]">
                <SearchIcon size={16} />
              </span>
              <Input
                className="pl-9"
                placeholder="Buscar por nome ou família..."
                value={search}
                onChange={(changeEvent) => setSearch(changeEvent.target.value)}
                aria-label="Buscar participantes"
              />
            </div>
            <div className="sm:w-56">
              <Select
                value={familyFilter}
                onChange={(changeEvent) =>
                  setFamilyFilter(changeEvent.target.value)
                }
                aria-label="Filtrar por família"
              >
                <option value="all">Todas as famílias</option>
                {families.map((family) => (
                  <option key={family.id} value={family.id}>
                    {family.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--chip-bg)] text-[0.68rem] uppercase tracking-wide text-[var(--sea-ink-soft)]">
                  <th className="px-4 py-2.5 font-bold">Participante</th>
                  <th className="px-4 py-2.5 font-bold">Família</th>
                  <th className="px-4 py-2.5 font-bold">WhatsApp</th>
                  <th className="px-4 py-2.5 text-right font-bold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((participant) => {
                  const family = families.find(
                    (item) => item.id === participant.familyId,
                  )
                  return (
                    <tr
                      key={participant.id}
                      className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--accent-soft)]/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={participant.name} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[var(--sea-ink)]">
                              {participant.name}
                            </span>
                            <span className="block text-xs text-[var(--sea-ink-soft)]">
                              {participant.phoneMasked}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-[var(--sea-ink)]">
                            {participant.familyName}
                          </span>
                          {family && !family.allowSameFamily ? (
                            <Badge tone="warning">
                              <LockIcon size={11} />
                              Restrita
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[var(--sea-ink-soft)]">
                          <WhatsAppIcon
                            size={15}
                            className="text-[var(--success)]"
                          />
                          {participant.phoneMasked}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <IconButton
                            label="Editar participante"
                            size="icon"
                            disabled={locked}
                            onClick={() => {
                              setEditing(participant)
                              setFormOpen(true)
                            }}
                          >
                            <PencilIcon size={15} />
                          </IconButton>
                          <IconButton
                            label="Remover participante"
                            size="icon"
                            variant="ghost"
                            disabled={locked}
                            className="hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                            onClick={() => setDeleting(participant)}
                          >
                            <TrashIcon size={15} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <PhoneIcon
                size={24}
                className="mx-auto mb-2 text-[var(--sea-ink-soft)]"
              />
              <p className="text-sm font-semibold text-[var(--sea-ink)]">
                Nenhum participante encontrado
              </p>
              <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">
                Ajuste a busca ou o filtro de família.
              </p>
            </div>
          ) : null}

          <div className="border-t border-[var(--line)] px-4 py-2.5 text-xs text-[var(--sea-ink-soft)]">
            Exibindo {filtered.length} de {participants.length}{' '}
            {participants.length === 1 ? 'participante' : 'participantes'}.
          </div>
        </Card>
      )}

      {participants.length > 0 && participants.length < 3 ? (
        <Alert tone="warning" title="Poucos participantes para sortear">
          São necessários pelo menos 3 participantes para evitar ciclos de duas
          pessoas. Cadastre mais {3 - participants.length}{' '}
          {3 - participants.length === 1 ? 'pessoa' : 'pessoas'}.
        </Alert>
      ) : null}

      <ParticipantFormModal
        open={formOpen}
        eventId={event.id}
        families={families}
        participants={participants}
        participant={editing}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={async () => {
          toast.success(
            editing ? 'Participante atualizado' : 'Participante adicionado',
          )
          await router.invalidate()
        }}
      />

      <Modal
        open={signupOpen}
        onClose={() => setSignupOpen(false)}
        title="Link de auto-cadastro"
        description="Compartilhe este link para que cada pessoa preencha o próprio nome, WhatsApp e (opcionalmente) a lista de desejos."
        footer={
          event.signupToken ? (
            <>
              <Button
                variant="secondary"
                onClick={handleDisableSignup}
                loading={signupLoading === 'disable'}
                disabled={signupLoading !== null}
              >
                Desativar link
              </Button>
              <Button variant="secondary" onClick={() => setSignupOpen(false)}>
                Fechar
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setSignupOpen(false)}>
              Fechar
            </Button>
          )
        }
      >
        <div className="space-y-4">
          {event.signupToken ? (
            <>
              <Field label="Link para compartilhar" htmlFor="signup-link">
                <div className="flex gap-2">
                  <Input
                    id="signup-link"
                    readOnly
                    value={signupUrl ?? ''}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
                    variant="secondary"
                    onClick={handleCopySignupLink}
                    leftIcon={<CopyIcon size={16} />}
                  >
                    Copiar
                  </Button>
                </div>
              </Field>

              <p className="text-sm text-[var(--sea-ink-soft)]">
                Quem abrir o link vai escolher a família/grupo, informar nome e
                WhatsApp e poderá cadastrar o que gostaria de ganhar.
              </p>

              <Field
                label="Prazo para entrar (opcional)"
                htmlFor="signup-deadline"
                hint="Depois desse horário o link para de aceitar inscrições. Sem prazo, vale até o sorteio."
              >
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="signup-deadline"
                    type="datetime-local"
                    value={deadlineInput}
                    onChange={(e) => setDeadlineInput(e.target.value)}
                    className="min-w-0 flex-1"
                    disabled={signupLoading !== null}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => handleSaveDeadline(false)}
                    loading={signupLoading === 'deadline'}
                    disabled={signupLoading !== null}
                  >
                    Salvar prazo
                  </Button>
                  {event.signupDeadline ? (
                    <Button
                      variant="ghost"
                      onClick={() => handleSaveDeadline(true)}
                      disabled={signupLoading !== null}
                    >
                      Remover
                    </Button>
                  ) : null}
                </div>
              </Field>

              {event.signupDeadline ? (
                deadlinePassed ? (
                  <Alert tone="warning" title="Prazo encerrado">
                    As inscrições fecharam em{' '}
                    {formatDateTime(event.signupDeadline)}. Para reabrir,
                    salve um novo prazo ou remova o prazo.
                  </Alert>
                ) : (
                  <p className="text-sm text-[var(--sea-ink-soft)]">
                    Inscrições abertas até{' '}
                    <strong className="text-[var(--sea-ink)]">
                      {formatDateTime(event.signupDeadline)}
                    </strong>
                    .
                  </p>
                )
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={handleRegenerateSignup}
                  loading={signupLoading === 'regen'}
                  disabled={signupLoading !== null}
                  leftIcon={<RefreshIcon size={16} />}
                >
                  Gerar novo link
                </Button>
              </div>
              <p className="text-xs text-[var(--sea-ink-soft)]">
                Gerar um novo link invalida o anterior.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--sea-ink-soft)]">
                Gere um link público para as pessoas se cadastrarem sozinhas
                (nome, WhatsApp, família e lista de desejos). Você pode desativar
                ou trocar o link quando quiser.
              </p>
              <Button
                onClick={handleEnableSignup}
                loading={signupLoading === 'enable'}
                leftIcon={<UserIcon size={16} />}
              >
                Gerar link de cadastro
              </Button>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Remover participante?"
        description={
          deleting ? `${deleting.name} será removido do evento.` : undefined
        }
        confirmLabel="Remover"
        tone="danger"
        loading={deleteLoading}
      >
        <p className="text-sm text-[var(--sea-ink-soft)]">
          O histórico de mensagens deste participante também será removido.
        </p>
      </ConfirmDialog>
    </div>
  )
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}
