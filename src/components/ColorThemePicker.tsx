import { useEffect, useState } from 'react'
import { getSiteColorTheme, setSiteColorTheme } from '#/server/functions/settings'

export type ColorPreset = 'green' | 'ocean' | 'violet' | 'amber' | 'rose'

const PRESETS: Array<{ id: ColorPreset; label: string; color: string }> = [
  { id: 'green', label: 'Verde', color: '#4fb8b2' },
  { id: 'ocean', label: 'Oceano', color: '#4f8fcb' },
  { id: 'violet', label: 'Violeta', color: '#8b7cf0' },
  { id: 'amber', label: 'Âmbar', color: '#e0a24a' },
  { id: 'rose', label: 'Rosé', color: '#d97c9a' },
]

type StoredTheme =
  | { kind: 'preset'; preset: ColorPreset }
  | { kind: 'custom'; color: string }

function clamp(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 79, g: 184, b: 178 }
  const num = parseInt(full, 16)
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('')}`
}

function mix(hex: string, target: string, amount: number) {
  const a = hexToRgb(hex)
  const b = hexToRgb(target)
  const t = Math.max(0, Math.min(1, amount))
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t)
}

function rgba(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function isDarkMode() {
  if (typeof document === 'undefined') return false
  const root = document.documentElement
  if (root.dataset.theme === 'dark') return true
  if (root.dataset.theme === 'light') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

const CUSTOM_VAR_KEYS = [
  '--lagoon',
  '--lagoon-deep',
  '--palm',
  '--kicker',
  '--bg-base',
  '--sand',
  '--foam',
  '--hero-a',
  '--hero-b',
  '--accent-strong',
  '--accent-soft',
  '--chip-line',
  '--line',
  '--accent-ink',
] as const

function clearCustomVars() {
  const root = document.documentElement
  for (const key of CUSTOM_VAR_KEYS) root.style.removeProperty(key)
}

function applyCustomColor(color: string) {
  const root = document.documentElement
  const dark = isDarkMode()
  root.removeAttribute('data-color')

  if (dark) {
    const lagoon = mix(color, '#ffffff', 0.28)
    const deep = mix(color, '#ffffff', 0.45)
    const palm = mix(color, '#ffffff', 0.35)
    root.style.setProperty('--lagoon', lagoon)
    root.style.setProperty('--lagoon-deep', deep)
    root.style.setProperty('--palm', palm)
    root.style.setProperty('--kicker', mix(color, '#ffffff', 0.72))
    root.style.setProperty('--bg-base', mix(color, '#0a0f14', 0.86))
    root.style.setProperty('--sand', mix(color, '#101820', 0.82))
    root.style.setProperty('--foam', mix(color, '#141e28', 0.8))
    root.style.setProperty('--hero-a', rgba(color, 0.18))
    root.style.setProperty('--hero-b', rgba(color, 0.12))
    root.style.setProperty('--accent-strong', deep)
    root.style.setProperty('--accent-soft', rgba(color, 0.14))
    root.style.setProperty('--chip-line', rgba(lagoon, 0.24))
    root.style.setProperty('--line', rgba(lagoon, 0.18))
    root.style.setProperty('--accent-ink', mix(color, '#000000', 0.78))
  } else {
    const deep = mix(color, '#000000', 0.22)
    const palm = mix(color, '#000000', 0.35)
    root.style.setProperty('--lagoon', color)
    root.style.setProperty('--lagoon-deep', deep)
    root.style.setProperty('--palm', palm)
    root.style.setProperty('--kicker', rgba(palm, 0.92))
    root.style.setProperty('--bg-base', mix(color, '#f7fbff', 0.86))
    root.style.setProperty('--sand', mix(color, '#f8fcff', 0.88))
    root.style.setProperty('--foam', mix(color, '#fbfdff', 0.92))
    root.style.setProperty('--hero-a', rgba(color, 0.32))
    root.style.setProperty('--hero-b', rgba(palm, 0.18))
    root.style.setProperty('--accent-strong', deep)
    root.style.setProperty('--accent-soft', rgba(color, 0.14))
    root.style.setProperty('--chip-line', rgba(palm, 0.18))
    root.style.setProperty('--line', rgba(mix(color, '#1a2a33', 0.65), 0.14))
    root.style.setProperty('--accent-ink', '#ffffff')
  }
}

function applyPreset(preset: ColorPreset) {
  clearCustomVars()
  if (preset === 'green') {
    document.documentElement.removeAttribute('data-color')
  } else {
    document.documentElement.setAttribute('data-color', preset)
  }
}

function parseStored(raw: string | null): StoredTheme {
  if (!raw) return { kind: 'preset', preset: 'green' }
  if (raw.startsWith('custom:')) {
    const color = raw.slice('custom:'.length)
    if (/^#[0-9a-fA-F]{6}$/.test(color)) return { kind: 'custom', color }
  }
  if (PRESETS.some((p) => p.id === raw)) return { kind: 'preset', preset: raw as ColorPreset }
  return { kind: 'preset', preset: 'green' }
}

function applyStored(theme: StoredTheme) {
  if (theme.kind === 'custom') applyCustomColor(theme.color)
  else applyPreset(theme.preset)
}

export default function ColorThemePicker({
  placement = 'down',
}: {
  placement?: 'up' | 'down'
}) {
  const [stored, setStored] = useState<StoredTheme>({ kind: 'preset', preset: 'green' })
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const local = parseStored(window.localStorage.getItem('color-theme'))
    setStored(local)
    applyStored(local)
    void getSiteColorTheme()
      .then((value) => {
        const server = parseStored(typeof value === 'string' ? value : null)
        setStored(server)
        applyStored(server)
        window.localStorage.setItem('color-theme', typeof value === 'string' ? value : 'green')
      })
      .catch(() => {})
  }, [])

  // Re-apply custom color when light/dark mode changes (vars depend on mode)
  useEffect(() => {
    if (stored.kind !== 'custom') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyCustomColor(stored.color)
    const obs = new MutationObserver(onChange)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
    media.addEventListener('change', onChange)
    applyCustomColor(stored.color)
    return () => {
      obs.disconnect()
      media.removeEventListener('change', onChange)
    }
  }, [stored])

  function choosePreset(preset: ColorPreset) {
    const next: StoredTheme = { kind: 'preset', preset }
    setStored(next)
    applyPreset(preset)
    window.localStorage.setItem('color-theme', preset)
    void setSiteColorTheme({ data: { value: preset } }).catch(() => {})
  }

  function chooseCustom(color: string) {
    const next: StoredTheme = { kind: 'custom', color }
    setStored(next)
    applyCustomColor(color)
    const value = `custom:${color}`
    window.localStorage.setItem('color-theme', value)
    void setSiteColorTheme({ data: { value } }).catch(() => {})
  }

  const currentColor =
    stored.kind === 'custom'
      ? stored.color
      : (PRESETS.find((o) => o.id === stored.preset)?.color ?? PRESETS[0].color)

  const currentLabel =
    stored.kind === 'custom'
      ? 'Personalizada'
      : (PRESETS.find((o) => o.id === stored.preset)?.label ?? 'Verde')

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Cor do tema: ${currentLabel}. Clique para escolher.`}
        title="Cor do tema"
        className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow-[0_8px_22px_rgba(30,90,72,0.08)] transition hover:-translate-y-0.5"
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-[var(--line)]"
          style={{ background: currentColor }}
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
            className={`absolute z-50 w-56 rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-2 shadow-lg backdrop-blur-xl ${
              placement === 'up'
                ? 'bottom-[calc(100%+0.5rem)]'
                : 'top-[calc(100%+0.5rem)]'
            }`}
          >
            <p className="px-2 pb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--sea-ink-soft)]">
              Cor do site
            </p>
            <div className="space-y-1">
              {PRESETS.map((option) => {
                const active = stored.kind === 'preset' && stored.preset === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => choosePreset(option.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-[var(--accent-soft)] ${active ? 'bg-[var(--accent-soft)] font-semibold text-[var(--sea-ink)]' : 'text-[var(--sea-ink-soft)]'}`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-[var(--line)]"
                      style={{ background: option.color }}
                    />
                    <span>{option.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="mt-2 border-t border-[var(--line)] pt-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)]">
                <span
                  className="relative inline-flex h-4 w-4 overflow-hidden rounded-full border border-[var(--line)]"
                  style={{ background: currentColor }}
                >
                  <input
                    type="color"
                    value={currentColor}
                    onChange={(e) => chooseCustom(e.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    aria-label="Escolher cor personalizada"
                  />
                </span>
                <span className={stored.kind === 'custom' ? 'font-semibold text-[var(--sea-ink)]' : ''}>
                  Personalizada...
                </span>
                {stored.kind === 'custom' ? (
                  <span className="ml-auto text-[10px] text-[var(--sea-ink-soft)]">{currentColor}</span>
                ) : null}
              </label>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
