import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '#/lib/cn'
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  InfoIcon,
  XIcon,
} from './icons'

type ToastTone = 'success' | 'danger' | 'warning' | 'info'

interface ToastItem {
  id: number
  tone: ToastTone
  title: string
  description?: string
}

interface ToastContextValue {
  toast: (input: {
    tone?: ToastTone
    title: string
    description?: string
  }) => void
  success: (title: string, description?: string) => void
  error: (title: string, description?: string) => void
  info: (title: string, description?: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const toneStyles: Record<ToastTone, string> = {
  success:
    'border-[var(--success-line)] bg-[var(--success-soft)] text-[var(--success)]',
  danger:
    'border-[var(--danger-line)] bg-[var(--danger-soft)] text-[var(--danger)]',
  warning:
    'border-[var(--warning-line)] bg-[var(--warning-soft)] text-[var(--warning)]',
  info: 'border-[var(--info-line)] bg-[var(--info-soft)] text-[var(--info)]',
}

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'success') return <CheckCircleIcon size={18} />
  if (tone === 'danger') return <AlertCircleIcon size={18} />
  if (tone === 'warning') return <AlertTriangleIcon size={18} />
  return <InfoIcon size={18} />
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Array<ToastItem>>([])
  const nextId = useRef(1)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback<ToastContextValue['toast']>(
    ({ tone = 'info', title, description }) => {
      const id = nextId.current++
      setItems((current) => [
        ...current.slice(-3),
        { id, tone, title, description },
      ])
    },
    [],
  )

  useEffect(() => {
    if (items.length === 0) return
    const timers = items.map((item) =>
      window.setTimeout(() => dismiss(item.id), 5200),
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [items, dismiss])

  const value = useMemo<ToastContextValue>(
    () => ({
      toast,
      success: (title, description) =>
        toast({ tone: 'success', title, description }),
      error: (title, description) =>
        toast({ tone: 'danger', title, description }),
      info: (title, description) => toast({ tone: 'info', title, description }),
    }),
    [toast],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-3 sm:bottom-4 sm:right-4 sm:left-auto sm:items-end sm:p-0">
              {items.map((item) => (
                <div
                  key={item.id}
                  role="alert"
                  className={cn(
                    'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-3.5 shadow-[0_18px_40px_rgba(6,30,28,0.22)] backdrop-blur-md rise-in',
                    toneStyles[item.tone],
                  )}
                >
                  <span className="mt-0.5 shrink-0">
                    <ToneIcon tone={item.tone} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{item.title}</p>
                    {item.description ? (
                      <p className="mt-0.5 text-xs text-[var(--sea-ink-soft)]">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar aviso"
                    className="shrink-0 rounded-lg p-0.5 opacity-70 transition hover:opacity-100"
                    onClick={() => dismiss(item.id)}
                  >
                    <XIcon size={15} />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast precisa ser usado dentro de ToastProvider.')
  }
  return context
}
