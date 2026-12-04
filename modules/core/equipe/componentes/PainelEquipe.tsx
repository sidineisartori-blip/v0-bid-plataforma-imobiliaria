'use client'

import { useEffect, useMemo, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { ETAPAS } from '@/lib/kanban'
import { ROTULO_PAPEL_EQUIPE, mesesParaEscolher, type Painel } from '../regras/painel'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/**
 * Relatorios -> Equipe (painel do gestor, 0029): mes em botoes, numeros da
 * equipe e uma linha por corretor. So dono e gestor (o banco recusa os demais).
 */
export default function PainelEquipe() {
  const meses = useMemo(() => mesesParaEscolher(new Date()), [])
  const [mes, setMes] = useState(meses[0].valor)
  const [dados, setDados] = useState<Painel | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let vivo = true
    setCarregando(true)
    setErro(null)
    fetch(`/api/relatorios/equipe?mes=${mes}`, { cache: 'no-store' })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!vivo) return
        if (!r.ok) { setErro(j.error || 'Não foi possível carregar o painel.'); setDados(null); return }
        setDados(j)
      })
      .catch(() => { if (vivo) setErro('Sem conexão.') })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [mes])

  const t = dados?.totais
  const rotuloMes = meses.find((m) => m.valor === mes)?.rotulo || ''

  return (
    <div className="flex flex-col gap-5">
      <Escolhas rotulo="Mês do painel" opcoes={meses.map((m) => m.rotulo)} marcadas={[rotuloMes]}
        onChange={(m) => { const x = meses.find((o) => o.rotulo === m[0]); if (x) setMes(x.valor) }} />

      {erro && <p role="alert" className="text-[14px] text-red-700">{erro}</p>}
      {carregando && !dados && <p className="text-[14px] text-[var(--bid-muted)]">Carregando…</p>}

      {t && dados && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi rotulo="Negócios abertos" valor={String(t.abertos)} sub="hoje, no funil" />
            <Kpi rotulo="Fechados" valor={String(t.fechados)} sub={rotuloMes.toLowerCase()} />
            <Kpi rotulo="Comissão prevista" valor={brl(t.comissaoPrevista)} sub={t.pendentes ? `${t.pendentes} sem valor informado` : 'a conferir ou pagar'} />
            <Kpi rotulo="Comissão paga" valor={brl(t.comissaoPaga)} sub={`imobiliária: ${brl(t.imobiliariaPaga)}`} />
            <Kpi rotulo="Visitas" valor={String(t.visitas)} sub={`${t.visitasRealizadas} realizadas`} />
            <Kpi rotulo="Propostas" valor={String(t.propostas)} sub={`${t.propostasAceitas} aceitas`} />
            <Kpi rotulo="Equipe" valor={String(dados.linhas.filter((l) => l.papel !== 'saiu').length)} sub="membros ativos" />
          </div>

          <div className="overflow-x-auto rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead>
                <tr className="border-b border-[var(--bid-border)] text-left text-[12px] uppercase tracking-wide text-[var(--bid-muted)]">
                  <th className="px-3 py-2 font-semibold">Pessoa</th>
                  {ETAPAS.filter((e) => e !== 'Fechamento').map((e) => <th key={e} className="px-2 py-2 text-right font-semibold">{e}</th>)}
                  <th className="px-2 py-2 text-right font-semibold">Fechados</th>
                  <th className="px-2 py-2 text-right font-semibold">Visitas</th>
                  <th className="px-2 py-2 text-right font-semibold">Propostas</th>
                  <th className="px-2 py-2 text-right font-semibold">Comissão prevista</th>
                  <th className="px-3 py-2 text-right font-semibold">Comissão paga</th>
                </tr>
              </thead>
              <tbody>
                {dados.linhas.map((l) => (
                  <tr key={l.id} className="border-b border-[var(--bid-border)] last:border-b-0">
                    <td className="px-3 py-2">
                      <span className="font-medium text-[var(--bid-text)]">{l.nome}</span>
                      <span className="ml-2 text-[12px] text-[var(--bid-muted)]">{ROTULO_PAPEL_EQUIPE[l.papel] || l.papel}</span>
                      {l.pendentes > 0 && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">{l.pendentes} comissão sem valor</span>}
                    </td>
                    {ETAPAS.filter((e) => e !== 'Fechamento').map((e) => <td key={e} className="px-2 py-2 text-right tabular-nums">{l.funil[e] || '—'}</td>)}
                    <td className="px-2 py-2 text-right font-semibold tabular-nums">{l.fechados || '—'}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{l.visitas ? `${l.visitas} (${l.visitasRealizadas} feitas)` : '—'}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{l.propostas ? `${l.propostas} (${l.propostasAceitas} aceitas)` : '—'}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{l.comissaoPrevista ? brl(l.comissaoPrevista) : '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.comissaoPaga ? brl(l.comissaoPaga) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-[var(--bid-muted)]">
            Funil: negócios abertos hoje, por etapa. Fechados, visitas, propostas e comissões: só do mês escolhido.
            Na parceria entra só o lado da sua imobiliária.
          </p>
        </>
      )}
    </div>
  )
}

function Kpi({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">{rotulo}</p>
      <p className="mt-1 text-[22px] font-bold tabular-nums text-[var(--bid-text)]">{valor}</p>
      {sub && <p className="text-[12px] text-[var(--bid-muted)]">{sub}</p>}
    </div>
  )
}
