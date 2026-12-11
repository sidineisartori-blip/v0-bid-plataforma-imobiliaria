'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import {
  Building2, Sparkles, Handshake, ClipboardList, FileText, Wallet,
  Plus, ArrowRight, Search,
} from 'lucide-react'
import type { Corretor, Imovel, Solicitacao, Match, Negociacao } from '@/types/bid'
import { formatCurrency, STATUS_LABELS, KANBAN_COLUNAS, getImovelEmoji } from '@/lib/format'
import { normalizarEtapa, ETAPA_FINAL } from '@/lib/kanban'
import { calcReajuste, calcVencimento } from '@/lib/vencimento'
import ScoreBID from './ScoreBID'
import OQueFazerHoje from '@/modules/intelligence/componentes/OQueFazerHoje'
import { Pagina, Card, CardCabecalho, Indicador, Alerta, Badge, BotaoLink, EstadoVazio, type Tom } from '@/components/bid/ui'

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

const IMOVEL_ATIVO = ['ativo', 'disponivel']

const TOM_STATUS: Record<string, Tom> = {
  ativo: 'sucesso', disponivel: 'sucesso', negociacao: 'info',
  aguardando_assinatura: 'aviso', pausado: 'neutro', concluido: 'primario',
}

function tomMatch(score: number): Tom {
  if (score >= 80) return 'sucesso'
  if (score > 50) return 'primario'
  return 'neutro'
}

const linkCard = 'inline-flex min-h-[40px] items-center gap-1 text-[13px] font-semibold text-[var(--bid-primary)] hover:underline'

export default function DashboardClient({
  corretor, imoveis, solicitacoes, matches, negociacoes,
  contratos, cobrancasAtrasadas, repassesPendentes,
}: DashboardClientProps) {
  const imoveisAtivos = imoveis.filter((i) => IMOVEL_ATIVO.includes(i.status)).length
  const matchesExternos = matches.filter((m) => m.tipo === 'externo')
  const matchesInternos = matches.filter((m) => m.tipo === 'interno')

  const porEtapa = useMemo(() => {
    const acc: Record<string, number> = {}
    for (const c of KANBAN_COLUNAS) acc[c] = 0
    for (const n of negociacoes) acc[normalizarEtapa(n.coluna)]++
    return acc
  }, [negociacoes])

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
  const negociacoesParadas = useMemo(
    () => negociacoes.filter((n) => Math.floor((Date.now() - new Date(n.updated_at).getTime()) / 86400000) >= 15 && normalizarEtapa(n.coluna) !== ETAPA_FINAL),
    [negociacoes]
  )

  const totalCobrancasAtrasadas = cobrancasAtrasadas.reduce((s, c) => s + c.valor, 0)
  const totalRepassesPendentes = repassesPendentes.reduce((s, r) => s + r.valor_liquido, 0)
  const contratosAtivos = contratos.filter((c) => c.status === 'ativo')
  const receitaMes = contratosAtivos.filter((c) => c.tipo === 'locacao').reduce((s, c) => s + (c.valor_aluguel || 0), 0)
  const statusFin = (corretor as (Corretor & { status_financeiro?: string }) | null)?.status_financeiro

  const verLink = (href: string, texto: string) => (
    <Link href={href} className="inline-flex min-h-[36px] items-center rounded-lg bg-[var(--bid-surface)] px-3 text-[13px] font-semibold text-[var(--bid-text)] ring-1 ring-inset ring-[var(--bid-border-strong)] hover:bg-[var(--bid-surface-3)]">{texto}</Link>
  )

  const temAlertas = statusFin === 'inadimplente' || statusFin === 'suspenso' || cobrancasAtrasadas.length > 0 ||
    repassesPendentes.length > 0 || contratosAReajustar.length > 0 || contratosVencendo.length > 0 ||
    matches.length > 0 || negociacoesParadas.length > 0

  return (
    <Pagina>
      {/* Saudacao + acoes rapidas */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[var(--bid-muted)] first-letter:uppercase">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight text-[var(--bid-text)] sm:text-[28px]">
            Olá{corretor?.full_name ? `, ${corretor.full_name.split(' ')[0]}` : ''}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotaoLink href="/imoveis?novo=1" variante="primario"><Plus className="h-4 w-4" /> Cadastrar imóvel</BotaoLink>
          <BotaoLink href="/solicitacoes?novo=1" variante="secundario"><Search className="h-4 w-4" /> Nova solicitação</BotaoLink>
        </div>
      </header>

      {/* Fase 5, Etapa 3: lista do dia por regra */}
      <OQueFazerHoje />

      {/* Alertas: o que precisa de acao hoje */}
      {temAlertas && (
        <div className="flex flex-col gap-2">
          {statusFin === 'inadimplente' && (
            <Alerta tom="perigo" titulo="Mensalidade BID em aberto">Regularize o pagamento para manter acesso completo à plataforma.</Alerta>
          )}
          {statusFin === 'suspenso' && (
            <Alerta tom="perigo" titulo="Conta suspensa por inadimplência">Regularize a mensalidade BID para reativar a conta.</Alerta>
          )}
          {cobrancasAtrasadas.length > 0 && (
            <Alerta tom="perigo" acao={verLink('/erp', 'Ver cobranças')}>
              <strong>{cobrancasAtrasadas.length}</strong> cobrança(s) em atraso: {formatCurrency(totalCobrancasAtrasadas)} a receber.
            </Alerta>
          )}
          {repassesPendentes.length > 0 && (
            <Alerta tom="aviso" acao={verLink('/erp', 'Ver repasses')}>
              <strong>{repassesPendentes.length}</strong> repasse(s) pendente(s): {formatCurrency(totalRepassesPendentes)} a transferir.
            </Alerta>
          )}
          {contratosAReajustar.length > 0 && (
            <Alerta tom="aviso" acao={verLink('/erp', 'Ver contratos')}>
              <strong>{contratosAReajustar.length}</strong> contrato(s) com reajuste nos próximos 30 dias ({[...new Set(contratosAReajustar.map((c) => c.indice_reajuste || 'IGPM'))].join(', ')}).
            </Alerta>
          )}
          {contratosVencendo.length > 0 && (
            <Alerta tom="info" acao={verLink('/erp', 'Ver contratos')}>
              <strong>{contratosVencendo.length}</strong> contrato(s) de locação vencendo em breve.
            </Alerta>
          )}
          {matchesExternos.length > 0 && (
            <Alerta tom="primario" acao={verLink('/matches', 'Ver matches')}>
              Você tem <strong>{matchesExternos.length}</strong> interessado(s) em imóveis compatíveis.
            </Alerta>
          )}
          {matchesInternos.length > 0 && (
            <Alerta tom="info" acao={verLink('/matches', 'Ver')}>
              Você tem <strong>{matchesInternos.length}</strong> compatibilidade(s) interna(s) na sua carteira.
            </Alerta>
          )}
          {negociacoesParadas.map((neg) => {
            const dias = Math.floor((Date.now() - new Date(neg.updated_at).getTime()) / 86400000)
            const titulo = (neg as Negociacao & { parceria?: { match?: { imovel?: { titulo?: string } } } }).parceria?.match?.imovel?.titulo || `Negociação #${neg.parceria_id.slice(0, 6)}`
            return (
              <Alerta key={neg.id} tom="aviso" acao={verLink('/crm', 'Abrir no CRM')}>
                <strong>{titulo}</strong> ({normalizarEtapa(neg.coluna)}) sem atualização há {dias} dias.
              </Alerta>
            )
          })}
        </div>
      )}

      {/* Primeiro acesso */}
      {imoveis.length === 0 && solicitacoes.length === 0 && (
        <Card>
          <EstadoVazio
            icone={<Building2 className="h-6 w-6" />}
            titulo="Comece cadastrando sua carteira"
            descricao="Cadastre um imóvel ou uma solicitação de cliente. O BID procura compatibilidades automaticamente."
            acao={<>
              <BotaoLink href="/imoveis?novo=1"><Plus className="h-4 w-4" /> Cadastrar imóvel</BotaoLink>
              <BotaoLink href="/solicitacoes?novo=1" variante="secundario">Nova solicitação</BotaoLink>
            </>}
          />
        </Card>
      )}

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Indicador rotulo="Imóveis ativos" valor={imoveisAtivos} apoio={`${imoveis.length} na carteira`} icone={<Building2 className="h-[18px] w-[18px]" />} href="/imoveis" />
        <Indicador rotulo="Matches pendentes" valor={matches.length} icone={<Sparkles className="h-[18px] w-[18px]" />} href="/matches" tom="roxo" />
        <Indicador rotulo="Negociações" valor={negociacoes.length} apoio={`${porEtapa[ETAPA_FINAL] || 0} em fechamento`} icone={<Handshake className="h-[18px] w-[18px]" />} href="/crm" tom="info" />
        <Indicador rotulo="Solicitações ativas" valor={solicitacoes.length} icone={<ClipboardList className="h-[18px] w-[18px]" />} href="/solicitacoes" tom="neutro" />
        <Indicador rotulo="Contratos ativos" valor={contratosAtivos.length} icone={<FileText className="h-[18px] w-[18px]" />} href="/erp" tom="sucesso" />
        <Indicador rotulo="Receita do mês" valor={formatCurrency(receitaMes)} apoio="locações ativas" icone={<Wallet className="h-[18px] w-[18px]" />} href="/erp" tom="sucesso" />
      </div>

      {/* Score + funil */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {corretor && <ScoreBID dados={corretor as unknown as Record<string, never>} />}

        <Card>
          <CardCabecalho titulo="Funil de negociações" descricao="Quantos negócios estão em cada etapa"
            acao={<Link href="/crm" className={linkCard}>Abrir CRM <ArrowRight className="h-4 w-4" /></Link>} />
          <ol className="grid grid-cols-5 gap-2 p-5">
            {KANBAN_COLUNAS.map((etapa, i) => {
              const n = porEtapa[etapa] || 0
              const max = Math.max(1, ...Object.values(porEtapa))
              return (
                <li key={etapa} className="flex flex-col items-center gap-2 text-center">
                  <div className="flex h-24 w-full items-end overflow-hidden rounded-lg bg-[var(--bid-surface-2)] ring-1 ring-inset ring-[var(--bid-border)]">
                    <div className="w-full rounded-t-md bg-[var(--bid-primary)] transition-all" style={{ height: `${n ? Math.max(12, (n / max) * 100) : 0}%`, opacity: 0.45 + i * 0.13 }} />
                  </div>
                  <span className="text-[20px] font-bold leading-none tabular-nums text-[var(--bid-text)]">{n}</span>
                  <span className="text-[12px] font-medium text-[var(--bid-muted)]">{etapa}</span>
                </li>
              )
            })}
          </ol>
        </Card>
      </div>

      {/* Listas */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardCabecalho titulo="Melhores matches" descricao="Pendentes de resposta, por compatibilidade"
            acao={<Link href="/matches" className={linkCard}>Ver todos <ArrowRight className="h-4 w-4" /></Link>} />
          {matches.length === 0 ? (
            <EstadoVazio compacto icone={<Sparkles className="h-5 w-5" />} titulo="Nenhum match pendente" descricao="Quando um imóvel combinar com uma solicitação, ele aparece aqui." />
          ) : (
            <ul className="divide-y divide-[var(--bid-border)]">
              {[...matches].sort((a, b) => b.score - a.score).slice(0, 5).map((m) => (
                <li key={m.id}>
                  <Link href="/matches" className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--bid-surface-2)]">
                    <Badge tom={tomMatch(m.score)} className="min-w-[52px] justify-center tabular-nums">{m.score}%</Badge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-[var(--bid-text)]">{m.imovel?.titulo || 'Imóvel'}</p>
                      <p className="truncate text-[13px] text-[var(--bid-muted)]">{m.solicitacao?.cliente_nome || 'Cliente'}{m.imovel?.cidade ? ` · ${m.imovel.cidade}` : ''}</p>
                    </div>
                    <Badge tom={m.tipo === 'interno' ? 'info' : 'primario'}>{m.tipo === 'interno' ? 'Carteira' : 'Parceria'}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardCabecalho titulo="Meus imóveis" descricao="Últimos cadastrados"
            acao={<Link href="/imoveis" className={linkCard}>Ver todos <ArrowRight className="h-4 w-4" /></Link>} />
          {imoveis.length === 0 ? (
            <EstadoVazio compacto icone={<Building2 className="h-5 w-5" />} titulo="Nenhum imóvel cadastrado" acao={<BotaoLink href="/imoveis?novo=1" tamanho="sm"><Plus className="h-4 w-4" /> Cadastrar</BotaoLink>} />
          ) : (
            <ul className="divide-y divide-[var(--bid-border)]">
              {imoveis.slice(0, 5).map((im) => (
                <li key={im.id}>
                  <Link href="/imoveis" className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--bid-surface-2)]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bid-surface-3)] text-[18px]" aria-hidden>{getImovelEmoji(im.tipo_imovel || '')}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-[var(--bid-text)]">
                        {im.titulo}
                        {im.lancamento && <Badge tom="primario" className="ml-2 align-middle">Lançamento</Badge>}
                      </p>
                      <p className="truncate text-[13px] text-[var(--bid-muted)]">{im.bairro ? `${im.bairro} · ` : ''}{formatCurrency(im.valor)}</p>
                    </div>
                    <Badge tom={TOM_STATUS[im.status] || 'neutro'}>{STATUS_LABELS[im.status] || im.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Contratos */}
      {contratosAtivos.length > 0 && (
        <Card>
          <CardCabecalho titulo="Contratos ativos" acao={<Link href="/erp" className={linkCard}>Abrir ERP <ArrowRight className="h-4 w-4" /></Link>} />
          <ul className="divide-y divide-[var(--bid-border)]">
            {contratosAtivos.slice(0, 5).map((c) => {
              const reajuste = calcReajuste(c.data_inicio, c.indice_reajuste)
              const venc = calcVencimento(c.data_fim)
              const mostraVenc = !reajuste.precisaReajuste && !['ok', 'sem_data', 'a_vencer'].includes(venc.status)
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Badge tom={c.tipo === 'locacao' ? 'info' : 'primario'}>{c.tipo === 'locacao' ? 'Locação' : 'Venda'}</Badge>
                  <p className="min-w-0 flex-1 truncate text-[14px] text-[var(--bid-text)]">{c.cliente_nome}</p>
                  {reajuste.precisaReajuste && <Badge tom="aviso">{reajuste.label}</Badge>}
                  {mostraVenc && <Badge tom="perigo">{venc.label}</Badge>}
                  {c.valor_aluguel ? <span className="text-[13px] tabular-nums text-[var(--bid-muted)]">{formatCurrency(c.valor_aluguel)}/mês</span> : null}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </Pagina>
  )
}
