'use client'

import { Sparkles, Pencil, Trash2, FileBarChart, Image as IconeArte } from 'lucide-react'

import React, { useState, useMemo, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Imovel, Cidade, ImovelStatus } from '@/types/bid'
import { formatCurrency, STATUS_LABELS, STATUS_COLORS, STATUS_COLOR_FALLBACK, getImovelEmoji } from '@/lib/format'
import { exportarCSV, exportarXLS, imoveisParaExport } from '@/lib/exportCsv'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import ModalConfirm from '@/components/ui/ModalConfirm'
import ModalImovel from './ModalImovel'
import PainelCompatibilidades from './PainelCompatibilidades'
import PainelArte from '@/modules/site/componentes/PainelArte'

interface ImoveisClientProps {
  imoveis: Imovel[]
  cidades: Cidade[]
  corretorId: string
  corretorNome?: string
  corretorCreci?: string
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

export default function ImoveisClient({ imoveis, cidades, corretorId, corretorNome = '', corretorCreci = '' }: ImoveisClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [toasts, addToast, removerToast] = useToastSimples()
  const [relatorioId, setRelatorioId] = useState<string | null>(null)

  // Relatório do proprietário (0052): gera o link pessoal e abre o WhatsApp com a mensagem pronta.
  const enviarRelatorioDono = async (id: string) => {
    setRelatorioId(id)
    try {
      const res = await fetch(`/api/imoveis/${id}/link-proprietario`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { addToast('erro', 'Relatório do proprietário', j.error || 'Tente novamente.'); return }
      try { await navigator.clipboard.writeText(j.link) } catch { /* sem permissão de cópia: segue só com o WhatsApp */ }
      window.open(j.whatsapp, '_blank', 'noopener')
      addToast('sucesso', 'Link do relatório pronto', 'Abrimos o WhatsApp com a mensagem para o proprietário. O link também foi copiado.')
    } finally {
      setRelatorioId(null)
    }
  }

  const [modalAberto, setModalAberto] = useState(false)
  const [imovelEditando, setImovelEditando] = useState<Imovel | null>(null)
  const [deletandoId, setDeletandoId] = useState<string | null>(null)
  const [imovelCompat, setImovelCompat] = useState<Imovel | null>(null)
  // Arte do post: botão do imóvel, e abre sozinha logo depois de cadastrar
  const [arte, setArte] = useState<{ id: string; novo: boolean } | null>(null)
  const [confirmarExcluir, setConfirmarExcluir] = useState<string | null>(null)
  const [matchingId, setMatchingId] = useState<string | null>(null)
  const [autorizandoId, setAutorizandoId] = useState<string | null>(null)
  const [filtroStatus, setFiltroStatus] = useState<ImovelStatus | ''>('')
  const [filtroCidade, setFiltroCidade] = useState('')
  const [pagina, setPagina] = useState(1)
  const [viewMode, setViewMode] = useState<'lista' | 'grade'>('lista')
  const PAGE_SIZE = 10

  // Restaura preferencia de visualizacao
  useEffect(() => {
    try {
      const salvo = localStorage.getItem('bid_imoveis_view')
      if (salvo === 'grade' || salvo === 'lista') setViewMode(salvo)
    } catch { /* ignore */ }
  }, [])

  function mudarView(modo: 'lista' | 'grade') {
    setViewMode(modo)
    try { localStorage.setItem('bid_imoveis_view', modo) } catch { /* ignore */ }
  }

  const cidades_unicas = useMemo(
    () => [...new Set(imoveis.map((i) => i.cidade))].sort(),
    [imoveis]
  )

  const imoveisFiltrados = useMemo(
    () =>
      imoveis.filter((i) => {
        if (filtroStatus && i.status !== filtroStatus) return false
        if (filtroCidade && i.cidade !== filtroCidade) return false
        return true
      }),
    [imoveis, filtroStatus, filtroCidade]
  )

  const totalPaginas = Math.max(1, Math.ceil(imoveisFiltrados.length / PAGE_SIZE))
  const paginaAtual  = Math.min(pagina, totalPaginas)
  const imoveisVisiveis = imoveisFiltrados.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE)

  async function confirmarEExcluir(id: string) {
    setDeletandoId(id)
    const { error } = await supabase
      .from('imoveis')
      .delete()
      .eq('id', id)
      .eq('corretor_id', corretorId)
    setDeletandoId(null)
    setConfirmarExcluir(null)
    if (error) { addToast('erro', 'Erro ao excluir', error.message) }
    else { addToast('sucesso', 'Imóvel excluído com sucesso') }
    router.refresh()
  }

  async function handleRodarMatching(id: string) {
    setMatchingId(id)
    try {
      const res = await fetch('/api/matching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imovelId: id, corretorId }),
      })
      const data = await res.json()
      if (!res.ok) {
        addToast('erro', 'Erro no matching', data.error || 'Tente novamente.')
      } else if ((data.matchesGerados || 0) > 0) {
        addToast('sucesso', `${data.matchesGerados} match(es) gerado(s)!`)
      } else {
        addToast('info', 'Nenhuma compatibilidade ≥ 70% encontrada')
      }
      router.refresh()
    } catch {
      addToast('erro', 'Erro ao rodar matching', 'Verifique sua conexão.')
    }
    setMatchingId(null)
  }

  // PRD 3.2: o proprietario aprova pelo link; o corretor so envia
  async function enviarAutorizacao(imovel: Imovel) {
    setAutorizandoId(imovel.id)
    // Abre a aba ja no clique: navegadores bloqueiam pop-up aberto depois de await
    const aba = imovel.prop_whatsapp ? window.open('', '_blank') : null
    try {
      const res = await fetch(`/api/imoveis/${imovel.id}/autorizacao`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { aba?.close(); addToast('erro', 'Não foi possível gerar a autorização', j.error || ''); return }
      try { await navigator.clipboard.writeText(j.link) } catch { /* sem permissao de clipboard */ }
      if (j.whatsappUrl && aba) aba.location.href = j.whatsappUrl
      else aba?.close()
      addToast('sucesso', 'Link de autorização gerado', j.whatsappUrl
        ? 'WhatsApp aberto com a mensagem pronta. O link também foi copiado.'
        : 'Link copiado. Envie ao proprietário.')
    } finally {
      setAutorizandoId(null)
      router.refresh()
    }
  }

  function abrirNovo() {
    setImovelEditando(null)
    setModalAberto(true)
  }

  // Atalho "?novo=1" (botoes da visao geral): abre o formulario de cadastro direto
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (url.searchParams.get('novo') === '1') {
      abrirNovo()
      url.searchParams.delete('novo')
      window.history.replaceState(null, '', url.pathname + url.search)
    }
  }, [])

  function abrirEdicao(imovel: Imovel) {
    setImovelEditando(imovel)
    setModalAberto(true)
  }

  const selectStyle: React.CSSProperties = {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '8px',
    padding: '10px 14px',
    fontSize: '15px',
    color: '#0F172A',
    outline: 'none',
    cursor: 'pointer',
  }

  return (
    <>
      <ToastContainer toasts={toasts} onRemover={removerToast} />
      {confirmarExcluir && (
        <ModalConfirm
          titulo="Excluir imóvel?"
          descricao="Esta ação é irreversível. Todos os matches associados a este imóvel também serão removidos."
          labelConfirmar="Excluir"
          onConfirmar={() => confirmarEExcluir(confirmarExcluir)}
          onCancelar={() => setConfirmarExcluir(null)}
          carregando={deletandoId === confirmarExcluir}
        />
      )}
      <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <header>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#0F172A', letterSpacing: '-0.015em', lineHeight: 1.2 }}>Meus imóveis</h1>
          <p style={{ fontSize: 14, color: '#64748B', marginTop: 4 }}>Sua carteira. Clique em um imóvel para ver os clientes compatíveis.</p>
        </header>
        {/* Header com filtros e botao */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <select
              style={selectStyle}
              value={filtroStatus}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setFiltroStatus(e.target.value as ImovelStatus | ''); setPagina(1) }}
            >
              <option value="">Todos os status</option>
              <option value="ativo">Ativo</option>
              <option value="negociacao">Em negociação</option>
              <option value="aguardando_assinatura">Aguardando Assinatura</option>
              <option value="pausado">Pausado</option>
              <option value="concluido">Concluído</option>
            </select>
            <select
              style={selectStyle}
              value={filtroCidade}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setFiltroCidade(e.target.value); setPagina(1) }}
            >
              <option value="">Todas as cidades</option>
              {cidades_unicas.map((c: string) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Toggle de visualizacao */}
            <div style={{ display: 'flex', border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
              <button
                onClick={() => mudarView('grade')}
                title="Visualizar em grade"
                aria-label="Visualizar em grade"
                aria-pressed={viewMode === 'grade'}
                style={{
                  background: viewMode === 'grade' ? 'rgba(29,78,216,0.15)' : 'transparent',
                  border: 'none',
                  color: viewMode === 'grade' ? '#1D4ED8' : '#64748B',
                  cursor: 'pointer',
                  fontSize: '16px',
                  padding: '8px 12px',
                  lineHeight: 1,
                  transition: 'color 0.15s, background-color 0.15s',
                }}
              >
                ⊞
              </button>
              <button
                onClick={() => mudarView('lista')}
                title="Visualizar em lista"
                aria-label="Visualizar em lista"
                aria-pressed={viewMode === 'lista'}
                style={{
                  background: viewMode === 'lista' ? 'rgba(29,78,216,0.15)' : 'transparent',
                  border: 'none',
                  borderLeft: '1px solid #E2E8F0',
                  color: viewMode === 'lista' ? '#1D4ED8' : '#64748B',
                  cursor: 'pointer',
                  fontSize: '16px',
                  padding: '8px 12px',
                  lineHeight: 1,
                  transition: 'color 0.15s, background-color 0.15s',
                }}
              >
                ☰
              </button>
            </div>
          </div>
          <button
            onClick={abrirNovo}
            style={{
              backgroundColor: '#1D4ED8',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '12px 24px',
              fontSize: '15px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            + Cadastrar Imóvel
          </button>
        </div>

        {/* Contagem + Export */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <p style={{ fontSize: '13px', color: '#64748B' }}>
            {imoveisFiltrados.length} {imoveisFiltrados.length === 1 ? 'imóvel' : 'imóveis'}
            {imoveisFiltrados.length > 0 && ` · Total: ${formatCurrency(imoveisFiltrados.reduce((s: number, i: Imovel) => s + (i.valor || 0), 0))}`}
          </p>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => exportarCSV(imoveisParaExport(imoveisFiltrados), 'imoveis')}
              style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#64748B', cursor: 'pointer' }}>
              CSV
            </button>
            <button onClick={() => exportarXLS(imoveisParaExport(imoveisFiltrados), 'imoveis')}
              style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '4px 10px', fontSize: 11, color: '#64748B', cursor: 'pointer' }}>
              XLS
            </button>
          </div>
        </div>

        {/* Empty state */}
        {imoveisFiltrados.length === 0 && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid rgba(29,78,216,0.1)',
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '64px', textAlign: 'center' }}>
              <p style={{ fontSize: '16px', color: '#64748B' }}>Nenhum imóvel encontrado.</p>
              <p style={{ fontSize: '14px', color: '#64748B', marginTop: '10px' }}>
                Clique em &ldquo;+ Cadastrar Imóvel&rdquo; para adicionar.
              </p>
            </div>
          </div>
        )}

        {/* Modo Grade */}
        {imoveisFiltrados.length > 0 && viewMode === 'grade' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '16px',
            }}
          >
            {imoveisVisiveis.map((imovel: Imovel) => {
              const sc = STATUS_COLORS[imovel.status as ImovelStatus] || STATUS_COLOR_FALLBACK
              const temImagem = Array.isArray(imovel.image_urls) && imovel.image_urls.length > 0
              return (
                <div
                  key={imovel.id}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid rgba(29,78,216,0.1)',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'border-color 0.15s, box-shadow 0.15s',
                  }}
                  onMouseEnter={(e: React.MouseEvent<HTMLDivElement>) => {
                    e.currentTarget.style.borderColor = 'rgba(29,78,216,0.3)'
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.3)'
                  }}
                  onMouseLeave={(e: React.MouseEvent<HTMLDivElement>) => {
                    e.currentTarget.style.borderColor = 'rgba(29,78,216,0.1)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                >
                  {/* Thumbnail */}
                  <div style={{ position: 'relative', height: '160px', backgroundColor: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {temImagem ? (
                       
                      <img
                        src={imovel.image_urls[0] || "/placeholder.svg"}
                        alt={imovel.titulo}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ fontSize: '48px' }} aria-hidden="true">{getImovelEmoji(imovel.tipo_imovel)}</span>
                    )}
                    <span style={{
                      position: 'absolute', top: '10px', right: '10px',
                      fontSize: '12px', padding: '4px 10px', borderRadius: '8px',
                      backgroundColor: sc.bg, color: sc.text,
                    }}>
                      {STATUS_LABELS[imovel.status as ImovelStatus]}
                    </span>
                  </div>

                  {/* Conteúdo */}
                  <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                    <p style={{ fontSize: '16px', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {imovel.titulo}
                    </p>
                    <p style={{ fontSize: '13px', color: '#64748B' }}>
                      {[imovel.cidade, imovel.bairro].filter(Boolean).join(' · ') || '—'}
                    </p>
                    <p style={{ fontSize: '18px', color: '#1D4ED8', marginTop: '6px' }}>
                      {formatCurrency(imovel.valor)}
                    </p>

                    {/* Botões de ação */}
                    <div style={{ display: 'flex', gap: '4px', marginTop: '12px' }}>
                      <button
                        title="Ver compatibilidades"
                        style={btnIconStyle}
                        onClick={() => setImovelCompat(imovel)}
                      >
                        <Sparkles size={16} aria-hidden />
                      </button>
                      <button
                        title="Arte do post pronta (feed e story)"
                        aria-label="Arte do post"
                        style={btnIconStyle}
                        onClick={() => setArte({ id: imovel.id, novo: false })}
                      >
                        <IconeArte size={16} aria-hidden />
                      </button>
                      <button
                        title="Enviar ao proprietário o link do relatório do imóvel (WhatsApp)"
                        aria-label="Link do relatório do proprietário"
                        style={btnIconStyle}
                        disabled={relatorioId === imovel.id}
                        onClick={() => enviarRelatorioDono(imovel.id)}
                      >
                        {relatorioId === imovel.id ? '...' : <FileBarChart size={16} aria-hidden />}
                      </button>
                      <button
                        title="Editar"
                        style={btnIconStyle}
                        onClick={() => abrirEdicao(imovel)}
                      >
                        <Pencil size={16} aria-hidden />
                      </button>
                      <button
                        title="Excluir"
                        style={{ ...btnIconStyle, color: deletandoId === imovel.id ? '#DC2626' : '#64748B' }}
                        disabled={deletandoId === imovel.id}
                        onClick={() => setConfirmarExcluir(imovel.id)}
                      >
                        {deletandoId === imovel.id ? '...' : <Trash2 size={16} aria-hidden />}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Modo Lista */}
        {imoveisFiltrados.length > 0 && viewMode === 'lista' && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid rgba(29,78,216,0.1)',
            borderRadius: '8px',
            overflow: 'hidden',
          }}
        >
          {
            imoveisVisiveis.map((imovel: Imovel, i: number) => {
              const sc = STATUS_COLORS[imovel.status as ImovelStatus] || STATUS_COLOR_FALLBACK
              return (
                <div
                  key={imovel.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px 20px',
                    padding: '16px 20px',
                    borderBottom: i < imoveisVisiveis.length - 1 ? '1px solid #E2E8F0' : 'none',
                    transition: 'background-color 0.15s',
                  }}
                  onMouseEnter={(e: React.MouseEvent<HTMLDivElement>) => ((e.currentTarget as HTMLDivElement).style.backgroundColor = 'rgba(29,78,216,0.02)')}
                  onMouseLeave={(e: React.MouseEvent<HTMLDivElement>) => ((e.currentTarget as HTMLDivElement).style.backgroundColor = 'transparent')}
                >
                  {/* Miniatura: primeira foto do imóvel, com fallback para emoji */}
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      flexShrink: 0,
                      borderRadius: '8px',
                      overflow: 'hidden',
                      backgroundColor: '#F8FAFC',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {imovel.image_urls && imovel.image_urls.length > 0 ? (
                       
                      <img
                        src={imovel.image_urls[0] || "/placeholder.svg"}
                        alt={imovel.titulo}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ fontSize: '28px' }} aria-hidden="true">{getImovelEmoji(imovel.tipo_imovel)}</span>
                    )}
                  </div>

                  {/* Info principal — clicável para abrir compatibilidades */}
                  <button
                    type="button"
                    onClick={() => setImovelCompat(imovel)}
                    title="Ver compatibilidades"
                    style={{
                      flex: '1 1 220px',
                      minWidth: 0,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      margin: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'inherit',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                      <p style={{ fontSize: '16px', fontWeight: 500, color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {imovel.titulo}
                      </p>
                      {imovel.lancamento && (
                        <span style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(29,78,216,0.15)',
                          color: '#1D4ED8',
                          fontWeight: 600,
                          letterSpacing: '0.05em',
                          flexShrink: 0,
                        }}>
                          LANCAMENTO
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: '14px', color: '#64748B' }}>
                      {[imovel.bairro, imovel.cidade].filter(Boolean).join(' · ')}
                      {' · '}
                      {imovel.quartos}Q {imovel.banheiros}B {imovel.vagas}V
                      {' · '}
                      <span style={{ color: '#1D4ED8' }}>{formatCurrency(imovel.valor)}</span>
                    </p>
                  </button>

                  {/* Badge status */}
                  <span style={{
                    fontSize: '13px',
                    padding: '5px 14px',
                    borderRadius: '8px',
                    backgroundColor: sc.bg,
                    color: sc.text,
                    flexShrink: 0,
                  }}>
                    {STATUS_LABELS[imovel.status as ImovelStatus]}
                  </span>

                  {/* Botoes */}
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0, alignItems: 'center' }}>
                    {/* Botão de autorização — visível apenas em aguardando_assinatura */}
                    {imovel.status === 'aguardando_assinatura' && (
                      <button
                        title="Enviar ao proprietário o link para aprovar a Autorização de Venda"
                        disabled={autorizandoId === imovel.id}
                        onClick={() => enviarAutorizacao(imovel)}
                        style={{
                          backgroundColor: 'rgba(21,128,61,0.1)',
                          border: '1px solid rgba(21,128,61,0.35)',
                          borderRadius: '8px',
                          color: '#15803D',
                          cursor: autorizandoId === imovel.id ? 'not-allowed' : 'pointer',
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '6px 10px',
                          letterSpacing: '0.03em',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {autorizandoId === imovel.id ? '...'
                          : imovel.authorization_status === 'pendente' ? 'Aguardando proprietário · reenviar'
                          : imovel.authorization_status === 'recusada' ? 'Recusada · reenviar'
                          : 'Enviar autorização'}
                      </button>
                    )}
                    <button
                      title="Ver compatibilidades"
                      style={btnIconStyle}
                      onClick={() => setImovelCompat(imovel)}
                    >
                      <Sparkles size={16} aria-hidden />
                    </button>
                    <button
                      title="Arte do post pronta (feed e story)"
                      aria-label="Arte do post"
                      style={btnIconStyle}
                      onClick={() => setArte({ id: imovel.id, novo: false })}
                    >
                      <IconeArte size={16} aria-hidden />
                    </button>
                    <button
                      title="Enviar ao proprietário o link do relatório do imóvel (WhatsApp)"
                      aria-label="Link do relatório do proprietário"
                      style={btnIconStyle}
                      disabled={relatorioId === imovel.id}
                      onClick={() => enviarRelatorioDono(imovel.id)}
                    >
                      {relatorioId === imovel.id ? '...' : <FileBarChart size={16} aria-hidden />}
                    </button>
                    <button
                      title="Editar"
                      style={btnIconStyle}
                      onClick={() => abrirEdicao(imovel)}
                    >
                      <Pencil size={16} aria-hidden />
                    </button>
                    <button
                      title="Excluir"
                      style={{ ...btnIconStyle, color: deletandoId === imovel.id ? '#DC2626' : '#64748B' }}
                      disabled={deletandoId === imovel.id}
                      onClick={() => setConfirmarExcluir(imovel.id)}
                    >
                      {deletandoId === imovel.id ? '...' : <Trash2 size={16} aria-hidden />}
                    </button>
                  </div>
                </div>
              )
            })
          }
        </div>
        )}

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 4 }}>
            <button
              onClick={() => setPagina((p: number) => Math.max(1, p - 1))}
              disabled={paginaAtual === 1}
              style={{
                background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8,
                padding: '6px 14px', fontSize: 13, cursor: paginaAtual === 1 ? 'default' : 'pointer',
                color: paginaAtual === 1 ? '#EEF2F6' : '#64748B',
              }}
            >←</button>
            {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => setPagina(n)}
                style={{
                  background: n === paginaAtual ? '#1D4ED8' : '#FFFFFF',
                  border: '1px solid ' + (n === paginaAtual ? '#1D4ED8' : '#F8FAFC'),
                  borderRadius: 8, padding: '6px 12px', fontSize: 13,
                  color: n === paginaAtual ? '#F4F6FA' : '#64748B',
                  cursor: 'pointer', fontWeight: n === paginaAtual ? 700 : 400,
                }}
              >{n}</button>
            ))}
            <button
              onClick={() => setPagina((p: number) => Math.min(totalPaginas, p + 1))}
              disabled={paginaAtual === totalPaginas}
              style={{
                background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8,
                padding: '6px 14px', fontSize: 13, cursor: paginaAtual === totalPaginas ? 'default' : 'pointer',
                color: paginaAtual === totalPaginas ? '#EEF2F6' : '#64748B',
              }}
            >→</button>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalAberto && (
        <ModalImovel
          imovel={imovelEditando}
          corretorId={corretorId}
          corretorNome={corretorNome}
          corretorCreci={corretorCreci}
          cidades={cidades}
          onClose={(salvo?: boolean, idSalvo?: string) => {
            setModalAberto(false)
            if (salvo) addToast('sucesso', imovelEditando ? 'Imóvel atualizado com sucesso' : 'Imóvel cadastrado com sucesso')
            // Cadastro novo: a arte do post já sai pronta com os dados que acabaram de ser salvos
            if (salvo && !imovelEditando && idSalvo) setArte({ id: idSalvo, novo: true })
          }}
        />
      )}

      {arte && (
        <PainelArte
          key={arte.id}
          imovelId={arte.id}
          titulo={arte.novo ? 'Imóvel cadastrado: a arte do post está pronta' : 'Arte do post'}
          onClose={() => setArte(null)}
        />
      )}

      {/* Painel de compatibilidades */}
      {imovelCompat && (
        <PainelCompatibilidades
          imovel={imovelCompat}
          corretorId={corretorId}
          onClose={() => setImovelCompat(null)}
          onMatchCriado={() => router.refresh()}
        />
      )}
    </>
  )
}
