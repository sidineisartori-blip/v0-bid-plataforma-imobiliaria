'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import ModalParceria from './ModalParceria'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import ModalConfirm from '@/components/ui/ModalConfirm'
import { Sparkles, MapPin, User, Handshake, X, Check, Lock } from 'lucide-react'
import { Pagina, CabecalhoPagina, Card, Badge, Botao, BotaoLink, Alerta, EstadoVazio, type Tom } from '@/components/bid/ui'
import { formatCurrency } from '@/lib/format'
import { bloqueioDoPlano, MENSAGEM_LIMITE_PLANO } from '@/modules/core/planos/regras/limite-plano'
import {
  autorDosTermos, estadoTermos, proponenteDoMatch, rotuloResponsavel, rotuloRodada, type MatchTermos, type Termos,
} from '@/modules/core/parcerias/regras/contraproposta'

interface Corretor {
  id: string
  full_name: string
  creci: string | null
  nota_media: number
  total_avaliacoes: number
  deals_closed: number
  avatar_url: string | null
  plano: string
}

interface MatchItem {
  id: string
  score: number
  tipo: 'externo' | 'interno'
  status: 'pendente' | 'aceito' | 'recusado'
  aceite_imovel_em?: string | null
  aceite_solicitacao_em?: string | null
  lead_bloqueado_plano?: boolean | null
  tentativas_esgotadas_plano?: boolean | null
  comissao_split?: string | null
  responsavel_atend?: string | null
  prazo_parceria_dias?: number | null
  obs_parceria?: string | null
  termos_rodada?: number | null
  termos_por?: string | null
  termos_historico?: unknown
  imovel?: {
    id?: string
    titulo?: string
    bairro?: string
    cidade?: string
    valor?: number
    corretor_id?: string
  }
  solicitacao?: {
    id?: string
    cliente_nome?: string
    cidade?: string
    bairro_desejado?: string
    valor_min?: number
    valor_max?: number
    quartos?: number
    corretor_id?: string
  }
}

interface MatchesClientProps {
  matches: MatchItem[]
  corretores: Corretor[]
  corretorId: string
}

const SELOS: Record<string, string> = { platinum: 'Platinum', premium: 'Gold', pro: 'Silver', basico: 'Standard' }

const STATUS_BADGE: Record<string, { label: string; tom: Tom }> = {
  pendente: { label: 'Pendente', tom: 'aviso' },
  aceito: { label: 'Aceito', tom: 'sucesso' },
  recusado: { label: 'Recusado', tom: 'perigo' },
}

const selectCls = 'h-[42px] rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] px-3 text-[14px] text-[var(--bid-text)]'

export default function MatchesClient({ matches, corretores, corretorId }: MatchesClientProps) {
  const router = useRouter()
  const [toasts, addToast, removerToast] = useToastSimples()

  const [modalMatch, setModalMatch] = useState<MatchItem | null>(null)
  const [modalModo, setModalModo] = useState<'propor' | 'contrapropor'>('propor')
  const [confirmarRecusar, setConfirmarRecusar] = useState<string | null>(null)
  const [loading, setLoading] = useState<string | null>(null)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroScore, setFiltroScore] = useState(0)

  const corretorMap = Object.fromEntries(corretores.map((c) => [c.id, c]))

  const externos = matches.filter((m) => m.tipo === 'externo' && m.status === 'pendente')
  const internos = matches.filter((m) => m.tipo === 'interno' && m.status === 'pendente')

  const matchesFiltrados = matches.filter((m) => {
    if (filtroStatus !== 'todos' && m.status !== filtroStatus) return false
    if (filtroTipo !== 'todos' && m.tipo !== filtroTipo) return false
    if (m.score < filtroScore) return false
    return true
  })

  function getParceiro(match: MatchItem): Corretor | null {
    const id =
      match.imovel?.corretor_id === corretorId
        ? match.solicitacao?.corretor_id
        : match.imovel?.corretor_id
    return id ? corretorMap[id] || null : null
  }

  // Aceite mutuo (PRD 4.2) + contraproposta (0022): quem recebe os termos
  // aceita, contrapropoe (ate 2 rodadas) ou recusa; o autor espera.
  function termosDo(m: MatchItem): MatchTermos {
    return { ...m, imovel_corretor_id: m.imovel?.corretor_id ?? null, solicitacao_corretor_id: m.solicitacao?.corretor_id ?? null }
  }
  function nomeDe(id: string | null | undefined) {
    if (!id) return 'parceiro'
    return id === corretorId ? 'você' : corretorMap[id]?.full_name || 'parceiro'
  }
  function termosEmMesa(m: MatchItem): Termos {
    return {
      comissao_split: m.comissao_split || '50/50',
      responsavel_atendimento: m.responsavel_atend || 'Proponente',
      prazo_dias: m.prazo_parceria_dias || 30,
      observacoes: m.obs_parceria || null,
    }
  }
  function nomesDasPartes(m: MatchItem) {
    const parceiro = getParceiro(m)
    const prop = proponenteDoMatch(termosDo(m)) || corretorId
    const rec = prop === corretorId ? parceiro?.id : corretorId
    return { nomeProponente: nomeDe(prop), nomeReceptor: nomeDe(rec) }
  }
  function abrirModal(m: MatchItem, modo: 'propor' | 'contrapropor') {
    setModalModo(modo)
    setModalMatch(m)
  }

  async function handleRecusar(matchId: string) {
    setLoading(matchId)
    const res = await fetch(`/api/matches/${matchId}/recusar`, { method: 'POST' })
    setLoading(null)
    setConfirmarRecusar(null)
    if (!res.ok) { addToast('erro', 'Erro ao recusar match') }
    else { addToast('info', 'Match recusado') }
    router.refresh()
  }

  async function handleIniciarAtendimento(match: MatchItem) {
    setLoading(match.id)
    try {
      const res = await fetch(`/api/matches/${match.id}/aceitar`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || 'Erro ao aceitar')
      if (j.status === 'aceito') addToast('sucesso', 'Parceria criada!', 'Termo gerado com os termos aceitos. A negociação está no CRM.')
      else addToast('info', 'Aceite registrado', 'Os dados serão liberados quando o outro corretor aceitar.')
    } catch (err) {
      console.error('Erro ao aceitar match:', err)
      addToast('erro', 'Erro ao aceitar match', String(err instanceof Error ? err.message : err))
    } finally {
      setLoading(null)
      router.refresh()
    }
  }

  const pendentes = matches.filter((m) => m.status === 'pendente').length
  const travados = matches.filter((m) => bloqueioDoPlano(m, corretorId)).length

  return (
    <Pagina>
      <ToastContainer toasts={toasts} onRemover={removerToast} />
      {confirmarRecusar && (
        <ModalConfirm
          titulo="Recusar este match?"
          descricao="O match será marcado como recusado. Esta ação pode ser revertida entrando em contato com o parceiro."
          labelConfirmar="Recusar"
          onConfirmar={() => handleRecusar(confirmarRecusar)}
          onCancelar={() => setConfirmarRecusar(null)}
          carregando={loading === confirmarRecusar}
        />
      )}

      <CabecalhoPagina
        titulo="Matches"
        descricao={<>{matches.length} no total · <strong className="text-[var(--bid-text)]">{pendentes}</strong> aguardando sua resposta</>}
        acoes={<BotaoLink href="/matching" variante="secundario"><Sparkles className="h-4 w-4" /> Motor de matching</BotaoLink>}
      />

      {travados > 0 && (
        <Alerta tom="aviso">
          <strong>{travados}</strong> match(es) travado(s) pelo limite do seu plano.{' '}
          <Link href="/plano" className="font-semibold underline">Evoluir plano</Link>
        </Alerta>
      )}

      {(externos.length > 0 || internos.length > 0) && (
        <div className="flex flex-col gap-2">
          {externos.length > 0 && <Alerta tom="primario">Você tem <strong>{externos.length}</strong> interessado(s) em imóveis compatíveis com outros corretores.</Alerta>}
          {internos.length > 0 && <Alerta tom="info">Você tem <strong>{internos.length}</strong> compatibilidade(s) dentro da sua própria carteira.</Alerta>}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Filtrar por status" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className={selectCls}>
          <option value="todos">Todos os status</option>
          <option value="pendente">Pendentes</option>
          <option value="aceito">Aceitos</option>
          <option value="recusado">Recusados</option>
        </select>
        <select aria-label="Filtrar por tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className={selectCls}>
          <option value="todos">Parcerias e carteira</option>
          <option value="externo">Parcerias (outros corretores)</option>
          <option value="interno">Minha carteira</option>
        </select>
        <select aria-label="Filtrar por compatibilidade" value={filtroScore} onChange={(e) => setFiltroScore(Number(e.target.value))} className={selectCls}>
          <option value={0}>Qualquer compatibilidade</option>
          <option value={70}>Acima de 70%</option>
          <option value={80}>Acima de 80%</option>
          <option value={90}>Acima de 90%</option>
          <option value={100}>100% (perfeito)</option>
        </select>
        <span className="text-[13px] text-[var(--bid-muted)]">{matchesFiltrados.length} resultado(s)</span>
      </div>

      {matchesFiltrados.length === 0 ? (
        <Card>
          <EstadoVazio
            icone={<Sparkles className="h-6 w-6" />}
            titulo={matches.length === 0 ? 'Nenhum match ainda' : 'Nenhum resultado para estes filtros'}
            descricao={matches.length === 0
              ? 'Cadastre imóveis e solicitações: o BID cruza tudo automaticamente e avisa quando houver compatibilidade.'
              : 'Ajuste os filtros acima para ver mais matches.'}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {matchesFiltrados.map((match) => {
            const parceiro = getParceiro(match)
            const interno = match.tipo === 'interno'
            const st = STATUS_BADGE[match.status] || STATUS_BADGE.pendente
            const titulo = match.imovel?.titulo || `Solicitação de ${match.solicitacao?.cliente_nome || '—'}`
            const local = match.imovel ? [match.imovel.bairro, match.imovel.cidade].filter(Boolean).join(', ') : match.solicitacao?.cidade || ''
            const carregando = loading === match.id
            const travado = bloqueioDoPlano(match, corretorId)
            const estado = estadoTermos(termosDo(match), corretorId)
            const mesa = termosEmMesa(match)
            const nomes = nomesDasPartes(match)
            return (
              <li key={match.id}>
                <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                  {/* Compatibilidade */}
                  <div className="flex items-center gap-3 sm:w-[92px] sm:flex-col sm:items-center sm:gap-1">
                    <span className={`text-[28px] font-bold leading-none tabular-nums ${match.score >= 80 ? 'text-[var(--bid-success)]' : 'text-[var(--bid-primary)]'}`}>{match.score}%</span>
                    <span className="text-[12px] text-[var(--bid-muted)]">compatível</span>
                  </div>

                  {/* Dados */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[16px] font-semibold text-[var(--bid-text)]">{titulo}</p>
                      <Badge tom={interno ? 'info' : 'roxo'}>{interno ? 'Minha carteira' : 'Parceria'}</Badge>
                      <Badge tom={st.tom}>{st.label}</Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--bid-muted)]">
                      {local && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{local}</span>}
                      {match.imovel?.valor ? <span className="font-semibold text-[var(--bid-text-2)]">{formatCurrency(match.imovel.valor)}</span> : null}
                      {match.solicitacao?.cliente_nome && <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5" />{match.solicitacao.cliente_nome}</span>}
                    </div>
                    {!interno && (
                      <p className="mt-1.5 text-[13px] text-[var(--bid-text-2)]">
                        <Handshake className="mr-1 inline h-3.5 w-3.5 text-[var(--bid-muted)]" />
                        {parceiro?.full_name || 'Corretor parceiro'}
                        {parceiro?.creci && <span className="text-[var(--bid-muted)]"> · CRECI {parceiro.creci}</span>}
                        {parceiro && <span className="text-[var(--bid-muted)]"> · {SELOS[parceiro.plano] || SELOS.basico}</span>}
                      </p>
                    )}
                    {!interno && match.status === 'pendente' && estado.tipo !== 'propor' && (
                      <div className="mt-2 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-2)] px-3 py-2 text-[13px] text-[var(--bid-text-2)]">
                        <p className="font-semibold text-[var(--bid-text)]">
                          {rotuloRodada(estado.rodada)} · {estado.tipo === 'aguardando' ? 'seus termos' : `termos de ${nomeDe(autorDosTermos(termosDo(match)))}`}
                        </p>
                        <p>
                          Divisão {mesa.comissao_split} ({nomes.nomeProponente} / {nomes.nomeReceptor}) · Atendimento: {rotuloResponsavel(mesa.responsavel_atendimento, nomes.nomeProponente, nomes.nomeReceptor)} · Prazo {mesa.prazo_dias} dias
                        </p>
                        {mesa.observacoes && <p className="mt-0.5 text-[var(--bid-muted)]">Obs.: {mesa.observacoes}</p>}
                      </div>
                    )}
                  </div>

                  {/* Acoes: aceite mutuo (PRD 4.2) */}
                  {match.status === 'pendente' && (
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {travado ? (
                        <div className="flex max-w-[340px] flex-col gap-2 sm:items-end">
                          <span className="inline-flex items-start gap-1.5 text-[13px] text-[var(--bid-text-2)]"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--bid-warning)]" />{MENSAGEM_LIMITE_PLANO[travado]}</span>
                          <BotaoLink href="/plano">Evoluir plano</BotaoLink>
                        </div>
                      ) : !interno && estado.tipo === 'aguardando' ? (
                        <span className="text-[13px] text-[var(--bid-muted)]">Aguardando o parceiro responder</span>
                      ) : !interno && estado.tipo === 'responder' ? (
                        <>
                          <Botao onClick={() => handleIniciarAtendimento(match)} disabled={carregando} className="bg-[var(--bid-success)] hover:bg-[var(--bid-success)] hover:brightness-95">
                            <Check className="h-4 w-4" /> {carregando ? 'Aguarde...' : 'Aceitar termos'}
                          </Botao>
                          {estado.podeContrapropor && (
                            <Botao variante="secundario" onClick={() => abrirModal(match, 'contrapropor')} disabled={carregando}>
                              <Handshake className="h-4 w-4" /> Contrapropor
                            </Botao>
                          )}
                        </>
                      ) : !interno ? (
                        <Botao onClick={() => abrirModal(match, 'propor')} disabled={carregando}><Handshake className="h-4 w-4" /> Propor parceria</Botao>
                      ) : (
                        <Botao onClick={() => handleIniciarAtendimento(match)} disabled={carregando}>{carregando ? 'Aguarde...' : 'Iniciar atendimento'}</Botao>
                      )}
                      <Botao variante="secundario" onClick={() => setConfirmarRecusar(match.id)} disabled={carregando} className="text-[var(--bid-danger)]">
                        <X className="h-4 w-4" /> Recusar
                      </Botao>
                    </div>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {/* Modal Parceria */}
      {modalMatch && (
        <ModalParceria
          match={modalMatch}
          parceiro={getParceiro(modalMatch) || {
            id: '',
            full_name: 'Parceiro',
            creci: null,
            nota_media: 0,
            total_avaliacoes: 0,
            deals_closed: 0,
            plano: 'basico',
          }}
          corretorId={corretorId}
          onClose={() => setModalMatch(null)}
          modo={modalModo}
          termosAtuais={modalModo === 'contrapropor' ? termosEmMesa(modalMatch) : undefined}
          rodadaNova={(Number(modalMatch.termos_rodada) || 0) + 1}
          {...(modalModo === 'contrapropor' ? nomesDasPartes(modalMatch) : { nomeProponente: 'você', nomeReceptor: getParceiro(modalMatch)?.full_name || 'parceiro' })}
        />
      )}
    </Pagina>
  )
}
