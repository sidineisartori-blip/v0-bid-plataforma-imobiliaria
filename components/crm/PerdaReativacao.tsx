'use client'

import { useState } from 'react'
import { MOTIVOS_PERDA, type MotivoPerda } from '@/modules/crm/regras/leads'

interface Props {
  lead: { id: string; status: string | null; perdida_em?: string | null; motivo_perda?: string | null }
  /** Chamado depois de marcar como perdido ou reativar (fechar modal e recarregar) */
  onAlterado: (mensagem: string) => void
}

const campo = 'w-full rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 py-2 text-[14px] text-[var(--bid-text)] outline-none focus:border-[var(--bid-primary)]'

/** Marcar lead como perdido (com motivo) ou reativar um lead perdido. */
export default function PerdaReativacao({ lead, onAlterado }: Props) {
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState<MotivoPerda | ''>('')
  const [detalhe, setDetalhe] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(metodo: 'POST' | 'DELETE') {
    setErro(null)
    setSalvando(true)
    try {
      const r = await fetch(`/api/solicitacoes/${lead.id}/perda`, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: metodo === 'POST' ? JSON.stringify({ motivo, detalhe }) : undefined,
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return }
      onAlterado(metodo === 'POST' ? 'Lead marcado como perdido' : 'Lead reativado: voltou para "Em Contato"')
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  if (lead.status === 'perdida') {
    const quando = lead.perdida_em ? new Date(lead.perdida_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : null
    return (
      <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-3">
        <p className="text-[13px] text-amber-900">
          Lead perdido{quando ? ` em ${quando}` : ''}
          {lead.motivo_perda ? ` — ${MOTIVOS_PERDA[lead.motivo_perda as MotivoPerda] || lead.motivo_perda}` : ''}.
        </p>
        {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}
        <button
          type="button"
          onClick={() => enviar('DELETE')}
          disabled={salvando}
          className="min-h-[40px] self-start rounded-md bg-[var(--bid-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {salvando ? 'Reativando…' : 'Reativar lead'}
        </button>
      </div>
    )
  }

  if (lead.status !== 'ativa') return null

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="min-h-[40px] self-start rounded-md border border-red-200 px-4 text-[13px] font-medium text-red-700 hover:bg-red-50"
      >
        Marcar como perdido
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-red-200 p-3">
      <p className="text-[13px] font-semibold text-[var(--bid-text)]">Marcar como perdido</p>
      <p className="text-[12px] text-[var(--bid-muted)]">O lead sai do quadro e os follow-ups automáticos param. Dá para reativar depois.</p>
      <label className="text-[12px] font-medium text-[var(--bid-muted)]" htmlFor={`perda-motivo-${lead.id}`}>Motivo</label>
      <select id={`perda-motivo-${lead.id}`} className={campo} value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoPerda | '')}>
        <option value="">Escolha…</option>
        {Object.entries(MOTIVOS_PERDA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <textarea
        rows={2}
        maxLength={500}
        className={campo}
        value={detalhe}
        onChange={(e) => setDetalhe(e.target.value)}
        placeholder={motivo === 'outro' ? 'Descreva o motivo' : 'Detalhe (opcional)'}
        aria-label="Detalhe do motivo"
      />
      {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="min-h-[36px] px-3 text-[13px] text-[var(--bid-muted)]" onClick={() => { setAberto(false); setErro(null) }}>Cancelar</button>
        <button
          type="button"
          onClick={() => enviar('POST')}
          disabled={salvando || !motivo || (motivo === 'outro' && !detalhe.trim())}
          className="min-h-[36px] rounded-md bg-red-700 px-3 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {salvando ? 'Salvando…' : 'Confirmar perda'}
        </button>
      </div>
    </div>
  )
}
