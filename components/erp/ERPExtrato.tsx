'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatarMes, fmtBRLFull } from '@/lib/vencimento'
import NavegadorMes, { ListaCarregando } from './NavegadorMes'
import { StatCard } from '@/components/cockpit/StatCard'
import { Escolhas, DetalheOpcional } from '@/components/ui/Escolhas'
import { lerValor } from '@/modules/comissoes/regras/comissoes'
import { acentuar } from '@/modules/core/equipe/regras/equipe'
import {
  CATEGORIAS_MANUAIS, MOTIVOS_ESTORNO, montarExtrato, podeEstornar, rotuloCategoria,
  type ContaSaldo, type LancamentoRazao, type LinhaExtrato, type TipoLancamento,
} from '@/modules/financeiro/regras/razao'

interface Dados {
  mes: string
  contas: ContaSaldo[]
  contasAntes: ContaSaldo[]
  lancamentos: LancamentoRazao[]
  podeLancar: boolean
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hojeIso = () => iso(new Date())
const ontemIso = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d) }
const formatData = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

const botao = 'min-h-[40px] rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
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
 * ERP -> Extrato (Fase 4, Etapa 1): le o livro-razao. Saldo por conta, mes em
 * botoes, entradas e saidas realizadas com saldo corrente, estornos marcados.
 * Dono e financeiro lancam ("+ Lançamento") e corrigem ("Estornar", motivo em botoes);
 * gestor so le. Tudo passa pelas funcoes do banco.
 */
export default function ERPExtrato({ mesInicial }: { mesInicial: string }) {
  const [mes, setMes] = useState(mesInicial)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [semAcesso, setSemAcesso] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [contaId, setContaId] = useState<string | null>(null)
  const [painel, setPainel] = useState<'lancar' | 'conta' | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/financeiro/extrato?mes=${mes}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setSemAcesso(!!j.semAcesso); setErro(j.error || 'Não foi possível carregar o extrato.'); return }
      setSemAcesso(false)
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [mes])

  useEffect(() => { carregar() }, [carregar])

  const extrato = useMemo(
    () => (dados && dados.mes === mes ? montarExtrato(mes, dados.contasAntes, dados.lancamentos, contaId) : null),
    [dados, mes, contaId],
  )

  if (semAcesso) {
    return (
      <div className="mt-5 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] px-5 py-10 text-center text-[14px] text-[var(--bid-muted)]">
        {erro}
      </div>
    )
  }

  const contas = dados?.contas || []
  const varias = contas.length > 1
  const nomeConta = (id: string | null) => contas.find((c) => c.id === id)?.nome || ''

  return (
    <div className="mt-5 flex flex-col gap-4">
      {dados && (
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          {contas.map((c) => (
            <div key={c.id} className={caixaCls}>
              <p className="text-[12px] text-[var(--bid-muted)]">{c.nome}{c.tipo === 'caixa' ? ' · caixa' : ''}</p>
              <p className={`text-[20px] font-bold tabular-nums ${c.saldo >= 0 ? 'text-green-700' : 'text-red-600'}`}>{fmtBRLFull(c.saldo)}</p>
              <p className="text-[11px] text-[var(--bid-muted)]">saldo hoje</p>
            </div>
          ))}
        </div>
      )}

      {dados?.podeLancar && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primario} onClick={() => setPainel(painel === 'lancar' ? null : 'lancar')}>+ Lançamento</button>
          <button type="button" className={secundario} onClick={() => setPainel(painel === 'conta' ? null : 'conta')}>+ Adicionar conta</button>
        </div>
      )}
      {dados && painel === 'lancar' && (
        <NovoLancamento contas={contas} onFechar={() => setPainel(null)} onSalvo={() => { setPainel(null); carregar() }} />
      )}
      {dados && painel === 'conta' && (
        <NovaConta onFechar={() => setPainel(null)} onSalvo={() => { setPainel(null); carregar() }} />
      )}

      {varias && (
        <Escolhas rotulo="Conta do extrato" opcoes={['Todas as contas', ...contas.map((c) => c.nome)]}
          marcadas={[contaId ? nomeConta(contaId) : 'Todas as contas']}
          onChange={(m) => setContaId(contas.find((c) => c.nome === m[0])?.id || null)} />
      )}

      <NavegadorMes mes={mes} onChange={setMes} />

      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      {carregando && !extrato && <ListaCarregando />}

      {extrato && (
        <>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
            {[
              { label: 'Saldo anterior', val: extrato.saldoAnterior, cor: '#64748B' },
              { label: 'Entradas', val: extrato.entradas, cor: '#15803D' },
              { label: 'Saídas', val: extrato.saidas, cor: '#DC2626' },
              { label: 'Saldo final', val: extrato.saldoFinal, cor: extrato.saldoFinal >= 0 ? '#15803D' : '#DC2626' },
            ].map((k) => (
              <StatCard key={k.label} rotulo={k.label} valor={<span style={{ color: k.cor }}>{fmtBRLFull(k.val)}</span>} />
            ))}
          </div>

          {extrato.linhas.length === 0 ? (
            <div className="rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] px-5 py-10 text-center text-[14px] text-[var(--bid-muted)]">
              Sem movimentações em {formatarMes(mes)}.
              {dados?.podeLancar && ' Use "+ Lançamento" para registrar uma entrada ou saída.'}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
              {extrato.linhas.map((l, i) => (
                <LinhaRazao key={l.id} l={l} novaData={i === 0 || extrato.linhas[i - 1].data !== l.data}
                  conta={varias && !contaId ? nomeConta(l.contaId) : ''} podeLancar={!!dados?.podeLancar} onAlterado={carregar} />
              ))}
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-[12px] font-semibold uppercase text-[var(--bid-primary)]">Saldo final</span>
                <span className={`text-[15px] font-bold tabular-nums ${extrato.saldoFinal >= 0 ? 'text-green-700' : 'text-red-600'}`}>{fmtBRLFull(extrato.saldoFinal)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function LinhaRazao({ l, novaData, conta, podeLancar, onAlterado }: {
  l: LinhaExtrato; novaData: boolean; conta: string; podeLancar: boolean; onAlterado: () => void
}) {
  const [estornando, setEstornando] = useState(false)
  const [motivo, setMotivo] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const entra = l.sinal > 0
  const podeCorrigir = podeLancar && !!l.lancamento && podeEstornar(l.lancamento)

  async function estornar() {
    const m = MOTIVOS_ESTORNO.find((x) => x.rotulo === motivo)
    if (!m) { setErro('Escolha o motivo.'); return }
    setSalvando(true)
    const e = await postar(`/api/financeiro/lancamentos/${l.id}`, { acao: 'estornar', motivo: m.valor })
    setSalvando(false)
    if (e) { setErro(e); return }
    setEstornando(false)
    onAlterado()
  }

  return (
    <div>
      {novaData && (
        <div className="border-b border-[var(--bid-border)] bg-[var(--bid-surface-3)] px-4 py-1.5 text-[11px] uppercase tracking-wide text-[var(--bid-muted)]">
          {formatData(l.data)}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--bid-border)] px-4 py-2.5">
        <span className={`w-5 text-[14px] font-bold ${entra ? 'text-green-700' : 'text-red-600'}`} aria-hidden>{entra ? '↙' : '↗'}</span>
        <div className="min-w-[160px] flex-1">
          <p className={`text-[13px] text-[var(--bid-text)] ${l.estornado ? 'line-through opacity-60' : ''}`}>{acentuar(l.descricao)}</p>
          <p className="text-[11px] text-[var(--bid-muted)]">
            {l.saldoInicial ? 'Saldo inicial' : rotuloCategoria(l.categoria)}
            {conta && ` · ${conta}`}
            {l.estorno && <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">Estorno</span>}
            {l.estornado && <span className="ml-1 rounded bg-zinc-100 px-1.5 py-0.5 font-semibold text-zinc-600">Estornado</span>}
          </p>
        </div>
        <span className={`min-w-[110px] text-right text-[13px] font-semibold tabular-nums ${entra ? 'text-green-700' : 'text-red-600'}`}>
          {entra ? '+' : '−'} {fmtBRLFull(l.valor)}
        </span>
        <span className="min-w-[110px] text-right text-[12px] tabular-nums text-[var(--bid-muted)]">{fmtBRLFull(l.saldoCorrente)}</span>
        {podeCorrigir && !estornando && (
          <button type="button" className="text-[12px] font-semibold text-[var(--bid-primary)] hover:underline" onClick={() => { setEstornando(true); setErro(null) }}>
            Estornar
          </button>
        )}
      </div>
      {estornando && (
        <div className="flex flex-col gap-2 border-b border-[var(--bid-border)] bg-amber-50/40 px-4 py-3">
          <p className="text-[13px] text-[var(--bid-text)]">Por que estornar? O lançamento fica no histórico e uma linha de estorno desfaz o valor.</p>
          <Escolhas rotulo="Motivo do estorno" opcoes={MOTIVOS_ESTORNO.map((m) => m.rotulo)} marcadas={motivo ? [motivo] : []} onChange={(m) => setMotivo(m[0])} />
          {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
          <div className="flex gap-2">
            <button type="button" className={primario} disabled={salvando || !motivo} onClick={estornar}>{salvando ? 'Estornando…' : 'Confirmar estorno'}</button>
            <button type="button" className={secundario} onClick={() => setEstornando(false)}>Voltar</button>
          </div>
        </div>
      )}
    </div>
  )
}

function NovoLancamento({ contas, onFechar, onSalvo }: { contas: ContaSaldo[]; onFechar: () => void; onSalvo: () => void }) {
  const [tipo, setTipo] = useState<TipoLancamento>('saida')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [valorTxt, setValorTxt] = useState('')
  const [quando, setQuando] = useState<'Hoje' | 'Ontem' | 'Escolher'>('Hoje')
  const [dataEscolhida, setDataEscolhida] = useState(hojeIso())
  const [contaId, setContaId] = useState<string | null>(contas.find((c) => c.principal)?.id || null)
  const [descricao, setDescricao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const categorias = CATEGORIAS_MANUAIS[tipo].map((c) => ({ valor: c, rotulo: rotuloCategoria(c) }))
  const ativas = contas.filter((c) => c.ativa)

  async function salvar() {
    const valor = lerValor(valorTxt)
    if (!categoria) { setErro('Escolha a categoria.'); return }
    if (valor === null) { setErro('Digite o valor.'); return }
    const data = quando === 'Hoje' ? hojeIso() : quando === 'Ontem' ? ontemIso() : dataEscolhida
    setSalvando(true)
    setErro(null)
    const e = await postar('/api/financeiro/lancamentos', {
      tipo, categoria, valor, data, conta: contaId, descricao: descricao.trim() || rotuloCategoria(categoria),
    })
    setSalvando(false)
    if (e) { setErro(e); return }
    onSalvo()
  }

  return (
    <div className={`${caixaCls} flex flex-col gap-3`}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Novo lançamento (já pago ou recebido)</p>
      <Escolhas rotulo="Tipo" opcoes={['Saída', 'Entrada']} marcadas={[tipo === 'saida' ? 'Saída' : 'Entrada']}
        onChange={(m) => { setTipo(m[0] === 'Entrada' ? 'entrada' : 'saida'); setCategoria(null) }} />
      <Escolhas rotulo="Categoria" opcoes={categorias.map((c) => c.rotulo)}
        marcadas={categoria ? [rotuloCategoria(categoria)] : []}
        onChange={(m) => setCategoria(categorias.find((c) => c.rotulo === m[0])?.valor || null)} />
      <label className="flex max-w-[240px] flex-col gap-1 text-[13px] text-[var(--bid-muted)]">
        Valor (R$)
        <input inputMode="decimal" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="0,00" className={campo} />
      </label>
      <Escolhas rotulo="Data" opcoes={['Hoje', 'Ontem', 'Escolher']} marcadas={[quando]} onChange={(m) => setQuando(m[0] as typeof quando)} />
      {quando === 'Escolher' && (
        <input type="date" value={dataEscolhida} max={hojeIso()} onChange={(e) => setDataEscolhida(e.target.value)} aria-label="Data do lançamento"
          className={`${campo} max-w-[200px]`} />
      )}
      {ativas.length > 1 && (
        <Escolhas rotulo="Conta" opcoes={ativas.map((c) => c.nome)} marcadas={[ativas.find((c) => c.id === contaId)?.nome || '']}
          onChange={(m) => setContaId(ativas.find((c) => c.nome === m[0])?.id || null)} />
      )}
      <DetalheOpcional valor={descricao} onChange={setDescricao} rotulo="Adicionar descrição (opcional)" max={200} />
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Lançar'}</button>
        <button type="button" className={secundario} onClick={onFechar}>Cancelar</button>
      </div>
    </div>
  )
}

function NovaConta({ onFechar, onSalvo }: { onFechar: () => void; onSalvo: () => void }) {
  const [tipo, setTipo] = useState<'banco' | 'caixa'>('banco')
  const [nome, setNome] = useState('')
  const [saldoTxt, setSaldoTxt] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar() {
    const n = nome.trim() || (tipo === 'caixa' ? 'Caixa' : '')
    if (!n) { setErro('Dê um nome para a conta (ex.: o nome do banco).'); return }
    const saldo = saldoTxt.trim() ? lerValor(saldoTxt) : 0
    if (saldo === null) { setErro('Saldo inválido.'); return }
    setSalvando(true)
    setErro(null)
    const e = await postar('/api/financeiro/contas', { nome: n, tipo, saldoInicial: saldo })
    setSalvando(false)
    if (e) { setErro(e); return }
    onSalvo()
  }

  return (
    <div className={`${caixaCls} flex flex-col gap-3`}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Adicionar conta</p>
      <Escolhas rotulo="Tipo de conta" opcoes={['Banco', 'Caixa (dinheiro)']} marcadas={[tipo === 'banco' ? 'Banco' : 'Caixa (dinheiro)']}
        onChange={(m) => setTipo(m[0] === 'Banco' ? 'banco' : 'caixa')} />
      <label className="flex max-w-[320px] flex-col gap-1 text-[13px] text-[var(--bid-muted)]">
        Nome
        <input value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'caixa' ? 'Caixa' : 'Ex.: Banco do Brasil'} className={campo} />
      </label>
      <label className="flex max-w-[240px] flex-col gap-1 text-[13px] text-[var(--bid-muted)]">
        Saldo de hoje (R$, opcional)
        <input inputMode="decimal" value={saldoTxt} onChange={(e) => setSaldoTxt(e.target.value)} placeholder="0,00" className={campo} />
      </label>
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
        <button type="button" className={secundario} onClick={onFechar}>Cancelar</button>
      </div>
    </div>
  )
}
