import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useLocation,
  useRouter,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { getAuthInfo, logout } from '#/server/functions/auth'
import { listEvents } from '#/server/functions/events'
import { formatDate } from '#/lib/format'
import {
  CalendarIcon,
  ChevronRightIcon,
  GiftIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  SendIcon,
  ShieldIcon,
  SparklesIcon,
  UsersIcon,
  XIcon,
} from '#/components/icons'
import { Badge, Button } from '#/components/ui'
import ThemeToggle from '#/components/ThemeToggle'
import ColorThemePicker from '#/components/ColorThemePicker'
import { useToast } from '#/components/toast'

export const Route = createFileRoute('/_admin')({
  beforeLoad: async ({ location }) => {
    const auth = await getAuthInfo()
    if (!auth.authenticated) {
      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      })
    }
  },
  loader: async () => ({
    events: await listEvents(),
  }),
  component: AdminLayout,
})

function AdminLayout() {
  const router = useRouter()
  const location = useLocation()
  const toast = useToast()
  const { events } = Route.useLoaderData()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  async function onLogout() {
    setLoggingOut(true)
    try {
      await logout()
      await router.invalidate()
      await router.navigate({ to: '/login' })
    } catch {
      toast.error('Não foi possível sair', 'Tente novamente.')
      setLoggingOut(false)
    }
  }

  const recentEvents = events.slice(0, 6)

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link
        to="/"
        className="flex items-center gap-3 rounded-2xl px-2 py-1 text-[var(--sea-ink)] no-underline"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--chip-line)] bg-[var(--accent-soft)] text-[var(--lagoon-deep)]">
          <GiftIcon size={22} />
        </span>
        <span className="min-w-0">
          <span className="display-title block truncate text-lg font-bold leading-tight">
            Amigo Secreto
          </span>
          <span className="block text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--sea-ink-soft)]">
            Painel do organizador
          </span>
        </span>
      </Link>

      <nav className="space-y-1">
        <SidebarLink
          to="/"
          icon={<HomeIcon size={18} />}
          label="Painel"
          exact
        />
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--sea-ink-soft)]">
            Seus eventos
          </p>
          {events.length > 0 ? (
            <Badge tone="neutral">{events.length}</Badge>
          ) : null}
        </div>

        {recentEvents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--line)] p-3 text-xs leading-relaxed text-[var(--sea-ink-soft)]">
            Nenhum evento ainda. Crie o primeiro no painel.
          </p>
        ) : (
          <ul className="space-y-1">
            {recentEvents.map((event) => (
              <li key={event.id}>
                <Link
                  to="/events/$eventId"
                  params={{ eventId: event.id }}
                  activeProps={{
                    className:
                      'bg-[var(--accent-soft)] text-[var(--sea-ink)] border-[var(--chip-line)]',
                  }}
                  inactiveProps={{
                    className:
                      'border-transparent text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--sea-ink)]',
                  }}
                  className="group flex items-center gap-3 rounded-xl border px-2.5 py-2.5 no-underline transition"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink-soft)]">
                    <CalendarIcon size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {event.name}
                    </span>
                    <span className="block truncate text-[0.7rem] text-[var(--sea-ink-soft)]">
                      {formatDate(event.eventDate)} · {event.participantCount}{' '}
                      {event.participantCount === 1 ? 'pessoa' : 'pessoas'}
                    </span>
                  </span>
                  <ChevronRightIcon
                    size={14}
                    className="shrink-0 opacity-0 transition group-hover:opacity-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t border-[var(--line)] pt-4">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-2 text-xs text-[var(--sea-ink-soft)]">
          <ShieldIcon size={16} className="shrink-0 text-[var(--success)]" />
          Sessão protegida
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <ColorThemePicker placement="up" />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onLogout}
            loading={loggingOut}
            leftIcon={!loggingOut ? <LogoutIcon size={15} /> : undefined}
          >
            Sair
          </Button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:pl-[var(--sidebar-width)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-width)] border-r border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)_92%,transparent)] backdrop-blur-xl lg:block">
        {sidebar}
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--line)] bg-[var(--header-bg)] px-3 py-2.5 backdrop-blur-xl lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Abrir menu"
          onClick={() => setMobileOpen(true)}
        >
          <MenuIcon size={20} />
        </Button>
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2 font-bold text-[var(--sea-ink)] no-underline"
        >
          <GiftIcon size={18} className="text-[var(--lagoon-deep)]" />
          <span className="truncate">Amigo Secreto</span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <ColorThemePicker placement="down" />
          <ThemeToggle />
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-[rgba(9,24,26,0.5)] backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[min(19rem,88vw)] border-r border-[var(--line)] bg-[var(--surface-strong)] shadow-2xl">
            <button
              type="button"
              aria-label="Fechar menu"
              className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)]"
              onClick={() => setMobileOpen(false)}
            >
              <XIcon size={18} />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:py-10">
        <Outlet />
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 border-t border-[var(--line)] px-4 py-5 text-xs text-[var(--sea-ink-soft)] sm:flex-row sm:px-6">
        <span className="flex items-center gap-1.5">
          <SparklesIcon size={13} />
          Sorteios com privacidade por padrão.
        </span>
        <span className="flex items-center gap-2">
          <UsersIcon size={13} />
          <SendIcon size={13} />
          <span>Amigo Secreto</span>
        </span>
      </footer>
    </div>
  )
}

function SidebarLink({
  to,
  icon,
  label,
  exact,
}: {
  to: string
  icon: React.ReactNode
  label: string
  exact?: boolean
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact }}
      activeProps={{
        className:
          'bg-[var(--accent-soft)] text-[var(--sea-ink)] border-[var(--chip-line)]',
      }}
      inactiveProps={{
        className:
          'border-transparent text-[var(--sea-ink-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--sea-ink)]',
      }}
      className="flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-semibold no-underline transition"
    >
      <span className="text-[var(--lagoon-deep)]">{icon}</span>
      {label}
    </Link>
  )
}
