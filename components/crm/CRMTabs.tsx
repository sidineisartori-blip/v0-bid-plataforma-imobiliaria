'use client'

import { useState } from 'react'
import CRMClient from './CRMClient'
import LeadKanbanClient from './LeadKanbanClient'
import type { Lead } from './LeadKanbanClient'
import RevisaoContatos, { type ItemRevisao } from './RevisaoContatos'
import AgendaVisitas, { type PropostaVencendo, type VisitaAgenda } from './AgendaVisitas'
import { agruparFollowUps, type FollowUpAgenda } from '@/modules/crm/regras/agenda'
import OQueFazerHoje from '@/modules/intelligence/componentes/OQueFazerHoje'

interface Negociacao {
  id: string
  coluna: string
  titulo?: string | null
  detalhe?: string | null
  updated_at: string
  parceria?: {
    id?: string
    comissao_split?: string
    status?: string
    dados_liberados?: boolean
    corretor_proponente_id?: string
    corretor_receptor_id?: string
    match?: {
      score?: number
      tipo?: string
      imovel?: { id?: string; titulo?: string; bairro?: string; cidade?: string; valor?: number }
      solicitacao?: { cliente_nome?: string; cidade?: string }
    }
  } | null
}

interface Props {
  negociacoes: Negociacao[]
  leads: Lead[]
  corretorId: string
  revisoes: ItemRevisao[]
  visitas: VisitaAgenda[]
  propostas: PropostaVencendo[]
  followUps?: FollowUpAgenda[]
  abaInicial?: string
}

const TABS = [
  { key: 'negociacoes', label: 'Negociações' },
  { key: 'leads',       label: 'Leads' },
  { key: 'agenda',      label: 'Agenda' },
  { key: 'revisar',     label: 'Contatos para revisar' },
] as const

type TabKey = typeof TABS[number]['key']

export default function CRMTabs({ negociacoes, leads, corretorId, revisoes, visitas, propostas, followUps = [], abaInicial }: Props) {
  const fu = agruparFollowUps(followUps)
  // ?aba= vindo de outras telas (ex.: "O que fazer hoje")
  const [aba, setAba] = useState<TabKey>(TABS.some((t) => t.key === abaInicial) ? (abaInicial as TabKey) : 'negociacoes')

  return (
    <div>
      <header className="border-b border-[var(--bid-border)] bg-[var(--bid-surface)] px-4 pt-6 sm:px-6 lg:px-8">
        <h1 className="text-[24px] font-bold tracking-tight text-[var(--bid-text)] sm:text-[28px]">CRM</h1>
        <p className="mt-1 text-[14px] text-[var(--bid-muted)]">Acompanhe cada negócio do match ao fechamento e organize seus leads.</p>
        <div role="tablist" aria-label="Seções do CRM" className="mt-4 flex gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const count = tab.key === 'negociacoes' ? negociacoes.length
              : tab.key === 'leads' ? leads.length
              : tab.key === 'agenda' ? visitas.filter((v) => v.status === 'agendada').length + propostas.length + fu.atrasados.length + fu.hoje.length
              : revisoes.length
            const ativo = aba === tab.key
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={ativo}
                onClick={() => setAba(tab.key)}
                className={`-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-[14px] transition-colors ${ativo ? 'border-[var(--bid-primary)] font-semibold text-[var(--bid-primary)]' : 'border-transparent font-medium text-[var(--bid-muted)] hover:text-[var(--bid-text)]'}`}
              >
                {tab.label}
                <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${ativo ? 'bg-[var(--bid-primary-soft)] text-[var(--bid-primary)]' : 'bg-[var(--bid-surface-3)] text-[var(--bid-muted)]'}`}>{count}</span>
              </button>
            )
          })}
        </div>
      </header>

      {/* Content */}
      {aba === 'negociacoes' && (
        <CRMClient negociacoes={negociacoes} corretorId={corretorId} />
      )}
      {aba === 'leads' && (
        <LeadKanbanClient leads={leads} corretorId={corretorId} />
      )}
      {aba === 'agenda' && (
        <>
          <div className="px-4 pt-6 sm:px-6 lg:px-8"><OQueFazerHoje compacto /></div>
          <AgendaVisitas visitas={visitas} propostas={propostas} followUps={followUps} corretorId={corretorId} />
        </>
      )}
      {aba === 'revisar' && <RevisaoContatos itens={revisoes} />}
    </div>
  )
}
