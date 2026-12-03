'use client'

import { useState } from 'react'
import { SecaoPainel } from './PainelDetalhe'

export const CHECKLIST_ITEMS = [
  'Matricula atualizada do imovel',
  'Certidoes do proprietario',
  'Documentos do comprador/locatario',
  'Contrato elaborado',
  'Contrato assinado via Certisign',
  'Registro em cartorio',
]

interface Props {
  onConcluir: () => void
  carregando: boolean
}

/**
 * Checklist de documentacao da etapa Proposta (PRD 7.1). Concluir so com tudo marcado.
 * O estado nao e salvo (igual a tela anterior): ver IMP-09 no inventario.
 */
export default function ChecklistDocumentacao({ onConcluir, carregando }: Props) {
  const [marcados, setMarcados] = useState<boolean[]>(() => CHECKLIST_ITEMS.map(() => false))
  const todos = marcados.every(Boolean)

  return (
    <SecaoPainel titulo="Checklist de documentação">
      <div className="flex flex-col gap-2">
        {CHECKLIST_ITEMS.map((item, i) => (
          <label key={item} className="flex min-h-[32px] cursor-pointer items-center gap-3 text-[14px] text-[var(--bid-text)]">
            <input
              type="checkbox"
              checked={marcados[i]}
              onChange={() => setMarcados((m) => m.map((v, j) => (j === i ? !v : v)))}
              className="h-4 w-4 accent-green-600"
            />
            <span className={marcados[i] ? 'text-green-800' : undefined}>{item}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={onConcluir}
        disabled={!todos || carregando}
        className="mt-2 min-h-[40px] w-full rounded-md bg-green-700 text-[14px] font-semibold text-white disabled:opacity-40"
      >
        Concluir negociação
      </button>
    </SecaoPainel>
  )
}
