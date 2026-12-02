'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { formatDate } from '@/lib/format'

type Aba = 'dashboard' | 'corretores' | 'denuncias' | 'financeiro' | 'opcoes'

type OpcaoSistema = {
  id: string
  categoria: string
  valor: string
  label: string
  ativo: boolean
  sistema: boolean
}

const CATEGORIAS_LABEL: Record<string, string> = {
  tipo_imovel:         'Tipo de Imóvel',
  tipo_negocio_imovel: 'Tipo de Negócio (Imóvel)',
  tipo_negocio_busca:  'Tipo de Negócio (Busca)',
  garantia:            'Garantia',
  indice_reajuste:     'Índice de Reajuste',
  forma_pagamento:     'Forma de Pagamento',
}

interface CorretorAdmin {
  id: string
  full_name: string
  creci: string | null
  creci_status: string
  plano: string
  nota_media: number
  created_at: string
}

interface Denuncia {
  id: string
  denunciante_id: string
  denunciado_id: string
  motivo: string
  status: string
  created_at: string
  denunciante?: { full_name: string } | null
  denunciado?: { full_name: string } | null
}

interface Metricas {
  corretoresAtivos: number
  corretoresPendentes: number
  denunciasAbertas: number
  negociosFechados: number
  matchesHoje: number
}

const FINANCEIRO_PLANOS = [
  { plano: 'Free', assinantes: 636, receita: 0, pct: null },
  { plano: 'Pro', assinantes: 340, receita: 32980, pct: 35 },
  { plano: 'Premium', assinantes: 180, receita: 43200, pct: 46 },
  { plano: 'Enterprise', assinantes: 24, receita: 17280, pct: 19 },
]

const MRR_TOTAL = 93460

function badgeStatus(status: string): { label: string; bg: string; color: string } {
  if (status === 'ativo')     return { label: 'Ativo',     bg: 'rgba(21,128,61,0.12)',  color: '#15803D' }
  if (status === 'pendente')  return { label: 'Pendente',  bg: 'rgba(29,78,216,0.12)',  color: '#1D4ED8' }
  if (status === 'suspenso')  return { label: 'Suspenso',  bg: 'rgba(220,38,38,0.12)',   color: '#DC2626' }
  if (status === 'bloqueado') return { label: 'Bloqueado', bg: 'rgba(220,38,38,0.12)',   color: '#DC2626' }
  return { label: status, bg: '#F8FAFC', color: '#64748B' }
}

function badgePlano(plano: string): { bg: string; color: string } {
  if (plano === 'premium')  return { bg: 'rgba(29,78,216,0.12)',  color: '#1D4ED8' }
  if (plano === 'pro')      return { bg: 'rgba(3,105,161,0.12)',  color: '#0369A1' }
  return { bg: 'rgba(100,116,139,0.1)', color: '#64748B' }
}

export default function AdminClient({
  adminId,
  corretores,
  denuncias,
  metricas,
}: {
  adminId: string
  corretores: CorretorAdmin[]
  denuncias: Denuncia[]
  metricas: Metricas
}) {
  const supabase = createClient()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>('dashboard')
  const [atualizando, setAtualizando] = useState<string | null>(null)

  // Estado da aba Opções
  const [sistemOpcoes, setSistemOpcoes] = useState<OpcaoSistema[]>([])
  const [opcoesLoading, setOpcoesLoading] = useState(false)
  const [novaOpcaoCategoria, setNovaOpcaoCategoria] = useState(Object.keys(CATEGORIAS_LABEL)[0])
  const [novaOpcaoLabel, setNovaOpcaoLabel] = useState('')
  const [opcoesErro, setOpcoesErro] = useState('')

  useEffect(() => {
    if (aba === 'opcoes' && sistemOpcoes.length === 0) carregarOpcoes()
  }, [aba])

  async function carregarOpcoes() {
    setOpcoesLoading(true)
    const res = await fetch('/api/admin/opcoes')
    if (res.ok) setSistemOpcoes(await res.json())
    setOpcoesLoading(false)
  }

  async function adicionarOpcao() {
    if (!novaOpcaoLabel.trim()) return
    setOpcoesErro('')
    const res = await fetch('/api/admin/opcoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoria: novaOpcaoCategoria, label: novaOpcaoLabel.trim() }),
    })
    if (!res.ok) {
      const err = await res.json()
      setOpcoesErro(err.error || 'Erro ao adicionar')
      return
    }
    const nova: OpcaoSistema = await res.json()
    setSistemOpcoes((prev) => [...prev, nova])
    setNovaOpcaoLabel('')
  }

  async function toggleOpcao(id: string, ativo: boolean) {
    await fetch(`/api/admin/opcoes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo }),
    })
    setSistemOpcoes((prev) => prev.map((o) => o.id === id ? { ...o, ativo } : o))
  }

  async function deletarOpcao(id: string) {
    if (!confirm('Remover esta opção do sistema?')) return
    const res = await fetch(`/api/admin/opcoes/${id}`, { method: 'DELETE' })
    if (res.ok) setSistemOpcoes((prev) => prev.filter((o) => o.id !== id))
    else { const err = await res.json(); alert(err.error) }
  }

  const btnAba = (id: Aba): React.CSSProperties => ({
    background: 'none',
    border: 'none',
    borderBottom: aba === id ? '2px solid #1D4ED8' : '2px solid transparent',
    color: aba === id ? '#1D4ED8' : '#64748B',
    fontSize: '13px',
    fontWeight: aba === id ? 600 : 400,
    padding: '10px 16px',
    cursor: 'pointer',
    transition: 'color 0.15s',
    whiteSpace: 'nowrap' as const,
  })

  async function atualizarStatus(corretorId: string, novoStatus: string) {
    setAtualizando(corretorId)
    await supabase.from('corretores').update({ creci_status: novoStatus }).eq('id', corretorId)
    await supabase.from('audit_log').insert({
      action: `corretor_${novoStatus}`,
      entity_type: 'corretor',
      entity_id: corretorId,
      performed_by: adminId,
      details: { data: new Date().toISOString() },
    })
    setAtualizando(null)
    router.refresh()
  }

  async function acaoDenuncia(id: string, acao: string, denunciadoId: string) {
    if (!confirm(`Confirma: ${acao} este corretor?`)) return
    setAtualizando(id)
    await supabase.from('denuncias').update({ status: 'resolvida' }).eq('id', id)
    if (acao === 'advertir') {
      await supabase.from('audit_log').insert({ action: 'corretor_advertido', entity_type: 'corretor', entity_id: denunciadoId, performed_by: adminId, details: {} })
    } else if (acao === 'suspender') {
      await supabase.from('corretores').update({ creci_status: 'suspenso' }).eq('id', denunciadoId)
    } else if (acao === 'bloquear') {
      await supabase.from('corretores').update({ creci_status: 'bloqueado', is_active: false }).eq('id', denunciadoId)
    }
    setAtualizando(null)
    router.refresh()
  }

  const btnAcao = (bg: string, color: string): React.CSSProperties => ({
    backgroundColor: 'transparent',
    border: `1px solid ${color}60`,
    color,
    borderRadius: '8px',
    padding: '4px 10px',
    fontSize: '11px',
    fontWeight: 500,
    cursor: 'pointer',
  })

  const metricaBox = (valor: string | number, label: string, destaque?: string): React.ReactNode => (
    <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '18px 20px' }}>
      <p style={{ fontSize: '11px', color: '#64748B', letterSpacing: '0.08em', textTransform: 'uppercase', margin: '0 0 8px' }}>{label}</p>
      <p style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 700, color: destaque || '#0F172A', margin: 0 }}>{valor}</p>
    </div>
  )

  return (
    <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>

      {/* Titulo */}
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 700, color: '#0F172A', margin: '0 0 4px' }}>
          Painel Administrativo
        </h1>
        <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>Gestao da plataforma BID.</p>
      </div>

      {/* Abas */}
      <div style={{ borderBottom: '1px solid #E2E8F0', display: 'flex', gap: '0' }}>
        {(['dashboard', 'corretores', 'denuncias', 'financeiro', 'opcoes'] as Aba[]).map((id) => (
          <button key={id} style={btnAba(id)} onClick={() => setAba(id)}>
            {id === 'opcoes' ? 'Opções' : id.charAt(0).toUpperCase() + id.slice(1)}
            {id === 'denuncias' && metricas.denunciasAbertas > 0 && (
              <span style={{ marginLeft: '6px', backgroundColor: '#DC2626', color: '#fff', borderRadius: '9999px', padding: '1px 6px', fontSize: '11px', fontWeight: 700 }}>
                {metricas.denunciasAbertas}
              </span>
            )}
            {id === 'corretores' && metricas.corretoresPendentes > 0 && (
              <span style={{ marginLeft: '6px', backgroundColor: '#1D4ED8', color: '#FFFFFF', borderRadius: '9999px', padding: '1px 6px', fontSize: '11px', fontWeight: 700 }}>
                {metricas.corretoresPendentes}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ABA: Dashboard */}
      {aba === 'dashboard' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          {metricaBox(metricas.corretoresAtivos, 'Corretores Ativos')}
          {metricaBox(metricas.corretoresPendentes, 'Pendentes', metricas.corretoresPendentes > 0 ? '#1D4ED8' : undefined)}
          {metricaBox(metricas.denunciasAbertas, 'Denuncias Abertas', metricas.denunciasAbertas > 0 ? '#DC2626' : undefined)}
          {metricaBox(`R$ ${MRR_TOTAL.toLocaleString('pt-BR')}`, 'MRR', '#1D4ED8')}
          {metricaBox(metricas.negociosFechados, 'Negocios Fechados')}
          {metricaBox(metricas.matchesHoje, 'Matches Hoje')}
        </div>
      )}

      {/* ABA: Corretores */}
      {aba === 'corretores' && (
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
          {/* Cabecalho */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 80px 60px 120px 160px', gap: '0', padding: '10px 16px', borderBottom: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
            {['Nome', 'CRECI', 'Status', 'Plano', 'Nota', 'Cadastro', 'Acoes'].map((h) => (
              <span key={h} style={{ fontSize: '11px', color: '#64748B', letterSpacing: '0.07em', textTransform: 'uppercase' }}>{h}</span>
            ))}
          </div>
          {corretores.map((cor, i) => {
            const st = badgeStatus(cor.creci_status)
            const pl = badgePlano(cor.plano)
            return (
              <div
                key={cor.id}
                style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 80px 60px 120px 160px', gap: '0', padding: '12px 16px', borderBottom: i < corretores.length - 1 ? '1px solid #E2E8F0' : 'none', alignItems: 'center' }}
              >
                <span style={{ fontSize: '13px', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cor.full_name}</span>
                <span style={{ fontSize: '12px', color: '#64748B' }}>{cor.creci || '—'}</span>
                <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '8px', backgroundColor: st.bg, color: st.color, display: 'inline-block' }}>{st.label}</span>
                <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '8px', backgroundColor: pl.bg, color: pl.color, display: 'inline-block', textTransform: 'capitalize' }}>{cor.plano || 'free'}</span>
                <span style={{ fontSize: '12px', color: cor.nota_media > 0 ? '#1D4ED8' : '#64748B' }}>
                  {cor.nota_media > 0 ? `★ ${cor.nota_media.toFixed(1)}` : '—'}
                </span>
                <span style={{ fontSize: '11px', color: '#64748B' }}>{formatDate(cor.created_at)}</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {cor.creci_status === 'pendente' && (
                    <button disabled={atualizando === cor.id} onClick={() => atualizarStatus(cor.id, 'ativo')} style={btnAcao('#15803D', '#15803D')}>
                      Aprovar
                    </button>
                  )}
                  {cor.creci_status === 'ativo' && (
                    <button disabled={atualizando === cor.id} onClick={() => atualizarStatus(cor.id, 'suspenso')} style={btnAcao('#DC2626', '#DC2626')}>
                      Suspender
                    </button>
                  )}
                  {cor.creci_status === 'suspenso' && (
                    <>
                      <button disabled={atualizando === cor.id} onClick={() => atualizarStatus(cor.id, 'ativo')} style={btnAcao('#0369A1', '#0369A1')}>Reativar</button>
                      <button disabled={atualizando === cor.id} onClick={() => atualizarStatus(cor.id, 'bloqueado')} style={btnAcao('#DC2626', '#DC2626')}>Bloquear</button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ABA: Denuncias */}
      {aba === 'denuncias' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {denuncias.length === 0 ? (
            <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '32px', textAlign: 'center' }}>
              <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>Nenhuma denuncia aberta.</p>
            </div>
          ) : (
            denuncias.map((d) => {
              const st = badgeStatus(d.status)
              return (
                <div key={d.id} style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: '13px', color: '#0F172A', margin: '0 0 4px' }}>
                      <span style={{ color: '#64748B' }}>{d.denunciante?.full_name || 'Corretor'}</span>
                      {' denunciou '}
                      <span style={{ color: '#1D4ED8' }}>{d.denunciado?.full_name || 'Corretor'}</span>
                    </p>
                    <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                      {d.motivo} · {formatDate(d.created_at)}
                    </p>
                  </div>
                  <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '8px', backgroundColor: st.bg, color: st.color, flexShrink: 0 }}>{st.label}</span>
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <button onClick={() => acaoDenuncia(d.id, 'arquivar', d.denunciado_id)} style={btnAcao('#64748B', '#64748B')}>Arquivar</button>
                    <button onClick={() => acaoDenuncia(d.id, 'advertir', d.denunciado_id)} style={btnAcao('#1D4ED8', '#1D4ED8')}>Advertir</button>
                    <button onClick={() => acaoDenuncia(d.id, 'suspender', d.denunciado_id)} style={btnAcao('#0369A1', '#0369A1')}>Suspender</button>
                    <button onClick={() => acaoDenuncia(d.id, 'bloquear', d.denunciado_id)} style={btnAcao('#DC2626', '#DC2626')}>Bloquear</button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* ABA: Financeiro */}
      {aba === 'financeiro' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            {metricaBox(`R$ ${MRR_TOTAL.toLocaleString('pt-BR')}`, 'MRR Total', '#1D4ED8')}
            {metricaBox(544, 'Assinantes Pagos')}
            {metricaBox('4,2%', 'Churn Rate')}
          </div>

          <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 160px 80px', padding: '10px 16px', borderBottom: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
              {['Plano', 'Assinantes', 'Receita/mes', '% MRR'].map((h) => (
                <span key={h} style={{ fontSize: '11px', color: '#64748B', letterSpacing: '0.07em', textTransform: 'uppercase' }}>{h}</span>
              ))}
            </div>
            {FINANCEIRO_PLANOS.map((p, i) => (
              <div key={p.plano} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 160px 80px', padding: '12px 16px', borderBottom: i < FINANCEIRO_PLANOS.length - 1 ? '1px solid #E2E8F0' : 'none', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', color: '#0F172A', fontWeight: 500 }}>{p.plano}</span>
                <span style={{ fontSize: '13px', color: '#64748B' }}>{p.assinantes.toLocaleString('pt-BR')}</span>
                <span style={{ fontSize: '13px', color: p.receita > 0 ? '#1D4ED8' : '#64748B' }}>
                  {p.receita > 0 ? `R$ ${p.receita.toLocaleString('pt-BR')}` : 'R$ 0'}
                </span>
                <span style={{ fontSize: '13px', color: '#64748B' }}>{p.pct ? `${p.pct}%` : '—'}</span>
              </div>
            ))}
          </div>

          <p style={{ fontSize: '11px', color: '#64748B', margin: 0 }}>
            * Dados estaticos. Integracao com gateway de pagamento em breve.
          </p>
        </div>
      )}

      {/* ABA: Opções do Sistema */}
      {aba === 'opcoes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>
            Gerencie as opções padrão dos dropdowns. Corretores também podem adicionar tipos personalizados nas suas próprias contas.
          </p>

          {/* Formulário para adicionar nova opção */}
          <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.15)', borderRadius: '8px', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ fontSize: '11px', color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
              Adicionar Opção ao Sistema
            </p>
            {opcoesErro && (
              <p style={{ fontSize: '12px', color: '#DC2626', margin: 0 }}>{opcoesErro}</p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '10px', alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '4px' }}>Categoria</label>
                <select
                  value={novaOpcaoCategoria}
                  onChange={(e) => setNovaOpcaoCategoria(e.target.value)}
                  style={{ width: '100%', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '8px 12px', fontSize: '13px', color: '#0F172A', outline: 'none' }}
                >
                  {Object.entries(CATEGORIAS_LABEL).map(([val, lbl]) => (
                    <option key={val} value={val}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '4px' }}>Nome da Opção</label>
                <input
                  value={novaOpcaoLabel}
                  onChange={(e) => setNovaOpcaoLabel(e.target.value)}
                  placeholder="Ex: Temporada, Chalé..."
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarOpcao() } }}
                  style={{ width: '100%', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '8px 12px', fontSize: '13px', color: '#0F172A', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              <button
                onClick={adicionarOpcao}
                style={{ backgroundColor: '#1D4ED8', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 18px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
              >
                + Adicionar
              </button>
            </div>
          </div>

          {/* Lista de opções por categoria */}
          {opcoesLoading ? (
            <p style={{ fontSize: '13px', color: '#64748B' }}>Carregando...</p>
          ) : (
            Object.entries(CATEGORIAS_LABEL).map(([cat, catLabel]) => {
              const itens = sistemOpcoes.filter((o) => o.categoria === cat)
              return (
                <div key={cat} style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
                  <div style={{ padding: '10px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ fontSize: '11px', color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>{catLabel}</p>
                    <span style={{ fontSize: '11px', color: '#64748B' }}>{itens.length} opções</span>
                  </div>
                  {itens.length === 0 ? (
                    <p style={{ fontSize: '12px', color: '#64748B', padding: '12px 16px', margin: 0 }}>Nenhuma opção cadastrada.</p>
                  ) : (
                    itens.map((opcao) => (
                      <div key={opcao.id} style={{ display: 'flex', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid #F4F6FA', gap: '12px' }}>
                        <span style={{ flex: 1, fontSize: '13px', color: opcao.ativo ? '#0F172A' : '#64748B', textDecoration: opcao.ativo ? 'none' : 'line-through' }}>
                          {opcao.label}
                        </span>
                        {opcao.sistema && (
                          <span style={{ fontSize: '11px', color: '#64748B', backgroundColor: '#F8FAFC', borderRadius: '8px', padding: '2px 6px' }}>sistema</span>
                        )}
                        <button
                          onClick={() => toggleOpcao(opcao.id, !opcao.ativo)}
                          style={{ background: 'none', border: `1px solid ${opcao.ativo ? 'rgba(21,128,61,0.4)' : 'rgba(100,116,139,0.3)'}`, color: opcao.ativo ? '#15803D' : '#64748B', borderRadius: '8px', padding: '3px 10px', fontSize: '11px', cursor: 'pointer' }}
                        >
                          {opcao.ativo ? 'Ativo' : 'Inativo'}
                        </button>
                        {!opcao.sistema && (
                          <button
                            onClick={() => deletarOpcao(opcao.id)}
                            style={{ background: 'none', border: '1px solid rgba(220,38,38,0.3)', color: '#DC2626', borderRadius: '8px', padding: '3px 8px', fontSize: '11px', cursor: 'pointer' }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
