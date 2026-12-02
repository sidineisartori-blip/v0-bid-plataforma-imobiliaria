'use client'

import { useState, useEffect, ReactNode, cloneElement, isValidElement } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Bell } from 'lucide-react'

interface DashboardShellProps {
  sidebar: ReactNode
  children: ReactNode
}

const STORAGE_KEY = 'bid_sidebar_collapsed'

/**
 * Moldura do painel: sidebar fixa no desktop (recolhivel) e, abaixo de
 * 1024px, barra superior com menu em gaveta.
 */
export default function DashboardShell({ sidebar, children }: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    try { if (localStorage.getItem(STORAGE_KEY) === 'true') setCollapsed(true) } catch {}
    const mq = window.matchMedia('(max-width: 1023px)')
    const aplicar = () => setIsMobile(mq.matches)
    aplicar()
    mq.addEventListener('change', aplicar)
    return () => mq.removeEventListener('change', aplicar)
  }, [])

  // Fecha a gaveta ao navegar
  useEffect(() => setMobileOpen(false), [pathname])

  // Trava a rolagem da pagina com a gaveta aberta
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  function alternar(v: boolean) {
    setCollapsed(v)
    try { localStorage.setItem(STORAGE_KEY, String(v)) } catch {}
  }

  const sidebarComProps = isValidElement(sidebar)
    ? cloneElement(sidebar as React.ReactElement<{
        collapsed?: boolean
        onCollapsedChange?: (v: boolean) => void
        mobileOpen?: boolean
        onMobileClose?: () => void
      }>, {
        collapsed: isMobile ? false : collapsed,
        onCollapsedChange: isMobile ? undefined : alternar,
        mobileOpen: isMobile && mobileOpen,
        onMobileClose: () => setMobileOpen(false),
      })
    : sidebar

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--bid-bg)] text-[var(--bid-text)]">
      {isMobile && mobileOpen && (
        <div onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px]" aria-hidden="true" />
      )}

      <div
        className={[
          'top-0 left-0 bottom-0 transition-transform duration-200 ease-out',
          isMobile ? 'fixed z-50 shadow-[var(--bid-shadow-lg)]' : 'relative',
          isMobile && !mobileOpen ? '-translate-x-full' : 'translate-x-0',
        ].join(' ')}
      >
        {sidebarComProps}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {isMobile && (
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-[var(--bid-border)] bg-[var(--bid-surface)] px-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2" aria-label="BID — visão geral">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bid-primary)] text-[14px] font-bold text-white">B</span>
              <span className="text-[16px] font-bold tracking-tight">BID</span>
            </Link>
            <Link href="/notificacoes" aria-label="Notificações"
              className="ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-[var(--bid-muted)] hover:bg-[var(--bid-surface-3)]">
              <Bell className="h-5 w-5" />
            </Link>
          </header>
        )}
        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>
    </div>
  )
}
