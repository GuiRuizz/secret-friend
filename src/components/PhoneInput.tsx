import { useEffect, useRef, useState } from 'react'
import type { PhoneCountry } from '#/lib/phone'
import {
  PHONE_COUNTRIES,
  applyPhoneMask,
  phoneFieldNational,
  phoneFieldValue,
} from '#/lib/phone'
import { ChevronRightIcon } from './icons'
import { Input } from './ui'

function Flag({ country }: { country: PhoneCountry }) {
  if (country.code === 'OTHER') {
    return (
      <span
        aria-hidden
        className="grid h-3.5 w-5 place-items-center rounded-[3px] bg-[var(--line)] text-[0.6rem] font-bold text-[var(--sea-ink-soft)]"
      >
        +
      </span>
    )
  }
  return (
    <img
      src={`/flags/${country.code.toLowerCase()}.png`}
      alt=""
      width={20}
      height={14}
      className="h-3.5 w-5 rounded-[3px] object-cover shadow-[0_0_0_1px_var(--line)]"
    />
  )
}

/**
 * Campo de WhatsApp com seletor de país (bandeiras) e máscara.
 * `value`/`onChange` carregam o texto que vai para o servidor (ver `phoneFieldValue`).
 */
export function PhoneInput({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [countryCode, setCountryCode] = useState('BR')
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const country =
    PHONE_COUNTRIES.find((item) => item.code === countryCode) ??
    PHONE_COUNTRIES[0]
  const national = phoneFieldNational(value, country)

  useEffect(() => {
    if (!open) return
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      if (
        event instanceof MouseEvent &&
        rootRef.current?.contains(event.target as Node)
      )
        return
      setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  function choose(next: PhoneCountry) {
    setCountryCode(next.code)
    setOpen(false)
    onChange(phoneFieldValue(national, next))
  }

  return (
    <div ref={rootRef} className="relative flex gap-2">
      <button
        type="button"
        aria-label={`País do WhatsApp: ${country.name}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)_88%,white_12%)] px-2.5 text-sm text-[var(--sea-ink)] transition hover:border-[color-mix(in_oklab,var(--lagoon-deep)_40%,var(--line))] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Flag country={country} />
        {country.ddi ? (
          <span className="tabular-nums">+{country.ddi}</span>
        ) : null}
        <ChevronRightIcon
          size={14}
          className={`text-[var(--sea-ink-soft)] transition ${open ? '-rotate-90' : 'rotate-90'}`}
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label="Escolha o país"
          className="absolute left-0 top-full z-50 mt-1 max-h-64 w-60 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-1 shadow-lg backdrop-blur"
        >
          {PHONE_COUNTRIES.map((item) => (
            <li
              key={item.code}
              role="option"
              aria-selected={item.code === country.code}
            >
              <button
                type="button"
                onClick={() => choose(item)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-[var(--sea-ink)] hover:bg-[var(--chip-bg)] ${item.code === country.code ? 'bg-[var(--accent-soft)] font-semibold' : ''}`}
              >
                <Flag country={item} />
                <span className="flex-1 truncate">{item.name}</span>
                {item.ddi ? (
                  <span className="tabular-nums text-xs text-[var(--sea-ink-soft)]">
                    +{item.ddi}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="min-w-0 flex-1"
        placeholder={
          country.mask
            ? applyPhoneMask(
                country.code === 'BR' ? '11912345678' : '9'.repeat(15),
                country,
              )
            : '+DDI número'
        }
        value={national}
        onChange={(event) =>
          onChange(phoneFieldValue(event.target.value, country))
        }
        required
        disabled={disabled}
      />
    </div>
  )
}
