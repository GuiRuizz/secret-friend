import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import type { DrawIssue } from '#/lib/draw/types'
import type { DrawRevealDto } from '#/lib/types'
import { executeDraw, resetDraw, revealDraw } from '#/server/functions/draw'
import { formatDateTime } from '#/lib/format'
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  EyeIcon,
  GiftIcon,
  LockIcon,
  RefreshIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
} from '#/components/icons'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LabelValue,
  PageHeader,
  StatCard,
} from '#/components/ui'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/events/$eventId/draw')({
  component: DrawPage,
})

function DrawPage() {
  const router = useRouter()
  const toast = useToast()
  const { workspace } = EventRoute.useLoaderData()
  const { event, draw, drawPreview, messageStats, participants, families } =
    workspace

  const [drawConfirmOpen, setDrawConfirmOpen] = useState(false)
  const [drawLoading, setDrawLoading] = useState(false)
  const [issues, setIssues] = useState<Array<DrawIssue> | null>(null)

  const [revealConfirmOpen, setRevealConfirmOpen] = useState(false)
  const [revealLoading, setRevealLoading] = useState(false)
  const [revealed, setRevealed] = useState<DrawRevealDto | null>(null)

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  const hasSentMessages = messageStats.sent > 0 || messageStats.sending > 0
  const canDraw = drawPreview.feasible && participants.length >= 3

  async function handleDraw() {
    setDrawLoading(true)
    setIssues(null)
    try {
      const result = await executeDraw({ data: { eventId: event.id } })
      if (result.ok) {
        toast.success(
          'Sorteio realizado!',
          'Agora vocÃª pode enviar as mensagens individuais.',
        )
        setDrawConfirmOpen(false)
        await router.invalidate()
      } else {
        setIssues(result.issues.length > 0 ? result.issues : null)
        toast.error('Sorteio nÃ£o realizado', result.message)
      }
    } catch (error) {
      toast.error(
        'Sorteio nÃ£o realizado',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setDrawLoading(false)
    }
  }

  async function handleReveal() {
    setRevealLoading(true)
    try {
      const result = await revealDraw({
        data: { eventId: event.id, confirm: true },
      })
      setRevealed(result)
      setRevealConfirmOpen(false)
      toast.info(
        'CombinaÃ§Ãµes reveladas',
        'Essas informaÃ§Ãµes ficam visÃ­veis apenas nesta sessÃ£o.',
      )
    } catch (error) {
      toast.error(
        'NÃ£o foi possÃ­vel revelar',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setRevealLoading(false)
    }
  }

  async function handleReset() {
    setResetLoading(true)
    try {
      await resetDraw({ data: { eventId: event.id } })
      setRevealed(null)
      setIssues(null)
      setResetConfirmOpen(false)
      toast.success('Sorteio refeito', 'VocÃª jÃ¡ pode realizar um novo sorteio.')
      await router.invalidate()
    } catch (error) {
      toast.error(
        'NÃ£o foi possÃ­vel refazer',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setResetLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Sorteio"
        title={draw ? 'Sorteio realizado' : 'Hora de sortear'}
        description={
          draw
            ? 'O resultado estÃ¡ salvo e criptografado. As combinaÃ§Ãµes sÃ³ aparecem se vocÃª confirmar a revelaÃ§Ã£o.'
            : 'O algoritmo encontra uma combinaÃ§Ã£o aleatÃ³ria que respeita todas as regras. Cada pessoa tira exatamente uma e Ã© sorteada exatamente uma vez.'
        }
        actions={
          draw ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setRevealConfirmOpen(true)}
                leftIcon={<EyeIcon size={16} />}
              >
                {revealed ? 'Revelar novamente' : 'Revelar combinaÃ§Ãµes'}
              </Button>
              <Button
                variant="danger"
                onClick={() => setResetConfirmOpen(true)}
                leftIcon={<RefreshIcon size={16} />}
              >
                Refazer sorteio
              </Button>
            </>
          ) : (
            <Button
              onClick={() => setDrawConfirmOpen(true)}
              disabled={!canDraw}
              leftIcon={<SparklesIcon size={18} />}
            >
              Realizar sorteio
            </Button>
          )
        }
      />

      {!drawPreview.feasible ? (
        <Alert tone="danger" title="A configuraÃ§Ã£o atual nÃ£o permite sortear">
          <ul className="list-disc space-y-1 pl-4">
            {drawPreview.issues.map((issue) => (
              <li key={issue.code + issue.message}>{issue.message}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      {issues ? (
        <Alert tone="danger" title="NÃ£o foi possÃ­vel concluir o sorteio">
          <ul className="list-disc space-y-1 pl-4">
            {issues.map((issue) => (
              <li key={issue.code + issue.message}>{issue.message}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Participantes"
          value={participants.length}
          icon={<UsersIcon size={19} />}
        />
        <StatCard
          label="FamÃ­lias"
          value={families.length}
          hint={`${drawPreview.restrictedFamilyCount} com restriÃ§Ã£o`}
          icon={<GiftIcon size={19} />}
          tone="info"
        />
        <StatCard
          label="Pares bloqueados"
          value={drawPreview.blockedPairCount}
          hint="combinaÃ§Ãµes proibidas"
          icon={<LockIcon size={19} />}
          tone="warning"
        />
        <StatCard
          label="OpÃ§Ãµes mÃ­nimas"
          value={drawPreview.minOptions}
          hint="por participante"
          icon={<ShieldIcon size={19} />}
          tone={drawPreview.minOptions < 2 ? 'danger' : 'success'}
        />
      </div>

      {!draw ? (
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                <SparklesIcon size={21} />
              </span>
              <div>
                <h2 className="display-title text-xl font-bold text-[var(--sea-ink)]">
                  O que o algoritmo garante
                </h2>
                <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">
                  Cada combinaÃ§Ã£o Ã© validada antes de ser salva.
                </p>
              </div>
            </div>

            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {[
                'Cada pessoa tira exatamente uma pessoa.',
                'Cada pessoa Ã© sorteada exatamente uma vez.',
                'NinguÃ©m tira a si mesmo.',
                'RestriÃ§Ãµes de famÃ­lia sÃ£o respeitadas.',
                'Ciclos de duas pessoas sÃ£o proibidos.',
                'Ciclos maiores sÃ£o permitidos e aleatÃ³rios.',
              ].map((rule) => (
                <li
                  key={rule}
                  className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 text-sm text-[var(--sea-ink-soft)]"
                >
                  <CheckCircleIcon
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--success)]"
                  />
                  {rule}
                </li>
              ))}
            </ul>

            {canDraw ? (
              <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-[var(--success-line)] bg-[var(--success-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[var(--success)]">
                    Tudo certo para sortear
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--sea-ink-soft)]">
                    {participants.length} participantes em {families.length}{' '}
                    famÃ­lias.
                  </p>
                </div>
                <Button
                  onClick={() => setDrawConfirmOpen(true)}
                  leftIcon={<SparklesIcon size={16} />}
                >
                  Realizar sorteio
                </Button>
              </div>
            ) : (
              <Alert
                tone="warning"
                className="mt-5"
                title="Ajustes necessÃ¡rios"
              >
                Revise as famÃ­lias, participantes e restriÃ§Ãµes antes de sortear.
              </Alert>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
              <LockIcon size={17} className="text-[var(--lagoon-deep)]" />
              Privacidade do resultado
            </h2>
            <div className="mt-3 space-y-3 text-sm text-[var(--sea-ink-soft)]">
              <p>
                Os pares sorteados sÃ£o gravados com criptografia AES-256-GCM. O
                banco guarda apenas um hash para garantir que ninguÃ©m seja
                sorteado duas vezes.
              </p>
              <p>
                O painel de envio mostra somente o status das mensagens. Para
                ver as combinaÃ§Ãµes, vocÃª precisa confirmar a revelaÃ§Ã£o â evita
                exposiÃ§Ã£o acidental durante o envio.
              </p>
              <p>
                Cada participante recebe apenas o prÃ³prio resultado. Nenhum
                endpoint pÃºblico expÃµe os pares.
              </p>
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="island-kicker">Resultado salvo</p>
                <h2 className="display-title mt-1 text-xl font-bold text-[var(--sea-ink)]">
                  Sorteio de {formatDateTime(draw.createdAt)}
                </h2>
              </div>
              <Badge tone="success">
                <CheckCircleIcon size={12} />
                VÃ¡lido
              </Badge>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <LabelValue label="Participantes">
                {draw.participantCount}
              </LabelValue>
              <LabelValue label="Ciclos">
                {draw.cycleCount} {draw.cycleCount === 1 ? 'grupo' : 'grupos'}
              </LabelValue>
              <LabelValue label="VersÃ£o">{draw.algorithmVersion}</LabelValue>
            </dl>

            <div className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  <EyeIcon size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--sea-ink)]">
                    CombinaÃ§Ãµes protegidas
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                    {revealed
                      ? 'As combinaÃ§Ãµes abaixo ficam visÃ­veis apenas nesta sessÃ£o e nÃ£o sÃ£o salvas no navegador.'
                      : 'Os nomes nÃ£o sÃ£o carregados automaticamente. Confirme a revelaÃ§Ã£o somente se precisar conferir o resultado.'}
                  </p>
                </div>
              </div>

              {revealed ? (
                <div className="mt-4 space-y-2">
                  {revealed.cycles.map((cycle) => (
                    <div
                      key={cycle.index}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-3"
                    >
                      <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--sea-ink-soft)]">
                        Ciclo {cycle.index} Â· {cycle.names.length} pessoas
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cycle.names.map((name, index) => (
                          <span
                            key={`${cycle.index}-${name}-${index}`}
                            className="flex items-center gap-1.5"
                          >
                            <span className="rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2 py-1 text-xs font-semibold text-[var(--sea-ink)]">
                              {name}
                            </span>
                            <ArrowRightIcon
                              size={12}
                              className="shrink-0 text-[var(--sea-ink-soft)]"
                            />
                          </span>
                        ))}
                        <span className="rounded-lg border border-[var(--chip-line)] bg-[var(--accent-soft)] px-2 py-1 text-xs font-bold text-[var(--lagoon-deep)]">
                          {cycle.names[0]}
                        </span>
                      </div>
                      <p className="mt-2 text-[0.68rem] text-[var(--sea-ink-soft)]">
                        A seta indica quem cada pessoa tirou. O Ãºltimo tira o
                        primeiro.
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <Button
                  variant="secondary"
                  className="mt-4 w-full"
                  onClick={() => setRevealConfirmOpen(true)}
                  leftIcon={<EyeIcon size={16} />}
                >
                  Revelar combinaÃ§Ãµes
                </Button>
              )}
            </div>
          </Card>

          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
                <RefreshIcon size={17} className="text-[var(--lagoon-deep)]" />
                Refazer o sorteio
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                {hasSentMessages
                  ? 'Já existem mensagens enviadas/em envio. Ao refazer, o sorteio atual e o histórico de mensagens serão apagados e os links anteriores deixarão de funcionar.'
                  : 'Se ainda não enviou nenhuma mensagem, você pode apagar este sorteio e gerar outra combinação aleatória.'}
              </p>
              <Button
                variant="danger"
                className="mt-4 w-full"
                onClick={() => setResetConfirmOpen(true)}
                leftIcon={<RefreshIcon size={16} />}
              >
                Refazer sorteio
              </Button>
              {messageStats.total > 0 ? (
                <p className="mt-2 text-xs text-[var(--sea-ink-soft)]">
                  {messageStats.sent} de {messageStats.total} mensagens jÃ¡
                  enviadas.
                </p>
              ) : null}
            </Card>

            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
                <AlertTriangleIcon
                  size={17}
                  className="text-[var(--warning)]"
                />
                Antes de revelar
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                O organizador deve evitar olhar as combinaÃ§Ãµes durante o envio
                para nÃ£o estragar a surpresa. Use a revelaÃ§Ã£o apenas para
                conferÃªncia administrativa.
              </p>
              <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--sea-ink-soft)]">
                <AlertCircleIcon size={13} className="mt-0.5 shrink-0" />A
                revelaÃ§Ã£o exige confirmaÃ§Ã£o explÃ­cita e nÃ£o altera o resultado.
              </p>
            </Card>
          </div>
        </div>
      )}

      {!draw && participants.length === 0 ? (
        <EmptyState
          icon={<UsersIcon size={26} />}
          title="Sem participantes para sortear"
          description="Cadastre pelo menos 3 participantes em famÃ­lias antes de realizar o sorteio."
        />
      ) : null}

      <ConfirmDialog
        open={drawConfirmOpen}
        onClose={() => setDrawConfirmOpen(false)}
        onConfirm={handleDraw}
        title="Realizar o sorteio agora?"
        description="A combinaÃ§Ã£o serÃ¡ gerada e salva. Depois disso, famÃ­lias e participantes ficam bloqueados atÃ© vocÃª refazer o sorteio."
        confirmLabel="Sortear"
        tone="primary"
        loading={drawLoading}
      >
        <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 text-sm text-[var(--sea-ink-soft)]">
          <p className="flex justify-between gap-2">
            <span>Participantes</span>
            <strong className="text-[var(--sea-ink)]">
              {participants.length}
            </strong>
          </p>
          <p className="flex justify-between gap-2">
            <span>FamÃ­lias com restriÃ§Ã£o</span>
            <strong className="text-[var(--sea-ink)]">
              {drawPreview.restrictedFamilyCount}
            </strong>
          </p>
          <p className="flex justify-between gap-2">
            <span>Pares bloqueados</span>
            <strong className="text-[var(--sea-ink)]">
              {drawPreview.blockedPairCount}
            </strong>
          </p>
        </div>
        <p className="mt-3 text-xs text-[var(--sea-ink-soft)]">
          VocÃª poderÃ¡ conferir o resultado depois, mediante confirmaÃ§Ã£o. O envio
          pelo WhatsApp continua disponÃ­vel na aba Envio.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={revealConfirmOpen}
        onClose={() => setRevealConfirmOpen(false)}
        onConfirm={handleReveal}
        title="Revelar as combinaÃ§Ãµes?"
        description="Os nomes dos pares sorteados serÃ£o exibidos nesta tela."
        confirmLabel="Sim, revelar"
        tone="primary"
        loading={revealLoading}
      >
        <Alert tone="warning" title="Isso pode estragar a surpresa">
          Use esta opÃ§Ã£o apenas para conferÃªncia administrativa. Durante o
          envio, o ideal Ã© acompanhar somente os status das mensagens.
        </Alert>
      </ConfirmDialog>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleReset}
        title="Apagar este sorteio?"
        description="O resultado atual serÃ¡ removido e um novo sorteio poderÃ¡ ser feito em seguida."
        confirmLabel="Apagar e refazer"
        tone="danger"
        loading={resetLoading}
      >
        <p className="text-sm text-[var(--sea-ink-soft)]">
          O sorteio atual, os links e o histórico de mensagens deste sorteio serão apagados. Se alguém já recebeu o link antigo, ele deixará de funcionar.
        </p>
      </ConfirmDialog>
    </div>
  )
}
