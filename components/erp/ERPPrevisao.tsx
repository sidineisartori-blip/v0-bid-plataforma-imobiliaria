'use client'

import { useCallback, useEffect, useState } from 'react'
import { fmtBRLFull } from '@/lib/vencimento'
import { Escolhas } from '@/components/ui/Escolhas'
import {
  PERIODOS_PREVISAO, diasDoPeriodo, resumirPrevisao, type PeriodoPrevisao, type SemanaPrevisao,
} from '@/modules/intelligence/regras/mercado'

/**
 * ERP -> Fechamento -> "Proximos dias" (Fase 5, Etapa 5): saldo de hoje + o que esta previsto
 * para entrar e sair, semana a semana. Sem IA: so os lancamentos previstos do razao.
 */
const caixaCls = 'rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4'
const titulo = 'mb-2 text-[13px] font-semibold uppercase tracking-wide text-[var(--bid-text-2)]'
const dataCurta = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

export default function ERPPrevisao() {
  const [periodo, setPeriodo] = useState<PeriodoPrevisao>('90 dias')
  const [semanas, setSemanas] = useState<SemanaPrevisao[] | null>(null)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async (p: PeriodoPrevisao) => {
    try {
      const r = await fetch(`/api/financeiro/previsao?dias=${diasDoPeriodo(p)}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível carregar a previsão.'); setSemanas([]); return }
      setErro(''); setSemanas(j.semanas || [])
    } catch {
      setErro('Sem conexão. Tente de novo.'); setSemanas([])
    }
  }, [])

  useEffect(() => { void carregar(periodo) }, [carregar, periodo])

  const r = semanas ? resumirPrevisao(semanas) : null
  const futuras = (semanas || []).filter((s) => s.semana >= 1)

  return (
    <div className={`${caixaCls} mb-5`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className={`${titulo} mb-0`}>Próximos dias: previsão de caixa</p>
        <Escolhas rotulo="Período da previsão" opcoes={PERIODOS_PREVISAO} marcadas={[periodo]}
          onChange={(m) => setPeriodo((m[0] as PeriodoPrevisao) || '90 dias')} />
      </div>

      {semanas === null && <p className="text-[13px] text-[var(--bid-text-2)]">Carregando…</p>}
      {erro && <p className="text-[13px] text-[var(--color-red)]">{erro}</p>}

      {r && !erro && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
            <div><p className="text-[var(--bid-text-2)]">Saldo hoje</p><p className="font-semibold tabular-nums">{fmtBRLFull(r.saldoHoje)}</p></div>
            <div><p className="text-[var(--bid-text-2)]">A receber</p><p className="font-semibold tabular-nums text-[var(--color-green)]">{fmtBRLFull(r.entradas)}</p></div>
            <div><p className="text-[var(--bid-text-2)]">A pagar</p><p className="font-semibold tabular-nums text-[var(--color-red)]">{fmtBRLFull(r.saidas)}</p></div>
            <div><p className="text-[var(--bid-text-2)]">Saldo no fim</p>
              <p className={`font-semibold tabular-nums ${r.saldoFinal < 0 ? 'text-[var(--color-red)]' : ''}`}>{fmtBRLFull(r.saldoFinal)}</p></div>
          </div>

          {r.primeiraNegativa ? (
            <p className="mb-3 rounded-md bg-[var(--color-red)]/10 px-3 py-2 text-[13px] font-medium text-[var(--color-red)]">
              Atenção: pelo previsto, o caixa fica negativo na semana de {dataCurta(r.primeiraNegativa.inicio || r.primeiraNegativa.fim)} ({fmtBRLFull(r.primeiraNegativa.saldoProjetado)}).
            </p>
          ) : (
            <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">Pelo previsto, o caixa não fica negativo no período.</p>
          )}

          {(r.atrasadas.entradas > 0 || r.atrasadas.saidas > 0) && (
            <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">
              Já vencidos e ainda em aberto (contados como se fossem acontecer):
              {r.atrasadas.entradas > 0 && <> a receber {fmtBRLFull(r.atrasadas.entradas)}</>}
              {r.atrasadas.entradas > 0 && r.atrasadas.saidas > 0 && ';'}
              {r.atrasadas.saidas > 0 && <> a pagar {fmtBRLFull(r.atrasadas.saidas)}</>}.
            </p>
          )}

          <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[340px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-[var(--bid-text-2)]">
                <th className="py-1 font-medium">Semana</th>
                <th className="whitespace-nowrap py-1 pl-3 text-right font-medium">Entra</th>
                <th className="whitespace-nowrap py-1 pl-3 text-right font-medium">Sai</th>
                <th className="whitespace-nowrap py-1 pl-3 text-right font-medium">Saldo previsto</th>
              </tr>
            </thead>
            <tbody>
              {futuras.map((s) => (
                <tr key={s.semana} className="border-t border-[var(--bid-border)]">
                  <td className="whitespace-nowrap py-1.5">{dataCurta(s.inicio || s.fim)} a {dataCurta(s.fim)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums">{s.entradas > 0 ? fmtBRLFull(s.entradas) : '—'}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right tabular-nums">{s.saidas > 0 ? fmtBRLFull(s.saidas) : '—'}</td>
                  <td className={`whitespace-nowrap py-1.5 pl-3 text-right font-medium tabular-nums ${s.saldoProjetado < 0 ? 'text-[var(--color-red)]' : ''}`}>{fmtBRLFull(s.saldoProjetado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="mt-3 text-[12px] text-[var(--bid-text-2)]">
            Conta só o que já está lançado como previsto no caixa (a receber e a pagar). O que ainda não foi lançado não aparece.
          </p>
        </>
      )}
    </div>
  )
}
