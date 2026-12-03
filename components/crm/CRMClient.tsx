'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Search, AlertTriangle, Users, Home, Clock } from 'lucide-react'
import DetalheNegociacao from '@/modules/crm/componentes/DetalheNegociacao'
import ModalAddCard from './ModalAddCard'
import { ETAPAS, ETAPA_DICA, ETAPA_FINAL, normalizarEtapa, type Etapa } from '@/lib/kanban'
import { formatCurrency } from '@/lib/format'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import { Botao, Badge, Alerta, EstadoVazio, Card } from '@/components/bid/ui'
import { cn } from '@/lib/utils'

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

interface CRMClientProps {
  negociacoes: Negociacao[]
  corretorId: string
}

const COR_ETAPA: Record<Etapa, string> = {
  Match: '#7C3AED', Contato: '#0369A1', Visita: '#1D4ED8', Proposta: '#B45309', Fechamento: '#15803D',
}

function getCardTitulo(card: Negociacao) {
  return (
    card.parceria?.match?.imovel?.titulo ||
    (card.parceria?.match?.solicitacao?.cliente_nome
      ? `Sol. ${card.parceria.match.solicitacao.cliente_nome}`
      : card.titulo || 'Card manual')
  )
}

function getCardDetalhe(card: Negociacao) {
  const im = card.parceria?.match?.imovel
  return (im?.bairro ? `${im.bairro}, ${im.cidade}` : card.parceria?.match?.solicitacao?.cidade) || card.detalhe || ''
}

const diasSemAtualizar = (card: Negociacao) => Math.floor((Date.now() - new Date(card.updated_at).getTime()) / 86400000)
const isParado = (card: Negociacao) => diasSemAtualizar(card) >= 15 && normalizarEtapa(card.coluna) !== ETAPA_FINAL

export default function CRMClient({ negociacoes, corretorId }: CRMClientProps) {
  const router = useRouter()
  const [toasts, addToast, removerToast] = useToastSimples()

  const [cardSelecionado, setCardSelecionado] = useState<Negociacao | null>(null)
  const [showAddCard, setShowAddCard] = useState(false)
  const [dragSobre, setDragSobre] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [soParados, setSoParados] = useState(false)
  const [movendo, setMovendo] = useState<string | null>(null)

  // Estado local: o card muda de coluna na hora, sem esperar o servidor
  const [lista, setLista] = useState<Negociacao[]>(negociacoes)
  useEffect(() => { setLista(negociacoes) }, [negociacoes])
  const moverLocal = (id: string, coluna: string) =>
    setLista((l) => l.map((n) => (n.id === id ? { ...n, coluna, updated_at: new Date().toISOString() } : n)))

  const parados = lista.filter(isParado)

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return lista.filter((n) => {
      if (soParados && !isParado(n)) return false
      if (!q) return true
      const alvo = [getCardTitulo(n), getCardDetalhe(n), n.parceria?.match?.solicitacao?.cliente_nome].join(' ').toLowerCase()
      return alvo.includes(q)
    })
  }, [lista, busca, soParados])

  async function mover(cardId: string, novaColuna: Etapa) {
    // Usa o estado atual (nao a prop), senao mover de volta um card ja movido era ignorado
    const card = lista.find((n) => n.id === cardId)
    setDragSobre(null)
    if (!card || normalizarEtapa(card.coluna) === novaColuna) return
    if (novaColuna === ETAPA_FINAL && !window.confirm(
      `Mover "${getCardTitulo(card)}" para Fechamento?\n\nO imóvel será inativado e os clientes receberão o pedido de avaliação.`
    )) return

    const anterior = card.coluna
    moverLocal(cardId, novaColuna)
    setMovendo(cardId)
    // O servidor move a negociacao dos dois corretores e, em Fechamento,
    // inativa o imovel (PRD 7.1 / 9.2)
    const res = await fetch(`/api/negociacoes/${cardId}/mover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ etapa: novaColuna }),
    })
    const j = await res.json().catch(() => ({}))
    setMovendo(null)

    if (!res.ok) {
      moverLocal(cardId, anterior)
      addToast('erro', 'Não foi possível mover', j.error || 'Tente novamente')
    } else {
      const titulo = getCardTitulo(card)
      addToast('sucesso', `Movido para ${novaColuna}${j.imovelInativado ? ' · imóvel inativado' : ''}`, titulo.length > 40 ? titulo.slice(0, 40) + '…' : titulo)
    }
    router.refresh()
  }

  const fechados = lista.filter((c) => normalizarEtapa(c.coluna) === ETAPA_FINAL).length
  const valorFunil = lista
    .filter((c) => normalizarEtapa(c.coluna) !== ETAPA_FINAL)
    .reduce((s, c) => s + (c.parceria?.match?.imovel?.valor || 0), 0)

  return (
    <div className="flex flex-col gap-4 px-4 pb-8 pt-4 sm:px-6 lg:px-8">
      <ToastContainer toasts={toasts} onRemover={removerToast} />

      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bid-muted)]" aria-hidden />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar imóvel, cliente ou bairro"
            aria-label="Buscar negociações"
            className="h-[42px] w-full rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] pl-9 pr-3 text-[14px] outline-none focus:border-[var(--bid-primary)]"
          />
        </div>
        {parados.length > 0 && (
          <button
            onClick={() => setSoParados((v) => !v)}
            aria-pressed={soParados}
            className={cn('inline-flex h-[42px] items-center gap-2 rounded-lg px-3 text-[13px] font-semibold ring-1 ring-inset transition-colors',
              soParados ? 'bg-[var(--bid-warning)] text-white ring-transparent' : 'bg-[var(--bid-warning-soft)] text-[var(--bid-warning)] ring-[rgba(180,83,9,.3)]')}
          >
            <AlertTriangle className="h-4 w-4" /> {parados.length} parada(s)
          </button>
        )}
        <div className="ml-auto flex items-center gap-3">
          <p className="hidden text-[13px] text-[var(--bid-muted)] md:block">
            <strong className="text-[var(--bid-text)]">{lista.length}</strong> negociações · <strong className="text-[var(--bid-text)]">{fechados}</strong> fechadas
            {valorFunil > 0 && <> · <strong className="text-[var(--bid-text)]">{formatCurrency(valorFunil)}</strong> em andamento</>}
          </p>
          <Botao onClick={() => setShowAddCard(true)}><Plus className="h-4 w-4" /> Novo card</Botao>
        </div>
      </div>

      {soParados && (
        <Alerta tom="aviso">Mostrando só negociações sem atualização há 15 dias ou mais. Abra o card e registre o andamento.</Alerta>
      )}

      {lista.length === 0 ? (
        <Card>
          <EstadoVazio
            icone={<Users className="h-6 w-6" />}
            titulo="Nenhuma negociação ainda"
            descricao="Aceite um match ou proponha uma parceria e o negócio aparece aqui. Você também pode criar um card manual."
            acao={<Botao onClick={() => setShowAddCard(true)}><Plus className="h-4 w-4" /> Criar card manual</Botao>}
          />
        </Card>
      ) : (
        /* Quadro: rola na horizontal em telas menores; cada coluna tem largura legivel */
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="grid min-w-max grid-flow-col auto-cols-[minmax(272px,1fr)] gap-3" data-grade-fixa>
            {ETAPAS.map((etapa) => {
              const cards = visiveis.filter((n) => normalizarEtapa(n.coluna) === etapa)
              const alvo = dragSobre === etapa
              const soma = cards.reduce((s, c) => s + (c.parceria?.match?.imovel?.valor || 0), 0)
              return (
                <section
                  key={etapa}
                  aria-label={`Etapa ${etapa}`}
                  className={cn('flex min-h-[420px] flex-col rounded-xl border bg-[var(--bid-surface-2)] transition-colors',
                    alvo ? 'border-[var(--bid-primary)] bg-[var(--bid-primary-soft)]' : 'border-[var(--bid-border)]')}
                  onDragOver={(e) => { e.preventDefault(); setDragSobre(etapa) }}
                  onDragLeave={() => setDragSobre(null)}
                  onDrop={(e) => { const id = e.dataTransfer.getData('cardId'); if (id) mover(id, etapa) }}
                >
                  <header className="border-b border-[var(--bid-border)] px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COR_ETAPA[etapa] }} aria-hidden />
                      <h3 className="text-[14px] font-semibold text-[var(--bid-text)]">{etapa}</h3>
                      <span className="rounded-full bg-[var(--bid-surface-3)] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--bid-text-2)]">{cards.length}</span>
                      {soma > 0 && <span className="ml-auto text-[12px] tabular-nums text-[var(--bid-muted)]">{formatCurrency(soma)}</span>}
                    </div>
                    <p className="mt-1 text-[12px] leading-snug text-[var(--bid-muted)]">{ETAPA_DICA[etapa]}</p>
                  </header>

                  <div className="flex flex-1 flex-col gap-2 p-2">
                    {cards.length === 0 && (
                      <p className="rounded-lg border border-dashed border-[var(--bid-border-strong)] px-3 py-6 text-center text-[12px] text-[var(--bid-muted)]">
                        Arraste um card para cá
                      </p>
                    )}
                    {cards.map((card) => {
                      const titulo = getCardTitulo(card)
                      const detalhe = getCardDetalhe(card)
                      const parado = isParado(card)
                      const dias = diasSemAtualizar(card)
                      const m = card.parceria?.match
                      return (
                        <article
                          key={card.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('cardId', card.id)}
                          className={cn('group rounded-lg border bg-[var(--bid-surface)] shadow-[var(--bid-shadow-sm)] transition-shadow hover:shadow-[var(--bid-shadow-md)]',
                            parado ? 'border-[rgba(180,83,9,.45)]' : 'border-[var(--bid-border)]', movendo === card.id && 'opacity-60')}
                        >
                          <button onClick={() => setCardSelecionado(card)} className="block w-full px-3 pt-3 text-left" aria-label={`Abrir ${titulo}`}>
                            <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-[var(--bid-text)]">{titulo}</p>
                            {detalhe && <p className="mt-0.5 truncate text-[12px] text-[var(--bid-muted)]">{detalhe}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {m?.imovel?.valor ? <span className="text-[13px] font-semibold tabular-nums text-[var(--bid-text)]">{formatCurrency(m.imovel.valor)}</span> : null}
                              {typeof m?.score === 'number' && <Badge tom={m.score >= 80 ? 'sucesso' : 'primario'}>{m.score}%</Badge>}
                              {m?.tipo && (
                                <Badge tom={m.tipo === 'interno' ? 'info' : 'roxo'}>
                                  {m.tipo === 'interno' ? <><Home className="h-3 w-3" /> Carteira</> : <><Users className="h-3 w-3" /> Parceria</>}
                                </Badge>
                              )}
                            </div>
                            {m?.solicitacao?.cliente_nome && (
                              <p className="mt-1.5 truncate text-[12px] text-[var(--bid-text-2)]">Cliente: {m.solicitacao.cliente_nome}</p>
                            )}
                          </button>
                          <div className="mt-2 flex items-center gap-2 border-t border-[var(--bid-border)] px-3 py-2">
                            <span className={cn('inline-flex items-center gap-1 text-[12px]', parado ? 'font-semibold text-[var(--bid-warning)]' : 'text-[var(--bid-muted)]')}>
                              <Clock className="h-3.5 w-3.5" aria-hidden />
                              {dias === 0 ? 'hoje' : `${dias}d`}{parado && ' parado'}
                            </span>
                            {/* Mover sem arrastar: funciona no celular e no teclado */}
                            <select
                              aria-label={`Mover ${titulo} para outra etapa`}
                              value={normalizarEtapa(card.coluna)}
                              disabled={movendo === card.id}
                              onChange={(e) => mover(card.id, e.target.value as Etapa)}
                              className="ml-auto h-8 max-w-[130px] rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface-2)] px-2 text-[12px] font-medium text-[var(--bid-text-2)]"
                            >
                              {ETAPAS.map((e) => <option key={e} value={e}>{e}</option>)}
                            </select>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      )}

      {cardSelecionado && (
        <DetalheNegociacao
          card={cardSelecionado}
          corretorId={corretorId}
          onClose={() => setCardSelecionado(null)}
          onMovido={moverLocal}
        />
      )}
      {showAddCard && <ModalAddCard corretorId={corretorId} onClose={() => setShowAddCard(false)} />}
    </div>
  )
}
