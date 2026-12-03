'use client'

import { MOTIVOS_PERDA, motivoParaReativar, type MotivoPerda } from '@/modules/crm/regras/leads'
import type { Lead } from './LeadKanbanClient'

interface Props {
  leads: Lead[]
  visao: 'reativar' | 'perdidos'
  onAbrir: (lead: Lead) => void
}

function data(iso?: string | null) {
  return iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—'
}

/** Listas "Para reativar" e "Perdidos" (fora do quadro Kanban). */
export default function LeadsFiltrados({ leads, visao, onAbrir }: Props) {
  const agora = new Date()
  const lista = visao === 'perdidos'
    ? leads.filter((l) => l.status === 'perdida').sort((a, b) => (b.perdida_em || '').localeCompare(a.perdida_em || ''))
    : leads.filter((l) => motivoParaReativar(l, agora))

  if (!lista.length) {
    return (
      <p className="rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-4 py-10 text-center text-[14px] text-[var(--bid-muted)]">
        {visao === 'perdidos'
          ? 'Nenhum lead perdido.'
          : 'Nada para reativar: nenhum perdido há 30 a 180 dias e nenhum ativo parado há mais de 30 dias.'}
      </p>
    )
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {lista.map((l) => {
        const motivo = motivoParaReativar(l, agora)
        return (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => onAbrir(l)}
              className="flex w-full flex-col gap-1 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4 text-left hover:border-[var(--bid-primary)]"
            >
              <span className="text-[14px] font-semibold text-[var(--bid-text)]">{l.cliente_nome}</span>
              <span className="text-[13px] text-[var(--bid-muted)]">
                {[l.tipo_negocio, l.tipo_imovel, l.cidade].filter(Boolean).join(' · ')}
              </span>
              {l.status === 'perdida' ? (
                <span className="text-[12px] text-amber-800">
                  Perdido em {data(l.perdida_em)}
                  {l.motivo_perda ? ` — ${MOTIVOS_PERDA[l.motivo_perda as MotivoPerda] || l.motivo_perda}` : ''}
                </span>
              ) : (
                <span className="text-[12px] text-amber-800">
                  {motivo === 'sem_interacao' ? `Sem contato desde ${data(l.ultima_interacao_em || l.created_at)}` : ''}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
