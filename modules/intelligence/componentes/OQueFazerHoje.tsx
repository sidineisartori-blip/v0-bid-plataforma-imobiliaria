'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { dispensar, filtrarHoje, podarDispensas, type Dispensas, type ItemHoje, type Periodo } from '../regras/hoje'

/**
 * "O que fazer hoje" (Fase 5, Etapa 3): ate 10 itens por prioridade, cada um com o motivo e um
 * botao. "Feito" e "Adiar 1 dia" ficam guardados neste aparelho.
 */
const CHAVE_LOCAL = 'bid-hoje-dispensas'
const PERIODOS = { Hoje: 'hoje', 'Esta semana': 'semana' } as const

function lerDispensas(): Dispensas {
  try { return podarDispensas(JSON.parse(localStorage.getItem(CHAVE_LOCAL) || '{}')) } catch { return {} }
}

export default function OQueFazerHoje({ compacto = false }: { compacto?: boolean }) {
  const [itens, setItens] = useState<ItemHoje[] | null>(null)
  const [erro, setErro] = useState(false)
  const [periodo, setPeriodo] = useState<Periodo>('hoje')
  const [dispensas, setDispensas] = useState<Dispensas>({})

  useEffect(() => {
    let vivo = true
    fetch('/api/hoje')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (vivo) { setDispensas(lerDispensas()); setItens(d.itens ?? []) } })
      .catch(() => vivo && setErro(true))
    return () => { vivo = false }
  }, [])

  function marcar(chave: string, acao: 'feito' | 'adiar') {
    const nova = dispensar(dispensas, chave, acao)
    setDispensas(nova)
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(nova)) } catch { /* aparelho sem espaco: vale so nesta tela */ }
  }

  const lista = itens ? filtrarHoje(itens, periodo, dispensas) : []
  const rotuloPeriodo = periodo === 'hoje' ? 'Hoje' : 'Esta semana'

  return (
    <section className="rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4 text-[var(--bid-text)]" aria-label="O que fazer hoje">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold">O que fazer hoje</h2>
          {!compacto && <p className="text-[12px] text-[var(--bid-muted)]">Lista montada pelas suas visitas, propostas, retornos, leads e cobranças.</p>}
        </div>
        <Escolhas rotulo="Período" opcoes={Object.keys(PERIODOS)} marcadas={[rotuloPeriodo]}
          onChange={(m) => m[0] && setPeriodo(PERIODOS[m[0] as keyof typeof PERIODOS])} />
      </div>

      {erro && <p className="text-[13px] text-[var(--bid-muted)]">Não foi possível montar a lista agora.</p>}
      {!erro && itens === null && <p className="text-[13px] text-[var(--bid-muted)]">Montando a lista…</p>}
      {!erro && itens !== null && lista.length === 0 && (
        <p className="text-[13px] text-[var(--bid-muted)]">{periodo === 'hoje' ? 'Nada pendente para hoje. Bom trabalho!' : 'Nada pendente nesta semana.'}</p>
      )}

      {lista.length > 0 && (
        <ul className="flex flex-col divide-y divide-[var(--bid-border)]">
          {lista.map((i) => (
            <li key={i.chave} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{i.titulo}</p>
                <p className="truncate text-[12px] text-[var(--bid-muted)]">{i.motivo}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {i.acao.externo ? (
                  <a href={i.acao.href} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-[34px] items-center rounded-md bg-[var(--bid-primary)] px-3 text-[12px] font-semibold text-white">
                    {i.acao.rotulo}
                  </a>
                ) : (
                  <Link href={i.acao.href}
                    className="inline-flex min-h-[34px] items-center rounded-md bg-[var(--bid-primary)] px-3 text-[12px] font-semibold text-white">
                    {i.acao.rotulo}
                  </Link>
                )}
                <button type="button" onClick={() => marcar(i.chave, 'feito')}
                  className="min-h-[34px] rounded-md border border-[var(--bid-border)] px-3 text-[12px] font-medium text-[var(--bid-text)]">
                  Feito
                </button>
                <button type="button" onClick={() => marcar(i.chave, 'adiar')}
                  className="min-h-[34px] rounded-md border border-[var(--bid-border)] px-3 text-[12px] font-medium text-[var(--bid-muted)]">
                  Adiar 1 dia
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
