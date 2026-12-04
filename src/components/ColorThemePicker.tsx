import { useEffect, useState } from 'react'

export type ColorTheme = 'green' | 'ocean' | 'violet' | 'amber' | 'rose'

const OPTIONS: Array<{ id: ColorTheme; label: string; color: string }> = [
  { id: 'green', label: 'Verde', color: '#4fb8b2' },
  { id: 'ocean', label: 'Oceano', color: '#4f8fcb' },
  { id: 'violet', label: 'Violeta', color: '#8b7cf0' },
  { id: 'amber', label: 'Âmbar', color: '#e0a24a' },
  { id: 'rose', label: 'Rosé', color: '#d97c9a' },
]

function getInitialColorTheme(): ColorTheme {
  if (typeof window === 'undefined') return 'green'
  const stored = window.localStorage.getItem('color-theme')
  if (stored && OPTIONS.some((o) => o.id === stored)) return stored as ColorTheme
  return 'green'
}

function applyColorTheme(theme: ColorTheme) {
  if (theme === 'green') {
    document.documentElement.removeAttribute('data-color')
  } else {
    document.documentElement.setAttribute('data-color', theme)
  }
}

export default function ColorThemePicker({
  placement = 'down',
}: {
  placement?: 'up' | 'down'
}) {
  const [theme, setTheme] = useState<ColorTheme>('green')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const initial = getInitialColorTheme()
    setTheme(initial)
    applyColorTheme(initial)
  }, [])

  function choose(next: ColorTheme) {
    setTheme(next)
    applyColorTheme(next)
    window.localStorage.setItem('color-theme', next)
    setOpen(false)
  }

  const current = OPTIONS.find((o) => o.id === theme) ?? OPTIONS[0]

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Cor do tema: ${current.label}. Clique para escolher.`}
        title="Cor do tema"
        className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow-[0_8px_22px_rgba(30,90,72,0.08)] transition hover:-translate-y-0.5"
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-[var(--line)]"
          style={{ background: current.color }}
        />
        <span className="hidden sm:inline">Cor</span>
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Fechar seletor de cor"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            className={`absolute left-1 right-0 z-50 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-2 shadow-lg backdrop-blur-xl ${
              placement === 'up'
                ? 'bottom-[calc(100%+0.5rem)]'
                : 'top-[calc(100%+0.5rem)]'
            }`}
          >
            <p className="px-2 pb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--sea-ink-soft)]">
              Cor do site
            </p>
            <div className="space-y-1">
              {OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => choose(option.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-[var(--accent-soft)] ${theme === option.id ? 'bg-[var(--accent-soft)] font-semibold text-[var(--sea-ink)]' : 'text-[var(--sea-ink-soft)]'}`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-[var(--line)]"
                    style={{ background: option.color }}
                  />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
