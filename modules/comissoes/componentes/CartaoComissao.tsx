'use client'

import { useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { useEscolherData } from '@/components/ui/EscolherData'
import {
  PERCENTUAIS_PADRAO, ROTULO_ACAO, ROTULO_MODELO, ROTULO_ORIGEM, ROTULO_PAPEL, ROTULO_STATUS,
  acoesPermitidas, brl, lerPercentual, lerValor, textoPendencia, type Acao, type Modelo, type Papel,
} from '../regras/comissoes'
import type { ComissaoTela } from '../servicos/comissoes-servidor'

const TOM: Record<string, string> = {
  prevista: 'bg-amber-50 text-amber-800 border-amber-200',
  conferida: 'bg-blue-50 text-blue-800 border-blue-200',
  paga: 'bg-green-50 text-green-800 border-green-200',
  cancelada: 'bg-zinc-100 text-zinc-600 border-zinc-200',
}

const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('pt-BR')}%`)

/**
 * Uma comissao: valores, partes e o que a pessoa pode fazer. Usado no painel do
 * negocio e no ERP -> Comissoes. Valor e percentual sao escolhidos em botoes
 * ("valor do anuncio", 5/6/8/10%); digitar so quando o corretor escolhe "Digitar".
 */
export default function CartaoComissao({ c, gestao, financeiro = false, usuarioId, onAlterado, mostrarTitulo = false }: {
  c: ComissaoTela
  gestao: boolean
  /** dono ou financeiro: paga e desfaz o pagamento (mexe no caixa) */
  financeiro?: boolean
  usuarioId: string
  onAlterado: () => void
  mostrarTitulo?: boolean
}) {
  const podeInformar = c.status === 'prevista' && (gestao || c.vendedorId === usuarioId)
  const [editando, setEditando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState<Acao | null>(null)

  const pendente = textoPendencia(c.pendencia)
  const abrirEdicao = podeInformar && (editando || !!c.pendencia)
  const acoes = acoesPermitidas(c.status, c.pendencia, gestao, financeiro)
  const dataPagamento = useEscolherData()
  const corretoresNaSaida = c.partes.filter((p) => p.corretorId && (p.valor ?? 0) > 0)

  async function enviar(corpo: Record<string, unknown>) {
    setErro(null)
    setSalvando(true)
    try {
      const r = await fetch(`/api/comissoes/${c.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return false }
      setEditando(false)
      setConfirmar(null)
      onAlterado()
      return true
    } catch {
      setErro('Sem conexão. Tente de novo.')
      return false
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {mostrarTitulo && <p className="truncate text-[14px] font-semibold text-[var(--bid-text)]">{c.titulo}</p>}
          <p className="text-[12px] text-[var(--bid-muted)]">
            {c.lado ? `Parceria · seu lado ${pct(c.percentualLado)}` : 'Negócio próprio'} · {mostrarTitulo ? `${c.vendedor} · ` : ''}
            {ROTULO_MODELO[c.modelo as Modelo] || c.modelo}
          </p>
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${TOM[c.status]}`}>{ROTULO_STATUS[c.status]}</span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-4">
        <div><dt className="text-[var(--bid-muted)]">Valor do negócio</dt><dd className="font-medium tabular-nums">{brl(c.valorNegocio)}</dd>
          {c.valorOrigem && <dd className="text-[11px] text-[var(--bid-muted)]">{ROTULO_ORIGEM[c.valorOrigem]}</dd>}</div>
        <div><dt className="text-[var(--bid-muted)]">Honorários</dt><dd className="font-medium tabular-nums">{pct(c.percentual)} · {brl(c.valorHonorarios)}</dd></div>
        {c.lado && <div><dt className="text-[var(--bid-muted)]">Outro lado</dt><dd className="tabular-nums">{brl(c.valorOutroLado)}</dd></div>}
        <div><dt className="text-[var(--bid-muted)]">{c.lado ? 'Seu lado' : 'Comissão'}</dt><dd className="font-semibold tabular-nums text-[var(--bid-primary)]">{brl(c.valorLado)}</dd></div>
      </dl>

      {c.valorLado !== null && c.partes.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-[var(--bid-border)] pt-2 text-[13px]">
          {c.partes.map((p) => (
            <li key={p.papel} className="flex justify-between gap-2">
              <span>{ROTULO_PAPEL[p.papel as Papel] || p.papel}{p.corretorId ? ` · ${p.nome}` : ''} <span className="text-[var(--bid-muted)]">({pct(p.percentual)})</span></span>
              <span className="font-medium tabular-nums">{brl(p.valor)}</span>
            </li>
          ))}
        </ul>
      )}

      {pendente && <p className="rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{pendente}{podeInformar ? '.' : ': o corretor que fechou informa.'}</p>}

      {abrirEdicao && (
        <InformarComissao c={c} salvando={salvando} onSalvar={(corpo) => enviar({ acao: 'informar', ...corpo })}
          onCancelar={c.pendencia ? undefined : () => setEditando(false)} />
      )}

      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}

      {confirmar ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--bid-border)] p-2 text-[13px]">
          {confirmar === 'pagar' ? (
            <div className="flex w-full flex-col gap-2">
              <span>Quando foi pago? Entra {brl(c.valorLado)} no caixa{corretoresNaSaida.length > 0
                ? ` e sai a parte de ${corretoresNaSaida.map((p) => `${p.nome} (${brl(p.valor)})`).join(', ')}` : ''}.</span>
              {dataPagamento.campo}
            </div>
          ) : (
            <span>{confirmar === 'cancelar' ? 'Cancelar esta comissão? Não dá para desfazer.'
              : confirmar === 'desfazer' ? 'Desfazer o pagamento? Os lançamentos do caixa são estornados e a comissão volta para Conferida.'
                : `${ROTULO_ACAO[confirmar]}: ${brl(c.valorLado)}?`}</span>
          )}
          <button type="button" disabled={salvando} onClick={() => enviar(confirmar === 'pagar' ? { acao: 'pagar', data: dataPagamento.data } : { acao: confirmar })}
            className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 font-medium text-white disabled:opacity-60">
            {salvando ? 'Salvando…' : 'Confirmar'}
          </button>
          <button type="button" onClick={() => setConfirmar(null)} className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3">Voltar</button>
        </div>
      ) : (
        (acoes.length > 0 || (podeInformar && !abrirEdicao)) && (
          <div className="flex flex-wrap gap-2">
            {podeInformar && !abrirEdicao && (
              <button type="button" onClick={() => setEditando(true)} className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px]">
                Corrigir valor ou percentual
              </button>
            )}
            {acoes.map((a) => (
              <button key={a} type="button" onClick={() => setConfirmar(a)}
                className={a === 'cancelar' || a === 'desfazer'
                  ? 'min-h-[36px] rounded-md border border-red-300 px-3 text-[13px] text-red-700'
                  : a === 'reabrir'
                    ? 'min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px]'
                    : 'min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-medium text-white'}>
                {ROTULO_ACAO[a]}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  )
}

/** Valor e percentual em botoes; campo so em "Digitar valor" / "Outro". */
function InformarComissao({ c, salvando, onSalvar, onCancelar }: {
  c: ComissaoTela
  salvando: boolean
  onSalvar: (corpo: Record<string, unknown>) => void
  onCancelar?: () => void
}) {
  const ANUNCIO = c.valorAnuncio ? `Valor do anúncio (${brl(c.valorAnuncio)})` : null
  const DIGITAR = 'Digitar valor'
  const MANTER = c.valorNegocio ? `Manter ${brl(c.valorNegocio)}` : null
  const opcoesValor = [MANTER, ANUNCIO, DIGITAR].filter(Boolean) as string[]
  const [valorOp, setValorOp] = useState<string>(MANTER || ANUNCIO || DIGITAR)
  const [valorTxt, setValorTxt] = useState('')

  const OUTRO = 'Outro'
  const rotPct = (n: number) => `${n.toLocaleString('pt-BR')}%`
  const opcoesPct = [...new Set([...(c.percentual ? [c.percentual] : []), ...PERCENTUAIS_PADRAO])].map(rotPct).concat(OUTRO)
  const [pctOp, setPctOp] = useState<string>(c.percentual ? rotPct(c.percentual) : '')
  const [pctTxt, setPctTxt] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  function salvar() {
    setErro(null)
    const corpo: Record<string, unknown> = {}
    if (valorOp === ANUNCIO) corpo.origem = 'anuncio'
    else if (valorOp === DIGITAR) {
      const v = lerValor(valorTxt)
      if (v === null) { setErro('Digite o valor do negócio (ex.: 350.000).'); return }
      corpo.origem = 'manual'
      corpo.valor = v
    }
    if (!pctOp) { setErro('Escolha o percentual de honorários.'); return }
    const p = pctOp === OUTRO ? lerPercentual(pctTxt) : lerPercentual(pctOp)
    if (p === null) { setErro('Digite um percentual entre 0 e 100.'); return }
    if (p !== c.percentual) corpo.percentual = p
    if (!corpo.origem && corpo.percentual === undefined) { onCancelar?.(); return }
    onSalvar(corpo)
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-dashed border-[var(--bid-border)] p-3">
      <div className="flex flex-col gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">Valor do negócio</span>
        <Escolhas rotulo="Valor do negócio" opcoes={opcoesValor} marcadas={[valorOp]} onChange={(m) => setValorOp(m[0] || valorOp)} />
        {valorOp === DIGITAR && (
          <input inputMode="decimal" autoFocus value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="Ex.: 350.000"
            aria-label="Valor do negócio" className="h-[40px] max-w-[220px] rounded-md border border-[var(--bid-border)] px-3 text-[14px]" />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">Honorários</span>
        <Escolhas rotulo="Percentual de honorários" opcoes={opcoesPct} marcadas={pctOp ? [pctOp] : []} onChange={(m) => setPctOp(m[0] || pctOp)} />
        {pctOp === OUTRO && (
          <input inputMode="decimal" value={pctTxt} onChange={(e) => setPctTxt(e.target.value)} placeholder="Ex.: 7,5"
            aria-label="Percentual de honorários" className="h-[40px] max-w-[120px] rounded-md border border-[var(--bid-border)] px-3 text-[14px]" />
        )}
      </div>
      {c.lado && <p className="text-[12px] text-[var(--bid-muted)]">Vale para os dois lados da parceria: o negócio é um só.</p>}
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={salvando} onClick={salvar}
          className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-medium text-white disabled:opacity-60">
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
        {onCancelar && <button type="button" onClick={onCancelar} className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px]">Voltar</button>}
      </div>
    </div>
  )
}
