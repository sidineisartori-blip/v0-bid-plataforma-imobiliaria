'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Lock, LockOpen } from 'lucide-react'
import { formatarMes, fmtBRLFull } from '@/lib/vencimento'
import NavegadorMes, { ListaCarregando } from './NavegadorMes'
import ERPPrevisao from './ERPPrevisao'
import { StatCard } from '@/components/cockpit/StatCard'
import { StatusBadge } from '@/components/cockpit/StatusBadge'
import { Escolhas } from '@/components/ui/Escolhas'
import { rotuloCategoria, type ContaSaldo } from '@/modules/financeiro/regras/razao'
import { variacao, type ResumoGanhos } from '@/modules/financeiro/regras/ganhos'
import {
  MOTIVOS_REABERTURA, faixasInadimplencia, maiorDoFluxo, montarRelatorio, nomeDoCsv, rotuloMotivoReabertura, totalInadimplencia,
  type GrupoResumo, type Inadimplente, type LinhaResumo, type MesFluxo,
} from '@/modules/financeiro/regras/fechamento'

interface Dados {
  mes: string; hoje: string; fechado: boolean; fechadoEm: string | null
  saldosFechados: { contaId: string; nome: string; saldo: number }[]
  historico: { acao: 'fechado' | 'reaberto'; em: string; motivo: string | null }[]
  saldosFim: ContaSaldo[]
  resumo: LinhaResumo[]; fluxo: MesFluxo[]; inadimplencia: Inadimplente[]
  ganhos?: { atual: ResumoGanhos; anterior: ResumoGanhos; ateDia: number | null }
  podeFechar: boolean; podeReabrir: boolean
}

const dataHora = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const dataBR = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const botao = 'inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
const caixaCls = 'rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4'
const titulo = 'mb-2 text-[13px] font-semibold uppercase tracking-wide text-[var(--bid-text-2)]'

/**
 * ERP -> Fechamento (Fase 4, Etapa 5): resultado do mes por categoria, fluxo de 6 meses,
 * inadimplencia e o fechamento do mes. Fecha o dono ou o financeiro (so mes que ja terminou);
 * reabre so o dono, escolhendo o motivo. Mes fechado nao aceita lancamento no caixa:
 * a correcao entra no mes aberto. "Baixar CSV" leva o caixa do mes para o contador.
 */
export default function ERPFechamento({ mesInicial }: { mesInicial: string }) {
  const [mes, setMes] = useState(mesInicial)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [semAcesso, setSemAcesso] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [painel, setPainel] = useState<'fechar' | 'reabrir' | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/financeiro/fechamento?mes=${mes}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setSemAcesso(!!j.semAcesso); setErro(j.error || 'Não foi possível carregar o fechamento.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [mes])

  useEffect(() => { carregar() }, [carregar])

  const atual = dados && dados.mes === mes ? dados : null
  const rel = useMemo(() => montarRelatorio(atual?.resumo || []), [atual])

  async function feito(msg: string) {
    setAviso(msg)
    setPainel(null)
    await carregar()
  }

  if (semAcesso) {
    return <div className="mt-5 rounded-lg border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">{erro}</div>
  }

  return (
    <div className="mt-5">
      <NavegadorMes mes={mes} onChange={(m) => { setAviso(null); setPainel(null); setMes(m) }} />

      {erro ? (
        <div className="rounded-lg border border-border bg-card px-5 py-10 text-center">
          <p className="mb-3 text-sm text-destructive">{erro}</p>
          <button type="button" className={secundario} onClick={carregar}>Tentar de novo</button>
        </div>
      ) : carregando && !atual ? (
        <ListaCarregando />
      ) : atual && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            {atual.fechado
              ? <StatusBadge tom="info" label={`Fechado${atual.fechadoEm ? ` em ${dataHora(atual.fechadoEm)}` : ''}`} />
              : <StatusBadge tom="neutro" label="Aberto" />}
            <div className="ml-auto flex flex-wrap gap-2">
              {atual.podeFechar && painel !== 'fechar' && (
                <button type="button" className={primario} onClick={() => { setAviso(null); setPainel('fechar') }}>
                  <Lock className="h-4 w-4" aria-hidden /> Fechar o mês
                </button>
              )}
              {atual.podeReabrir && painel !== 'reabrir' && (
                <button type="button" className={secundario} onClick={() => { setAviso(null); setPainel('reabrir') }}>
                  <LockOpen className="h-4 w-4" aria-hidden /> Reabrir
                </button>
              )}
              <a className={secundario} href={`/api/financeiro/csv?mes=${mes}`} download={nomeDoCsv(mes)}>
                <Download className="h-4 w-4" aria-hidden /> Baixar CSV
              </a>
            </div>
          </div>

          {!atual.fechado && !atual.podeFechar && mes >= atual.hoje.slice(0, 7) && (
            <p className="mb-4 text-[13px] text-[var(--bid-text-2)]">O mês pode ser fechado depois que terminar.</p>
          )}

          {aviso && (
            <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[var(--color-green)]/30 bg-[var(--color-green)]/10 px-4 py-3 text-[14px] text-[var(--bid-text)]">
              <span>{aviso}</span>
              <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="text-[var(--bid-text-2)]">×</button>
            </div>
          )}

          {painel === 'fechar' && <PainelFechar mes={mes} saldos={atual.saldosFim} onCancelar={() => setPainel(null)} onFeito={feito} />}
          {painel === 'reabrir' && <PainelReabrir mes={mes} onCancelar={() => setPainel(null)} onFeito={feito} />}

          <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
            <StatCard rotulo="Receitas" valor={fmtBRLFull(rel.receitas)} tom="positivo"
              apoio={rel.receitasEmAberto > 0 ? `+ ${fmtBRLFull(rel.receitasEmAberto)} a receber` : undefined} />
            <StatCard rotulo="Despesas" valor={fmtBRLFull(rel.despesas)}
              apoio={rel.despesasEmAberto > 0 ? `+ ${fmtBRLFull(rel.despesasEmAberto)} a pagar` : undefined} />
            <StatCard rotulo="Resultado" valor={fmtBRLFull(rel.resultado)} tom={rel.resultado < 0 ? 'critico' : 'positivo'} />
          </div>

          {atual.ganhos && <Ganhos g={atual.ganhos} mes={mes} />}

          {atual.fechado && atual.saldosFechados.length > 0 && (
            <div className={`${caixaCls} mb-5`}>
              <p className={titulo}>Saldos no fechamento</p>
              <ul className="divide-y divide-[var(--bid-border)]">
                {atual.saldosFechados.map((s) => (
                  <li key={s.contaId} className="flex justify-between py-2 text-[14px]">
                    <span>{s.nome}</span><span className="tabular-nums font-semibold">{fmtBRLFull(s.saldo)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <TabelaCategorias titulo="Receitas por categoria" grupos={rel.entradas} vazio="Nenhuma receita no mês." rotuloAberto="A receber" />
            <TabelaCategorias titulo="Despesas por categoria" grupos={rel.saidas} vazio="Nenhuma despesa no mês." rotuloAberto="A pagar" />
          </div>

          <Fluxo fluxo={atual.fluxo} mesEscolhido={mes} />

          <ERPPrevisao />

          <Inadimplencia lista={atual.inadimplencia} />

          {atual.historico.length > 0 && (
            <div className={`${caixaCls} mb-5`}>
              <p className={titulo}>Histórico do mês</p>
              <ul className="space-y-1 text-[13px] text-[var(--bid-text-2)]">
                {atual.historico.map((h, i) => (
                  <li key={i}>
                    {h.acao === 'fechado' ? 'Fechado' : 'Reaberto'} em {dataHora(h.em)}
                    {h.acao === 'reaberto' && h.motivo ? ` (${rotuloMotivoReabertura(h.motivo)})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}

async function postar(corpo: unknown): Promise<string | null> {
  try {
    const r = await fetch('/api/financeiro/fechamento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    return r.ok ? null : (j.error || 'Não foi possível salvar.')
  } catch {
    return 'Sem conexão. Tente de novo.'
  }
}

function PainelFechar({ mes, saldos, onCancelar, onFeito }: {
  mes: string; saldos: ContaSaldo[]; onCancelar: () => void; onFeito: (m: string) => void
}) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const ativas = saldos.filter((s) => s.ativa || s.saldo !== 0)
  async function confirmar() {
    setSalvando(true)
    setErro(null)
    const e = await postar({ acao: 'fechar', mes })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`${formatarMes(mes)} fechado. Correções deste mês entram agora no mês aberto.`)
  }
  return (
    <div className={`${caixaCls} mb-5 border-[var(--bid-primary)]`}>
      <p className="mb-1 text-[15px] font-semibold">Fechar <span className="capitalize">{formatarMes(mes)}</span>?</p>
      <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">Confira os saldos no último dia do mês. Depois de fechado, nenhum lançamento deste mês muda; só o dono reabre.</p>
      <ul className="mb-4 divide-y divide-[var(--bid-border)]">
        {ativas.map((s) => (
          <li key={s.id} className="flex justify-between py-2 text-[14px]">
            <span>{s.nome}</span><span className="tabular-nums font-semibold">{fmtBRLFull(s.saldo)}</span>
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="mb-3 text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Fechando…' : 'Confirmar fechamento'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onCancelar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelReabrir({ mes, onCancelar, onFeito }: { mes: string; onCancelar: () => void; onFeito: (m: string) => void }) {
  const [motivo, setMotivo] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const rotulos = MOTIVOS_REABERTURA.map((m) => m.rotulo)
  const marcado = MOTIVOS_REABERTURA.find((m) => m.valor === motivo)?.rotulo
  async function confirmar() {
    if (!motivo) { setErro('Escolha o motivo.'); return }
    setSalvando(true)
    setErro(null)
    const e = await postar({ acao: 'reabrir', mes, motivo })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`${formatarMes(mes)} reaberto. Feche de novo quando terminar a correção.`)
  }
  return (
    <div className={`${caixaCls} mb-5`}>
      <p className="mb-3 text-[15px] font-semibold">Por que reabrir <span className="capitalize">{formatarMes(mes)}</span>?</p>
      <div className="mb-4">
        <Escolhas rotulo="Motivo da reabertura" opcoes={rotulos} marcadas={marcado ? [marcado] : []}
          onChange={([r]) => setMotivo(MOTIVOS_REABERTURA.find((m) => m.rotulo === r)?.valor ?? null)} />
      </div>
      {erro && <p role="alert" className="mb-3 text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando || !motivo} onClick={confirmar}>{salvando ? 'Reabrindo…' : 'Reabrir o mês'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onCancelar}>Voltar</button>
      </div>
    </div>
  )
}

function TabelaCategorias({ titulo: t, grupos, vazio, rotuloAberto }: { titulo: string; grupos: GrupoResumo[]; vazio: string; rotuloAberto: string }) {
  return (
    <div className={caixaCls}>
      <p className={titulo}>{t}</p>
      {grupos.length === 0 ? <p className="py-3 text-[13px] text-[var(--bid-text-2)]">{vazio}</p> : (
        <table className="w-full text-[14px]">
          <thead>
            <tr className="text-left text-[12px] text-[var(--bid-text-2)]">
              <th className="py-1 font-medium">Categoria</th>
              <th className="py-1 text-right font-medium">Realizado</th>
              <th className="py-1 text-right font-medium">{rotuloAberto}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bid-border)]">
            {grupos.map((g) => (
              <tr key={g.categoria}>
                <td className="py-2">{g.rotulo}</td>
                <td className="py-2 text-right tabular-nums">{fmtBRLFull(g.realizado)}</td>
                <td className="py-2 text-right tabular-nums text-[var(--bid-text-2)]">{g.emAberto ? fmtBRLFull(g.emAberto) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Fluxo({ fluxo, mesEscolhido }: { fluxo: MesFluxo[]; mesEscolhido: string }) {
  const maior = maiorDoFluxo(fluxo)
  const pct = (v: number) => `${Math.max(0, (v / maior) * 100)}%`
  return (
    <div className={`${caixaCls} mb-5`}>
      <p className={titulo}>Fluxo de caixa: últimos 6 meses</p>
      <div className="mb-3 flex flex-wrap gap-4 text-[12px] text-[var(--bid-text-2)]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-green)]" />Entradas</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-red)]" />Saídas</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[var(--bid-text-2)]" />Ainda previsto</span>
      </div>
      <ul className="space-y-3">
        {fluxo.map((m) => {
          const saldo = m.entradas - m.saidas
          return (
            <li key={m.mes} className={`grid grid-cols-[70px_1fr_auto] items-center gap-3 ${m.mes === mesEscolhido ? 'font-semibold' : ''}`}>
              <span className="text-[13px] capitalize">{formatarMes(m.mes)}</span>
              <div className="space-y-1" aria-hidden>
                <div className="flex h-2.5">
                  <div className="rounded-l-sm bg-[var(--color-green)]" style={{ width: pct(m.entradas) }} />
                  {m.entradasPrevistas > 0 && <div className="rounded-r-sm border border-dashed border-[var(--color-green)]" style={{ width: pct(m.entradasPrevistas) }} />}
                </div>
                <div className="flex h-2.5">
                  <div className="rounded-l-sm bg-[var(--color-red)]" style={{ width: pct(m.saidas) }} />
                  {m.saidasPrevistas > 0 && <div className="rounded-r-sm border border-dashed border-[var(--color-red)]" style={{ width: pct(m.saidasPrevistas) }} />}
                </div>
              </div>
              <span className={`text-right text-[13px] tabular-nums ${saldo < 0 ? 'text-[var(--color-red)]' : ''}`}
                title={`Entradas ${fmtBRLFull(m.entradas)} · Saídas ${fmtBRLFull(m.saidas)}`}>
                {fmtBRLFull(saldo)}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[12px] text-[var(--bid-text-2)]">À direita, o resultado do mês (entradas menos saídas realizadas).</p>
    </div>
  )
}

function Inadimplencia({ lista }: { lista: Inadimplente[] }) {
  const total = totalInadimplencia(lista)
  return (
    <div className={`${caixaCls} mb-5`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className={titulo}>Inadimplência hoje</p>
        {lista.length > 0 && <span className="text-[14px] font-semibold text-[var(--color-red)] tabular-nums">{fmtBRLFull(total)}</span>}
      </div>
      {lista.length > 0 && <FaixasAtraso lista={lista} />}
      {lista.length === 0 ? <p className="py-3 text-[13px] text-[var(--bid-text-2)]">Nenhuma cobrança vencida. Tudo em dia.</p> : (
        <ul className="divide-y divide-[var(--bid-border)]">
          {lista.map((x) => (
            <li key={x.parcelaId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[14px]">
              <div>
                <p className="font-medium">{x.cliente}</p>
                <p className="text-[12px] text-[var(--bid-text-2)]">
                  {x.tipo === 'aluguel' ? 'Aluguel' : x.tipo === 'acordo' ? 'Acordo' : 'Parcela de venda'} · venceu {dataBR(x.vencimento)} · {x.dias === 1 ? '1 dia' : `${x.dias} dias`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{fmtBRLFull(x.total)}</p>
                {x.multa + x.juros > 0 && (
                  <p className="text-[12px] text-[var(--bid-text-2)] tabular-nums">{fmtBRLFull(x.valor)} + {fmtBRLFull(x.multa + x.juros)} de encargos</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {lista.length > 0 && <p className="mt-2 text-[12px] text-[var(--bid-text-2)]">Para receber, use a aba Cobranças.</p>}
    </div>
  )
}

function FaixasAtraso({ lista }: { lista: Inadimplente[] }) {
  const faixas = faixasInadimplencia(lista)
  const maior = Math.max(1, ...faixas.map((f) => f.total))
  return (
    <div className="mb-3 rounded-lg bg-[var(--bid-surface-3)] p-3">
      <p className="mb-2 text-[12px] font-semibold text-[var(--bid-text-2)]">Por tempo de atraso</p>
      <ul className="space-y-1.5">
        {faixas.map((f, i) => (
          <li key={f.chave} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-[13px]">
            <span>{f.rotulo}</span>
            <div className="h-2.5 rounded-sm bg-[var(--bid-border)]" aria-hidden>
              <div className={`h-2.5 rounded-sm ${i === 0 ? 'bg-[var(--color-amber,#B45309)]' : 'bg-[var(--color-red)]'}`} style={{ width: `${(f.total / maior) * 100}%` }} />
            </div>
            <span className="text-right tabular-nums">{f.qtd > 0 ? `${fmtBRLFull(f.total)} · ${f.qtd}` : '—'}</span>
          </li>
        ))}
      </ul>
      {faixas[0].qtd > 0 && (
        <p className="mt-2 text-[12px] text-[var(--bid-text-2)]">
          {faixas[0].qtd === 1 ? '1 pequeno atraso' : `${faixas[0].qtd} pequenos atrasos`} (até 5 dias): um lembrete pelo WhatsApp costuma resolver.
        </p>
      )}
    </div>
  )
}

function Ganhos({ g, mes }: { g: { atual: ResumoGanhos; anterior: ResumoGanhos; ateDia: number | null }; mes: string }) {
  const periodo = g.ateDia ? `Dia 1 a ${g.ateDia}` : 'Mês inteiro'
  const linhas: { rotulo: string; atual: number; anterior: number; destaque?: boolean; despesa?: boolean }[] = [
    { rotulo: 'Receita da imobiliária', atual: g.atual.receitaPropria, anterior: g.anterior.receitaPropria },
    { rotulo: 'Despesas da imobiliária', atual: g.atual.despesaPropria, anterior: g.anterior.despesaPropria, despesa: true },
    { rotulo: 'Sobrou para a imobiliária', atual: g.atual.resultado, anterior: g.anterior.resultado, destaque: true },
  ]
  return (
    <div className={`${caixaCls} mb-5`}>
      <p className={titulo}>Quanto a imobiliária ganhou</p>
      <p className="mb-3 text-[12px] text-[var(--bid-text-2)]">
        Só o que é da imobiliária (taxa de administração, honorários). Aluguel, multa e juros dos proprietários ficam de fora. {periodo}, comparado com o mesmo período do mês anterior.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-[14px]">
          <thead>
            <tr className="text-left text-[12px] text-[var(--bid-text-2)]">
              <th className="py-1 font-medium" />
              <th className="py-1 text-right font-medium capitalize">{formatarMes(mes)}</th>
              <th className="py-1 text-right font-medium">Mês anterior</th>
              <th className="py-1 text-right font-medium">Variação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bid-border)]">
            {linhas.map((l) => {
              const v = variacao(l.atual, l.anterior)
              const bom = v === null ? null : l.despesa ? v <= 0 : v >= 0
              return (
                <tr key={l.rotulo} className={l.destaque ? 'font-semibold' : ''}>
                  <td className="py-2">{l.rotulo}</td>
                  <td className={`py-2 text-right tabular-nums ${l.destaque && l.atual < 0 ? 'text-[var(--color-red)]' : ''}`}>{fmtBRLFull(l.atual)}</td>
                  <td className="py-2 text-right tabular-nums text-[var(--bid-text-2)]">{fmtBRLFull(l.anterior)}</td>
                  <td className={`py-2 text-right tabular-nums ${bom === null ? 'text-[var(--bid-text-2)]' : bom ? 'text-[var(--color-green)]' : 'text-[var(--color-red)]'}`}>
                    {v === null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR')}%`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {g.atual.receitas.length > 0 && (
        <p className="mt-3 text-[13px] text-[var(--bid-text-2)]">
          De onde veio: {g.atual.receitas.map((r) => `${rotuloCategoria(r.categoria)} ${fmtBRLFull(r.valor)}`).join(' · ')}
        </p>
      )}
      {(g.atual.entradaTerceiros > 0 || g.atual.saidaTerceiros > 0) && (
        <p className="mt-1 text-[13px] text-[var(--bid-text-2)]">
          Dinheiro dos proprietários que passou pela conta: entrou {fmtBRLFull(g.atual.entradaTerceiros)}, saiu {fmtBRLFull(g.atual.saidaTerceiros)}.
        </p>
      )}
    </div>
  )
}
