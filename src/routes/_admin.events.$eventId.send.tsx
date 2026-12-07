import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import type {
  MessageDto,
  MessageHistoryItemDto,
  MessageStatus,
} from '#/lib/types'
import {
  getManualSendData,
  getMessageHistory,
  markMessageSentManually,
  sendMessage,
} from '#/server/functions/messaging'
import { formatDateTime } from '#/lib/format'
import { getBaileysStatus, getMessagingSettings, logoutBaileysSession, setMessagingProvider, startBaileysSession } from '#/server/functions/settings'
import {
  AlertCircleIcon,
  CheckCircleIcon,
  ClockIcon,
  HistoryIcon,
  LockIcon,
  RefreshIcon,
  SendIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
  WhatsAppIcon,
  XIcon,
} from '#/components/icons'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  StatCard,
} from '#/components/ui'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/events/$eventId/send')({
  loader: async ({ params }) => ({
    history: await getMessageHistory({ data: { eventId: params.eventId } }),
  }),
  component: SendPage,
})

type StatusFilter = 'all' | MessageStatus

const statusMeta: Record<
  MessageStatus,
  {
    label: string
    tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
    icon: React.ReactNode
  }
> = {
  pending: {
    label: 'Pendente',
    tone: 'neutral',
    icon: <ClockIcon size={11} />,
  },
  sending: {
    label: 'Enviando',
    tone: 'info',
    icon: <RefreshIcon size={11} />,
  },
  sent: {
    label: 'Enviada',
    tone: 'success',
    icon: <CheckCircleIcon size={11} />,
  },
  failed: {
    label: 'Falhou',
    tone: 'danger',
    icon: <XIcon size={11} />,
  },
}

function StatusBadge({ status }: { status: MessageStatus }) {
  const meta = statusMeta[status]
  return (
    <Badge tone={meta.tone}>
      {meta.icon}
      {meta.label}
    </Badge>
  )
}

function SendPage() {
  const router = useRouter()
  const toast = useToast()
  const { workspace } = EventRoute.useLoaderData()
  const { history } = Route.useLoaderData()
  const { event, draw, messages, provider } = workspace
  const isManual = provider.id === 'manual'

  const [messagingSettings, setMessagingSettings] = useState<{current:{id:string;label:string;simulated:boolean}; options:Array<{id:string;label:string;simulated:boolean}>} | null>(null)
  const [providerSaving, setProviderSaving] = useState(false)
  const [baileys, setBaileys] = useState<any>(null)
  const [baileysLoading, setBaileysLoading] = useState(false)

  useEffect(() => { void getMessagingSettings().then(setMessagingSettings).catch(() => {}) }, [])
  async function refreshBaileys() {
    setBaileysLoading(true)
    try { setBaileys(await getBaileysStatus()) } catch (e:any) { setBaileys({ status: 'unavailable', error: e?.message || 'Erro' }) }
    finally { setBaileysLoading(false) }
  }
  useEffect(() => { if (provider.id === 'baileys') { void refreshBaileys() } }, [provider.id])
  async function onChangeProvider(next: string) {
    setProviderSaving(true)
    try {
      await setMessagingProvider({ data: { provider: next as any } })
      await router.invalidate()
      const ms = await getMessagingSettings()
      setMessagingSettings(ms)
      toast.success('Canal de envio atualizado', ms.current.label)
      if (next === 'baileys') await refreshBaileys()
    } catch (e:any) {
      toast.error('Não foi possível alterar o canal', e?.message || 'Tente novamente.')
    } finally { setProviderSaving(false) }
  }
  async function onStartBaileys() {
    setBaileysLoading(true)
    try { await startBaileysSession(); await refreshBaileys(); toast.info('Sessão Baileys', 'Se necessário, escaneie o QR Code.') }
    catch(e:any){ toast.error('Baileys', e?.message || 'Falha ao iniciar sessão.') }
    finally { setBaileysLoading(false) }
  }
  async function onLogoutBaileys() {
    setBaileysLoading(true)
    try { await logoutBaileysSession(); await refreshBaileys(); toast.success('WhatsApp desconectado', 'A sessão do Baileys foi encerrada.') }
    catch(e:any){ toast.error('Baileys', e?.message || 'Falha ao desconectar.') }
    finally { setBaileysLoading(false) }
  }

  const [localMessages, setLocalMessages] =
    useState<Array<MessageDto>>(messages)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [sendingIds, setSendingIds] = useState<Set<string>>(new Set())
  const [markingIds, setMarkingIds] = useState<Set<string>>(new Set())
  const [bulkRunning, setBulkRunning] = useState(false)
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 })

  useEffect(() => {
    setLocalMessages(messages)
  }, [messages])

  const filteredMessages = useMemo(() => {
    if (filter === 'all') return localMessages
    return localMessages.filter((message) => message.status === filter)
  }, [localMessages, filter])

  const counts = useMemo(() => {
    return {
      all: localMessages.length,
      pending: localMessages.filter((m) => m.status === 'pending').length,
      sending: localMessages.filter((m) => m.status === 'sending').length,
      sent: localMessages.filter((m) => m.status === 'sent').length,
      failed: localMessages.filter((m) => m.status === 'failed').length,
    }
  }, [localMessages])

  const pendingMessages = localMessages.filter(
    (message) => message.status === 'pending' || message.status === 'failed',
  )
  const allSent =
    localMessages.length > 0 &&
    localMessages.every((message) => message.status === 'sent')

  function replaceMessage(updated: MessageDto) {
    setLocalMessages((current) =>
      current.map((message) => (message.id === updated.id ? updated : message)),
    )
  }

  async function handleManualOpen(message: MessageDto) {
    if (message.status === 'sent') return
    setSendingIds((current) => new Set(current).add(message.id))
    try {
      const data = await getManualSendData({ data: { messageId: message.id } })
      if (!data.publicToken) {
        throw new Error('Link do resultado não encontrado para esta mensagem.')
      }
      const resultUrl = `${window.location.origin}/r/${data.publicToken}`
      const text = `Olá, ${data.participantName}! Veja quem você tirou no amigo secreto e cadastre seus desejos: ${resultUrl}`
      const url = `https://wa.me/${data.phone}?text=${encodeURIComponent(text)}`
      window.open(url, '_blank', 'noopener,noreferrer')
      toast.success(
        'WhatsApp aberto',
        `A mensagem para ${data.participantName} inclui um link secreto. Marque como enviada após o envio.`,
      )
    } catch (error) {
      toast.error(
        'Não foi possível abrir o WhatsApp',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setSendingIds((current) => {
        const copy = new Set(current)
        copy.delete(message.id)
        return copy
      })
    }
  }

  async function handleManualMarkSent(message: MessageDto) {
    if (message.status === 'sent') return
    setMarkingIds((current) => new Set(current).add(message.id))
    try {
      const result = await markMessageSentManually({
        data: { messageId: message.id },
      })
      replaceMessage(result.message)
      toast.success(
        result.alreadySent
          ? 'Mensagem já estava enviada'
          : 'Mensagem marcada como enviada',
        `${message.participantName}.`,
      )
      await router.invalidate()
    } catch (error) {
      toast.error(
        'Falha ao marcar como enviada',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setMarkingIds((current) => {
        const copy = new Set(current)
        copy.delete(message.id)
        return copy
      })
    }
  }

  async function handleSend(message: MessageDto) {
    if (message.status === 'sent' || message.status === 'sending') return
    setSendingIds((current) => new Set(current).add(message.id))
    try {
      const result = await sendMessage({ data: { messageId: message.id } })
      replaceMessage(result.message)
      if (result.ok) {
        toast.success(
          result.alreadySent
            ? 'Mensagem já estava enviada'
            : 'Mensagem enviada',
          `${message.participantName} recebeu o resultado no WhatsApp.`,
        )
      } else {
        toast.error(
          'Falha no envio',
          result.error ??
            `Não foi possível enviar para ${message.participantName}.`,
        )
      }
      await router.invalidate()
    } catch (error) {
      toast.error(
        'Falha no envio',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setSendingIds((current) => {
        const copy = new Set(current)
        copy.delete(message.id)
        return copy
      })
    }
  }

  async function handleSendAll() {
    if (bulkRunning || pendingMessages.length === 0) return
    const targets = [...pendingMessages]
    setBulkRunning(true)
    setBulkProgress({ done: 0, total: targets.length })

    let sent = 0
    let failed = 0

    for (let index = 0; index < targets.length; index += 1) {
      const message = targets[index]
      setSendingIds((current) => new Set(current).add(message.id))
      try {
        const result = await sendMessage({ data: { messageId: message.id } })
        replaceMessage(result.message)
        if (result.ok) sent += 1
        else failed += 1
      } catch {
        failed += 1
      } finally {
        setSendingIds((current) => {
          const copy = new Set(current)
          copy.delete(message.id)
          return copy
        })
        setBulkProgress({ done: index + 1, total: targets.length })
      }

      if (index < targets.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 280))
      }
    }

    setBulkRunning(false)
    if (failed === 0) {
      toast.success(
        'Mensagens enviadas',
        `${sent} ${sent === 1 ? 'mensagem enviada' : 'mensagens enviadas'} com sucesso.`,
      )
    } else {
      toast.error(
        'Algumas mensagens falharam',
        `${sent} enviadas e ${failed} com falha. Use “Reenviar falhas” para tentar de novo.`,
      )
    }
    await router.invalidate()
  }

  if (!draw) {
    return (
      <div className="space-y-6">
        <PageHeader
          kicker="Envio"
          title="Ainda não há mensagens"
          description="Realize o sorteio primeiro. Depois cada participante recebe o próprio resultado pelo WhatsApp."
        />
        <EmptyState
          icon={<SparklesIcon size={26} />}
          title="O sorteio precisa acontecer antes"
          description="Assim que o sorteio for realizado, as mensagens individuais serão preparadas automaticamente — uma por participante."
          action={
            <Link
              to="/events/$eventId/draw"
              params={{ eventId: event.id }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 text-sm font-semibold text-[var(--accent-ink)] no-underline"
            >
              <SparklesIcon size={17} />
              Ir para o sorteio
            </Link>
          }
        />
      </div>
    )
  }

  const progressTotal = counts.all
  const progressSent = counts.sent

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Envio"
        title="Mensagens do WhatsApp"
        description="Cada participante recebe somente o próprio amigo secreto. O painel não exibe as combinações nem os destinatários dos outros."
        actions={
          <>
            {!isManual && pendingMessages.length > 0 ? (
              <Button
                onClick={handleSendAll}
                loading={bulkRunning}
                leftIcon={!bulkRunning ? <SendIcon size={17} /> : undefined}
              >
                {bulkRunning
                  ? `Enviando ${bulkProgress.done}/${bulkProgress.total}...`
                  : counts.failed > 0 && counts.pending === 0
                    ? 'Reenviar falhas'
                    : `Enviar ${pendingMessages.length} pendentes`}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={() => router.invalidate()}
              leftIcon={<RefreshIcon size={16} />}
            >
              Atualizar status
            </Button>
          </>
        }
      />

      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--kicker)]">Canal de envio (teste)</p>
            <h2 className="mt-2 text-base font-semibold text-[var(--sea-ink)]">Escolha como enviar os resultados</h2>
            <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">Você pode alternar o provedor. O modo <strong>Baileys (QR Code)</strong> usa o WhatsApp conectado pelo criador do evento.</p>
          </div>
          <div className="w-full shrink-0 lg:w-[320px]">
            <label className="mb-1 block text-xs font-semibold text-[var(--sea-ink-soft)]">Provedor</label>
            <select className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] px-3 py-2.5 text-sm text-[var(--sea-ink)]" value={provider.id} disabled={providerSaving} onChange={(e) => void onChangeProvider(e.target.value)}>
              {(messagingSettings?.options ?? [{id:'manual',label:'Manual (wa.me)',simulated:false},{id:'baileys',label:'WhatsApp conectado (Baileys / QR Code)',simulated:false}]).map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {provider.id === 'baileys' ? (
          <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={baileys?.status === 'connected' ? 'success' : baileys?.status === 'qr' ? 'warning' : 'neutral'}>
                {baileys?.status === 'connected' ? 'Conectado' : baileys?.status === 'qr' ? 'QR Code pronto' : baileys?.status === 'connecting' ? 'Conectando' : 'Desconectado/indisponível'}
              </Badge>
              <span className="text-sm text-[var(--sea-ink-soft)]">1 QR Code por criador (sua conta).</span>
            </div>
            {baileys?.error ? <p className="mt-2 text-sm text-[var(--danger)]">{String(baileys.error)}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => void refreshBaileys()} loading={baileysLoading}>Atualizar status</Button>
              <Button size="sm" onClick={() => void onStartBaileys()} loading={baileysLoading}>Gerar / conectar QR</Button>
              <Button size="sm" variant="ghost" onClick={() => void onLogoutBaileys()} loading={baileysLoading}>Desconectar</Button>
            </div>
            {baileys?.qrDataUrl ? (
              <div className="mt-4 flex flex-col items-start gap-2">
                <img src={baileys.qrDataUrl} alt="QR Code do WhatsApp" className="h-56 w-56 rounded-xl border border-[var(--line)] bg-white p-2" />
                <p className="text-xs text-[var(--sea-ink-soft)]">Abra o WhatsApp no celular &gt; Aparelhos conectados &gt; Conectar aparelho e escaneie.</p>
              </div>
            ) : null}
            {baileys?.status === 'unavailable' ? (
              <p className="mt-3 text-xs text-[var(--sea-ink-soft)]">O worker do Baileys não está rodando/configurado. Veja as instruções no README (variável <code>BAILEYS_WORKER_URL</code>).</p>
            ) : null}
          </div>
        ) : null}
      </Card>

            {isManual ? (
        <Alert tone="info" title="Modo manual ativo (wa.me)">
          O envio não é automático. Clique em <strong>Abrir WhatsApp</strong>{' '}
          para abrir uma mensagem com um <strong>link secreto</strong> para cada
          participante. A pessoa abre o link, vê apenas o próprio resultado e
          pode cadastrar a própria lista de desejos e ver a do amigo secreto.
          Após enviar no WhatsApp, clique em <strong>Marcar enviada</strong>.
        </Alert>
      ) : provider.simulated ? (
        <Alert tone="info" title="Modo de simulação ativo">
          O provedor <strong>{provider.label}</strong> não envia mensagens
          reais. Use <code>wa.me</code> ou o <strong>Baileys</strong> para
          enviar de verdade.
        </Alert>
      ) : (
        <Alert tone="success" title={`Provedor: ${provider.label}`}>
          Os envios usam o provedor configurado. Mensagens já enviadas não são
          reenviadas por acidente.
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total"
          value={counts.all}
          hint="uma mensagem por pessoa"
          icon={<UsersIcon size={19} />}
        />
        <StatCard
          label="Enviadas"
          value={counts.sent}
          hint={allSent ? 'tudo concluído' : 'confirmações recebidas'}
          icon={<CheckCircleIcon size={19} />}
          tone="success"
        />
        <StatCard
          label="Pendentes"
          value={counts.pending + counts.sending}
          hint={
            counts.sending > 0
              ? `${counts.sending} em envio`
              : 'aguardando envio'
          }
          icon={<ClockIcon size={19} />}
          tone="warning"
        />
        <StatCard
          label="Falhas"
          value={counts.failed}
          hint={counts.failed > 0 ? 'podem ser reenviadas' : 'nenhuma falha'}
          icon={<AlertCircleIcon size={19} />}
          tone={counts.failed > 0 ? 'danger' : 'neutral'}
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-[var(--sea-ink)]">
            Progresso do envio
          </p>
          <p className="text-sm text-[var(--sea-ink-soft)]">
            <strong className="text-[var(--sea-ink)]">{progressSent}</strong> de{' '}
            {progressTotal} enviadas
          </p>
        </div>
        <ProgressBar
          className="mt-2"
          value={progressSent}
          total={progressTotal}
          tone={allSent ? 'success' : counts.failed > 0 ? 'danger' : 'accent'}
        />
        {bulkRunning ? (
          <p className="mt-2 text-xs font-semibold text-[var(--lagoon-deep)]">
            Enviando em sequência para evitar bloqueios do provedor...{' '}
            {bulkProgress.done}/{bulkProgress.total}
          </p>
        ) : null}
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'Todas', counts.all],
            ['pending', 'Pendentes', counts.pending],
            ['failed', 'Falhas', counts.failed],
            ['sending', 'Em envio', counts.sending],
            ['sent', 'Enviadas', counts.sent],
          ] as Array<[StatusFilter, string, number]>
        ).map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={
              filter === value
                ? 'rounded-full border border-[var(--chip-line)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--lagoon-deep)]'
                : 'rounded-full border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--accent-soft)]'
            }
          >
            {label} ({count})
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {filteredMessages.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-[var(--sea-ink)]">
              Nenhuma mensagem neste filtro
            </p>
            <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">
              Troque o filtro para ver as outras mensagens.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--chip-bg)] text-[0.68rem] uppercase tracking-wide text-[var(--sea-ink-soft)]">
                  <th className="px-4 py-2.5 font-bold">Participante</th>
                  <th className="px-4 py-2.5 font-bold">WhatsApp</th>
                  <th className="px-4 py-2.5 font-bold">Status</th>
                  <th className="px-4 py-2.5 font-bold">Tentativas</th>
                  <th className="px-4 py-2.5 text-right font-bold">Ação</th>
                </tr>
              </thead>
              <tbody>
                {filteredMessages.map((message) => {
                  const isSending =
                    sendingIds.has(message.id) || message.status === 'sending'
                  const isSent = message.status === 'sent'
                  return (
                    <tr
                      key={message.id}
                      className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--accent-soft)]/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={message.participantName} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--sea-ink)]">
                              {message.participantName}
                            </p>
                            <p className="text-xs text-[var(--sea-ink-soft)]">
                              {message.sentAt
                                ? `Enviada em ${formatDateTime(message.sentAt)}`
                                : message.lastAttemptAt
                                  ? `Última tentativa ${formatDateTime(message.lastAttemptAt)}`
                                  : 'Ainda não tentada'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[var(--sea-ink-soft)]">
                          <WhatsAppIcon
                            size={15}
                            className="text-[var(--success)]"
                          />
                          {message.phoneMasked}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <StatusBadge status={message.status} />
                          {message.error ? (
                            <p
                              className="max-w-[16rem] truncate text-[0.68rem] text-[var(--danger)]"
                              title={message.error}
                            >
                              {message.error}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--sea-ink-soft)]">
                        {message.attempts}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          {isSent ? (
                            <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--success-line)] bg-[var(--success-soft)] px-3 text-xs font-bold text-[var(--success)]">
                              <CheckCircleIcon size={14} />
                              Enviada
                            </span>
                          ) : isManual ? (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={isSending}
                                disabled={
                                  isSending || markingIds.has(message.id)
                                }
                                onClick={() => handleManualOpen(message)}
                                leftIcon={
                                  !isSending ? (
                                    <WhatsAppIcon size={14} />
                                  ) : undefined
                                }
                              >
                                Abrir WhatsApp
                              </Button>
                              <Button
                                size="sm"
                                loading={markingIds.has(message.id)}
                                disabled={
                                  markingIds.has(message.id) || isSending
                                }
                                onClick={() => handleManualMarkSent(message)}
                                leftIcon={
                                  !markingIds.has(message.id) ? (
                                    <CheckCircleIcon size={14} />
                                  ) : undefined
                                }
                              >
                                Marcar enviada
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant={
                                message.status === 'failed'
                                  ? 'danger'
                                  : 'secondary'
                              }
                              loading={isSending}
                              disabled={isSending}
                              onClick={() => handleSend(message)}
                              leftIcon={
                                !isSending && message.status === 'failed' ? (
                                  <RefreshIcon size={14} />
                                ) : !isSending ? (
                                  <SendIcon size={14} />
                                ) : undefined
                              }
                            >
                              {message.status === 'failed'
                                ? 'Reenviar'
                                : 'Enviar'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="space-y-5">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
            <HistoryIcon size={17} className="text-[var(--lagoon-deep)]" />
            Histórico recente
          </h2>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--sea-ink-soft)]">
              Nenhuma tentativa registrada ainda.
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {history.slice(0, 12).map((item: MessageHistoryItemDto) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-2.5 text-sm"
                >
                  <span className="mt-0.5 shrink-0">
                    {item.status === 'sent' ? (
                      <CheckCircleIcon
                        size={16}
                        className="text-[var(--success)]"
                      />
                    ) : item.status === 'failed' ? (
                      <AlertCircleIcon
                        size={16}
                        className="text-[var(--danger)]"
                      />
                    ) : (
                      <ClockIcon
                        size={16}
                        className="text-[var(--sea-ink-soft)]"
                      />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[var(--sea-ink)]">
                      {item.participantName}
                    </p>
                    <p className="truncate text-xs text-[var(--sea-ink-soft)]">
                      {item.detail ?? item.status}
                    </p>
                  </div>
                  <time className="shrink-0 text-[0.68rem] text-[var(--sea-ink-soft)]">
                    {formatDateTime(item.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sea-ink)]">
            <ShieldIcon size={17} className="text-[var(--success)]" />
            Envio seguro
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-[var(--sea-ink-soft)]">
            {(isManual
              ? [
                  'O botão “Abrir WhatsApp” gera uma mensagem com um link secreto pessoal (sem revelar o resultado ao organizador).',
                  'A pessoa abre o link, vê o próprio amigo secreto e cadastra a lista de desejos.',
                  'Após enviar no WhatsApp, marque como enviada para registrar no histórico.',
                  'O histórico registra confirmações manuais e tentativas anteriores.',
                ]
              : [
                  'Mensagens já enviadas não podem ser disparadas de novo por acidente.',
                  'Cada mensagem contém apenas o resultado do próprio participante.',
                  'Falhas podem ser reenviadas individualmente ou em lote.',
                  'O histórico registra tentativas, falhas e confirmações do provedor.',
                ]
            ).map((item) => (
              <li key={item} className="flex items-start gap-2">
                <LockIcon
                  size={14}
                  className="mt-0.5 shrink-0 text-[var(--success)]"
                />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-[var(--line)] pt-3 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
            {isManual
              ? 'O link é pessoal e secreto. Quem tiver o link pode ver o resultado daquela pessoa, então envie apenas para o participante correto.'
              : 'O botão “Enviar pendentes” processa uma mensagem por vez para reduzir o risco de bloqueio por limite de taxa do provedor.'}
          </p>
        </Card>
      </div>
    </div>
  )
}


