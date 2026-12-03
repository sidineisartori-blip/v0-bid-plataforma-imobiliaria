'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  FORMAS_PAGAMENTO, ROTULO_AUTOR, ROTULO_STATUS_PROPOSTA, formatarValor, hojeSP, ladoDaContraproposta, montarCadeias,
  type AutorProposta, type FormaPagamento, type StatusProposta,
} from '@/modules/crm/regras/propostas'
import {
  CONDICOES_PROPOSTA, MOTIVOS_RECUSA_PROPOSTA, MOTIVOS_RETIRADA_PROPOSTA, OUTRO, juntarEscolhas, motivoEscolhido,
} from '@/modules/crm/regras/opcoes'
import { DetalheOpcional, Escolhas } from '@/components/ui/Escolhas'

interface Proposta {
  id: string
  status: StatusProposta
  autor: AutorProposta
  valor: number
  forma_pagamento: FormaPagamento | null
  condicoes: string | null
  validade: string | null
  motivo_resposta: string | null
  created_at: string
  proposta_anterior_id: string | null
  imovel: { id: string; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
}

interface OpcaoImovel { id: string; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null }

interface Props {
  solicitacaoId?: string
  negociacaoId?: string
  /** Card de parceria: cada corretor tem o seu card; a cadeia e achada pela parceria */
  parceriaId?: string
  imovelFixo?: { id: string; titulo?: string | null } | null
  /** Chamado quando uma proposta e aceita (a tela sugere mover para Fechamento) */
  onAceita?: () => void
}

const campo = 'w-full rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 py-2 text-[14px] text-[var(--bid-text)] outline-none focus:border-[var(--bid-primary)]'
const rotulo = 'mb-1 block text-[12px] font-medium text-[var(--bid-muted)]'
const botao = 'min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px] font-medium text-[var(--bid-text)] hover:border-[var(--bid-primary)] hover:text-[var(--bid-primary)]'
const botaoPrincipal = 'min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-semibold text-white disabled:opacity-50'

const CORES: Record<StatusProposta, string> = {
  enviada: 'bg-blue-50 text-blue-800',
  contraproposta: 'bg-slate-100 text-slate-700',
  aceita: 'bg-green-50 text-green-800',
  recusada: 'bg-red-50 text-red-800',
  expirada: 'bg-amber-50 text-amber-800',
  retirada: 'bg-slate-100 text-slate-700',
}

function nomeImovel(i: OpcaoImovel | null | undefined) {
  return i?.titulo || [i?.tipo_imovel, i?.bairro || i?.cidade].filter(Boolean).join(' · ') || 'Imóvel'
}

/** "500.000,50" ou "500000" -> 500000.5 */
function lerValor(txt: string): number | null {
  const limpo = txt.replace(/[^\d,.]/g, '')
  if (!limpo) return null
  const n = Number(limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo.replace(/\.(?=\d{3}(\D|$))/g, ''))
  return Number.isFinite(n) ? n : null
}

export default function PropostasNegocio({ solicitacaoId, negociacaoId, parceriaId, imovelFixo, onAceita }: Props) {
  const [lista, setLista] = useState<Proposta[] | null>(null)
  const [erroCarga, setErroCarga] = useState(false)
  const [formAberto, setFormAberto] = useState<null | { anterior?: Proposta }>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const carregar = useCallback(() => {
    const q = new URLSearchParams()
    if (solicitacaoId) q.set('solicitacao_id', solicitacaoId)
    if (negociacaoId) q.set('negociacao_id', negociacaoId)
    if (parceriaId) q.set('parceria_id', parceriaId)
    return fetch(`/api/propostas?${q}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((l: Proposta[]) => { setLista(l); setErroCarga(false) })
      .catch(() => setErroCarga(true))
  }, [solicitacaoId, negociacaoId, parceriaId])

  // Busca na API ao abrir o card (sincroniza com sistema externo)
  useEffect(() => {
    let vivo = true
    const q = new URLSearchParams()
    if (solicitacaoId) q.set('solicitacao_id', solicitacaoId)
    if (negociacaoId) q.set('negociacao_id', negociacaoId)
    if (parceriaId) q.set('parceria_id', parceriaId)
    fetch(`/api/propostas?${q}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((l: Proposta[]) => { if (vivo) { setLista(l); setErroCarga(false) } })
      .catch(() => { if (vivo) setErroCarga(true) })
    return () => { vivo = false }
  }, [solicitacaoId, negociacaoId, parceriaId])

  const cadeias = montarCadeias(lista || [])

  return (
    <section className="flex flex-col gap-3" aria-label="Propostas">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-[var(--bid-text)]">Propostas</p>
        {!formAberto && (
          <button type="button" className={botao} onClick={() => { setFormAberto({}); setAviso(null) }}>Nova proposta</button>
        )}
      </div>

      {aviso && <p className="rounded-md bg-green-50 px-3 py-2 text-[13px] text-green-800" role="status">{aviso}</p>}
      {erroCarga && <p className="text-[13px] text-red-700" role="alert">Não foi possível carregar as propostas.</p>}

      {formAberto && (
        <FormProposta
          anterior={formAberto.anterior}
          solicitacaoId={solicitacaoId}
          negociacaoId={negociacaoId}
          imovelFixo={imovelFixo}
          onCancelar={() => setFormAberto(null)}
          onSalva={() => { setFormAberto(null); void carregar() }}
        />
      )}

      {lista && !cadeias.length && !formAberto && (
        <p className="text-[13px] text-[var(--bid-muted)]">Nenhuma proposta registrada.</p>
      )}

      {cadeias.map((cadeia) => (
        <div key={cadeia[0].id} className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] p-3">
          <p className="text-[12px] text-[var(--bid-muted)]">{nomeImovel(cadeia[0].imovel)}</p>
          {cadeia.map((p, i) => (
            <LinhaProposta
              key={p.id}
              p={p}
              contra={i > 0}
              onContraproposta={() => { setFormAberto({ anterior: p }); setAviso(null) }}
              onRespondida={(status) => {
                if (status === 'aceita') {
                  setAviso(negociacaoId ? 'Proposta aceita. Quando concluir, mova a negociação para Fechamento.' : 'Proposta aceita.')
                  onAceita?.()
                }
                void carregar()
              }}
            />
          ))}
        </div>
      ))}
    </section>
  )
}

function LinhaProposta({ p, contra, onContraproposta, onRespondida }: {
  p: Proposta
  contra: boolean
  onContraproposta: () => void
  onRespondida: (status: string) => void
}) {
  const [acao, setAcao] = useState<null | 'aceita' | 'recusada' | 'retirada'>(null)
  const [motivo, setMotivo] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState('')
  const [salvando, setSalvando] = useState(false)
  const lista = acao === 'recusada' ? MOTIVOS_RECUSA_PROPOSTA : MOTIVOS_RETIRADA_PROPOSTA
  const motivoTexto = motivoEscolhido(lista, motivo, detalhe)
  const [erro, setErro] = useState<string | null>(null)

  async function responder() {
    if (!acao) return
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch(`/api/propostas/${p.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: acao, motivo_resposta: acao === 'aceita' ? '' : motivoTexto || '' }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível responder.'); return }
      setAcao(null)
      onRespondida(acao)
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className={`flex flex-col gap-1 ${contra ? 'border-l-2 border-[var(--bid-border)] pl-3' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[var(--bid-muted)]">{contra ? 'Contraproposta' : 'Proposta'} · {ROTULO_AUTOR[p.autor]}</span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CORES[p.status]}`}>{ROTULO_STATUS_PROPOSTA[p.status]}</span>
      </div>
      <p className="text-[15px] font-semibold text-[var(--bid-text)]">{formatarValor(Number(p.valor))}</p>
      <p className="text-[12px] text-[var(--bid-muted)]">
        {[p.forma_pagamento ? FORMAS_PAGAMENTO[p.forma_pagamento] : null,
          p.validade ? `válida até ${p.validade.split('-').reverse().join('/')}` : null,
          new Date(p.created_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })].filter(Boolean).join(' · ')}
      </p>
      {p.condicoes && <p className="text-[13px] text-[var(--bid-text)]">{p.condicoes}</p>}
      {p.motivo_resposta && <p className="text-[12px] text-[var(--bid-muted)]">Motivo: {p.motivo_resposta}</p>}

      {p.status === 'enviada' && !acao && (
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" className={botao} onClick={() => setAcao('aceita')}>Aceitar</button>
          <button type="button" className={botao} onClick={() => { setAcao('recusada'); setMotivo(null); setDetalhe('') }}>Recusar</button>
          <button type="button" className={botao} onClick={onContraproposta}>Contraproposta</button>
          <button type="button" className={botao} onClick={() => { setAcao('retirada'); setMotivo(null); setDetalhe('') }}>Retirar</button>
        </div>
      )}

      {acao && (
        <div className="mt-1 flex flex-col gap-2">
          {acao === 'aceita'
            ? <p className="text-[13px] text-[var(--bid-text)]">Confirmar que a proposta de {formatarValor(Number(p.valor))} foi aceita?</p>
            : (
              <>
                <p className="text-[12px] font-medium text-[var(--bid-muted)]">{acao === 'recusada' ? 'Motivo da recusa' : 'Motivo da retirada (opcional)'}</p>
                <Escolhas
                  rotulo={acao === 'recusada' ? 'Motivo da recusa' : 'Motivo da retirada'}
                  opcoes={[...lista, OUTRO]}
                  marcadas={motivo ? [motivo] : []}
                  onChange={(m) => setMotivo(m[0] || null)}
                />
                <DetalheOpcional valor={detalhe} onChange={setDetalhe} />
              </>
            )}
          {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="min-h-[36px] px-3 text-[13px] text-[var(--bid-muted)]" onClick={() => { setAcao(null); setErro(null) }}>Voltar</button>
            <button type="button" className={botaoPrincipal} disabled={salvando || (acao === 'recusada' && !motivoTexto)} onClick={responder}>
              {salvando ? 'Salvando…' : 'Confirmar'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function FormProposta({ anterior, solicitacaoId, negociacaoId, imovelFixo, onCancelar, onSalva }: {
  anterior?: Proposta
  solicitacaoId?: string
  negociacaoId?: string
  imovelFixo?: { id: string; titulo?: string | null } | null
  onCancelar: () => void
  onSalva: () => void
}) {
  const [opcoes, setOpcoes] = useState<OpcaoImovel[] | null>(null)
  const [imovelId, setImovelId] = useState(imovelFixo?.id || '')
  const [autor, setAutor] = useState<AutorProposta>(anterior ? ladoDaContraproposta(anterior.autor) : 'cliente')
  const [valor, setValor] = useState('')
  const [forma, setForma] = useState<FormaPagamento | ''>(anterior?.forma_pagamento || '')
  const [validade, setValidade] = useState('')
  const [condicoes, setCondicoes] = useState<string[]>([])
  const [condicaoExtra, setCondicaoExtra] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const precisaEscolherImovel = !anterior && !imovelFixo
  useEffect(() => {
    if (!precisaEscolherImovel || opcoes) return
    const q = solicitacaoId ? `?solicitacao_id=${encodeURIComponent(solicitacaoId)}` : ''
    fetch(`/api/visitas/imoveis${q}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((l: OpcaoImovel[]) => { setOpcoes(l); if (l.length) setImovelId((atual) => atual || l[0].id) })
      .catch(() => setOpcoes([]))
  }, [precisaEscolherImovel, opcoes, solicitacaoId])

  async function salvar() {
    setErro(null)
    const v = lerValor(valor)
    if (!v || v <= 0) { setErro('Informe o valor.'); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/propostas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          valor: v,
          autor,
          forma_pagamento: forma || null,
          validade: validade || null,
          condicoes: juntarEscolhas(CONDICOES_PROPOSTA, condicoes, condicaoExtra, 2000),
          ...(anterior
            ? { proposta_anterior_id: anterior.id }
            : { imovel_id: imovelId, solicitacao_id: solicitacaoId, negociacao_id: negociacaoId }),
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível registrar.'); return }
      onSalva()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface-2,#F8FAFC)] p-3">
      <p className="text-[13px] font-semibold text-[var(--bid-text)]">
        {anterior ? `Contraproposta a ${formatarValor(Number(anterior.valor))}` : 'Nova proposta'}
      </p>

      {precisaEscolherImovel && (
        <div>
          <label className={rotulo} htmlFor="proposta-imovel">Imóvel</label>
          {opcoes === null ? <p className="text-[13px] text-[var(--bid-muted)]">Carregando imóveis…</p>
            : opcoes.length === 0 ? <p className="text-[13px] text-[var(--bid-muted)]">Nenhum imóvel disponível para este lead.</p>
            : (
              <select id="proposta-imovel" className={campo} value={imovelId} onChange={(e) => setImovelId(e.target.value)}>
                {opcoes.map((o) => <option key={o.id} value={o.id}>{nomeImovel(o)}</option>)}
              </select>
            )}
        </div>
      )}
      {imovelFixo && !anterior && <p className="text-[13px] text-[var(--bid-text)]">Imóvel: {imovelFixo.titulo || 'Imóvel do match'}</p>}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={rotulo} htmlFor="proposta-valor">Valor (R$)</label>
          <input id="proposta-valor" inputMode="decimal" className={campo} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="500.000,00" />
        </div>
        <div>
          <label className={rotulo} htmlFor="proposta-autor">Quem propõe</label>
          {anterior ? (
            <p id="proposta-autor" className="py-2 text-[14px] text-[var(--bid-text)]">{ROTULO_AUTOR[autor]}</p>
          ) : (
            <select id="proposta-autor" className={campo} value={autor} onChange={(e) => setAutor(e.target.value as AutorProposta)}>
              <option value="cliente">Cliente</option>
              <option value="proprietario">Proprietário</option>
            </select>
          )}
        </div>
        <div>
          <label className={rotulo} htmlFor="proposta-forma">Pagamento</label>
          <select id="proposta-forma" className={campo} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento | '')}>
            <option value="">Não informado</option>
            {Object.entries(FORMAS_PAGAMENTO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className={rotulo} htmlFor="proposta-validade">Válida até (opcional)</label>
          <input id="proposta-validade" type="date" min={hojeSP()} className={campo} value={validade} onChange={(e) => setValidade(e.target.value)} />
        </div>
      </div>
      <div>
        <p className={rotulo}>Condições (opcional)</p>
        <Escolhas rotulo="Condições da proposta" multipla opcoes={CONDICOES_PROPOSTA} marcadas={condicoes} onChange={setCondicoes} />
        <div className="mt-2 flex flex-col"><DetalheOpcional valor={condicaoExtra} onChange={setCondicaoExtra} rotulo="Outra condição (opcional)" /></div>
      </div>

      {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="min-h-[36px] px-3 text-[13px] text-[var(--bid-muted)]" onClick={onCancelar}>Cancelar</button>
        <button type="button" className={botaoPrincipal} onClick={salvar} disabled={salvando || (precisaEscolherImovel && !imovelId)}>
          {salvando ? 'Salvando…' : 'Registrar'}
        </button>
      </div>
    </div>
  )
}
