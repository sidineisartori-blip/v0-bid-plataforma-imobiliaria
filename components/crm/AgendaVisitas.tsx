'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ROTULO_STATUS, formatarQuando, situacaoNaAgenda, type StatusVisita } from '@/modules/crm/regras/visitas'
import { ROTULO_AUTOR, formatarValor, type AutorProposta } from '@/modules/crm/regras/propostas'
import type { FollowUpAgenda } from '@/modules/crm/regras/agenda'
import FollowUpsAgenda from '@/modules/crm/componentes/FollowUpsAgenda'
import { MOTIVOS_CANCELAMENTO_VISITA, OUTRO, RESULTADOS_VISITA, motivoEscolhido } from '@/modules/crm/regras/opcoes'
import { DetalheOpcional, Escolhas } from '@/components/ui/Escolhas'

export interface VisitaAgenda {
  id: string
  status: string
  agendada_para: string
  duracao_min: number
  local_encontro: string | null
  observacoes: string | null
  feedback_cliente: string | null
  interesse: number | null
  motivo_cancelamento: string | null
  corretor_id: string | null
  parceria_id: string | null
  imovel: { id: string; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
  solicitacao: { id: string; cliente_nome: string | null } | null
}

/** Proposta em aberto que vence nos proximos dias */
export interface PropostaVencendo {
  id: string
  valor: number
  autor: AutorProposta
  validade: string
  imovel: { titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
}

interface Props {
  visitas: VisitaAgenda[]
  propostas?: PropostaVencendo[]
  followUps?: FollowUpAgenda[]
  corretorId: string
}

function nomeImovel(v: VisitaAgenda) {
  const i = v.imovel
  return i?.titulo || [i?.tipo_imovel, i?.bairro || i?.cidade].filter(Boolean).join(' · ') || 'Imóvel'
}

const CORES: Record<string, string> = {
  agendada: 'bg-blue-50 text-blue-800',
  realizada: 'bg-green-50 text-green-800',
  cancelada: 'bg-slate-100 text-slate-700',
  nao_compareceu: 'bg-amber-50 text-amber-800',
}

export default function AgendaVisitas({ visitas, propostas = [], followUps = [], corretorId }: Props) {
  const agora = new Date()
  const aguardando = visitas.filter((v) => situacaoNaAgenda(v, agora) === 'aguardando_resultado')
  const proximas = visitas.filter((v) => situacaoNaAgenda(v, agora) === 'proxima')
  const concluidas = visitas.filter((v) => situacaoNaAgenda(v, agora) === 'concluida').reverse().slice(0, 30)

  if (!visitas.length && !propostas.length && !followUps.length) {
    return (
      <div className="px-4 py-12 text-center sm:px-6 lg:px-8">
        <p className="text-[15px] font-semibold text-[var(--bid-text)]">Nenhuma visita na agenda</p>
        <p className="mt-1 text-[14px] text-[var(--bid-muted)]">Agende pelo card do lead ou da negociação (botão “Agendar visita”).</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
      {propostas.length > 0 && (
        <Secao titulo="Propostas vencendo" dica="Em aberto, com validade nos próximos 3 dias. Responda pelo card do lead ou da negociação.">
          {propostas.map((p) => (
            <article key={p.id} className="flex flex-col gap-1 rounded-lg border border-amber-200 bg-[var(--bid-surface)] p-4">
              <p className="text-[14px] font-semibold text-[var(--bid-text)]">{formatarValor(Number(p.valor))}</p>
              <p className="text-[13px] text-[var(--bid-muted)]">{ROTULO_AUTOR[p.autor]} · vence em {p.validade.split('-').reverse().join('/')}</p>
              <p className="text-[13px] text-[var(--bid-text)]">{p.imovel?.titulo || [p.imovel?.tipo_imovel, p.imovel?.bairro || p.imovel?.cidade].filter(Boolean).join(' · ') || 'Imóvel'}</p>
            </article>
          ))}
        </Secao>
      )}
      <FollowUpsAgenda followUps={followUps} />
      {aguardando.length > 0 && (
        <Secao titulo="Aguardando resultado" dica="Visitas que já passaram: registre como foram.">
          {aguardando.map((v) => <CartaoVisita key={v.id} v={v} corretorId={corretorId} />)}
        </Secao>
      )}
      <Secao titulo="Próximas visitas" dica={proximas.length ? undefined : 'Nenhuma visita marcada.'}>
        {proximas.map((v) => <CartaoVisita key={v.id} v={v} corretorId={corretorId} />)}
      </Secao>
      {concluidas.length > 0 && (
        <Secao titulo="Concluídas (últimos 30 dias)">
          {concluidas.map((v) => <CartaoVisita key={v.id} v={v} corretorId={corretorId} />)}
        </Secao>
      )}
    </div>
  )
}

function Secao({ titulo, dica, children }: { titulo: string; dica?: string; children?: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[16px] font-semibold text-[var(--bid-text)]">{titulo}</h2>
      {dica && <p className="mt-0.5 text-[13px] text-[var(--bid-muted)]">{dica}</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  )
}

type Acao = null | 'realizada' | 'nao_compareceu' | 'cancelada'

function CartaoVisita({ v, corretorId }: { v: VisitaAgenda; corretorId: string }) {
  const router = useRouter()
  const [acao, setAcao] = useState<Acao>(null)
  const [interesse, setInteresse] = useState<number | null>(null)
  const [escolha, setEscolha] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const lista = acao === 'cancelada' ? MOTIVOS_CANCELAMENTO_VISITA : RESULTADOS_VISITA
  const escolhido = motivoEscolhido(lista, escolha, texto, acao === 'cancelada' ? 500 : 2000)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const minha = v.corretor_id === corretorId
  const daParceria = !!v.parceria_id && !minha
  const podeAlterar = v.status === 'agendada' && !daParceria

  async function enviar() {
    if (!acao) return
    setErro(null)
    setSalvando(true)
    const corpo: Record<string, unknown> = { status: acao }
    if (acao === 'realizada') { corpo.interesse = interesse; corpo.feedback_cliente = escolhido || '' }
    if (acao === 'cancelada') corpo.motivo_cancelamento = escolhido || ''
    try {
      const r = await fetch(`/api/visitas/${v.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return }
      setAcao(null)
      router.refresh()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <article className="flex flex-col gap-2 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold text-[var(--bid-text)]">{formatarQuando(v.agendada_para)}</p>
          <p className="text-[13px] text-[var(--bid-muted)]">{v.duracao_min} min</p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${CORES[v.status] || ''}`}>
          {ROTULO_STATUS[v.status as StatusVisita] || v.status}
        </span>
      </div>
      <p className="text-[14px] text-[var(--bid-text)]">{nomeImovel(v)}</p>
      {v.solicitacao?.cliente_nome && <p className="text-[13px] text-[var(--bid-muted)]">Cliente: {v.solicitacao.cliente_nome}</p>}
      {v.local_encontro && <p className="text-[13px] text-[var(--bid-muted)]">Encontro: {v.local_encontro}</p>}
      {daParceria && <p className="text-[12px] font-medium text-purple-700">Visita do corretor parceiro</p>}
      {v.status === 'realizada' && (
        <p className="text-[13px] text-[var(--bid-text)]">
          {v.interesse ? `Interesse ${v.interesse}/5` : 'Interesse não informado'}
          {v.feedback_cliente ? ` — ${v.feedback_cliente}` : ''}
        </p>
      )}
      {v.status === 'cancelada' && v.motivo_cancelamento && (
        <p className="text-[13px] text-[var(--bid-muted)]">Motivo: {v.motivo_cancelamento}</p>
      )}

      {podeAlterar && !acao && (
        <div className="mt-1 flex flex-wrap gap-2">
          <BotaoAcao onClick={() => { setAcao('realizada'); setEscolha(null); setTexto('') }}>Realizada</BotaoAcao>
          <BotaoAcao onClick={() => setAcao('nao_compareceu')}>Não compareceu</BotaoAcao>
          <BotaoAcao onClick={() => { setAcao('cancelada'); setEscolha(null); setTexto('') }}>Cancelar</BotaoAcao>
        </div>
      )}

      {acao && (
        <div className="mt-1 flex flex-col gap-2 border-t border-[var(--bid-border)] pt-2">
          {acao === 'realizada' && (
            <>
              <p className="text-[12px] font-medium text-[var(--bid-muted)]">Interesse do cliente</p>
              <div className="flex gap-1" role="radiogroup" aria-label="Interesse de 1 a 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={interesse === n}
                    onClick={() => setInteresse(n)}
                    className={`h-9 w-9 rounded-md border text-[13px] font-semibold ${interesse === n ? 'border-[var(--bid-primary)] bg-[var(--bid-primary)] text-white' : 'border-[var(--bid-border)] text-[var(--bid-text)]'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </>
          )}
          {acao !== 'nao_compareceu' && (
            <>
              <p className="text-[12px] font-medium text-[var(--bid-muted)]">{acao === 'cancelada' ? 'Motivo do cancelamento' : 'O que o cliente achou? (opcional)'}</p>
              <Escolhas
                rotulo={acao === 'cancelada' ? 'Motivo do cancelamento' : 'O que o cliente achou'}
                opcoes={[...lista, OUTRO]}
                marcadas={escolha ? [escolha] : []}
                onChange={(m) => setEscolha(m[0] || null)}
              />
              <DetalheOpcional valor={texto} onChange={setTexto} />
            </>
          )}
          {acao === 'nao_compareceu' && <p className="text-[13px] text-[var(--bid-text)]">Confirmar que o cliente não compareceu?</p>}
          {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setAcao(null); setErro(null) }} className="min-h-[36px] px-3 text-[13px] text-[var(--bid-muted)]">Voltar</button>
            <button
              type="button"
              onClick={enviar}
              disabled={salvando || (acao === 'cancelada' && !escolhido)}
              className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-semibold text-white disabled:opacity-50"
            >
              {salvando ? 'Salvando…' : 'Confirmar'}
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

function BotaoAcao({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px] font-medium text-[var(--bid-text)] hover:border-[var(--bid-primary)] hover:text-[var(--bid-primary)]"
    >
      {children}
    </button>
  )
}
