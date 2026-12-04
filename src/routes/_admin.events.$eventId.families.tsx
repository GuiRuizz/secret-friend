import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Route as EventRoute } from './_admin.events.$eventId'
import type { FamilyDto } from '#/lib/types'
import { deleteFamily } from '#/server/functions/events'
import {
  AlertTriangleIcon,
  GiftIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UnlockIcon,
  UsersIcon,
} from '#/components/icons'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
  StatCard,
} from '#/components/ui'
import { FamilyFormModal } from '#/components/FamilyFormModal'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin/events/$eventId/families')({
  component: FamiliesPage,
})

function FamiliesPage() {
  const router = useRouter()
  const toast = useToast()
  const { workspace } = EventRoute.useLoaderData()
  const { event, families, draw, participants } = workspace
  const locked = Boolean(draw)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FamilyDto | null>(null)
  const [deleting, setDeleting] = useState<FamilyDto | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const restricted = families.filter((family) => !family.allowSameFamily).length

  async function handleDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await deleteFamily({ data: { eventId: event.id, familyId: deleting.id } })
      toast.success('Família excluída', `“${deleting.name}” foi removida.`)
      setDeleting(null)
      await router.invalidate()
    } catch (error) {
      toast.error(
        'Não foi possível excluir',
        error instanceof Error ? error.message : 'Tente novamente.',
      )
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Organização"
        title="Famílias"
        description="Agrupe pessoas que não devem se sortear. A regra é aplicada nos dois sentidos e o sorteio nunca permite alguém tirar a si mesmo."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
            disabled={locked}
            leftIcon={<PlusIcon size={18} />}
          >
            Nova família
          </Button>
        }
      />

      {locked ? (
        <Alert tone="warning" title="Famílias bloqueadas após o sorteio">
          Para preservar o resultado já gerado, não é possível incluir, editar
          ou excluir famílias. Se ainda não enviou nenhuma mensagem, você pode
          refazer o sorteio na aba <strong>Sorteio</strong>.
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Famílias"
          value={families.length}
          icon={<GiftIcon size={19} />}
        />
        <StatCard
          label="Com restrição"
          value={restricted}
          hint="não sorteiam entre si"
          icon={<LockIcon size={19} />}
          tone="warning"
        />
        <StatCard
          label="Sem restrição"
          value={families.length - restricted}
          hint="podem sortear entre si"
          icon={<UnlockIcon size={19} />}
          tone="success"
        />
      </div>

      {families.length === 0 ? (
        <EmptyState
          icon={<GiftIcon size={26} />}
          title="Nenhuma família cadastrada"
          description="Crie famílias para separar casais, irmãos ou qualquer grupo que não deva se sortear. Você também pode cadastrar todo mundo em uma única família sem restrição."
          action={
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
              disabled={locked}
              leftIcon={<PlusIcon size={17} />}
            >
              Criar primeira família
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {families.map((family) => {
            const members = participants.filter(
              (participant) => participant.familyId === family.id,
            )
            return (
              <Card key={family.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1.5">
                      {family.allowSameFamily ? (
                        <Badge tone="success">
                          <UnlockIcon size={12} />
                          Sorteia entre si
                        </Badge>
                      ) : (
                        <Badge tone="warning">
                          <LockIcon size={12} />
                          Não sorteia entre si
                        </Badge>
                      )}
                    </div>
                    <h2 className="truncate text-lg font-bold text-[var(--sea-ink)]">
                      {family.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--sea-ink-soft)]">
                      <UsersIcon size={13} />
                      {family.participantCount}{' '}
                      {family.participantCount === 1 ? 'membro' : 'membros'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton
                      label="Editar família"
                      size="icon"
                      disabled={locked}
                      onClick={() => {
                        setEditing(family)
                        setFormOpen(true)
                      }}
                    >
                      <PencilIcon size={15} />
                    </IconButton>
                    <IconButton
                      label={
                        family.participantCount > 0
                          ? 'Remova os participantes antes de excluir'
                          : 'Excluir família'
                      }
                      size="icon"
                      variant="ghost"
                      disabled={locked || family.participantCount > 0}
                      className="hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      onClick={() => setDeleting(family)}
                    >
                      <TrashIcon size={15} />
                    </IconButton>
                  </div>
                </div>

                {members.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--line)] pt-3">
                    {members.slice(0, 6).map((member) => (
                      <span
                        key={member.id}
                        className="rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2 py-1 text-[0.7rem] font-semibold text-[var(--sea-ink-soft)]"
                      >
                        {member.name}
                      </span>
                    ))}
                    {members.length > 6 ? (
                      <span className="rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] px-2 py-1 text-[0.7rem] font-semibold text-[var(--sea-ink-soft)]">
                        +{members.length - 6}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-3 border-t border-[var(--line)] pt-3 text-xs italic text-[var(--sea-ink-soft)]">
                    Nenhum participante nesta família ainda.
                  </p>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Alert tone="info" title="Como a restrição entra no sorteio">
        Considere duas famílias sem permissão interna. Membros da Família A
        podem tirar alguém da Família B, e vice-versa. O algoritmo também evita
        ciclos fechados entre duas pessoas (A tira B e B tira A) — por isso são
        necessários pelo menos 3 participantes.
      </Alert>

      <FamilyFormModal
        open={formOpen}
        eventId={event.id}
        family={editing}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={async () => {
          toast.success(editing ? 'Família atualizada' : 'Família criada')
          await router.invalidate()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Excluir família?"
        description={
          deleting
            ? `“${deleting.name}” será removida deste evento.`
            : undefined
        }
        confirmLabel="Excluir família"
        tone="danger"
        loading={deleteLoading}
      >
        <p className="flex items-start gap-2 text-sm text-[var(--sea-ink-soft)]">
          <AlertTriangleIcon size={16} className="mt-0.5 shrink-0" />
          Só é possível excluir famílias sem participantes.
        </p>
      </ConfirmDialog>
    </div>
  )
}
