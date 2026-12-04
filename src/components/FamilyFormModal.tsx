import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { FamilyDto } from '#/lib/types'
import { createFamily, updateFamily } from '#/server/functions/events'
import { AlertCircleIcon } from './icons'
import { Button, Field, Input, Modal, Switch, useFieldId } from './ui'

export function FamilyFormModal({
  open,
  onClose,
  eventId,
  family,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  eventId: string
  family?: FamilyDto | null
  onSaved: () => void | Promise<void>
}) {
  const nameId = useFieldId('family-name')
  const [name, setName] = useState('')
  const [allowSameFamily, setAllowSameFamily] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setName(family?.name ?? '')
      setAllowSameFamily(family?.allowSameFamily ?? false)
      setError(null)
    }
  }, [open, family])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (name.trim().length < 2) {
      setError('O nome da família precisa ter pelo menos 2 caracteres.')
      return
    }

    setLoading(true)
    try {
      const input = { name: name.trim(), allowSameFamily }
      if (family) {
        await updateFamily({
          data: { eventId, familyId: family.id, input },
        })
      } else {
        await createFamily({ data: { eventId, input } })
      }
      await onSaved()
      onClose()
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Não foi possível salvar a família.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={family ? 'Editar família' : 'Nova família'}
      description="A regra vale para todos os membros desta família."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button type="submit" form="family-form" loading={loading}>
            {family ? 'Salvar alterações' : 'Criar família'}
          </Button>
        </>
      }
    >
      <form id="family-form" className="space-y-5" onSubmit={onSubmit}>
        <Field label="Nome da família" htmlFor={nameId}>
          <Input
            id={nameId}
            placeholder="Ex.: Família Silva"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoFocus
            required
          />
        </Field>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4">
          <Switch
            checked={allowSameFamily}
            onCheckedChange={setAllowSameFamily}
            label="Permitir sorteio dentro da família"
            description={
              allowSameFamily
                ? 'Membros desta família podem tirar uns aos outros, desde que não seja a própria pessoa.'
                : 'Membros desta família não podem tirar uns aos outros. A restrição vale para os dois sentidos.'
            }
          />
        </div>

        <div className="rounded-xl border border-[var(--info-line)] bg-[var(--info-soft)] p-3 text-xs leading-relaxed text-[var(--info)]">
          <strong>Dica:</strong> casais e irmãos costumam ficar na mesma família
          com a restrição ativada. O sorteio nunca permite que alguém tire a si
          mesmo.
        </div>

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
