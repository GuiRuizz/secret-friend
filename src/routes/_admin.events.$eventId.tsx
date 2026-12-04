import { Link, Outlet, createFileRoute, notFound } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { getEventWorkspace } from '#/server/functions/events'
import { formatCurrency, formatDate } from '#/lib/format'
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  GiftIcon,
  HomeIcon,
  SendIcon,
  SparklesIcon,
  UsersIcon,
} from '#/components/icons'
import { Badge, Card, EmptyState } from '#/components/ui'

export const Route = createFileRoute('/_admin/events/$eventId')({
  loader: async ({ params }) => {
    try {
      const workspace = await getEventWorkspace({
        data: { eventId: params.eventId },
      })
      return { workspace }
    } catch {
      throw notFound()
    }
  },
  notFoundComponent: EventNotFound,
  component: EventLayout,
})

function EventNotFound() {
  return (
    <Card className="mx-auto max-w-lg p-6">
      <EmptyState
        icon={<GiftIcon size={26} />}
        title="Evento não encontrado"
        description="Ele pode ter sido excluído ou o endereço está incorreto."
        action={
          <Link
            to="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 text-sm font-semibold text-[var(--accent-ink)] no-underline"
          >
            <ArrowLeftIcon size={16} />
            Voltar ao painel
          </Link>
        }
      />
    </Card>
  )
}

function EventLayout() {
  const { workspace } = Route.useLoaderData()
  const { event, draw, participants, families, messageStats } = workspace

  const sentAll =
    Boolean(draw) &&
    messageStats.total > 0 &&
    messageStats.sent === messageStats.total

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[var(--sea-ink-soft)] no-underline transition hover:text-[var(--lagoon-deep)]"
        >
          <ArrowLeftIcon size={14} />
          Todos os eventos
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {draw ? (
                <Badge tone={sentAll ? 'success' : 'accent'}>
                  <CheckCircleIcon size={12} />
                  {sentAll ? 'Envio concluído' : 'Sorteio realizado'}
                </Badge>
              ) : (
                <Badge tone="warning">
                  <ClockIcon size={12} />
                  Aguardando sorteio
                </Badge>
              )}
              {!workspace.drawPreview.feasible ? (
                <Badge tone="danger">Configuração inviável</Badge>
              ) : null}
              <Badge tone="neutral">
                <UsersIcon size={12} />
                {participants.length}{' '}
                {participants.length === 1 ? 'participante' : 'participantes'}
              </Badge>
              <Badge tone="neutral">{families.length} famílias</Badge>
            </div>
            <h1 className="display-title text-3xl font-bold tracking-tight text-[var(--sea-ink)] sm:text-4xl">
              {event.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--sea-ink-soft)]">
              <span className="flex items-center gap-1.5">
                <CalendarIcon size={14} />
                {formatDate(event.eventDate)}
              </span>
              {event.suggestedGiftCents !== null ? (
                <span className="flex items-center gap-1.5">
                  <GiftIcon size={14} />
                  {formatCurrency(event.suggestedGiftCents)}
                </span>
              ) : null}
            </div>
            {event.description ? (
              <p className="mt-2 max-w-3xl text-sm text-[var(--sea-ink-soft)]">
                {event.description}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              to="/events/$eventId/draw"
              params={{ eventId: event.id }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3.5 text-sm font-semibold text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--accent-strong)] hover:text-[var(--accent-ink)]"
            >
              <SparklesIcon size={16} />
              {draw ? 'Ver sorteio' : 'Fazer sorteio'}
            </Link>
            {draw ? (
              <Link
                to="/events/$eventId/send"
                params={{ eventId: event.id }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3.5 text-sm font-semibold text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--accent-strong)] hover:text-[var(--accent-ink)]"
              >
                <SendIcon size={16} />
                Enviar mensagens
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-1.5 backdrop-blur-sm">
        <Tab
          to="/events/$eventId"
          params={{ eventId: event.id }}
          exact
          icon={<HomeIcon size={15} />}
        >
          Visão geral
        </Tab>
        <Tab
          to="/events/$eventId/participants"
          params={{ eventId: event.id }}
          icon={<UsersIcon size={15} />}
        >
          Participantes
        </Tab>
        <Tab
          to="/events/$eventId/families"
          params={{ eventId: event.id }}
          icon={<GiftIcon size={15} />}
        >
          Famílias
        </Tab>
        <Tab
          to="/events/$eventId/draw"
          params={{ eventId: event.id }}
          icon={<SparklesIcon size={15} />}
        >
          Sorteio
        </Tab>
        <Tab
          to="/events/$eventId/send"
          params={{ eventId: event.id }}
          icon={<SendIcon size={15} />}
        >
          Envio
        </Tab>
      </nav>

      <Outlet />
    </div>
  )
}

function Tab({
  to,
  params,
  icon,
  exact,
  children,
}: {
  to: string
  params: { eventId: string }
  icon: ReactNode
  exact?: boolean
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      params={params}
      activeOptions={{ exact }}
      activeProps={{
        className:
          'bg-[var(--surface-strong)] text-[var(--sea-ink)] shadow-sm border-[var(--line)]',
      }}
      inactiveProps={{
        className:
          'border-transparent text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--sea-ink)]',
      }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold no-underline transition"
    >
      {icon}
      {children}
    </Link>
  )
}
