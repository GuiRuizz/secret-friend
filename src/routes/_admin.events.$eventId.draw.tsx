import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import type { DrawIssue } from '#/lib/draw/types'
import type { DrawRevealDto, ParticipantDto } from '#/lib/types'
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
  ShuffleIcon,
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

  const [starter, setStarter] = useState<ParticipantDto | null>(null)
  const [starterRound, setStarterRound] = useState(0)

  function pickStarter() {
    // Exclui quem acabou de sair para não repetir duas vezes seguidas.
    const pool =
      participants.length > 1
        ? participants.filter((p) => p.id !== starter?.id)
        : participants
    const index = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length
    setStarter(pool[index])
    setStarterRound((round) => round + 1)
  }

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
          'Agora você pode enviar as mensagens individuais.',
        )
        setDrawConfirmOpen(false)
        await router.invalidate()
      } else {
        setIssues(result.issues.length > 0 ? result.issues : null)
        toast.error('Sorteio não realizado', result.message)
      }
    } catch (error) {
      toast.error(
        'Sorteio não realizado',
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
        'Combinações reveladas',
        'Essas informações ficam visíveis apenas nesta sessão.',
      )
    } catch (error) {
      toast.error(
        'Não foi possível revelar',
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
      toast.success('Sorteio refeito', 'Você já pode realizar um novo sorteio.')
      await router.invalidate()
    } catch (error) {
      toast.error(
        'Não foi possível refazer',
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
            ? 'O resultado está salvo e criptografado. As combinações só aparecem se você confirmar a revelação.'
            : 'O algoritmo encontra uma combinação aleatória que respeita todas as regras. Cada pessoa tira exatamente uma e é sorteada exatamente uma vez.'
        }
        actions={
          draw ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setRevealConfirmOpen(true)}
                leftIcon={<EyeIcon size={16} />}
              >
                {revealed ? 'Revelar novamente' : 'Revelar combinações'}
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
        <Alert tone="danger" title="A configuração atual não permite sortear">
          <ul className="list-disc space-y-1 pl-4">
            {drawPreview.issues.map((issue) => (
              <li key={issue.code + issue.message}>{issue.message}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      {issues ? (
        <Alert tone="danger" title="Não foi possível concluir o sorteio">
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
          label="Famílias"
          value={families.length}
          hint={`${drawPreview.restrictedFamilyCount} com restrição`}
          icon={<GiftIcon size={19} />}
          tone="info"
        />
        <StatCard
          label="Pares bloqueados"
          value={drawPreview.blockedPairCount}
          hint="combinações proibidas"
          icon={<LockIcon size={19} />}
          tone="warning"
        />
        <StatCard
          label="Opções mínimas"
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
                  Cada combinação é validada antes de ser salva.
                </p>
              </div>
            </div>

            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {[
                'Cada pessoa tira exatamente uma pessoa.',
                'Cada pessoa é sorteada exatamente uma vez.',
                'Ninguém tira a si mesmo.',
                'Restrições de família são respeitadas.',
                'Ciclos de duas pessoas são proibidos.',
                'Ciclos maiores são permitidos e aleatórios.',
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
                    famílias.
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
                title="Ajustes necessários"
              >
                Revise as famílias, participantes e restrições antes de sortear.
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
                Os pares sorteados são gravados com criptografia AES-256-GCM. O
                banco guarda apenas um hash para garantir que ninguÉm seja
                sorteado duas vezes.
              </p>
              <p>
                O painel de envio mostra somente o status das mensagens. Para
                ver as combinações, você precisa confirmar a revelação — evita
                exposição acidental durante o envio.
              </p>
              <p>
                Cada participante recebe apenas o próprio resultado. Nenhum
                endpoint público expõe os pares.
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
                válido
              </Badge>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <LabelValue label="Participantes">
                {draw.participantCount}
              </LabelValue>
              <LabelValue label="Ciclos">
                {draw.cycleCount} {draw.cycleCount === 1 ? 'grupo' : 'grupos'}
              </LabelValue>
              <LabelValue label="Versão">{draw.algorithmVersion}</LabelValue>
            </dl>

            <div className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
                  <EyeIcon size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--sea-ink)]">
                    Combinações protegidas
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
                    {revealed
                      ? 'As combinações abaixo ficam visíveis apenas nesta sessão e não são salvas no navegador.'
                      : 'Os nomes não são carregados automaticamente. Confirme a revelação somente se precisar conferir o resultado.'}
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
                        Ciclo {cycle.index} á {cycle.names.length} pessoas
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
                        A seta indica quem cada pessoa tirou. O Último tira o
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
                  Revelar combinações
                </Button>
              )}
            </div>
          </Card>

          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
                <ShuffleIcon size={17} className="text-[var(--lagoon-deep)]" />
                Quem começa
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--sea-ink-soft)]">
                Sorteie quem abre a revelação. Pode sortear quantas vezes
                quiser, sem repetir quem acabou de sair; nada é salvo, você
                anuncia o escolhido.
              </p>
              {starter ? (
                <div
                  aria-live="polite"
                  className="mt-4 rounded-2xl border border-[var(--chip-line)] bg-[var(--accent-soft)] p-4 text-center"
                >
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--sea-ink-soft)]">
                    Quem começa é
                  </p>
                  <p className="display-title mt-1 text-2xl font-bold text-[var(--lagoon-deep)]">
                    {starter.name}
                  </p>
                  <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">
                    Sorteio nº {starterRound}
                  </p>
                </div>
              ) : null}
              <Button
                variant="secondary"
                className="mt-4 w-full"
                onClick={pickStarter}
                disabled={participants.length === 0}
                leftIcon={<ShuffleIcon size={16} />}
              >
                {starter ? 'Sortear de novo' : 'Sortear quem começa'}
              </Button>
            </Card>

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
                  {messageStats.sent} de {messageStats.total} mensagens já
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
                O organizador deve evitar olhar as combinações durante o envio
                para não estragar a surpresa. Use a revelação apenas para
                conferência administrativa.
              </p>
              <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--sea-ink-soft)]">
                <AlertCircleIcon size={13} className="mt-0.5 shrink-0" />A
                revelação exige confirmação explícita e não altera o resultado.
              </p>
            </Card>
          </div>
        </div>
      )}

      {!draw && participants.length === 0 ? (
        <EmptyState
          icon={<UsersIcon size={26} />}
          title="Sem participantes para sortear"
          description="Cadastre pelo menos 3 participantes em famílias antes de realizar o sorteio."
        />
      ) : null}

      <ConfirmDialog
        open={drawConfirmOpen}
        onClose={() => setDrawConfirmOpen(false)}
        onConfirm={handleDraw}
        title="Realizar o sorteio agora?"
        description="A combinação será gerada e salva. Depois disso, famílias e participantes ficam bloqueados até você refazer o sorteio."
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
            <span>Famílias com restrição</span>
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
          Você poderá conferir o resultado depois, mediante confirmação. O envio
          pelo WhatsApp continua disponível na aba Envio.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={revealConfirmOpen}
        onClose={() => setRevealConfirmOpen(false)}
        onConfirm={handleReveal}
        title="Revelar as combinações?"
        description="Os nomes dos pares sorteados serão exibidos nesta tela."
        confirmLabel="Sim, revelar"
        tone="primary"
        loading={revealLoading}
      >
        <Alert tone="warning" title="Isso pode estragar a surpresa">
          Use esta opção apenas para conferência administrativa. Durante o
          envio, o ideal é acompanhar somente os status das mensagens.
        </Alert>
      </ConfirmDialog>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleReset}
        title="Apagar este sorteio?"
        description="O resultado atual será removido e um novo sorteio poderá ser feito em seguida."
        confirmLabel="Apagar e refazer"
        tone="danger"
        loading={resetLoading}
      >
        <p className="text-sm text-[var(--sea-ink-soft)]">
          O sorteio atual, os links e o histórico de mensagens deste sorteio
          serão apagados. Se alguém já recebeu o link antigo, ele deixará de
          funcionar.
        </p>
      </ConfirmDialog>
    </div>
  )
}
