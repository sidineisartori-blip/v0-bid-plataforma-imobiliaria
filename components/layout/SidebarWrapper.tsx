'use client'

import { usePathname } from 'next/navigation'
import { useState, useEffect, useMemo } from 'react'
import { Sidebar, GRUPOS_NAV } from './Sidebar'
import { createClient } from '@/lib/supabase/client'

interface SidebarWrapperProps {
  corretorNome: string
  corretorCreci: string
  corretorSelo: string
  corretorId: string
  matchesPendentes: number
  chatNaoLidos?: number
  notifsNaoLidas?: number
  planoAtual?: string
  erpAlertas?: number
  isAdmin?: boolean
  /** Itens do menu escondidos pelo papel na equipe (Fase 3, Etapa 2). */
  ocultos?: string[]
  // injetados pelo DashboardShell
  collapsed?: boolean
  onCollapsedChange?: (v: boolean) => void
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export default function SidebarWrapper({
  corretorId,
  matchesPendentes,
  chatNaoLidos = 0,
  notifsNaoLidas: notifsInicial = 0,
  erpAlertas = 0,
  ...resto
}: SidebarWrapperProps) {
  const pathname = usePathname()
  const supabase = useMemo(() => createClient(), [])
  const [notifsNaoLidas, setNotifsNaoLidas] = useState(notifsInicial)

  useEffect(() => setNotifsNaoLidas(notifsInicial), [notifsInicial])

  // Contador de notificacoes em tempo real (so as do proprio corretor: RLS + filtro)
  useEffect(() => {
    if (!corretorId) return
    const channel = supabase
      .channel('notifs-count:' + corretorId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notificacoes', filter: `corretor_id=eq.${corretorId}` }, async () => {
        const { count } = await supabase
          .from('notificacoes')
          .select('id', { count: 'exact', head: true })
          .eq('corretor_id', corretorId)
          .eq('lida', false)
        setNotifsNaoLidas(count || 0)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [corretorId, supabase])

  // Item ativo: o href mais longo que prefixa a rota atual
  const activeNav = useMemo(() => {
    const achado = GRUPOS_NAV.flatMap((g) => g.itens)
      .filter((i) => pathname === i.href || pathname.startsWith(i.href + '/'))
      .sort((a, b) => b.href.length - a.href.length)[0]
    return achado?.id || 'dashboard'
  }, [pathname])

  return (
    <Sidebar
      {...resto}
      activeNav={activeNav}
      badges={{ matchesPendentes, chatNaoLidos, notifsNaoLidas, erpAlertas }}
    />
  )
}
