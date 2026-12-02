'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import type { Corretor, Imovel, Solicitacao, Match, Negociacao } from '@/types/bid'
import { formatCurrency, STATUS_LABELS, STATUS_COLORS, STATUS_COLOR_FALLBACK, KANBAN_COLUNAS, getImovelEmoji } from '@/lib/format'
import { normalizarEtapa, ETAPA_FINAL } from '@/lib/kanban'
import ScoreBID from './ScoreBID'
import { calcReajuste, calcVencimento } from '@/lib/vencimento'

interface ContratoResumido {
  id: string
  tipo: string
  status: string
  data_inicio: string | null
  data_fim: string | null
  indice_reajuste: string | null
  cliente_nome: string
  valor_aluguel: number | null
}

interface DashboardClientProps {
  corretor: Corretor | null
  imoveis: Imovel[]
  solicitacoes: Solicitacao[]
  matches: Match[]
  negociacoes: Negociacao[]
  contratos: ContratoResumido[]
  cobrancasAtrasadas: { id: string; valor: number; competencia: string }[]
  repassesPendentes: { id: string; valor_liquido: number }[]
}

function AlertaBanner({
  cor, bg, border, href, texto, cta,
}: {
  key?: React.Key; cor: string; bg: string; border: string; href: string; texto: React.ReactNode; cta: string
}) {
  return (
    <div style={{ backgroundColor: bg, border: `1px solid ${border}`, borderRadius: '8px', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <p style={{ fontSize: '14px', color: cor }}>{texto}</p>
      <Link href={href} style={{ fontSize: '13px', color: cor, border: `1px solid ${border}`, borderRadius: '8px', padding: '6px 14px', textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>{cta}</Link>
    </div>
  )
}

function MetricCard({ label, value, accent, sub, icon }: { label: string; value: number | string; accent?: string; sub?: string; icon?: string }) {
  return (
    <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '20px 24px' }}>
      {icon && <p style={{ fontSize: '20px', lineHeight: 1, marginBottom: '8px' }} aria-hidden="true">{icon}</p>}
      <p style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.12em', color: accent || '#1D4ED8', marginBottom: '8px', fontWeight: 600 }}>{label}</p>
      <p style={{ fontFamily: 'var(--font-display)', fontSize: '32px', fontWeight: 700, color: '#0F172A', lineHeight: 1 }}>{value}</p>
      {sub && <p style={{ fontSize: 11, color: '#64748B', marginTop: 6 }}>{sub}</p>}
    </div>
  )
}

export default function DashboardClient({
  corretor, imoveis, solicitacoes, matches, negociacoes,
  contratos, cobrancasAtrasadas, repassesPendentes,
}: DashboardClientProps) {
  const imoveisAtivos    = imoveis.filter((i) => i.status === 'ativo').length
  const matchesExternos  = matches.filter((m) => m.tipo === 'externo')
  const matchesInternos  = matches.filter((m) => m.tipo === 'interno')

  const negociacoesPorColuna = KANBAN_COLUNAS.reduce<Record<string, Negociacao[]>>(
    (acc, col) => { acc[col] = negociacoes.filter((n) => normalizarEtapa(n.coluna) === col); return acc }, {}
  )

  // Alertas de ERP
  const contratosAReajustar = useMemo(
    () => contratos.filter((c) => c.tipo === 'locacao' && c.status === 'ativo' && calcReajuste(c.data_inicio, c.indice_reajuste).precisaReajuste),
    [contratos]
  )
  const contratosVencendo = useMemo(
    () => contratos.filter((c) => {
      if (c.tipo !== 'locacao' || !c.data_fim) return false
      const v = calcVencimento(c.data_fim)
      return v.status === 'vence_hoje' || v.status === 'vence_amanha' || v.status === 'vence_em_breve'
    }),
    [contratos]
  )

  const totalCobrancasAtrasadas = cobrancasAtrasadas.reduce((s, c) => s + c.valor, 0)
  const totalRepassesPendentes  = repassesPendentes.reduce((s, r) => s + r.valor_liquido, 0)

  // KPIs ERP
  const contratosAtivos = contratos.filter((c) => c.status === 'ativo')
  const receitaMes = contratosAtivos.filter(c => c.tipo === 'locacao').reduce((s, c) => s + (c.valor_aluguel || 0), 0)

  return (
    <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', gap: '24px' }}>

      {/* ── Saudação ── */}
      {corretor?.full_name && (
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
            Olá, {corretor.full_name.split(' ')[0]}
          </h1>
          <p style={{ fontSize: 13, color: '#64748B' }}>
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      )}

      {/* ── Empty state inicial ── */}
      {imoveis.length === 0 && solicitacoes.length === 0 && (
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '8px' }}>
          <span style={{ fontSize: '48px', lineHeight: 1 }} aria-hidden="true">🏗️</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 700, color: '#0F172A', marginTop: '8px' }}>Comece aqui</h2>
          <p style={{ fontSize: '15px', color: '#64748B', maxWidth: '420px', lineHeight: 1.5 }}>
            Cadastre seu primeiro imóvel ou solicitação para ver o matching em ação.
          </p>
          <div style={{ display: 'flex', gap: '12px', marginTop: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href="/imoveis" style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', backgroundColor: '#1D4ED8', borderRadius: '8px', padding: '12px 24px', textDecoration: 'none', letterSpacing: '0.03em' }}>
              Cadastrar Imóvel
            </Link>
            <Link href="/solicitacoes" style={{ fontSize: '14px', fontWeight: 600, color: '#0F172A', backgroundColor: 'transparent', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 24px', textDecoration: 'none', letterSpacing: '0.03em' }}>
              Nova Solicitação
            </Link>
          </div>
        </div>
      )}

      {/* ── Alertas ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>

        {/* Inadimplência de mensalidade BID */}
        {(corretor as (typeof corretor & { status_financeiro?: string }) | null)?.status_financeiro === 'inadimplente' && (
          <div style={{ backgroundColor: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '16px 20px' }}>
            <p style={{ fontSize: 14, color: '#DC2626', margin: '0 0 4px', fontWeight: 700 }}>⚠ Mensalidade BID em aberto</p>
            <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>Regularize seu pagamento para manter acesso completo à plataforma. Entre em contato com o administrador.</p>
          </div>
        )}
        {(corretor as (typeof corretor & { status_financeiro?: string }) | null)?.status_financeiro === 'suspenso' && (
          <div style={{ backgroundColor: 'rgba(220,38,38,0.15)', border: '2px solid rgba(220,38,38,0.5)', borderRadius: 8, padding: '16px 20px' }}>
            <p style={{ fontSize: 14, color: '#DC2626', margin: '0 0 4px', fontWeight: 700 }}>🔒 Conta suspensa por inadimplência</p>
            <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>Seu acesso foi suspenso. Regularize o pagamento da mensalidade BID para reativar a conta.</p>
          </div>
        )}

        {/* Cobranças atrasadas */}
        {cobrancasAtrasadas.length > 0 && (
          <AlertaBanner
            cor="#DC2626" bg="rgba(220,38,38,0.08)" border="rgba(220,38,38,0.25)"
            href="/erp" cta="Ver cobranças"
            texto={<><strong>{cobrancasAtrasadas.length}</strong> cobrança(s) em atraso — {formatCurrency(totalCobrancasAtrasadas)} a receber.</>}
          />
        )}

        {/* Repasses pendentes */}
        {repassesPendentes.length > 0 && (
          <AlertaBanner
            cor="#1D4ED8" bg="rgba(29,78,216,0.08)" border="rgba(29,78,216,0.25)"
            href="/erp" cta="Ver repasses"
            texto={<><strong>{repassesPendentes.length}</strong> repasse(s) pendente(s) — {formatCurrency(totalRepassesPendentes)} a transferir.</>}
          />
        )}

        {/* Contratos a reajustar */}
        {contratosAReajustar.length > 0 && (
          <AlertaBanner
            cor="#DC2626" bg="rgba(220,38,38,0.06)" border="rgba(220,38,38,0.2)"
            href="/erp" cta="Ver contratos"
            texto={<><strong>{contratosAReajustar.length}</strong> contrato(s) com reajuste nos próximos 30 dias ({contratosAReajustar.map((c: ContratoResumido) => c.indice_reajuste || 'IGPM').filter((v: string, i: number, a: string[]) => a.indexOf(v) === i).join(', ')}).</>}
          />
        )}

        {/* Contratos vencendo */}
        {contratosVencendo.length > 0 && (
          <AlertaBanner
            cor="#1D4ED8" bg="rgba(29,78,216,0.06)" border="rgba(29,78,216,0.2)"
            href="/erp" cta="Ver contratos"
            texto={<><strong>{contratosVencendo.length}</strong> contrato(s) de locação vencendo em breve.</>}
          />
        )}

        {/* Matches externos */}
        {matchesExternos.length > 0 && (
          <AlertaBanner
            cor="#1D4ED8" bg="rgba(29,78,216,0.06)" border="rgba(29,78,216,0.2)"
            href="/matches" cta="Ver matches"
            texto={<>Você tem <strong>{matchesExternos.length}</strong> interessado(s) em imóveis compatíveis.</>}
          />
        )}

        {/* Matches internos */}
        {matchesInternos.length > 0 && (
          <AlertaBanner
            cor="#0369A1" bg="rgba(3,105,161,0.06)" border="rgba(3,105,161,0.2)"
            href="/matches" cta="Ver"
            texto={<>Você tem <strong>{matchesInternos.length}</strong> compatibilidade(s) interna(s) na sua carteira.</>}
          />
        )}

        {/* Negociações paradas */}
        {negociacoes
          .filter((n) => Math.floor((Date.now() - new Date(n.updated_at).getTime()) / 86400000) >= 15 && normalizarEtapa(n.coluna) !== ETAPA_FINAL)
          .map((neg) => {
            const dias = Math.floor((Date.now() - new Date(neg.updated_at).getTime()) / 86400000)
            const titulo = (neg as any).parceria?.match?.imovel?.titulo || `Negociação #${neg.parceria_id.slice(0, 6)}`
            return (
              <AlertaBanner key={neg.id}
                cor="#DC2626" bg="rgba(220,38,38,0.06)" border="rgba(220,38,38,0.2)"
                href="/crm" cta="Ver Card"
                texto={<><strong>{titulo} — {normalizarEtapa(neg.coluna)}</strong> sem atualização há {dias} dias.</>}
              />
            )
          })}
      </div>

      {/* ── KPIs ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: '14px' }}>
        <MetricCard label="Imóveis Ativos"      value={imoveisAtivos} icon="🏠" />
        <MetricCard label="Matches Pendentes"    value={matches.length} icon="🔗" />
        <MetricCard label="Negociações"          value={negociacoes.length} accent="#64748B" icon="🤝" />
        <MetricCard label="Solicitações Ativas"  value={solicitacoes.length} accent="#64748B" icon="📋" />
        <MetricCard label="Contratos Ativos"     value={contratosAtivos.length} accent="#15803D" />
        <MetricCard label="Receita Mês"          value={formatCurrency(receitaMes)} accent="#15803D" sub="locações ativas" />
      </div>

      {/* ── Score BID (PRD 6) ── */}
      {corretor && <ScoreBID dados={corretor as unknown as Record<string, never>} />}

      {/* ── CRM Kanban Mini ── */}
      <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '24px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 600, color: '#0F172A' }}>CRM Kanban</p>
          <Link href="/crm" style={{ fontSize: '14px', color: '#1D4ED8', textDecoration: 'none' }}>Ver completo →</Link>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '12px', overflowX: 'auto' }}>
          {KANBAN_COLUNAS.map((coluna) => {
            const cards = negociacoesPorColuna[coluna] || []
            return (
              <div key={coluna}>
                <p style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748B', marginBottom: '10px', fontWeight: 600 }}>
                  {coluna}
                  <span style={{ marginLeft: '8px', backgroundColor: '#F8FAFC', borderRadius: '9999px', padding: '2px 8px', fontSize: '11px', color: '#0F172A' }}>{cards.length}</span>
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '48px' }}>
                  {cards.slice(0, 3).map((neg) => (
                    <div
                      key={neg.id}
                      style={{ backgroundColor: '#F8FAFC', border: '1px solid transparent', borderLeft: '2px solid #1D4ED8', borderRadius: '1px', padding: '8px 10px', fontSize: '12px', color: '#64748B', cursor: 'pointer', transition: 'border-color 0.15s, box-shadow 0.15s' }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'rgba(29,78,216,0.3)'
                        e.currentTarget.style.borderLeftColor = '#1D4ED8'
                        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.3)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'transparent'
                        e.currentTarget.style.borderLeftColor = '#1D4ED8'
                        e.currentTarget.style.boxShadow = 'none'
                      }}
                    >
                      #{neg.parceria_id.slice(0, 6)}
                    </div>
                  ))}
                  {cards.length === 0 && <div style={{ border: '1px dashed #E2E8F0', borderRadius: '8px', height: '40px' }} />}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Grid 2 colunas ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

        {/* Top Matches */}
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '24px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 600, color: '#0F172A' }}>Top Matches</p>
            <Link href="/matches" style={{ fontSize: '14px', color: '#1D4ED8', textDecoration: 'none' }}>Ver todos →</Link>
          </div>
          {matches.length === 0 ? (
            <p style={{ fontSize: '14px', color: '#64748B', textAlign: 'center', padding: '28px 0' }}>Nenhum match pendente</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {matches.slice(0, 4).map((match) => (
                <div key={match.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'rgba(29,78,216,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, color: '#1D4ED8', flexShrink: 0 }}>
                    {match.score}%
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '14px', color: '#0F172A', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {match.imovel?.titulo || match.imovel_id.slice(0, 12)}
                    </p>
                    <p style={{ fontSize: '12px', color: '#64748B' }}>{match.solicitacao?.cliente_nome || '—'} · {match.imovel?.cidade || ''}</p>
                  </div>
                  <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '8px', backgroundColor: match.tipo === 'interno' ? 'rgba(3,105,161,0.15)' : 'rgba(29,78,216,0.15)', color: match.tipo === 'interno' ? '#0369A1' : '#1D4ED8', flexShrink: 0 }}>
                    {match.tipo}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Meus Imóveis */}
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '24px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 600, color: '#0F172A' }}>Meus Imóveis</p>
            <Link href="/imoveis" style={{ fontSize: '14px', color: '#1D4ED8', textDecoration: 'none' }}>Ver todos →</Link>
          </div>
          {imoveis.length === 0 ? (
            <p style={{ fontSize: '14px', color: '#64748B', textAlign: 'center', padding: '28px 0' }}>Nenhum imóvel cadastrado</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {imoveis.slice(0, 4).map((imovel) => {
                const sc = STATUS_COLORS[imovel.status] || STATUS_COLOR_FALLBACK
                return (
                  <div key={imovel.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
                    <span style={{ fontSize: '22px', flexShrink: 0 }}>{getImovelEmoji(imovel.tipo_imovel)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                        <p style={{ fontSize: '14px', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{imovel.titulo}</p>
                        {imovel.lancamento && <span style={{ fontSize: '11px', padding: '1px 6px', borderRadius: '8px', backgroundColor: 'rgba(29,78,216,0.15)', color: '#1D4ED8', flexShrink: 0 }}>LANÇAMENTO</span>}
                      </div>
                      <p style={{ fontSize: '12px', color: '#64748B' }}>{imovel.bairro ? `${imovel.bairro} · ` : ''}{formatCurrency(imovel.valor)}</p>
                    </div>
                    <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '8px', backgroundColor: sc.bg, color: sc.text, flexShrink: 0 }}>{STATUS_LABELS[imovel.status]}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Contratos Ativos (mini-lista) ── */}
      {contratosAtivos.length > 0 && (
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', padding: '24px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 600, color: '#0F172A' }}>Contratos Ativos</p>
            <Link href="/erp" style={{ fontSize: '14px', color: '#1D4ED8', textDecoration: 'none' }}>Ver ERP →</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {contratosAtivos.slice(0, 5).map((c) => {
              const reajuste = calcReajuste(c.data_inicio, c.indice_reajuste)
              const vencFim  = calcVencimento(c.data_fim)
              return (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', backgroundColor: '#F8FAFC', borderRadius: '8px', borderLeft: reajuste.precisaReajuste ? '2px solid #DC2626' : '2px solid transparent' }}>
                  <span style={{ fontSize: '11px', padding: '2px 7px', borderRadius: 8, background: c.tipo === 'locacao' ? 'rgba(3,105,161,0.12)' : 'rgba(29,78,216,0.12)', color: c.tipo === 'locacao' ? '#0369A1' : '#1D4ED8', fontWeight: 600, flexShrink: 0 }}>
                    {c.tipo === 'locacao' ? 'Locação' : 'Venda'}
                  </span>
                  <p style={{ flex: 1, fontSize: 13, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.cliente_nome}</p>
                  {reajuste.precisaReajuste && (
                    <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 8, background: 'rgba(220,38,38,0.12)', color: '#DC2626', fontWeight: 600, flexShrink: 0 }}>{reajuste.label}</span>
                  )}
                  {!reajuste.precisaReajuste && vencFim.status !== 'ok' && vencFim.status !== 'sem_data' && vencFim.status !== 'a_vencer' && (
                    <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 8, background: vencFim.bgCor, color: vencFim.cor, fontWeight: 600, flexShrink: 0 }}>{vencFim.label}</span>
                  )}
                  {c.valor_aluguel && <span style={{ fontSize: 12, color: '#64748B', flexShrink: 0 }}>{formatCurrency(c.valor_aluguel)}/mês</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}

    </div>
  )
}
