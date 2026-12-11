'use client'

import { useEffect, useState } from 'react'
import { cliqueFora } from '@/components/ui/clique-fora'
import { Button } from '@/components/ui/button'
import { diaSP, fmtBRLFull } from '@/lib/vencimento'

interface Simulacao {
  competencia: string
  indice: string
  percentual: number
  mesesEncontrados: number
  serieCompleta: boolean
  valorAnterior: number
  valorNovo: number
  diferenca: number
  jaAplicado?: boolean
}

const mesBR = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const pct = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`

/**
 * Reajuste anual do aluguel (botão da pendência "Reajuste"). Mostra a conta pronta pelo índice
 * do contrato e aplica com um toque. Sem os 12 meses do índice, não aplica: pede para esperar.
 */
export default function ModalReajuste({ contratoId, cliente, onClose, onAplicado }: {
  contratoId: string
  cliente: string
  onClose: () => void
  onAplicado: (msg: string) => void
}) {
  const [sim, setSim] = useState<Simulacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aplicando, setAplicando] = useState(false)

  useEffect(() => {
    let vivo = true
    fetch(`/api/erp/contratos/${contratoId}/reajuste`, { cache: 'no-store' })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!vivo) return
        if (!r.ok) setErro(j.error || 'Não foi possível calcular o reajuste.')
        else setSim(j)
      })
      .catch(() => vivo && setErro('Sem conexão.'))
    return () => { vivo = false }
  }, [contratoId])

  async function aplicar() {
    setAplicando(true)
    setErro(null)
    try {
      const r = await fetch(`/api/erp/contratos/${contratoId}/reajuste`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível aplicar.'); return }
      onAplicado(`Aluguel reajustado para ${fmtBRLFull(j.valorNovo)}`)
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setAplicando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" {...cliqueFora(onClose)}>
      <div role="dialog" aria-modal="true" aria-labelledby="reajuste-titulo" className="w-full max-w-[460px] rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="reajuste-titulo" className="text-[17px] font-bold text-[var(--bid-text)]">Reajuste do aluguel</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[32px] px-2 text-[18px] text-[var(--bid-muted)]">×</button>
        </div>
        <p className="mb-4 text-[13px] text-[var(--bid-muted)]">{cliente}</p>

        {!sim && !erro && <p className="text-[14px] text-[var(--bid-text-2)]">Calculando…</p>}
        {erro && <p role="alert" className="mb-3 text-[14px] text-destructive">{erro}</p>}

        {sim && (
          <>
            <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[14px]">
              <dt className="text-[var(--bid-text-2)]">Índice</dt>
              <dd className="text-right font-semibold">{sim.indice} · {pct(sim.percentual)} em 12 meses</dd>
              <dt className="text-[var(--bid-text-2)]">Aniversário</dt>
              <dd className="text-right tabular-nums">{mesBR(sim.competencia)}</dd>
              <dt className="text-[var(--bid-text-2)]">Aluguel atual</dt>
              <dd className="text-right tabular-nums">{fmtBRLFull(sim.valorAnterior)}</dd>
              <dt className="font-semibold">Aluguel novo</dt>
              <dd className="text-right text-[16px] font-bold tabular-nums text-primary">{fmtBRLFull(sim.valorNovo)}</dd>
            </dl>
            {sim.jaAplicado ? (
              <p className="rounded-lg bg-[var(--bid-surface-3)] px-3 py-2 text-[13px]">O reajuste deste aniversário já foi aplicado.</p>
            ) : diaSP() < sim.competencia ? (
              <p className="rounded-lg bg-[var(--bid-surface-3)] px-3 py-2 text-[13px]">
                Dá para aplicar a partir de 01/{mesBR(sim.competencia)}, no mês do aniversário. Antes disso, as cobranças do mês atual mudariam de valor.
              </p>
            ) : !sim.serieCompleta ? (
              <p className="rounded-lg bg-[var(--bid-surface-3)] px-3 py-2 text-[13px]">
                O {sim.indice} dos últimos 12 meses ainda não saiu completo ({sim.mesesEncontrados} de 12). O BID atualiza os índices sozinho: volte em alguns dias.
              </p>
            ) : (
              <>
                <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">
                  As cobranças em aberto que ainda vão vencer passam para o valor novo. Encargos marcados como reajustáveis sobem pelo mesmo índice.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={onClose} disabled={aplicando}>Agora não</Button>
                  <Button onClick={aplicar} disabled={aplicando}>{aplicando ? 'Aplicando…' : 'Aplicar reajuste'}</Button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
