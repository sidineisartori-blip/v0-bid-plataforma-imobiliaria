'use client'

import { useState, useOptimistic } from 'react'
import { useRouter } from 'next/navigation'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import LeadsFiltrados from './LeadsFiltrados'
import DetalheLead from '@/modules/crm/componentes/DetalheLead'
import { COLUNAS_LEAD as COLUNAS, formatarMoeda as formatValor, type Lead } from '@/modules/crm/componentes/tipos'
import { motivoParaReativar } from '@/modules/crm/regras/leads'

export type { Lead }

interface Props {
  leads: Lead[]
  corretorId: string
}

function diasNoPipeline(lead: Lead) {
  const from = lead.updated_at || lead.created_at
  return Math.floor((Date.now() - new Date(from).getTime()) / 86400000)
}

function isParado(lead: Lead) {
  return diasNoPipeline(lead) >= 10 && lead.kanban_coluna !== 'fechado'
}

export default function LeadKanbanClient({ leads, corretorId }: Props) {
  void corretorId
  const router = useRouter()
  const [toasts, addToast, removerToast] = useToastSimples()
  const [dragSobre, setDragSobre] = useState<string | null>(null)
  const [cardAberto, setCardAberto] = useState<Lead | null>(null)
  // Perdido e estado do lead, nao coluna: fica fora do quadro (filtros abaixo)
  const [visao, setVisao] = useState<'pipeline' | 'reativar' | 'perdidos'>('pipeline')
  const ativos = leads.filter((l) => l.status !== 'perdida')
  const qtdPerdidos = leads.length - ativos.length
  const qtdReativar = leads.filter((l) => motivoParaReativar(l)).length

  const [optimisticLeads, updateOptimistic] = useOptimistic(
    ativos,
    (state: Lead[], { id, kanban_coluna }: { id: string; kanban_coluna: string }) =>
      state.map((l) => (l.id === id ? { ...l, kanban_coluna } : l)),
  )

  const parados = ativos.filter(isParado)

  async function moverCard(leadId: string, novaColuna: string) {
    const lead = leads.find((l) => l.id === leadId)
    if (!lead || lead.kanban_coluna === novaColuna) return

    updateOptimistic({ id: leadId, kanban_coluna: novaColuna })
    setDragSobre(null)

    const res = await fetch(`/api/solicitacoes/${leadId}/kanban`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kanban_coluna: novaColuna }),
    })

    if (!res.ok) {
      addToast('erro', 'Erro ao mover lead')
    } else {
      const col = COLUNAS.find((c) => c.key === novaColuna)
      addToast('sucesso', `Movido para ${col?.label || novaColuna}`, lead.cliente_nome)
    }
    router.refresh()
  }

  return (
    <div className="p-8 flex flex-col gap-6" style={{ color: 'var(--color-text)' }}>
      <ToastContainer toasts={toasts} onRemover={removerToast} />

      {/* Alertas */}
      {parados.length > 0 && (
        <div
          className="rounded-sm border px-4 py-3 text-sm flex items-center justify-between"
          style={{ backgroundColor: 'rgba(29,78,216,0.07)', borderColor: 'rgba(29,78,216,0.25)', color: 'var(--color-gold)' }}
        >
          <span>⚠ {parados.length} lead(s) sem atualização há mais de 10 dias.</span>
          <span style={{ fontSize: 11, color: '#64748B' }}>Clique no card para ver detalhes</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            Pipeline de Leads
          </h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--color-muted)' }}>
            {ativos.length} lead(s) · {ativos.filter((l) => l.kanban_coluna === 'fechado').length} fechados
          </p>
        </div>
      </div>

      {/* Filtros (Fase 2): quadro, para reativar, perdidos */}
      <div role="tablist" aria-label="Filtro de leads" className="flex flex-wrap gap-2">
        {([
          ['pipeline', 'Quadro', ativos.length],
          ['reativar', 'Para reativar', qtdReativar],
          ['perdidos', 'Perdidos', qtdPerdidos],
        ] as const).map(([k, rotulo, n]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={visao === k}
            onClick={() => setVisao(k)}
            className={`min-h-[36px] rounded-full border px-4 text-[13px] font-medium ${visao === k ? 'border-[var(--bid-primary)] bg-[var(--bid-primary-soft)] text-[var(--bid-primary)]' : 'border-[var(--bid-border)] text-[var(--bid-muted)]'}`}
          >
            {rotulo} ({n})
          </button>
        ))}
      </div>

      {visao !== 'pipeline' && <LeadsFiltrados leads={leads} visao={visao} onAbrir={setCardAberto} />}

      {/* Empty state */}
      {visao === 'pipeline' && ativos.length === 0 && (
        <div style={{
          background: '#FFFFFF', border: '1px solid rgba(3,105,161,0.1)',
          borderRadius: 8, padding: '60px 20px', textAlign: 'center',
        }}>
          <p style={{ color: '#64748B', fontSize: 14 }}>
            Nenhum lead recebido ainda. Configure seu site público para começar a receber contatos.
          </p>
        </div>
      )}

      {/* Board */}
      {visao === 'pipeline' && ativos.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 172px)',
          gap: '7px',
          overflowX: 'auto',
          paddingBottom: '8px',
          minWidth: '1100px',
        }}>
          {COLUNAS.map((col) => {
            const cards = optimisticLeads.filter(
              (l) => (l.kanban_coluna || 'novo') === col.key,
            )
            const isDragTarget = dragSobre === col.key

            return (
              <div
                key={col.key}
                className="rounded-sm flex flex-col"
                style={{
                  backgroundColor: isDragTarget ? `rgba(${hexToRgb(col.cor)},0.06)` : 'var(--color-dark-3)',
                  border: isDragTarget ? `1px solid ${col.cor}40` : '1px solid transparent',
                  padding: '9px',
                  minHeight: '300px',
                  transition: 'background 0.15s, border 0.15s',
                }}
                onDragOver={(e) => { e.preventDefault(); setDragSobre(col.key) }}
                onDragLeave={() => setDragSobre(null)}
                onDrop={(e) => {
                  const leadId = e.dataTransfer.getData('leadId')
                  if (leadId) moverCard(leadId, col.key)
                }}
              >
                {/* Header da coluna */}
                <div className="flex items-center justify-between mb-1 px-1">
                  <p className="text-[9px] uppercase tracking-widest font-semibold" style={{ color: col.cor }}>
                    {col.label}
                  </p>
                  <span className="text-[9px] font-mono" style={{ color: 'var(--color-muted)' }}>
                    ({cards.length})
                  </span>
                </div>
                <p style={{ fontSize: 11, color: '#64748B', marginBottom: 8, paddingLeft: 4, lineHeight: 1.3 }}>
                  {col.dica}
                </p>

                {/* Cards */}
                <div className="flex flex-col gap-2 flex-1">
                  {cards.length === 0 && (
                    <div style={{
                      border: `1px dashed ${col.cor}20`,
                      borderRadius: 8, padding: '16px 8px',
                      textAlign: 'center', fontSize: 11, color: '#64748B',
                    }}>
                      Arraste um lead aqui
                    </div>
                  )}

                  {cards.map((lead) => {
                    const parado = isParado(lead)
                    const dias = diasNoPipeline(lead)
                    const valorMin = formatValor(lead.valor_min)
                    const valorMax = formatValor(lead.valor_max)
                    const faixaValor = valorMin && valorMax
                      ? `${valorMin} – ${valorMax}`
                      : valorMax || valorMin || null

                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('leadId', lead.id)}
                        onClick={() => setCardAberto(lead)}
                        className="rounded-sm cursor-pointer transition-all"
                        style={{
                          backgroundColor: 'var(--color-dark-4)',
                          borderLeft: `2px solid ${parado ? '#DC2626' : col.cor}`,
                          padding: '8px 10px',
                        }}
                      >
                        <p className="text-[11px] font-semibold leading-tight" style={{ color: 'var(--color-text)' }}>
                          {lead.cliente_nome}
                        </p>
                        {lead.cidade && (
                          <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--color-muted)' }}>
                            {lead.bairro_desejado ? `${lead.bairro_desejado}, ` : ''}{lead.cidade}
                          </p>
                        )}
                        <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                          {lead.tipo_negocio && (
                            <span style={{
                              fontSize: 11, padding: '1px 5px', borderRadius: 8,
                              color: lead.tipo_negocio === 'Comprar' ? '#0369A1' : '#15803D',
                              backgroundColor: lead.tipo_negocio === 'Comprar' ? 'rgba(3,105,161,0.12)' : 'rgba(21,128,61,0.12)',
                            }}>
                              {lead.tipo_negocio}
                            </span>
                          )}
                          {faixaValor && (
                            <span style={{ fontSize: 11, color: '#64748B', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {faixaValor}
                            </span>
                          )}
                          {parado ? (
                            <span style={{ fontSize: 11, color: '#DC2626', backgroundColor: 'rgba(220,38,38,0.1)', padding: '1px 5px', borderRadius: 8 }}>
                              {dias}d parado
                            </span>
                          ) : dias > 0 ? (
                            <span style={{ fontSize: 11, color: '#64748B' }}>{dias}d</span>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de detalhe do lead */}
      {cardAberto && (
        <DetalheLead
          lead={cardAberto}
          onClose={() => setCardAberto(null)}
          onMover={(coluna) => {
            moverCard(cardAberto.id, coluna)
            setCardAberto(null)
          }}
          onAlterado={(msg: string) => {
            addToast('sucesso', msg, cardAberto.cliente_nome)
            setCardAberto(null)
            router.refresh()
          }}
        />
      )}
    </div>
  )
}

// Helper: hex color → "r,g,b" for rgba()
function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r},${g},${b}`
}
