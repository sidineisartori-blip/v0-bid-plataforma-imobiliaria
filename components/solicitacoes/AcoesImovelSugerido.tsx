'use client'

import { useState } from 'react'
import { MOTIVOS_RECUSA, type MotivoRecusa } from '@/modules/crm/regras/leads'

interface Props {
  solicitacaoId: string
  imovelId: string
  enviado: boolean
  recusado: boolean
  motivoRecusa?: string | null
  /** Atualiza a lista depois de enviar, recusar ou desfazer */
  onAlterado: (mudanca: { enviado?: boolean; recusado?: boolean; motivoRecusa?: string | null }) => void
}

const botao: React.CSSProperties = {
  padding: '6px 12px', fontSize: 12, fontWeight: 600, borderRadius: 8,
  border: '1px solid #CBD5E1', backgroundColor: 'transparent', color: '#334155', cursor: 'pointer', whiteSpace: 'nowrap',
}

/**
 * "Enviei ao cliente" e "Cliente recusou" num imovel sugerido para o pedido.
 * Recusado so some desta lista (decisao D3): o score e o matching nao mudam.
 */
export default function AcoesImovelSugerido({ solicitacaoId, imovelId, enviado, recusado, motivoRecusa, onAlterado }: Props) {
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState<MotivoRecusa | ''>('')
  const [detalhe, setDetalhe] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function chamar(url: string, corpo: Record<string, unknown>) {
    setErro(null)
    setSalvando(true)
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return false }
      return true
    } catch {
      setErro('Sem conexão.')
      return false
    } finally {
      setSalvando(false)
    }
  }

  async function enviar() {
    if (await chamar(`/api/solicitacoes/${solicitacaoId}/enviar-imovel`, { imovel_id: imovelId })) onAlterado({ enviado: true })
  }
  async function recusar() {
    if (await chamar(`/api/solicitacoes/${solicitacaoId}/recusar-imovel`, { imovel_id: imovelId, motivo, detalhe })) {
      setRecusando(false)
      onAlterado({ recusado: true, motivoRecusa: motivo })
    }
  }
  async function desfazer() {
    if (await chamar(`/api/solicitacoes/${solicitacaoId}/recusar-imovel`, { imovel_id: imovelId, reconsiderar: true })) {
      onAlterado({ recusado: false, motivoRecusa: null })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {enviado
          ? <span style={{ fontSize: 12, color: '#15803D', fontWeight: 600 }}>✓ Enviado ao cliente</span>
          : <button type="button" style={botao} disabled={salvando} onClick={enviar}>Enviei ao cliente</button>}
        {recusado ? (
          <>
            <span style={{ fontSize: 12, color: '#B91C1C', fontWeight: 600 }}>
              Recusado{motivoRecusa && motivoRecusa in MOTIVOS_RECUSA ? ` — ${MOTIVOS_RECUSA[motivoRecusa as MotivoRecusa]}` : ''}
            </span>
            <button type="button" style={botao} disabled={salvando} onClick={desfazer}>Desfazer recusa</button>
          </>
        ) : !recusando && (
          <button type="button" style={{ ...botao, color: '#B91C1C', borderColor: '#FECACA' }} disabled={salvando} onClick={() => setRecusando(true)}>
            Cliente recusou
          </button>
        )}
      </div>

      {recusando && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <select
            aria-label="Motivo da recusa"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value as MotivoRecusa | '')}
            style={{ minHeight: 36, border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 8px', fontSize: 13 }}
          >
            <option value="">Motivo da recusa…</option>
            {Object.entries(MOTIVOS_RECUSA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input
            aria-label="Detalhe da recusa"
            value={detalhe}
            maxLength={500}
            onChange={(e) => setDetalhe(e.target.value)}
            placeholder={motivo === 'outro' ? 'Descreva o motivo' : 'Detalhe (opcional)'}
            style={{ minHeight: 36, border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 8px', fontSize: 13 }}
          />
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button type="button" style={{ ...botao, border: 'none', color: '#64748B' }} onClick={() => { setRecusando(false); setErro(null) }}>Cancelar</button>
            <button
              type="button"
              style={{ ...botao, backgroundColor: '#B91C1C', color: '#FFFFFF', borderColor: '#B91C1C' }}
              disabled={salvando || !motivo || (motivo === 'outro' && !detalhe.trim())}
              onClick={recusar}
            >
              {salvando ? 'Salvando…' : 'Registrar recusa'}
            </button>
          </div>
        </div>
      )}
      {erro && <p role="alert" style={{ fontSize: 12, color: '#DC2626', margin: 0 }}>{erro}</p>}
    </div>
  )
}
