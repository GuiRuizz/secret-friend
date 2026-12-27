import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import { deleteEvent } from '#/server/functions/events'
import { formatCurrency, formatDate, formatDateTime } from '#/lib/format'
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  GiftIcon,
  PencilIcon,
  ShieldIcon,
  TrashIcon,
} from '#/components/icons'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  LabelValue,
  PageHeader,
  ProgressBar,
} from '#/components/ui'
import { EventFormModal } from '#/components/EventFormModal'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/events/$eventId/')({
  component: EventOverviewPage,
})

function EventOverviewPage() {
  const router = useRouter()
  const toast = useToast()
  const { workspace } = EventRoute.useLoaderData()
  const { event, families, participants, draw, messageStats, drawPreview } =
    workspace

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const restrictedFamilies = families.filter(
    (family) => !family.allowSameFamily,
  )
  const allSent =
    Boolean(draw) &&
    messageStats.total > 0 &&
    messageStats.sent === messageStats.total

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteEvent({ data: { eventId: event.id } })
      toast.success('Evento excluído')
      await router.invalidate()
      await router.navigate({ to: '/' })
    } catch (error) {
      toast.error(
        'Não foi possível excluir',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
      setDeleting(false)
    }
  }

  const steps = [
    {
      title: 'Crie as famílias',
      description:
        'Cada família define se os membros podem tirar uns aos outros no sorteio.',
      done: families.length > 0,
      to: '/events/$eventId/families' as const,
      action: families.length > 0 ? 'Gerenciar famílias' : 'Criar famílias',
    },
    {
      title: 'Cadastre os participantes',
      description:
        'Informe nome, família e WhatsApp. O telefone fica mascarado nas listas.',
      done: participants.length >= 3,
      to: '/events/$eventId/participants' as const,
      action:
        participants.length > 0
          ? 'Gerenciar participantes'
          : 'Cadastrar pessoas',
    },
    {
      title: 'Faça o sorteio',
      description:
        'O algoritmo respeita as restrições, evita autosorteio e ciclos de duas pessoas.',
      done: Boolean(draw),
      to: '/events/$eventId/draw' as const,
      action: draw ? 'Ver sorteio' : 'Fazer sorteio',
    },
    {
      title: 'Envie pelo WhatsApp',
      description:
        'Cada participante recebe somente o próprio resultado, com status e reenvio.',
      done: allSent,
      to: '/events/$eventId/send' as const,
      action: draw
        ? allSent
          ? 'Ver histórico'
          : 'Enviar mensagens'
        : 'Aguardando sorteio',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Visão geral"
        title="Tudo pronto para o sorteio?"
        description="Siga as etapas abaixo. Você pode editar o evento a qualquer momento."
        actions={
          <Button
            variant="secondary"
            onClick={() => setEditOpen(true)}
            leftIcon={<PencilIcon size={16} />}
          >
            Editar evento
          </Button>
        }
      />

      {!drawPreview.feasible && participants.length > 0 ? (
        <Alert tone="danger" title="As regras atuais impedem um sorteio válido">
          <ul className="list-disc space-y-1 pl-4">
            {drawPreview.issues.slice(0, 4).map((issue) => (
              <li key={issue.code + issue.message}>{issue.message}</li>
            ))}
          </ul>
          {drawPreview.issues.length === 0 ? (
            <p>
              Ajuste as famílias ou adicione participantes para permitir o
              sorteio.
            </p>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="island-kicker">Passo a passo</p>
              <h2 className="display-title mt-1 text-xl font-bold text-[var(--sea-ink)]">
                Preparação do evento
              </h2>
            </div>
            <Badge tone={allSent ? 'success' : draw ? 'accent' : 'warning'}>
              {allSent ? 'Concluído' : draw ? 'Sorteado' : 'Em preparação'}
            </Badge>
          </div>

          <ol className="space-y-2.5">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 rounded-xl border sm:grid-cols-[auto_1fr_auto] border-[var(--line)] bg-[var(--chip-bg)] p-3.5"
              >
                <span
                  className={
                    step.done
                      ? 'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]'
                      : 'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface-strong)] text-xs font-extrabold text-[var(--sea-ink-soft)]'
                  }
                >
                  {step.done ? <CheckIcon size={15} /> : index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--sea-ink)]">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                    {step.description}
                  </p>
                </div>
                <Link
                  to={step.to}
                  params={{ eventId: event.id }}
                  className="col-start-2 inline-flex items-center gap-1 justify-self-start text-xs sm:col-start-auto sm:mt-0.5 sm:justify-self-end font-bold text-[var(--lagoon-deep)] no-underline hover:underline"
                >
                  {step.action}
                  <ChevronRightIcon size={13} />
                </Link>
              </li>
            ))}
          </ol>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <p className="island-kicker">Resumo</p>
            <h2 className="display-title mt-1 text-xl font-bold text-[var(--sea-ink)]">
              Números do evento
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <LabelValue label="Participantes">
                {participants.length}
              </LabelValue>
              <LabelValue label="Famílias">{families.length}</LabelValue>
              <LabelValue label="Com restrição">
                {restrictedFamilies.length}
              </LabelValue>
              <LabelValue label="Pares bloqueados">
                {drawPreview.blockedPairCount}
              </LabelValue>
            </dl>
            <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--sea-ink-soft)]">Sorteio</span>
                <span className="font-semibold">
                  {draw ? formatDateTime(draw.createdAt) : 'Ainda não feito'}
                </span>
              </div>
              {draw ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--sea-ink-soft)]">Ciclos</span>
                  <span className="font-semibold">
                    {draw.cycleCount}{' '}
                    {draw.cycleCount === 1 ? 'grupo' : 'grupos'}
                  </span>
                </div>
              ) : null}
            </div>
            {draw ? (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--sea-ink-soft)]">
                  <span>Mensagens enviadas</span>
                  <span className="font-bold text-[var(--sea-ink)]">
                    {messageStats.sent}/{messageStats.total}
                  </span>
                </div>
                <ProgressBar
                  value={messageStats.sent}
                  total={messageStats.total}
                  tone={allSent ? 'success' : 'accent'}
                />
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                <ShieldIcon size={19} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--sea-ink)]">
                  Privacidade antes de tudo
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                  Os resultados ficam criptografados no banco. O painel mostra
                  apenas status de envio — não a combinação de cada pessoa.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
            <GiftIcon size={17} className="text-[var(--lagoon-deep)]" />
            Regras das famílias
          </h2>
          {families.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--sea-ink-soft)]">
              Nenhuma família cadastrada ainda.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {families.map((family) => (
                <li
                  key={family.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-2.5"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-[var(--sea-ink)]">
                    {family.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone="neutral">
                      {family.participantCount}{' '}
                      {family.participantCount === 1 ? 'pessoa' : 'pessoas'}
                    </Badge>
                    {family.allowSameFamily ? (
                      <Badge tone="success">Entre si</Badge>
                    ) : (
                      <Badge tone="warning">Só fora</Badge>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/events/$eventId/families"
            params={{ eventId: event.id }}
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[var(--lagoon-deep)] no-underline hover:underline"
          >
            Gerenciar famílias
            <ChevronRightIcon size={13} />
          </Link>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
            <CalendarIcon size={17} className="text-[var(--lagoon-deep)]" />
            Detalhes do evento
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <LabelValue label="Data">{formatDate(event.eventDate)}</LabelValue>
            <LabelValue label="Valor sugerido">
              {formatCurrency(event.suggestedGiftCents)}
            </LabelValue>
            <LabelValue label="Criado em">
              {formatDateTime(event.createdAt)}
            </LabelValue>
            <LabelValue label="Atualizado em">
              {formatDateTime(event.updatedAt)}
            </LabelValue>
          </dl>
          {event.description ? (
            <div className="mt-4 border-t border-[var(--line)] pt-4">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--sea-ink-soft)]">
                Descrição
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-[var(--sea-ink-soft)]">
                {event.description}
              </p>
            </div>
          ) : null}
        </Card>
      </div>

      <Card className="border-[var(--danger-line)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--danger)]">
              <AlertTriangleIcon size={17} />
              Zona de risco
            </h2>
            <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">
              Excluir o evento remove famílias, participantes, sorteio e
              histórico de mensagens. Não é possível desfazer.
            </p>
          </div>
          <Button
            variant="danger"
            onClick={() => setDeleteOpen(true)}
            leftIcon={<TrashIcon size={16} />}
          >
            Excluir evento
          </Button>
        </div>
      </Card>

      <EventFormModal
        open={editOpen}
        event={event}
        onClose={() => setEditOpen(false)}
        onSaved={async () => {
          toast.success('Evento atualizado')
          await router.invalidate()
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Excluir este evento?"
        description={`“${event.name}” será removido com todos os dados. Esta ação não pode ser desfeita.`}
        confirmLabel="Sim, excluir"
        tone="danger"
        loading={deleting}
      >
        <p className="text-sm text-[var(--sea-ink-soft)]">
          Se as mensagens já foram enviadas, guarde o histórico antes de
          continuar.
        </p>
      </ConfirmDialog>
    </div>
  )
}
