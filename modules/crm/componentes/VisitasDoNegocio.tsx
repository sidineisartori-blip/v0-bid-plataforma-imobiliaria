'use client'

import { useEffect, useState } from 'react'
import AgendarVisita from '@/components/crm/AgendarVisita'
import { ROTULO_STATUS, formatarQuando, type StatusVisita } from '@/modules/crm/regras/visitas'
import { SecaoPainel } from './PainelDetalhe'

interface VisitaResumo {
  id: string
  status: string
  agendada_para: string
  local_encontro: string | null
  feedback_cliente: string | null
  interesse: number | null
  imovel: { titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
}

interface Props {
  solicitacaoId?: string
  negociacaoId?: string
  parceriaId?: string | null
  imovelFixo?: { id: string; titulo?: string | null } | null
  /** Lead perdido nao agenda (so mostra o que ja houve) */
  podeAgendar?: boolean
  onAlterado?: () => void
}

/** Visitas do lead ou da negociacao (as duas pontas da parceria veem as mesmas). */
export default function VisitasDoNegocio({ solicitacaoId, negociacaoId, parceriaId, imovelFixo, podeAgendar = true, onAlterado }: Props) {
  const [visitas, setVisitas] = useState<VisitaResumo[] | null>(null)
  const [recarga, setRecarga] = useState(0)

  // Inicio fixo ao montar: a URL nao pode mudar a cada render (refaria a busca sem parar)
  const [desde] = useState(() => new Date(Date.now() - 365 * 86400000).toISOString())
  const qs = new URLSearchParams({ de: desde })
  if (solicitacaoId) qs.set('solicitacao_id', solicitacaoId)
  if (negociacaoId) qs.set('negociacao_id', negociacaoId)
  if (parceriaId) qs.set('parceria_id', parceriaId)
  const url = `/api/visitas?${qs}`

  useEffect(() => {
    let vivo = true
    fetch(url)
      .then((r) => (r.ok ? r.json() : []))
      .then((j) => { if (vivo) setVisitas(j as VisitaResumo[]) })
      .catch(() => { if (vivo) setVisitas([]) })
    return () => { vivo = false }
  }, [url, recarga])

  return (
    <SecaoPainel titulo="Visitas">
      {visitas === null ? (
        <p className="text-[13px] text-[var(--bid-muted)]">Carregando…</p>
      ) : visitas.length === 0 ? (
        <p className="text-[13px] text-[var(--bid-muted)]">Nenhuma visita.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visitas.map((v) => (
            <li key={v.id} className="rounded-md border border-[var(--bid-border)] p-3">
              <p className="text-[14px] font-medium text-[var(--bid-text)]">
                {formatarQuando(v.agendada_para)} · {ROTULO_STATUS[v.status as StatusVisita] || v.status}
              </p>
              <p className="text-[13px] text-[var(--bid-muted)]">
                {v.imovel?.titulo || [v.imovel?.tipo_imovel, v.imovel?.bairro || v.imovel?.cidade].filter(Boolean).join(' · ') || 'Imóvel'}
                {v.local_encontro ? ` · ${v.local_encontro}` : ''}
              </p>
              {v.feedback_cliente && <p className="text-[13px] text-[var(--bid-text)]">“{v.feedback_cliente}”{v.interesse ? ` · interesse ${v.interesse}/5` : ''}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-[var(--bid-muted)]">Resultado da visita: registre na aba Agenda.</p>
      {podeAgendar && (
        <AgendarVisita
          solicitacaoId={solicitacaoId}
          negociacaoId={negociacaoId}
          imovelFixo={imovelFixo}
          onAgendada={() => { setRecarga((n) => n + 1); onAlterado?.() }}
        />
      )}
    </SecaoPainel>
  )
}
