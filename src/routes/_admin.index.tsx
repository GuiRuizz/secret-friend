import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Route as AdminRoute } from './_admin'
import type { EventListItemDto } from '#/lib/types'
import { formatCurrency, formatDate } from '#/lib/format'
import { seedDemoEvent, deleteEvent } from '#/server/functions/events'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
  ProgressBar,
  StatCard,
} from '#/components/ui'
import {
  CalendarIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  GiftIcon,
  PencilIcon,
  PlusIcon,
  SendIcon,
  SparklesIcon,
  TrashIcon,
  UsersIcon,
} from '#/components/icons'
import { EventFormModal } from '#/components/EventFormModal'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/')({
  component: DashboardPage,
})

function DashboardPage() {
  const router = useRouter()
  const toast = useToast()
  const { events } = AdminRoute.useLoaderData()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EventListItemDto | null>(null)
  const [deleting, setDeleting] = useState<EventListItemDto | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [seeding, setSeeding] = useState(false)

  const participantTotal = events.reduce(
    (total, event) => total + event.participantCount,
    0,
  )
  const drawnEvents = events.filter((event) => event.draw).length
  const sentTotal = events.reduce(
    (total, event) => total + event.messageStats.sent,
    0,
  )

  async function refresh() {
    await router.invalidate()
  }

  async function handleDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteEvent({ data: { eventId: deleting.id } })
      toast.success('Evento excluído', `“${deleting.name}” foi removido.`)
      setDeleting(null)
      await refresh()
    } catch (error) {
      toast.error(
        'Não foi possível excluir',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setDeleteLoading(false)
    }
  }

  async function handleSeed() {
    setSeeding(true)
    try {
      const result = await seedDemoEvent()
      toast.success('Evento de exemplo criado')
      await refresh()
      await router.navigate({
        to: '/events/$eventId',
        params: { eventId: result.eventId },
      })
    } catch (error) {
      toast.error(
        'Não foi possível criar o exemplo',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        kicker="Visão geral"
        title="Seus amigos secretos"
        description="Crie eventos, organize as famílias e acompanhe cada etapa até a mensagem chegar no WhatsApp."
        actions={
          <>
            {events.length === 0 ? (
              <Button
                variant="secondary"
                onClick={handleSeed}
                loading={seeding}
                leftIcon={!seeding ? <SparklesIcon size={17} /> : undefined}
              >
                Criar exemplo
              </Button>
            ) : null}
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
              leftIcon={<PlusIcon size={18} />}
            >
              Novo evento
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Eventos"
          value={events.length}
          hint={
            events.length === 1 ? '1 grupo organizado' : 'grupos organizados'
          }
          icon={<GiftIcon size={19} />}
        />
        <StatCard
          label="Participantes"
          value={participantTotal}
          hint="somando todos os eventos"
          icon={<UsersIcon size={19} />}
          tone="info"
        />
        <StatCard
          label="Sorteios feitos"
          value={`${drawnEvents}/${events.length}`}
          hint={
            drawnEvents === events.length && events.length > 0
              ? 'tudo pronto para enviar'
              : 'eventos aguardando sorteio'
          }
          icon={<CheckCircleIcon size={19} />}
          tone="success"
        />
        <StatCard
          label="Mensagens enviadas"
          value={sentTotal}
          hint="confirmações do WhatsApp"
          icon={<SendIcon size={19} />}
          tone="accent"
        />
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<GiftIcon size={26} />}
          title="Nenhum amigo secreto por aqui ainda"
          description="Crie um evento do zero ou use um exemplo com três famílias para explorar o painel antes de cadastrar os dados reais."
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
                leftIcon={<PlusIcon size={17} />}
              >
                Criar meu primeiro evento
              </Button>
              <Button
                variant="secondary"
                onClick={handleSeed}
                loading={seeding}
                leftIcon={!seeding ? <SparklesIcon size={17} /> : undefined}
              >
                Ver com dados de exemplo
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onEdit={() => {
                setEditing(event)
                setFormOpen(true)
              }}
              onDelete={() => setDeleting(event)}
            />
          ))}
        </div>
      )}

      <Alert tone="info" title="Como funciona o envio">
        O organizador nunca vê o resultado individual durante o envio. O painel
        mostra apenas o status de cada mensagem, e cada participante recebe
        somente o próprio amigo secreto no WhatsApp.
      </Alert>

      <EventFormModal
        open={formOpen}
        event={editing}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={async (saved) => {
          toast.success(editing ? 'Evento atualizado' : 'Evento criado')
          await refresh()
          if (!editing) {
            await router.navigate({
              to: '/events/$eventId',
              params: { eventId: saved.id },
            })
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Excluir evento?"
        description={
          deleting
            ? `“${deleting.name}” e todos os dados de famílias, participantes, sorteio e mensagens serão removidos.`
            : undefined
        }
        confirmLabel="Excluir evento"
        tone="danger"
        loading={deleteLoading}
      >
        <p className="text-sm text-[var(--sea-ink-soft)]">
          Esta ação não pode ser desfeita. Se o sorteio já foi enviado, guarde o
          histórico antes de continuar.
        </p>
      </ConfirmDialog>
    </div>
  )
}

function EventCard({
  event,
  onEdit,
  onDelete,
}: {
  event: EventListItemDto
  onEdit: () => void
  onDelete: () => void
}) {
  const stats = event.messageStats
  const percentage =
    stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] p-4 pb-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {event.draw ? (
              <Badge tone="success">
                <CheckCircleIcon size={12} />
                Sorteado
              </Badge>
            ) : (
              <Badge tone="warning">
                <ClockIcon size={12} />
                Sem sorteio
              </Badge>
            )}
            {event.restrictedFamilyCount > 0 ? (
              <Badge tone="accent">Restrições ativas</Badge>
            ) : null}
          </div>
          <Link
            to="/events/$eventId"
            params={{ eventId: event.id }}
            className="display-title block truncate text-xl font-bold text-[var(--sea-ink)] no-underline hover:text-[var(--lagoon-deep)]"
          >
            {event.name}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--sea-ink-soft)]">
            <CalendarIcon size={13} />
            {formatDate(event.eventDate)}
            {event.suggestedGiftCents !== null ? (
              <>
                <span aria-hidden>·</span>
                {formatCurrency(event.suggestedGiftCents)}
              </>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton label="Editar evento" size="icon" onClick={onEdit}>
            <PencilIcon size={15} />
          </IconButton>
          <IconButton
            label="Excluir evento"
            size="icon"
            variant="ghost"
            className="hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
            onClick={onDelete}
          >
            <TrashIcon size={15} />
          </IconButton>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4">
        {event.description ? (
          <p className="line-clamp-2 text-sm text-[var(--sea-ink-soft)]">
            {event.description}
          </p>
        ) : (
          <p className="text-sm italic text-[var(--sea-ink-soft)]">
            Sem descrição.
          </p>
        )}

        <dl className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-2.5 text-center">
          <div>
            <dt className="text-[0.62rem] font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">
              Pessoas
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-[var(--sea-ink)]">
              {event.participantCount}
            </dd>
          </div>
          <div>
            <dt className="text-[0.62rem] font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">
              Famílias
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-[var(--sea-ink)]">
              {event.familyCount}
            </dd>
          </div>
          <div>
            <dt className="text-[0.62rem] font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">
              Enviados
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold text-[var(--sea-ink)]">
              {stats.sent}/{stats.total}
            </dd>
          </div>
        </dl>

        {event.draw ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--sea-ink-soft)]">
              <span>Progresso do envio</span>
              <span className="font-bold text-[var(--sea-ink)]">
                {percentage}%
              </span>
            </div>
            <ProgressBar value={stats.sent} total={stats.total} />
            {stats.failed > 0 ? (
              <p className="mt-1.5 text-xs font-semibold text-[var(--danger)]">
                {stats.failed}{' '}
                {stats.failed === 1 ? 'mensagem falhou' : 'mensagens falharam'}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto flex gap-2">
          <Link
            to="/events/$eventId"
            params={{ eventId: event.id }}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] px-3 text-xs font-semibold text-[var(--sea-ink)] no-underline transition hover:border-[var(--lagoon-deep)] hover:bg-[var(--accent-soft)]"
          >
            Abrir evento
            <ChevronRightIcon size={15} />
          </Link>
          {event.draw ? (
            <Link
              to="/events/$eventId/send"
              params={{ eventId: event.id }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--accent-strong)] hover:text-[var(--accent-ink)]"
            >
              <SendIcon size={14} />
              Enviar
            </Link>
          ) : (
            <Link
              to="/events/$eventId/draw"
              params={{ eventId: event.id }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--accent-strong)] hover:text-[var(--accent-ink)]"
            >
              <SparklesIcon size={14} />
              Sortear
            </Link>
          )}
        </div>
      </div>
    </Card>
  )
}
