'use client'

import { Sparkles, Pencil, Trash2, Link2 } from 'lucide-react'

import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Solicitacao, Cidade, SolicitacaoEvento } from '@/types/bid'
import { formatCurrency } from '@/lib/format'
import { exportarCSV, exportarXLS, solicitacoesParaExport } from '@/lib/exportCsv'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import ModalConfirm from '@/components/ui/ModalConfirm'
import ModalSolicitacao from './ModalSolicitacao'

interface SolicitacoesClientProps {
  solicitacoes: Solicitacao[]
  cidades: Cidade[]
  corretorId: string
}

const btnIconStyle: React.CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '8px',
  color: '#64748B',
  cursor: 'pointer',
  width: 36,
  height: 36,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
  transition: 'color 0.15s, background-color 0.15s',
}

const selectStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '8px',
  padding: '7px 12px',
  fontSize: '12px',
  color: '#0F172A',
  outline: 'none',
  cursor: 'pointer',
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function statusColor(status: string) {
  if (status === 'ativa') return { bg: 'rgba(21,128,61,0.15)', text: '#15803D' }
  if (status === 'concluida') return { bg: 'rgba(3,105,161,0.15)', text: '#0369A1' }
  if (status === 'perdida') return { bg: 'rgba(180,83,9,0.12)', text: '#B45309' }
  return { bg: 'rgba(100,116,139,0.15)', text: '#64748B' }
}

function atendimentoLabel(sol: Solicitacao): 'novo' | 'atendido' | 'sem_retorno' {
  if (!sol.ultimo_contato_em) return 'novo'
  const dias = (Date.now() - new Date(sol.ultimo_contato_em).getTime()) / 86400000
  return dias <= 7 ? 'atendido' : 'sem_retorno'
}

function followupLabel(status: string | null | undefined): 'enviado' | 'falhou' | 'sem_followup' {
  if (status === 'enviado') return 'enviado'
  if (status === 'falhou') return 'falhou'
  return 'sem_followup'
}

function formatarData(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// ── Badges ────────────────────────────────────────────────────────────────────

function BadgeAtendimento({ sol }: { sol: Solicitacao }) {
  const label = atendimentoLabel(sol)
  const map = {
    novo:        { text: 'Novo',        bg: 'rgba(29,78,216,0.15)',  color: '#1D4ED8' },
    atendido:    { text: 'Atendido',    bg: 'rgba(21,128,61,0.15)',  color: '#15803D' },
    sem_retorno: { text: 'Sem retorno', bg: 'rgba(220,38,38,0.15)',   color: '#DC2626' },
  }
  const s = map[label]
  return (
    <span style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '8px', backgroundColor: s.bg, color: s.color, whiteSpace: 'nowrap' }}>
      {s.text}
    </span>
  )
}

function BadgeImoveis({ qtd }: { qtd: number | undefined }) {
  const n = qtd ?? 0
  return (
    <span title={`${n} imóvel(is) enviado(s)`} style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '8px', backgroundColor: n > 0 ? 'rgba(3,105,161,0.15)' : '#EEF2F6', color: n > 0 ? '#0369A1' : '#64748B', whiteSpace: 'nowrap' }}>
      🏠 {n}
    </span>
  )
}

function BadgeFollowup({ status }: { status: string | null | undefined }) {
  const label = followupLabel(status)
  const map = {
    enviado:     { text: '✓ Follow-up', bg: 'rgba(21,128,61,0.15)', color: '#15803D' },
    falhou:      { text: '✗ Falhou',    bg: 'rgba(220,38,38,0.15)',  color: '#DC2626' },
    sem_followup:{ text: '— Nenhum',    bg: '#EEF2F6',    color: '#64748B'    },
  }
  const s = map[label]
  return (
    <span style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '8px', backgroundColor: s.bg, color: s.color, whiteSpace: 'nowrap' }}>
      {s.text}
    </span>
  )
}

// ── Timeline ──────────────────────────────────────────────────────────────────

function TimelineRow({ solicitacaoId }: { solicitacaoId: string }) {
  const [eventos, setEventos] = useState<SolicitacaoEvento[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const [, addToast] = useToastSimples()

  const carregar = useCallback(async () => {
    if (eventos !== null) return
    setLoading(true)
    try {
      const res = await fetch(`/api/solicitacoes/${solicitacaoId}/eventos`)
      if (res.ok) setEventos(await res.json())
    } finally {
      setLoading(false)
    }
  }, [solicitacaoId, eventos])

  // Carrega ao montar
  React.useEffect(() => { carregar() }, [carregar])

  async function registrarContato(canal: string) {
    setRegistrando(true)
    try {
      const res = await fetch(`/api/solicitacoes/${solicitacaoId}/contato`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ canal }),
      })
      if (res.ok) {
        setEventos(null) // força reload
        await carregar()
      }
    } finally {
      setRegistrando(false)
    }
  }

  const tipoIcon: Record<string, string> = {
    contato:       '📞',
    imovel_enviado:'🏠',
    mensagem_auto: '🤖',
    status:        '🔄',
    nota:          '📝',
  }

  const canalLabel: Record<string, string> = {
    whatsapp: 'WhatsApp',
    email:    'E-mail',
    app:      'App',
  }

  return (
    <div style={{ padding: '12px 20px 16px 56px', borderBottom: '1px solid #E2E8F0', backgroundColor: '#111112' }}>
      {/* Ações rápidas */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '11px', color: '#64748B', alignSelf: 'center', marginRight: '4px' }}>Registrar:</span>
        {(['whatsapp', 'email', 'app'] as const).map((canal) => (
          <button
            key={canal}
            disabled={registrando}
            onClick={() => registrarContato(canal)}
            style={{ ...btnIconStyle, fontSize: '11px', padding: '3px 10px', opacity: registrando ? 0.5 : 1 }}
          >
            {registrando ? '...' : `+ Contato ${canalLabel[canal]}`}
          </button>
        ))}
      </div>

      {/* Timeline */}
      {loading ? (
        <p style={{ fontSize: '12px', color: '#64748B' }}>Carregando...</p>
      ) : !eventos || eventos.length === 0 ? (
        <p style={{ fontSize: '12px', color: '#64748B' }}>Nenhum evento registrado ainda.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {eventos.map((ev) => (
            <div key={ev.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <span style={{ fontSize: '14px', flexShrink: 0 }}>{tipoIcon[ev.tipo] ?? '•'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: '#0F172A', textTransform: 'capitalize' }}>
                    {ev.tipo.replace('_', ' ')}
                    {ev.canal && ` · ${canalLabel[ev.canal] ?? ev.canal}`}
                  </span>
                  {ev.sucesso === true  && <span style={{ fontSize: '11px', color: '#15803D' }}>✓ enviado</span>}
                  {ev.sucesso === false && <span style={{ fontSize: '11px', color: '#DC2626' }}>✗ falhou</span>}
                  {ev.corretor_id === null && <span style={{ fontSize: '11px', color: '#64748B' }}>automático</span>}
                  <span style={{ fontSize: '11px', color: '#64748B', marginLeft: 'auto' }}>{formatarData(ev.created_at)}</span>
                </div>
                {ev.detalhe && <p style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>{ev.detalhe}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────────

export default function SolicitacoesClient({ solicitacoes, cidades, corretorId }: SolicitacoesClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [toasts, addToast, removerToast] = useToastSimples()
  const [linkId, setLinkId] = useState<string | null>(null)

  // Área do cliente (0051): gera o link pessoal e abre o WhatsApp com a mensagem pronta.
  const enviarLinkCliente = async (id: string) => {
    setLinkId(id)
    try {
      const res = await fetch(`/api/solicitacoes/${id}/link-cliente`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { addToast('erro', 'Link da área do cliente', j.error || 'Tente novamente.'); return }
      try { await navigator.clipboard.writeText(j.link) } catch { /* sem permissão de cópia: segue só com o WhatsApp */ }
      window.open(j.whatsapp, '_blank', 'noopener')
      addToast('sucesso', 'Link da área do cliente pronto', 'Abrimos o WhatsApp com a mensagem. O link também foi copiado.')
    } finally {
      setLinkId(null)
    }
  }

  const [modalAberto, setModalAberto]     = useState(false)
  const [editando, setEditando]           = useState<Solicitacao | null>(null)
  const [deletandoId, setDeletandoId]     = useState<string | null>(null)
  const [confirmarExcluir, setConfirmarExcluir] = useState<string | null>(null)

  // Atalho "?novo=1" (botoes da visao geral): abre o formulario de cadastro direto
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (url.searchParams.get('novo') === '1') {
      setEditando(null); setModalAberto(true)
      url.searchParams.delete('novo')
      window.history.replaceState(null, '', url.pathname + url.search)
    }
  }, [])
  const [matchingId, setMatchingId]       = useState<string | null>(null)
  const [expandido, setExpandido]         = useState<string | null>(null)

  // Filtros
  const [filtroStatus, setFiltroStatus]           = useState('')
  const [filtroCidade, setFiltroCidade]           = useState('')
  const [filtroAtendimento, setFiltroAtendimento] = useState('')
  const [filtroImovel, setFiltroImovel]           = useState('')
  const [filtroFollowup, setFiltroFollowup]       = useState('')
  const [pagina, setPagina]                       = useState(1)
  const PAGE_SIZE = 10

  const cidades_unicas = useMemo(
    () => [...new Set(solicitacoes.map((s) => s.cidade))].sort(),
    [solicitacoes]
  )

  const filtradas = useMemo(() => {
    return solicitacoes.filter((s) => {
      if (filtroStatus && s.status !== filtroStatus) return false
      if (filtroCidade && s.cidade !== filtroCidade) return false
      if (filtroAtendimento && atendimentoLabel(s) !== filtroAtendimento) return false
      if (filtroImovel === 'sim' && !((s.qtd_imoveis_enviados ?? 0) > 0)) return false
      if (filtroImovel === 'nao' &&  (s.qtd_imoveis_enviados ?? 0) > 0) return false
      if (filtroFollowup && followupLabel(s.ultimo_followup_status) !== filtroFollowup) return false
      return true
    })
  }, [solicitacoes, filtroStatus, filtroCidade, filtroAtendimento, filtroImovel, filtroFollowup])

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE))
  const paginaAtual  = Math.min(pagina, totalPaginas)
  const visiveis     = filtradas.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE)

  function resetarFiltros() {
    setFiltroStatus(''); setFiltroCidade(''); setFiltroAtendimento('')
    setFiltroImovel(''); setFiltroFollowup(''); setPagina(1)
  }

  const algumFiltroAtivo = filtroStatus || filtroCidade || filtroAtendimento || filtroImovel || filtroFollowup

  async function confirmarEExcluir(id: string) {
    setDeletandoId(id)
    const { error } = await supabase.from('solicitacoes').delete().eq('id', id).eq('corretor_id', corretorId)
    setDeletandoId(null)
    setConfirmarExcluir(null)
    if (error) { addToast('erro', 'Erro ao excluir', error.message); return }
    addToast('sucesso', 'Solicitação excluída')
    router.refresh()
  }

  async function handleRodarMatching(id: string) {
    setMatchingId(id)
    try {
      const res = await fetch(`/api/matching/solicitacao/${id}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        addToast('erro', 'Erro no matching', data.error || 'Tente novamente.')
      } else {
        const qtd = data.matchesGerados || 0
        addToast(qtd > 0 ? 'sucesso' : 'info', qtd > 0 ? `${qtd} match(es) gerado(s)` : 'Nenhuma compatibilidade ≥ 70%')
      }
    } catch {
      addToast('erro', 'Erro ao rodar matching', 'Verifique sua conexão.')
    }
    setMatchingId(null)
    router.refresh()
  }

  return (
    <>
      <ToastContainer toasts={toasts} onRemover={removerToast} />
      {confirmarExcluir && (
        <ModalConfirm
          titulo="Excluir solicitação?"
          descricao="Esta ação é irreversível. O matching e os leads associados a ela também serão removidos."
          labelConfirmar="Excluir"
          onConfirmar={() => confirmarEExcluir(confirmarExcluir)}
          onCancelar={() => setConfirmarExcluir(null)}
          carregando={deletandoId === confirmarExcluir}
        />
      )}

      <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <header>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#0F172A', letterSpacing: '-0.015em', lineHeight: 1.2 }}>Solicitações</h1>
          <p style={{ fontSize: 14, color: '#64748B', marginTop: 4 }}>O que cada cliente procura. O BID cruza estes pedidos com os imóveis da rede.</p>
        </header>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          {/* Filtros */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {/* Linha 1: filtros existentes */}
            <select style={selectStyle} value={filtroStatus} onChange={(e) => { setFiltroStatus(e.target.value); setPagina(1) }}>
              <option value="">Todos os status</option>
              <option value="ativa">Ativa</option>
              <option value="concluida">Concluída</option>
              <option value="cancelada">Cancelada</option>
              <option value="perdida">Perdida</option>
            </select>
            <select style={selectStyle} value={filtroCidade} onChange={(e) => { setFiltroCidade(e.target.value); setPagina(1) }}>
              <option value="">Todas as cidades</option>
              {cidades_unicas.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {/* Novos filtros */}
            <select style={selectStyle} value={filtroAtendimento} onChange={(e) => { setFiltroAtendimento(e.target.value); setPagina(1) }}>
              <option value="">Atendimento</option>
              <option value="novo">Novo</option>
              <option value="atendido">Atendido</option>
              <option value="sem_retorno">Sem retorno</option>
            </select>
            <select style={selectStyle} value={filtroImovel} onChange={(e) => { setFiltroImovel(e.target.value); setPagina(1) }}>
              <option value="">Imóvel enviado</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </select>
            <select style={selectStyle} value={filtroFollowup} onChange={(e) => { setFiltroFollowup(e.target.value); setPagina(1) }}>
              <option value="">Follow-up</option>
              <option value="enviado">Em dia</option>
              <option value="falhou">Falhou</option>
              <option value="sem_followup">Nenhum</option>
            </select>
            {algumFiltroAtivo && (
              <button onClick={resetarFiltros} style={{ ...selectStyle, color: '#1D4ED8', border: '1px solid rgba(29,78,216,0.3)' }}>
                ✕ Limpar
              </button>
            )}
          </div>

          <button
            onClick={() => { setEditando(null); setModalAberto(true) }}
            style={{ backgroundColor: '#1D4ED8', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '8px 18px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
          >
            + Nova Solicitação
          </button>
        </div>

        {/* Contagem + Export */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <p style={{ fontSize: '12px', color: '#64748B' }}>
            {filtradas.length} {filtradas.length === 1 ? 'solicitação' : 'solicitações'}
            {algumFiltroAtivo && <span style={{ color: '#64748B' }}> · filtradas</span>}
          </p>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => exportarCSV(solicitacoesParaExport(filtradas), 'solicitacoes')}
              style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#64748B', cursor: 'pointer' }}>
              CSV
            </button>
            <button onClick={() => exportarXLS(solicitacoesParaExport(filtradas), 'solicitacoes')}
              style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#64748B', cursor: 'pointer' }}>
              XLS
            </button>
          </div>
        </div>

        {/* Lista */}
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
          {filtradas.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center' }}>
              <p style={{ fontSize: '14px', color: '#64748B' }}>Nenhuma solicitação encontrada.</p>
              {algumFiltroAtivo && (
                <button onClick={resetarFiltros} style={{ marginTop: '12px', background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 14px', fontSize: 12, color: '#1D4ED8', cursor: 'pointer' }}>
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            visiveis.map((sol, i) => {
              const sc = statusColor(sol.status)
              const aberto = expandido === sol.id
              return (
                <React.Fragment key={sol.id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '16px',
                      padding: '14px 20px',
                      borderBottom: (!aberto && i < visiveis.length - 1) ? '1px solid #E2E8F0' : 'none',
                      transition: 'background-color 0.15s',
                      cursor: 'pointer',
                    }}
                    onClick={() => setExpandido(aberto ? null : sol.id)}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(29,78,216,0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    {/* Ícone expand */}
                    <span style={{ fontSize: '12px', color: '#64748B', flexShrink: 0, width: '12px' }}>
                      {aberto ? '▾' : '▸'}
                    </span>

                    {/* Info principal */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <p style={{ fontSize: '14px', fontWeight: 500, color: '#0F172A' }}>{sol.cliente_nome}</p>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>{sol.tipo_negocio} · {sol.tipo_imovel}</span>
                        {/* Badges */}
                        <BadgeAtendimento sol={sol} />
                        <BadgeImoveis qtd={sol.qtd_imoveis_enviados} />
                        <BadgeFollowup status={sol.ultimo_followup_status} />
                      </div>
                      <p style={{ fontSize: '12px', color: '#64748B', marginBottom: '2px' }}>
                        {[sol.bairro_desejado, sol.cidade].filter(Boolean).join(' · ')}
                        {(sol.quartos || sol.banheiros) && (
                          <span>
                            {sol.quartos && ` · ${sol.quartos}Q`}
                            {sol.banheiros && ` ${sol.banheiros}B`}
                            {` ${sol.vagas}V`}
                          </span>
                        )}
                      </p>
                      <p style={{ fontSize: '12px', color: '#64748B' }}>
                        {sol.valor_min && sol.valor_max
                          ? `${formatCurrency(sol.valor_min)} — ${formatCurrency(sol.valor_max)}`
                          : sol.valor_max
                          ? `até ${formatCurrency(sol.valor_max)}`
                          : 'Valor a definir'}
                        {' · '}
                        <span style={{ color: sol.prazo_fechar === 'Imediato' ? '#DC2626' : '#64748B' }}>
                          {sol.prazo_fechar}
                        </span>
                        {sol.tem_animal && <span style={{ marginLeft: '8px', color: '#15803D', fontSize: '11px' }}>+ Animal</span>}
                      </p>
                    </div>

                    {/* Badge status */}
                    <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '8px', backgroundColor: sc.bg, color: sc.text, flexShrink: 0, textTransform: 'capitalize' }}>
                      {sol.status}
                    </span>

                    {/* Botões (stopPropagation p/ não expandir) */}
                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      <button title="Rodar Matching" style={btnIconStyle} disabled={matchingId === sol.id} onClick={() => handleRodarMatching(sol.id)}>
                        {matchingId === sol.id ? '...' : <Sparkles size={16} aria-hidden />}
                      </button>
                      <button title="Enviar ao cliente o link da área do cliente (WhatsApp)" aria-label="Link da área do cliente" style={btnIconStyle} disabled={linkId === sol.id} onClick={() => enviarLinkCliente(sol.id)}>
                        {linkId === sol.id ? '...' : <Link2 size={16} aria-hidden />}
                      </button>
                      <button title="Editar" style={btnIconStyle} onClick={() => { setEditando(sol); setModalAberto(true) }}><Pencil size={16} aria-hidden /></button>
                      <button title="Excluir" style={{ ...btnIconStyle, color: deletandoId === sol.id ? '#DC2626' : '#64748B' }} disabled={deletandoId === sol.id} onClick={() => setConfirmarExcluir(sol.id)}>
                        {deletandoId === sol.id ? '...' : <Trash2 size={16} aria-hidden />}
                      </button>
                    </div>
                  </div>

                  {/* Timeline expansível */}
                  {aberto && <TimelineRow solicitacaoId={sol.id} />}
                </React.Fragment>
              )
            })
          )}
        </div>

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 4 }}>
            <button onClick={() => setPagina((p) => Math.max(1, p - 1))} disabled={paginaAtual === 1}
              style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 14px', fontSize: 13, cursor: paginaAtual === 1 ? 'default' : 'pointer', color: paginaAtual === 1 ? '#EEF2F6' : '#64748B' }}>←</button>
            {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) => (
              <button key={n} onClick={() => setPagina(n)}
                style={{ background: n === paginaAtual ? '#1D4ED8' : '#FFFFFF', border: '1px solid ' + (n === paginaAtual ? '#1D4ED8' : '#F8FAFC'), borderRadius: 8, padding: '6px 12px', fontSize: 13, color: n === paginaAtual ? '#F4F6FA' : '#64748B', cursor: 'pointer', fontWeight: n === paginaAtual ? 700 : 400 }}
              >{n}</button>
            ))}
            <button onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} disabled={paginaAtual === totalPaginas}
              style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 14px', fontSize: 13, cursor: paginaAtual === totalPaginas ? 'default' : 'pointer', color: paginaAtual === totalPaginas ? '#EEF2F6' : '#64748B' }}>→</button>
          </div>
        )}
      </div>

      {modalAberto && (
        <ModalSolicitacao
          solicitacao={editando}
          corretorId={corretorId}
          cidades={cidades}
          onClose={(salvo?: boolean) => {
            setModalAberto(false)
            if (salvo) addToast('sucesso', editando ? 'Solicitação atualizada' : 'Solicitação criada com sucesso')
          }}
        />
      )}
    </>
  )
}
