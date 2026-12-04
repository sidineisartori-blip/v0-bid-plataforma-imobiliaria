'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatarMes, fmtBRLFull } from '@/lib/vencimento'
import NavegadorMes, { ListaCarregando } from './NavegadorMes'
import { StatCard } from '@/components/cockpit/StatCard'
import { StatusBadge } from '@/components/cockpit/StatusBadge'
import { Escolhas, DetalheOpcional } from '@/components/ui/Escolhas'
import { useEscolherData } from '@/components/ui/EscolherData'
import { lerValor } from '@/modules/comissoes/regras/comissoes'
import { CATEGORIAS_MANUAIS, rotuloCategoria, type TipoLancamento } from '@/modules/financeiro/regras/razao'
import { FORMAS_RECEBIMENTO, rotuloForma, type FormaRecebimento } from '@/modules/financeiro/regras/cobrancas'
import {
  OPCOES_VENCIMENTO, dataDoVencimento, estaAtrasado, listaDeContas, origemDoPrevisto, resumoContas,
  type ContaPrevista, type ItemConta, type OpcaoVencimento, type ParcelaVendaTela,
} from '@/modules/financeiro/regras/contas'

interface Dados { mes: string; hoje: string; previstos: ContaPrevista[]; parcelas: ParcelaVendaTela[]; podeLancar: boolean }

const dataBR = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace(/\.$/, '')
const botao = 'min-h-[40px] rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
const pequeno = 'min-h-[36px] rounded-md px-3 text-[13px] font-medium disabled:opacity-50'
const caixaCls = 'rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4'
const campo = 'min-h-[40px] rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] px-3 text-[15px] text-[var(--bid-text)]'

async function postar(url: string, corpo: unknown): Promise<string | null> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    return r.ok ? null : (j.error || 'Não foi possível salvar.')
  } catch {
    return 'Sem conexão. Tente de novo.'
  }
}

/**
 * ERP -> A pagar e receber (Fase 4, Etapa 4): o que vence no mes (e o que ja atrasou).
 * Conta manual: "Pago"/"Recebido" com data em botoes, "Cancelar" e, na serie "Todo mes",
 * "Cancelar este e os próximos". Cobranca e repasse aparecem para conferencia e se
 * resolvem na aba de origem. Parcelas de venda: "Recebido" lanca a entrada no caixa.
 */
export default function ERPContas({ mesInicial }: { mesInicial: string }) {
  const [mes, setMes] = useState(mesInicial)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [semAcesso, setSemAcesso] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [nova, setNova] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/financeiro/a-pagar-receber?mes=${mes}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setSemAcesso(!!j.semAcesso); setErro(j.error || 'Não foi possível carregar as contas.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [mes])

  useEffect(() => { carregar() }, [carregar])

  const atual = dados && dados.mes === mes ? dados : null
  const hoje = atual?.hoje || new Date().toISOString().slice(0, 10)
  const itens = useMemo(() => (atual ? listaDeContas(atual.previstos, atual.parcelas) : []), [atual])
  const k = useMemo(() => resumoContas(atual?.previstos || [], atual?.parcelas || [], hoje), [atual, hoje])
  const podeLancar = !!atual?.podeLancar

  async function feito(msg: string) {
    setAviso(msg)
    setNova(false)
    await carregar()
  }

  if (semAcesso) {
    return <div className="mt-5 rounded-lg border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">{erro}</div>
  }

  return (
    <div className="mt-5">
      <NavegadorMes mes={mes} onChange={(m) => { setAviso(null); setMes(m) }} />

      <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <StatCard rotulo="A receber" valor={fmtBRLFull(k.aReceber)} tom="positivo" />
        <StatCard rotulo="A pagar" valor={fmtBRLFull(k.aPagar)} />
        <StatCard rotulo="Atrasados" valor={fmtBRLFull(k.atrasados)} apoio={k.qtdAtrasados === 1 ? '1 conta' : `${k.qtdAtrasados} contas`}
          tom={k.qtdAtrasados > 0 ? 'critico' : 'neutro'} />
      </div>

      {aviso && (
        <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[var(--color-green)]/30 bg-[var(--color-green)]/10 px-4 py-3 text-[14px] text-[var(--bid-text)]">
          <span>{aviso}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="text-[var(--bid-text-2)]">×</button>
        </div>
      )}

      {podeLancar && !erro && (
        <div className="mb-4">
          {nova
            ? <NovaConta hoje={hoje} onFechar={() => setNova(false)} onFeito={feito} />
            : <button type="button" className={secundario} onClick={() => setNova(true)}>+ Conta a pagar ou receber</button>}
        </div>
      )}

      {erro ? (
        <div className="rounded-lg border border-border bg-card px-5 py-10 text-center">
          <p className="mb-3 text-sm text-destructive">{erro}</p>
          <button type="button" className={secundario} onClick={carregar}>Tentar de novo</button>
        </div>
      ) : carregando && !atual ? (
        <ListaCarregando />
      ) : itens.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
          <p className="text-sm text-muted-foreground">Nada a pagar ou receber em <span className="capitalize">{formatarMes(mes)}</span>.</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Contas fixas (aluguel da sala, internet) entram aqui com &quot;Todo mês&quot;.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {itens.map((it, i) => (
            <LinhaConta key={it.tipo + (it.tipo === 'previsto' ? it.previsto.id : it.parcela.id)} item={it} hoje={hoje}
              ultima={i === itens.length - 1} podeLancar={podeLancar} onFeito={feito} />
          ))}
        </div>
      )}
    </div>
  )
}

function LinhaConta({ item, hoje, ultima, podeLancar, onFeito }: {
  item: ItemConta; hoje: string; ultima: boolean; podeLancar: boolean; onFeito: (m: string) => void
}) {
  const [painel, setPainel] = useState<'baixar' | 'cancelar' | null>(null)
  const atrasado = estaAtrasado(item.vencimento, hoje)
  const p = item.tipo === 'previsto' ? item.previsto : null
  const v = item.tipo === 'parcela' ? item.parcela : null
  const entrada = v ? true : p?.tipo === 'entrada'
  const origem = p ? origemDoPrevisto(p.origem) : null
  const titulo = p ? p.descricao || rotuloCategoria(p.categoria) : `${v!.rotulo} · ${v!.cliente}`
  const sub = p ? (origem ? origem.rotulo : rotuloCategoria(p.categoria)) : 'Parcela de venda'
  const valor = p ? p.valor : v!.valor

  return (
    <div className={`px-4 py-3 ${ultima ? '' : 'border-b border-border'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-[var(--bid-text)]">{titulo}</p>
          <p className="text-[12px] text-[var(--bid-muted)]">
            {sub} · vence {dataBR(item.vencimento)}{p?.grupoId ? ' · todo mês' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {atrasado && <StatusBadge label="Atrasado" tom="critico" />}
          <span className={`text-[15px] font-semibold tabular-nums ${entrada ? 'text-[var(--color-green)]' : 'text-[var(--bid-text)]'}`}>
            {entrada ? '+' : '−'} {fmtBRLFull(valor)}
          </span>
        </div>
      </div>

      {origem ? (
        <p className="mt-1 text-[12px] text-[var(--bid-muted)]">Resolva na aba {origem.aba}.</p>
      ) : podeLancar && !painel ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={`${pequeno} bg-[var(--bid-primary)] text-white`} onClick={() => setPainel('baixar')}>
            {entrada ? 'Recebido' : 'Pago'}
          </button>
          {p && (
            <button type="button" className={`${pequeno} border border-[var(--bid-border)]`} onClick={() => setPainel('cancelar')}>Cancelar</button>
          )}
        </div>
      ) : null}

      {painel === 'baixar' && p && <PainelBaixar p={p} onFechar={() => setPainel(null)} onFeito={onFeito} />}
      {painel === 'baixar' && v && <PainelReceberParcela v={v} onFechar={() => setPainel(null)} onFeito={onFeito} />}
      {painel === 'cancelar' && p && <PainelCancelar p={p} onFechar={() => setPainel(null)} onFeito={onFeito} />}
    </div>
  )
}

function PainelBaixar({ p, onFechar, onFeito }: { p: ContaPrevista; onFechar: () => void; onFeito: (m: string) => void }) {
  const { data, campo: campoData } = useEscolherData()
  const [outroValor, setOutroValor] = useState(false)
  const [valorTxt, setValorTxt] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const entrada = p.tipo === 'entrada'

  async function confirmar() {
    const valor = outroValor ? lerValor(valorTxt) : null
    if (outroValor && valor === null) { setErro('Digite o valor.'); return }
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/lancamentos/${p.id}`, { acao: 'realizar', data, ...(valor ? { valor } : {}) })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`${p.descricao}: ${entrada ? 'recebido' : 'pago'} ${fmtBRLFull(valor ?? p.valor)}. Já está no Extrato.`)
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-3)] p-3">
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">{entrada ? 'Quando recebeu?' : 'Quando pagou?'}</p>
      {campoData}
      <Escolhas rotulo="Valor" opcoes={[`${fmtBRLFull(p.valor)}`, 'Outro valor']} marcadas={[outroValor ? 'Outro valor' : fmtBRLFull(p.valor)]}
        onChange={(m) => setOutroValor(m[0] === 'Outro valor')} />
      {outroValor && (
        <input inputMode="decimal" autoFocus value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="0,00" aria-label="Valor" className={`${campo} max-w-[200px]`} />
      )}
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Salvando…' : 'Confirmar'}</button>
        <button type="button" className={secundario} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelReceberParcela({ v, onFechar, onFeito }: { v: ParcelaVendaTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const { data, campo: campoData } = useEscolherData()
  const [forma, setForma] = useState<FormaRecebimento>('pix')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function confirmar() {
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/parcelas-venda/${v.id}`, { acao: 'receber', data, forma })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`${v.rotulo} de ${v.cliente} recebida: ${fmtBRLFull(v.valor)}. Já está no Extrato.`)
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-3)] p-3">
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Quando recebeu?</p>
      {campoData}
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Como recebeu?</p>
      <Escolhas rotulo="Forma de recebimento" opcoes={FORMAS_RECEBIMENTO.map((f) => f.rotulo)} marcadas={[rotuloForma(forma)]}
        onChange={(m) => setForma(FORMAS_RECEBIMENTO.find((f) => f.rotulo === m[0])?.valor || 'pix')} />
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Salvando…' : `Confirmar ${fmtBRLFull(v.valor)}`}</button>
        <button type="button" className={secundario} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelCancelar({ p, onFechar, onFeito }: { p: ContaPrevista; onFechar: () => void; onFeito: (m: string) => void }) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function cancelar(proximos: boolean) {
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/lancamentos/${p.id}`, { acao: proximos ? 'cancelar_proximos' : 'cancelar' })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(proximos ? `${p.descricao}: cancelada a partir de ${dataBR(p.vencimento)}.` : `${p.descricao} de ${dataBR(p.vencimento)} cancelada.`)
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-3)] p-3">
      <p className="text-[14px] text-[var(--bid-text)]">Cancelar esta conta? Ela sai da lista e não entra no caixa.</p>
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${botao} border border-red-300 text-red-700`} disabled={salvando} onClick={() => cancelar(false)}>
          {p.grupoId ? 'Só esta' : 'Cancelar conta'}
        </button>
        {p.grupoId && (
          <button type="button" className={`${botao} border border-red-300 text-red-700`} disabled={salvando} onClick={() => cancelar(true)}>
            Esta e as próximas
          </button>
        )}
        <button type="button" className={secundario} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function NovaConta({ hoje, onFechar, onFeito }: { hoje: string; onFechar: () => void; onFeito: (m: string) => void }) {
  const [tipo, setTipo] = useState<TipoLancamento>('saida')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [valorTxt, setValorTxt] = useState('')
  const [venc, setVenc] = useState<OpcaoVencimento>('Dia 10')
  const [escolhida, setEscolhida] = useState(hoje)
  const [mensal, setMensal] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const categorias = CATEGORIAS_MANUAIS[tipo].map((c) => ({ valor: c, rotulo: rotuloCategoria(c) }))
  const data = dataDoVencimento(venc, hoje, escolhida)

  async function salvar() {
    const valor = lerValor(valorTxt)
    if (!categoria) { setErro('Escolha a categoria.'); return }
    if (valor === null) { setErro('Digite o valor.'); return }
    setSalvando(true)
    setErro(null)
    const nome = descricao.trim() || rotuloCategoria(categoria)
    const e = await postar('/api/financeiro/lancamentos', {
      tipo, categoria, valor, data, descricao: nome, realizado: false, recorrencia: mensal ? 'mensal' : 'unica',
    })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(mensal
      ? `${nome}: ${fmtBRLFull(valor)} todo mês a partir de ${dataBR(data)} (12 meses).`
      : `${nome}: ${fmtBRLFull(valor)} para ${dataBR(data)}.`)
  }

  return (
    <div className={`${caixaCls} flex flex-col gap-3`}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Nova conta a pagar ou receber</p>
      <Escolhas rotulo="Tipo" opcoes={['A pagar', 'A receber']} marcadas={[tipo === 'saida' ? 'A pagar' : 'A receber']}
        onChange={(m) => { setTipo(m[0] === 'A receber' ? 'entrada' : 'saida'); setCategoria(null) }} />
      <Escolhas rotulo="Categoria" opcoes={categorias.map((c) => c.rotulo)} marcadas={categoria ? [rotuloCategoria(categoria)] : []}
        onChange={(m) => setCategoria(categorias.find((c) => c.rotulo === m[0])?.valor || null)} />
      <label className="flex max-w-[240px] flex-col gap-1 text-[13px] text-[var(--bid-muted)]">
        Valor (R$)
        <input inputMode="decimal" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="0,00" className={campo} />
      </label>
      <p className="text-[13px] text-[var(--bid-muted)]">Vencimento</p>
      <div className="flex flex-wrap items-center gap-2">
        <Escolhas rotulo="Vencimento" opcoes={OPCOES_VENCIMENTO} marcadas={[venc]} onChange={(m) => setVenc((m[0] as OpcaoVencimento) || venc)} />
        {venc === 'Escolher'
          ? <input type="date" value={escolhida} onChange={(e) => setEscolhida(e.target.value)} aria-label="Data de vencimento" className={`${campo} max-w-[200px]`} />
          : <span className="text-[13px] text-[var(--bid-muted)]">{dataBR(data)}</span>}
      </div>
      <Escolhas rotulo="Repetir" opcoes={['Só esta vez', 'Todo mês']} marcadas={[mensal ? 'Todo mês' : 'Só esta vez']}
        onChange={(m) => setMensal(m[0] === 'Todo mês')} />
      <DetalheOpcional valor={descricao} onChange={setDescricao} rotulo="Adicionar descrição (opcional)" max={200} />
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className={secundario} onClick={onFechar}>Cancelar</button>
      </div>
    </div>
  )
}
