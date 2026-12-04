'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  LayoutDashboard, Sparkles, KanbanSquare, MessageSquare, Bell,
  Building2, ClipboardList, Megaphone, Globe,
  Landmark, BarChart3, Map, Users,
  Star, BadgeCheck, Cpu, CreditCard, ShieldCheck,
  ChevronsLeft, ChevronsRight, LogOut, X, type LucideIcon,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

export type BadgeChave = 'matchesPendentes' | 'chatNaoLidos' | 'notifsNaoLidas' | 'erpAlertas' | 'plano'

interface ItemNav {
  id: string
  href: string
  label: string
  icon: LucideIcon
  badge?: BadgeChave
}

/**
 * Navegacao do painel. Agrupada pelo que o corretor quer fazer, nao pela
 * tabela do banco: fechar negocio, cuidar da carteira, gerir o financeiro.
 */
export const GRUPOS_NAV: { titulo: string; itens: ItemNav[]; soAdmin?: boolean }[] = [
  {
    titulo: 'Início',
    itens: [{ id: 'dashboard', href: '/dashboard', label: 'Visão geral', icon: LayoutDashboard }],
  },
  {
    titulo: 'Negócios',
    itens: [
      { id: 'matches', href: '/matches', label: 'Matches', icon: Sparkles, badge: 'matchesPendentes' },
      { id: 'crm', href: '/crm', label: 'CRM e funil', icon: KanbanSquare },
      { id: 'chat', href: '/chat', label: 'Conversas', icon: MessageSquare, badge: 'chatNaoLidos' },
      { id: 'notificacoes', href: '/notificacoes', label: 'Notificações', icon: Bell, badge: 'notifsNaoLidas' },
    ],
  },
  {
    titulo: 'Carteira',
    itens: [
      { id: 'imoveis', href: '/imoveis', label: 'Meus imóveis', icon: Building2 },
      { id: 'solicitacoes', href: '/solicitacoes', label: 'Solicitações', icon: ClipboardList },
      { id: 'hub', href: '/hub', label: 'Publicação', icon: Megaphone },
      { id: 'site', href: '/site', label: 'Meu site', icon: Globe },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      { id: 'erp', href: '/erp', label: 'ERP imobiliário', icon: Landmark, badge: 'erpAlertas' },
      { id: 'relatorios', href: '/relatorios', label: 'Relatórios', icon: BarChart3 },
      { id: 'demanda', href: '/demanda', label: 'Mapa de demanda', icon: Map },
      { id: 'equipe', href: '/equipe', label: 'Equipe', icon: Users },
    ],
  },
  {
    titulo: 'Conta',
    itens: [
      { id: 'avaliacoes', href: '/avaliacoes', label: 'Avaliações', icon: Star },
      { id: 'credenciamento', href: '/credenciamento', label: 'Credenciamento', icon: BadgeCheck },
      { id: 'matching', href: '/matching', label: 'Motor de matching', icon: Cpu },
      { id: 'plano', href: '/plano', label: 'Assinatura', icon: CreditCard },
    ],
  },
  {
    titulo: 'Administração',
    soAdmin: true,
    itens: [{ id: 'admin', href: '/admin', label: 'Painel admin', icon: ShieldCheck }],
  },
]

interface SidebarProps {
  activeNav: string
  corretorNome: string
  corretorCreci: string
  corretorSelo: string
  badges: Partial<Record<Exclude<BadgeChave, 'plano'>, number>>
  planoAtual?: string
  isAdmin?: boolean
  ocultos?: string[]
  collapsed?: boolean
  onCollapsedChange?: (v: boolean) => void
  mobileOpen?: boolean
  onMobileClose?: () => void
}

const ROTULO_PLANO: Record<string, string> = { pro: 'PRO', premium: 'PREMIUM', imobiliaria: 'IMOB' }

export function Sidebar({
  activeNav,
  corretorNome,
  corretorCreci,
  corretorSelo,
  badges,
  planoAtual = 'free',
  isAdmin = false,
  ocultos = [],
  collapsed = false,
  onCollapsedChange,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const router = useRouter()

  async function sair() {
    await createClient().auth.signOut()
    router.push('/login')
  }

  function valorBadge(b?: BadgeChave): string | number | null {
    if (!b) return null
    if (b === 'plano') return ROTULO_PLANO[planoAtual] ?? null
    return badges[b] || null
  }

  const iniciais = corretorNome.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase()

  return (
    <aside
      aria-label="Menu principal"
      className={cn(
        'flex h-dvh flex-col border-r border-[var(--bid-border)] bg-[var(--bid-surface)] transition-[width] duration-200',
        collapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      {/* Marca */}
      <div className={cn('flex h-16 shrink-0 items-center border-b border-[var(--bid-border)]', collapsed ? 'justify-center px-2' : 'justify-between px-5')}>
        <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="BID — ir para a visão geral">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bid-primary)] text-[15px] font-bold tracking-tight text-white">B</span>
          {!collapsed && (
            <span className="leading-tight">
              <span className="block text-[17px] font-bold tracking-tight text-[var(--bid-text)]">BID</span>
              <span className="block text-[11px] font-medium text-[var(--bid-muted)]">Balcão Imobiliário Digital</span>
            </span>
          )}
        </Link>
        {mobileOpen && (
          <button onClick={onMobileClose} aria-label="Fechar menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--bid-muted)] hover:bg-[var(--bid-surface-3)]">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Itens */}
      <nav className={cn('flex-1 overflow-y-auto overflow-x-hidden py-4', collapsed ? 'px-2' : 'px-3')}>
        {GRUPOS_NAV.filter((g) => !g.soAdmin || isAdmin).map((g) => (
          <div key={g.titulo} className="mb-5">
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--bid-muted)]">{g.titulo}</p>
            )}
            <ul className="flex flex-col gap-0.5">
              {g.itens.filter((item) => !ocultos.includes(item.id)).map((item) => {
                const ativo = activeNav === item.id
                const badge = valorBadge(item.badge)
                const Icone = item.icon
                const ehPlano = item.badge === 'plano'
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={onMobileClose}
                      title={collapsed ? item.label : undefined}
                      aria-current={ativo ? 'page' : undefined}
                      className={cn(
                        'group relative flex min-h-[42px] items-center rounded-lg text-[14px] font-medium transition-colors',
                        collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                        ativo
                          ? 'bg-[var(--bid-primary-soft)] text-[var(--bid-primary)]'
                          : 'text-[var(--bid-text-2)] hover:bg-[var(--bid-surface-3)] hover:text-[var(--bid-text)]',
                      )}
                    >
                      {ativo && !collapsed && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[var(--bid-primary)]" aria-hidden />}
                      <Icone className={cn('h-[19px] w-[19px] shrink-0', ativo ? 'text-[var(--bid-primary)]' : 'text-[var(--bid-muted)] group-hover:text-[var(--bid-text)]')} aria-hidden />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {badge !== null && !(collapsed && ehPlano) && (
                        <span
                          className={cn(
                            'rounded-full text-[11px] font-bold leading-none',
                            collapsed ? 'absolute right-1 top-1 min-w-[18px] px-1 py-[3px] text-center' : 'px-2 py-1',
                            ehPlano
                              ? 'bg-[var(--bid-primary-soft)] text-[var(--bid-primary)] ring-1 ring-inset ring-[rgba(29,78,216,.2)]'
                              : item.badge === 'erpAlertas'
                                ? 'bg-[var(--bid-warning-soft)] text-[var(--bid-warning)] ring-1 ring-inset ring-[rgba(180,83,9,.25)]'
                                : 'bg-[var(--bid-danger)] text-white',
                          )}
                        >
                          {typeof badge === 'number' && badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Rodape: usuario, sair, recolher */}
      <div className={cn('shrink-0 border-t border-[var(--bid-border)] p-3', collapsed && 'px-2')}>
        <div className={cn('flex items-center gap-3 rounded-lg p-2', collapsed && 'justify-center p-1')}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bid-primary-soft)] text-[13px] font-bold text-[var(--bid-primary)]" title={collapsed ? corretorNome : undefined}>
            {iniciais}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-[var(--bid-text)]">{corretorNome}</p>
              <p className="truncate text-[12px] text-[var(--bid-muted)]">CRECI {corretorCreci} · {corretorSelo}</p>
            </div>
          )}
        </div>
        <div className={cn('mt-1 flex gap-1', collapsed ? 'flex-col items-center' : 'items-center')}>
          <button onClick={sair} title="Sair da conta"
            className={cn('flex min-h-[40px] items-center gap-2 rounded-lg text-[13px] font-medium text-[var(--bid-muted)] transition-colors hover:bg-[var(--bid-danger-soft)] hover:text-[var(--bid-danger)]',
              collapsed ? 'w-10 justify-center' : 'flex-1 px-3')}>
            <LogOut className="h-4 w-4" aria-hidden />
            {!collapsed && 'Sair'}
          </button>
          {!mobileOpen && onCollapsedChange && (
            <button onClick={() => onCollapsedChange(!collapsed)}
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--bid-muted)] transition-colors hover:bg-[var(--bid-surface-3)] hover:text-[var(--bid-text)]">
              {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
