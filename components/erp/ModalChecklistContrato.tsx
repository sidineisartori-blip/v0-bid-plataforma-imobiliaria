'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cliqueFora } from '@/components/ui/clique-fora'
import { Escolhas } from '@/components/ui/Escolhas'
import { cn } from '@/lib/utils'
import {
  ROTULO_RESPONSAVEL, feitosNaFase, itensDaFase, type FaseChecklist,
} from '@/modules/financeiro/regras/checklist-contrato'

const FASES: { fase: FaseChecklist; rotulo: string }[] = [
  { fase: 'entrada', rotulo: 'Entrada' },
  { fase: 'saida', rotulo: 'Saída' },
]

/**
 * Checklist de entrada e saída do contrato (0041). Itens fixos, responsável já definido:
 * o corretor só marca. Grava na hora; quem só lê (gestor) vê sem poder marcar.
 */
export default function ModalChecklistContrato({ contratoId, cliente, faseInicial = 'entrada', marcadosIniciais, podeAlterar, onClose }: {
  contratoId: string
  cliente: string
  faseInicial?: FaseChecklist
  marcadosIniciais: { fase: string; item: string }[]
  podeAlterar: boolean
  onClose: (mudou: boolean) => void
}) {
  const supabase = createClient()
  const [fase, setFase] = useState<FaseChecklist>(faseInicial)
  const [marcados, setMarcados] = useState(marcadosIniciais)
  const [salvando, setSalvando] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [mudou, setMudou] = useState(false)

  const itens = itensDaFase(fase)
  const feitos = feitosNaFase(marcados, fase)
  const marcado = (item: string) => marcados.some((m) => m.fase === fase && m.item === item)

  async function alternar(item: string) {
    if (!podeAlterar || salvando) return
    setErro(null)
    setSalvando(item)
    const estava = marcado(item)
    const r = estava
      ? await supabase.from('contrato_checklist').delete().eq('contrato_id', contratoId).eq('fase', fase).eq('item', item)
      : await supabase.from('contrato_checklist').insert({ contrato_id: contratoId, fase, item })
    setSalvando(null)
    if (r.error) { setErro('Não foi possível salvar. Tente de novo.'); return }
    setMudou(true)
    setMarcados((ms) => (estava ? ms.filter((m) => !(m.fase === fase && m.item === item)) : [...ms, { fase, item }]))
  }

  const fechar = () => onClose(mudou)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" {...cliqueFora(fechar)}>
      <div role="dialog" aria-modal="true" aria-labelledby="checklist-titulo" className="flex max-h-[90vh] w-full max-w-[560px] flex-col rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="checklist-titulo" className="text-[17px] font-bold text-[var(--bid-text)]">Checklist do contrato</h2>
          <button type="button" onClick={fechar} aria-label="Fechar" className="min-h-[32px] px-2 text-[18px] text-[var(--bid-muted)]">×</button>
        </div>
        <p className="mb-3 text-[13px] text-[var(--bid-muted)]">
          {cliente}. {podeAlterar ? 'Toque no item para marcar.' : 'Só quem cuida do contrato marca os itens.'}
        </p>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Escolhas
            rotulo="Fase do checklist"
            opcoes={FASES.map((f) => f.rotulo)}
            marcadas={[FASES.find((f) => f.fase === fase)!.rotulo]}
            onChange={([r]) => setFase(FASES.find((f) => f.rotulo === r)?.fase ?? 'entrada')}
          />
          <span className="text-[13px] font-semibold tabular-nums text-[var(--bid-text-2)]">{feitos} de {itens.length}</span>
        </div>
        {erro && <p role="alert" className="mb-2 text-[13px] text-destructive">{erro}</p>}
        <ul className="-mx-1 flex flex-col gap-1 overflow-y-auto px-1">
          {itens.map((i) => {
            const on = marcado(i.chave)
            return (
              <li key={i.chave}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!podeAlterar || salvando === i.chave}
                  onClick={() => alternar(i.chave)}
                  className={cn(
                    'flex min-h-[48px] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors',
                    on ? 'border-[var(--color-green)]/40 bg-[var(--color-green)]/5' : 'border-[var(--bid-border)] bg-[var(--bid-surface)]',
                    podeAlterar && 'hover:border-[var(--bid-primary)]',
                    'disabled:cursor-default disabled:opacity-100',
                  )}
                >
                  <span className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded border',
                    on ? 'border-[var(--color-green)] bg-[var(--color-green)] text-white' : 'border-[var(--bid-border-strong)]',
                  )}>
                    {on && <Check className="size-3.5" />}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className={cn('text-[14px] text-[var(--bid-text)]', on && 'text-[var(--bid-text-2)] line-through')}>{i.rotulo}</span>
                    <span className="text-[12px] text-[var(--bid-muted)]">Responsável: {ROTULO_RESPONSAVEL[i.responsavel]}</span>
                  </span>
                </button>
                {(i.chave === 'entrega_chaves' || i.chave === 'chaves_devolvidas') && (
                  <a href={`/imprimir/contrato/${contratoId}?doc=${i.chave === 'entrega_chaves' ? 'entrega' : 'devolucao'}`} target="_blank" rel="noopener"
                    className="mt-1 inline-block pl-8 text-[13px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline">
                    Imprimir termo de {i.chave === 'entrega_chaves' ? 'entrega' : 'devolução'} das chaves
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
