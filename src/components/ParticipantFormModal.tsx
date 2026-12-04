import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { FamilyDto, ParticipantDto } from '#/lib/types'
import { normalizePhone } from '#/lib/phone'
import { createParticipant, updateParticipant } from '#/server/functions/events'
import { AlertCircleIcon, WhatsAppIcon } from './icons'
import { Button, Field, Input, Modal, Select, Switch, useFieldId } from './ui'

export function ParticipantFormModal({
  open,
  onClose,
  eventId,
  families,
  participants = [],
  participant,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  eventId: string
  families: Array<FamilyDto>
  participants?: Array<ParticipantDto>
  participant?: ParticipantDto | null
  onSaved: () => void | Promise<void>
}) {
  const nameId = useFieldId('participant-name')
  const [name, setName] = useState('')
  const [familyId, setFamilyId] = useState('')
  const [phone, setPhone] = useState('')
  const [sharedPhone, setSharedPhone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const duplicateParticipant = useMemo(() => {
    const trimmed = phone.trim()
    if (!trimmed) return null
    let normalized: string
    try {
      normalized = normalizePhone(trimmed)
    } catch {
      return null
    }
    return (
      participants.find(
        (item) => item.id !== participant?.id && item.phone === normalized,
      ) ?? null
    )
  }, [phone, participants, participant?.id])

  useEffect(() => {
    if (!open) return
    setName(participant?.name ?? '')
    setFamilyId(participant?.familyId ?? families.at(0)?.id ?? '')
    setPhone('')
    setSharedPhone(false)
    setError(null)
  }, [open, participant, families])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (name.trim().length < 2) {
      setError('O nome precisa ter pelo menos 2 caracteres.')
      return
    }
    if (!familyId) {
      setError('Selecione uma família.')
      return
    }
    if (!phone.trim()) {
      setError('Informe o número de WhatsApp.')
      return
    }
    if (duplicateParticipant && !sharedPhone) {
      setError(
        `Este número já está cadastrado para ${duplicateParticipant.name}. Marque a opção de número compartilhado se for menor de idade ou responsável.`,
      )
      return
    }

    const input = { name: name.trim(), familyId, phone: phone.trim() }

    setLoading(true)
    try {
      if (participant) {
        await updateParticipant({
          data: { eventId, participantId: participant.id, input },
        })
      } else {
        await createParticipant({ data: { eventId, input } })
      }
      await onSaved()
      onClose()
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Não foi possível salvar o participante.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={participant ? 'Editar participante' : 'Novo participante'}
      description={
        participant
          ? 'Por privacidade, o número completo não é exibido. Informe-o novamente para salvar.'
          : 'O número será usado apenas para enviar o resultado individual pelo WhatsApp.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button type="submit" form="participant-form" loading={loading}>
            {participant ? 'Salvar alterações' : 'Adicionar participante'}
          </Button>
        </>
      }
    >
      <form id="participant-form" className="space-y-4" onSubmit={onSubmit}>
        <Field label="Nome completo" htmlFor={nameId}>
          <Input
            id={nameId}
            placeholder="Ex.: Maria Silva"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            autoFocus
            required
          />
        </Field>

        <Field
          label="Família"
          htmlFor="participant-family"
          hint="A regra de restrição da família é aplicada automaticamente."
        >
          <Select
            id="participant-family"
            value={familyId}
            onChange={(event) => setFamilyId(event.target.value)}
            required
          >
            {families.length === 0 ? (
              <option value="">Nenhuma família cadastrada</option>
            ) : null}
            {families.map((family) => (
              <option key={family.id} value={family.id}>
                {family.name}
                {family.allowSameFamily ? '' : ' (não sorteia entre si)'}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="WhatsApp"
          htmlFor="participant-phone"
          hint={
            participant
              ? `Atual: ${participant.phoneMasked}. Digite o número novamente (com DDD).`
              : 'Aceita (11) 91234-5678, 11912345678 ou +55 11 91234-5678.'
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--success)]">
              <WhatsAppIcon size={17} />
            </span>
            <Input
              id="participant-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="pl-10"
              placeholder="(11) 91234-5678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
          </div>
        </Field>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4">
          <Switch
            checked={sharedPhone}
            onCheckedChange={setSharedPhone}
            label="Usar número compartilhado (menor/responsável)"
            description="Marque quando esta pessoa usa o WhatsApp de outro participante. Cada uma continuará recebendo a própria mensagem individual."
          />
        </div>

        {duplicateParticipant ? (
          <p className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
            Este número já está cadastrado para{' '}
            <strong>{duplicateParticipant.name}</strong>. Confirme a opção acima
            para salvar mesmo assim.
          </p>
        ) : null}

        {participant ? (
          <p className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3 text-xs text-[var(--sea-ink-soft)]">
            Número atual: <strong>{participant.phoneMasked}</strong>
          </p>
        ) : null}

        {error ? (
          <p className="flex items-start gap-2 rounded-xl border border-[var(--danger-line)] bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">
            <AlertCircleIcon size={17} className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
