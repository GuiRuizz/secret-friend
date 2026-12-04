import { useEffect, useId, useMemo, useState } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { cn } from '#/lib/cn'
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  LoaderIcon,
  XIcon,
} from './icons'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--lagoon-deep)] text-[var(--accent-ink)] shadow-[0_10px_24px_rgba(30,90,72,0.18)] hover:bg-[var(--accent-strong)]',
  secondary:
    'border border-[var(--line)] bg-[var(--surface-strong)] text-[var(--sea-ink)] hover:border-[var(--lagoon-deep)] hover:bg-[var(--accent-soft)]',
  ghost:
    'text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--sea-ink)]',
  danger:
    'border border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)] hover:bg-[var(--danger-line)]',
  success:
    'border border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)] hover:bg-[var(--success-line)]',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-sm sm:text-base',
  icon: 'h-9 w-9',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={props.type ?? 'button'}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lagoon)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <LoaderIcon size={16} /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  )
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'icon',
  ...props
}: ButtonProps & { label: string }) {
  return (
    <Button
      aria-label={label}
      title={label}
      variant={variant}
      size={size}
      {...props}
    />
  )
}

export function Card({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-[var(--line)] bg-[linear-gradient(165deg,var(--surface-strong),var(--surface))] shadow-[0_1px_0_var(--inset-glint)_inset,0_18px_34px_rgba(30,90,72,0.08)] backdrop-blur-sm',
        className,
      )}
    >
      {children}
    </section>
  )
}

type BadgeTone =
  'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'

const badgeTones: Record<BadgeTone, string> = {
  neutral:
    'border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink-soft)]',
  accent:
    'border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]',
  success:
    'border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]',
  warning:
    'border-[var(--warning-line)] bg-[var(--warning-soft)] text-[var(--warning)]',
  danger:
    'border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)]',
  info: 'border-[var(--info-line)] bg-[var(--info-soft)] text-[var(--info)]',
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-wide',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string | null
  htmlFor?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-[var(--sea-ink)]"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-xs font-medium text-[var(--danger)]">
          <AlertCircleIcon size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--sea-ink-soft)]">{hint}</p>
      ) : null}
    </div>
  )
}

const fieldBase =
  'w-full rounded-xl border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)_88%,white_12%)] px-3.5 text-sm text-[var(--sea-ink)] outline-none transition placeholder:text-[color-mix(in_oklab,var(--sea-ink-soft)_65%,transparent)] focus:border-[color-mix(in_oklab,var(--lagoon-deep)_58%,var(--line))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--lagoon)_24%,transparent)] disabled:cursor-not-allowed disabled:opacity-60'

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, 'h-11', className)} {...props} />
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(fieldBase, 'min-h-28 resize-y py-3', className)}
      {...props}
    />
  )
}

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        fieldBase,
        'h-11 cursor-pointer appearance-none pr-9',
        className,
      )}
      {...props}
    />
  )
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  description,
}: {
  checked: boolean
  onCheckedChange: (value: boolean) => void
  disabled?: boolean
  label?: string
  description?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      {label || description ? (
        <div className="min-w-0">
          {label ? (
            <p className="text-sm font-semibold text-[var(--sea-ink)]">
              {label}
            </p>
          ) : null}
          {description ? (
            <p className="mt-0.5 text-xs text-[var(--sea-ink-soft)]">
              {description}
            </p>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lagoon)] disabled:cursor-not-allowed disabled:opacity-50',
          checked
            ? 'border-[var(--lagoon-deep)] bg-[var(--lagoon-deep)]'
            : 'border-[var(--line)] bg-[var(--chip-bg)]',
        )}
      >
        <span className="sr-only">{label ?? 'Alternar'}</span>
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all',
            checked ? 'left-[1.375rem]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  )
}

type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const alertTones: Record<AlertTone, string> = {
  info: 'border-[var(--info-line)] bg-[var(--info-soft)] text-[var(--info)]',
  success:
    'border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]',
  warning:
    'border-[var(--warning-line)] bg-[var(--warning-soft)] text-[var(--warning)]',
  danger:
    'border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)]',
}

export function Alert({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: AlertTone
  title?: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const Icon =
    tone === 'success'
      ? CheckCircleIcon
      : tone === 'danger'
        ? AlertCircleIcon
        : AlertTriangleIcon

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border p-4 text-sm',
        alertTones[tone],
        className,
      )}
      role="status"
    >
      <Icon size={19} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-bold">{title}</p> : null}
        {children ? (
          <div className={cn('text-[var(--sea-ink-soft)]', title && 'mt-1')}>
            {children}
          </div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  const width =
    size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-xl'

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[rgba(9,24,26,0.55)] p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'max-h-[92vh] w-full overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--surface-strong)] p-5 shadow-[0_30px_80px_rgba(6,30,28,0.35)] sm:p-6',
          width,
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="display-title text-xl font-bold text-[var(--sea-ink)] sm:text-2xl">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton label="Fechar" onClick={onClose}>
            <XIcon size={18} />
          </IconButton>
        </div>
        {children}
        {footer ? (
          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-[var(--line)] pt-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'primary',
  loading = false,
  children,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ButtonVariant
  loading?: boolean
  children?: ReactNode
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'accent',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  tone?: BadgeTone
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--sea-ink-soft)]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--sea-ink)] sm:text-3xl">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">{hint}</p>
          ) : null}
        </div>
        {icon ? (
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
              badgeTones[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
    </Card>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_72%,transparent)] px-6 py-12 text-center">
      {icon ? (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
          {icon}
        </span>
      ) : null}
      <h3 className="text-base font-bold text-[var(--sea-ink)]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-[var(--sea-ink-soft)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function ProgressBar({
  value,
  total,
  tone = 'accent',
  className,
}: {
  value: number
  total: number
  tone?: 'accent' | 'success' | 'danger'
  className?: string
}) {
  const percentage =
    total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0
  const color =
    tone === 'success'
      ? 'bg-[var(--success)]'
      : tone === 'danger'
        ? 'bg-[var(--danger)]'
        : 'bg-[var(--lagoon-deep)]'

  return (
    <div
      className={cn(
        'h-2 overflow-hidden rounded-full bg-[var(--line)]',
        className,
      )}
      role="progressbar"
      aria-valuenow={percentage}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-500', color)}
        style={{ width: `${percentage}%` }}
      />
    </div>
  )
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {kicker ? <p className="island-kicker mb-2">{kicker}</p> : null}
        <h1 className="display-title text-3xl font-bold tracking-tight text-[var(--sea-ink)] sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm text-[var(--sea-ink-soft)] sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  )
}

export function Avatar({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const label =
    parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`
      : (parts[0]?.slice(0, 2) ?? '?')

  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--chip-line)] bg-[var(--accent-soft)] text-xs font-extrabold uppercase text-[var(--lagoon-deep)]">
      {label}
    </span>
  )
}

export function LabelValue({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--sea-ink-soft)]">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-[var(--sea-ink)]">
        {children}
      </dd>
    </div>
  )
}

export function useFieldId(prefix: string): string {
  const id = useId()
  return useMemo(() => `${prefix}-${id.replace(/:/g, '')}`, [id, prefix])
}

export function useCopyToClipboard(resetMs = 1600) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), resetMs)
    return () => window.clearTimeout(timeout)
  }, [copied, resetMs])

  async function copy(value: string) {
    await navigator.clipboard.writeText(value)
    setCopied(true)
  }

  return { copied, copy }
}
