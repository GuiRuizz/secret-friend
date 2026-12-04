import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { EventDto } from '#/lib/types'
import { formatCurrencyInput, parseCurrencyToCents } from '#/lib/format'
import {
  createEvent,
  listFamilyTemplates,
  updateEvent,
} from '#/server/functions/events'
import { Badge, Button, Field, Input, Modal, Select, Textarea, useFieldId } from './ui'
import { AlertCircleIcon } from './icons'

interface EventFormState {
  name: string
  description: string
  eventDate: string
  suggestedGift: string
}

interface FamilyTemplateGroup {
  eventId: string
  eventName: string
  families: Array<{ name: string; allowSameFamily: boolean }>
}

function initialState(event?: EventDto | null): EventFormState {
  return {
    name: event?.name ?? '',
    description: event?.description ?? '',
    eventDate: event?.eventDate ?? '',
    suggestedGift: formatCurrencyInput(event?.suggestedGiftCents ?? null),
  }
}

export function EventFormModal({
  open,
  onClose,
  event,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  event?: EventDto | null
  onSaved: (event: EventDto) => void | Promise<void>
}) {
  const nameId = useFieldId('event-name')
  const [values, setValues] = useState<EventFormState>(() =>
    initialState(event),
  )
  const [templates, setTemplates] = useState<Array<FamilyTemplateGroup>>([])
  const [copyFamiliesFromEventId, setCopyFamiliesFromEventId] = useState('')
  const [copyParticipants, setCopyParticipants] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setValues(initialState(event))
      setCopyFamiliesFromEventId('')
      setCopyParticipants(false)
      setError(null)
    }
  }, [open, event])

  useEffect(() => {
    if (!open || event) return
    let cancelled = false
    void listFamilyTemplates()
      .then((result) => {
        if (!cancelled) setTemplates(result)
      })
      .catch(() => {
        if (!cancelled) setTemplates([])
      })
    return () => {
      cancelled = true
    }
  }, [open, event])

  async function onSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    setError(null)

    if (values.name.trim().length < 2) {
      setError('O nome do evento precisa ter pelo menos 2 caracteres.')
      return
    }

    const suggestedGift = values.suggestedGift.trim()

    const input = {
      name: values.name.trim(),
      description: values.description.trim(),
      eventDate: values.eventDate || null,
      suggestedGiftCents: suggestedGift
        ? parseCurrencyToCents(suggestedGift)
        : null,
      ...(event
        ? {}
        : {
            copyFamiliesFromEventId: copyFamiliesFromEventId || null,
            copyParticipants: Boolean(copyFamiliesFromEventId && copyParticipants),
          }),
    }

    if (suggestedGift && input.suggestedGiftCents === null) {
      setError('Informe um valor de presente válido.')
      return
    }

    setLoading(true)
    try {
      const saved = event
        ? await updateEvent({ data: { eventId: event.id, input } })
        : await createEvent({ data: input })
      await onSaved(saved)
      onClose()
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Não foi possível salvar o evento.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? 'Editar evento' : 'Novo evento'}
      description={
        event
          ? 'Atualize as informações exibidas para o organizador.'
          : 'Comece com as informações básicas. Famílias e participantes entram depois.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button type="submit" form="event-form" loading={loading}>
            {event ? 'Salvar alterações' : 'Criar evento'}
          </Button>
        </>
      }
    >
      <form id="event-form" className="space-y-4" onSubmit={onSubmit}>
        <Field label="Nome do evento" htmlFor={nameId}>
          <Input
            id={nameId}
            placeholder="Ex.: Amigo secreto da família 2026"
            value={values.name}
            onChange={(changeEvent) =>
              setValues((current) => ({
                ...current,
                name: changeEvent.target.value,
              }))
            }
            maxLength={120}
            autoFocus
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Data do encontro"
            htmlFor="event-date"
            hint="Opcional. A data em que a troca acontece."
          >
            <Input
              id="event-date"
              type="date"
              value={values.eventDate}
              onChange={(changeEvent) =>
                setValues((current) => ({
                  ...current,
                  eventDate: changeEvent.target.value,
                }))
              }
            />
          </Field>

          <Field
            label="Valor sugerido"
            htmlFor="event-gift"
            hint="Opcional. Ex.: 80,00"
          >
            <Input
              id="event-gift"
              inputMode="decimal"
              placeholder="80,00"
              value={values.suggestedGift}
              onChange={(changeEvent) =>
                setValues((current) => ({
                  ...current,
                  suggestedGift: changeEvent.target.value,
                }))
              }
            />
          </Field>
        </div>

        <Field
          label="Descrição"
          htmlFor="event-description"
          hint="Opcional. Regras combinadas, local do encontro, tema..."
        >
          <Textarea
            id="event-description"
            placeholder="Ex.: Troca de presentes na casa da vó, depois do almoço de domingo."
            value={values.description}
            onChange={(changeEvent) =>
              setValues((current) => ({
                ...current,
                description: changeEvent.target.value,
              }))
            }
            maxLength={2000}
          />
        </Field>

        {!event && templates.length > 0 ? (
          <Field
            label="Copiar famílias de outro evento"
            htmlFor="event-copy-families"
            hint="Opcional. Copia os nomes e regras das famílias para você não precisar cadastrar de novo."
          >
            <Select
              id="event-copy-families"
              value={copyFamiliesFromEventId}
              onChange={(changeEvent) =>
                setCopyFamiliesFromEventId(changeEvent.target.value)
              }
            >
              <option value="">Não copiar famílias</option>
              {templates.map((template) => (
                <option key={template.eventId} value={template.eventId}>
                  {template.eventName} ({template.families.length}{' '}
                  {template.families.length === 1 ? 'família' : 'famílias'})
                </option>
              ))}
            </Select>
            {copyFamiliesFromEventId ? (
              <div className="mt-2 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {templates
                    .find(
                      (template) => template.eventId === copyFamiliesFromEventId,
                    )
                    ?.families.map((family) => (
                      <Badge
                        key={`${copyFamiliesFromEventId}-${family.name}`}
                        tone="neutral"
                      >
                        {family.name}
                        {!family.allowSameFamily ? ' � sem sorteio interno' : ''}
                      </Badge>
                    ))}
                </div>

                <label className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-3 text-sm text-[var(--sea-ink)]">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-[var(--line)]"
                    checked={copyParticipants}
                    onChange={(changeEvent) => setCopyParticipants(changeEvent.target.checked)}
                  />
                  <span>
                    <span className="block font-semibold">Copiar participantes também</span>
                    <span className="block text-xs text-[var(--sea-ink-soft)]">
                      Copia nome, família e WhatsApp dos participantes do evento selecionado.
                    </span>
                  </span>
                </label>
              </div>
            ) : null}
          </Field>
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
