'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ETAPA_FINAL, normalizarEtapa } from '@/lib/kanban'
import PropostasNegocio from '@/components/crm/PropostasNegocio'
import PainelDetalhe, { DadosPainel } from './PainelDetalhe'
import LinhaDoTempo from './LinhaDoTempo'
import VisitasDoNegocio from './VisitasDoNegocio'
import EtapaNegociacao from './EtapaNegociacao'
import DocumentosNegocio from './DocumentosNegocio'
import PainelAceites from '@/components/aceites/PainelAceites'
import ComissaoNegocio from '@/modules/comissoes/componentes/ComissaoNegocio'
import { ehParceriaReal } from '@/modules/crm/regras/parceria'
import { SecaoPainel } from './PainelDetalhe'
import type { Negociacao } from './tipos'

interface Props {
  card: Negociacao
  corretorId: string
  onClose: () => void
  onMovido?: (id: string, etapa: string) => void
}

/**
 * Painel de detalhe da negociacao: o mesmo painel do lead, com etapa,
 * checklist e termo. Dados do cliente seguem o sigilo da parceria: so o
 * que a consulta (com RLS) ja trouxe; nada e buscado a mais aqui.
 */
export default function DetalheNegociacao({ card, corretorId, onClose, onMovido }: Props) {
  void corretorId
  const router = useRouter()
  const [etapa, setEtapa] = useState<string>(normalizarEtapa(card.coluna))
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)

  const etapaAtual = normalizarEtapa(card.coluna)
  const parceria = card.parceria
  // Match da propria carteira nao e parceria (N-15): sem divisao, sem termo
  const emParceria = ehParceriaReal(parceria)
  const imovel = parceria?.match?.imovel
  const imovelFixo = imovel?.id ? { id: imovel.id, titulo: imovel.titulo } : null

  const titulo = imovel?.titulo
    || (parceria?.match?.solicitacao?.cliente_nome ? `Solicitação de ${parceria.match.solicitacao.cliente_nome}` : card.titulo || 'Card sem título')
  const local = imovel?.bairro ? `${imovel.bairro}, ${imovel.cidade}` : parceria?.match?.solicitacao?.cidade || card.detalhe || ''

  async function chamar(url: string, corpo?: unknown) {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
        body: corpo ? JSON.stringify(corpo) : undefined,
      })
      if (!r.ok) {
        const j = await r.json().catch(() => ({}))
        setErro(j.error || 'Não foi possível salvar.')
        return false
      }
      return true
    } catch {
      setErro('Sem conexão. Tente de novo.')
      return false
    } finally {
      setCarregando(false)
    }
  }

  async function mover() {
    if (etapa === etapaAtual) return
    // Servidor move a negociacao dos dois corretores (kanban espelhado)
    if (await chamar(`/api/negociacoes/${card.id}/mover`, { etapa })) {
      onMovido?.(card.id, etapa)
      router.refresh()
      onClose()
    }
  }

  async function concluir() {
    // Servidor conclui os dois lados e inativa o imovel (PRD 9.2)
    if (await chamar(`/api/negociacoes/${card.id}/concluir`)) {
      onMovido?.(card.id, 'Fechamento')
      router.refresh()
      onClose()
    }
  }

  async function remover() {
    if (!window.confirm('Remover este card do seu CRM?')) return
    setCarregando(true)
    const { error } = await createClient().from('negociacoes').delete().eq('id', card.id)
    setCarregando(false)
    if (error) { setErro('Não foi possível remover o card.'); return }
    router.refresh()
    onClose()
  }

  const dados: [string, React.ReactNode][] = [['Etapa atual', card.coluna]]
  if (emParceria && parceria?.comissao_split) dados.push(['Comissão', parceria.comissao_split])
  if (parceria?.match?.score) dados.push(['Score do match', `${parceria.match.score}%`])
  if (emParceria && parceria?.status) dados.push(['Parceria', parceria.status])
  if (parceria?.id && !emParceria) dados.push(['Origem', 'Match da sua carteira'])
  if (imovel?.valor) dados.push(['Valor do imóvel', imovel.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })])

  return (
    <PainelDetalhe
      sobretitulo={<span className="text-[var(--bid-primary)]">{emParceria ? 'Negociação em parceria' : 'Negociação'}</span>}
      titulo={titulo}
      subtitulo={local}
      onClose={onClose}
      rodape={
        <div className="flex items-center justify-between">
          {/* Card de parceria e espelhado nos dois corretores: nao pode sumir de um lado so */}
          {!parceria?.id ? (
            <button type="button" onClick={remover} disabled={carregando} className="min-h-[36px] rounded-md border border-red-300 px-3 text-[13px] text-red-700">
              Remover card
            </button>
          ) : <span />}
          <button type="button" onClick={onClose} className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px] text-[var(--bid-muted)]">
            Fechar
          </button>
        </div>
      }
    >
      <DadosPainel itens={dados} />
      {emParceria && parceria?.dados_liberados === false && (
        <p className="text-[13px] text-[var(--bid-muted)]">Os dados de contato do cliente ficam com o corretor dele até a parceria liberar.</p>
      )}
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}

      <EtapaNegociacao etapaAtual={etapaAtual} etapa={etapa} onEtapa={setEtapa} onMover={mover} carregando={carregando} />
      <DocumentosNegocio negociacaoId={card.id} mostrarChecklist={etapa === 'Proposta'} onConcluir={concluir} carregando={carregando} />
      {/* Comissao (0028): nasce no fechamento; o corretor escolhe valor e percentual em botoes */}
      <ComissaoNegocio negociacaoId={card.id} fechado={etapaAtual === ETAPA_FINAL} />

      {emParceria && parceria?.id && (
        <SecaoPainel
          titulo="Termo de parceria"
          acao={
            <a href={`/imprimir/termo/${parceria.id}`} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-[var(--bid-primary)] underline">
              Ver termo
            </a>
          }
        >
          {/* Aceite eletronico do termo (0027): cada corretor aceita pelo link; o do parceiro vai pelo WhatsApp */}
          <PainelAceites documentoTipo="termo_parceria" documentoId={parceria.id} />
        </SecaoPainel>
      )}

      {/* Visita ao imovel do match: o parceiro ve na Agenda dele */}
      {imovelFixo && (
        <VisitasDoNegocio negociacaoId={card.id} parceriaId={parceria?.id} imovelFixo={imovelFixo} onAlterado={() => setVersao((n) => n + 1)} />
      )}
      {/* Propostas: aceitar sugere Fechamento, nao move sozinho */}
      <PropostasNegocio negociacaoId={card.id} parceriaId={parceria?.id} imovelFixo={imovelFixo} onAceita={() => setEtapa('Fechamento')} />
      <LinhaDoTempo negociacaoId={card.id} parceriaId={parceria?.id} versao={versao} />
    </PainelDetalhe>
  )
}
