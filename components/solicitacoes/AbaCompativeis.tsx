'use client'

import { useEffect, useState } from 'react'
import AcoesImovelSugerido from './AcoesImovelSugerido'

interface Props {
  solicitacaoId: string
  /** A aba fica montada depois de aberta (nao recarrega ao trocar de aba) */
  oculto?: boolean
}

/**
 * Aba "Compatíveis" do pedido: imoveis com score >= 70, enviar/recusar ao
 * cliente e "Tenho interesse". Extraida do ModalSolicitacao (Fase 2, Etapa 5).
 */
export default function AbaCompativeis({ solicitacaoId, oculto = false }: Props) {
  const [compativeis, setCompativeis] = useState<Record<string, unknown>[]>([])
  const [compativeisLoading, setCompativeisLoading] = useState(true)
  const [compativeisErro, setCompativeisErro] = useState('')
  // Fase 2 (D3): recusados pelo cliente ficam escondidos so nesta lista; o score nao muda
  const [mostrarRecusados, setMostrarRecusados] = useState(false)
  const qtdRecusados = compativeis.filter((c) => c.recusado).length
  const visiveis = mostrarRecusados ? compativeis : compativeis.filter((c) => !c.recusado)
  const atualizarCompativel = (id: string, mudanca: Record<string, unknown>) =>
    setCompativeis((lista) => lista.map((c) => (c.id === id ? { ...c, ...mudanca } : c)))
  const [matchLoading, setMatchLoading] = useState<string | null>(null)
  const [matchFeito, setMatchFeito] = useState<Set<string>>(new Set())
  const [matchErro, setMatchErro] = useState('')

  async function fetchCompativeis() {
    setCompativeisLoading(true)
    setCompativeisErro('')
    try {
      const res = await fetch(`/api/matching/preview?solicitacaoId=${solicitacaoId}`)
      if (!res.ok) throw new Error('Erro ao buscar compatíveis')
      const json = await res.json()
      setCompativeis(json.compativeis || [])
      const jaFeitos = new Set<string>(
        (json.compativeis || []).filter((c: Record<string, unknown>) => c.jaTemMatch).map((c: Record<string, unknown>) => c.id as string)
      )
      setMatchFeito(jaFeitos)
    } catch {
      setCompativeisErro('Não foi possível carregar os imóveis compatíveis. Tente novamente.')
    }
    setCompativeisLoading(false)
  }

  async function proporParceria(imovelId: string) {
    setMatchLoading(imovelId)
    setMatchErro('')
    try {
      const res = await fetch('/api/matching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imovelId, solicitacaoId }),
      })
      if (res.ok) {
        setMatchFeito((prev) => new Set(prev).add(imovelId))
      } else {
        const data = await res.json()
        setMatchErro(data.error || 'Erro ao registrar interesse.')
      }
    } catch {
      setMatchErro('Falha na conexão. Verifique sua internet.')
    }
    setMatchLoading(null)
  }

  // Carrega ao abrir a aba (a primeira carga nao passa por fetchCompativeis: evita setState sincrono no efeito)
  useEffect(() => {
    let vivo = true
    fetch(`/api/matching/preview?solicitacaoId=${solicitacaoId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Erro ao buscar compatíveis')
        const json = await res.json()
        if (!vivo) return
        const lista = (json.compativeis || []) as Record<string, unknown>[]
        setCompativeis(lista)
        setMatchFeito(new Set(lista.filter((c) => c.jaTemMatch).map((c) => c.id as string)))
      })
      .catch(() => { if (vivo) setCompativeisErro('Não foi possível carregar os imóveis compatíveis. Tente novamente.') })
      .finally(() => { if (vivo) setCompativeisLoading(false) })
    return () => { vivo = false }
  }, [solicitacaoId])

  return (
    <div hidden={oculto} style={{ padding: '24px', display: oculto ? 'none' : 'flex', flexDirection: 'column', gap: '12px' }}>
      {compativeisLoading && (
        <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Calculando compatibilidades...</p>
      )}
      {compativeisErro && (
        <div style={{ backgroundColor: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.25)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ fontSize: '13px', color: '#DC2626', margin: 0 }}>{compativeisErro}</p>
          <button type="button" onClick={fetchCompativeis} style={{ fontSize: 12, color: '#DC2626', background: 'none', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer' }}>Tentar novamente</button>
        </div>
      )}
      {matchErro && (
        <p style={{ fontSize: '12px', color: '#DC2626', margin: 0 }}>{matchErro}</p>
      )}
      {!compativeisLoading && !compativeisErro && compativeis.length === 0 && (
        <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Nenhum imóvel compatível encontrado (score ≥ 70).</p>
      )}
      {qtdRecusados > 0 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#475569' }}>
          <input type="checkbox" checked={mostrarRecusados} onChange={(e) => setMostrarRecusados(e.target.checked)} />
          Mostrar recusados pelo cliente ({qtdRecusados})
        </label>
      )}
      {visiveis.map((im) => {
        const id = im.id as string
        const jaFeito = matchFeito.has(id)
        return (
          <div key={id} style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>{im.titulo as string}</span>
                <span style={{ fontSize: '11px', backgroundColor: 'rgba(29,78,216,0.15)', color: '#1D4ED8', padding: '2px 6px', borderRadius: '8px' }}>Score {im.score as number}%</span>
                {!!(im.corretor as Record<string, unknown>)?.nome && (
                  <span style={{ fontSize: '11px', color: '#64748B' }}>via {(im.corretor as Record<string, unknown>).nome as string}</span>
                )}
              </div>
              <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                {im.tipo_imovel as string} · {im.tipo_negocio as string} · {im.cidade as string}
                {im.valor ? ` · R$ ${(im.valor as number).toLocaleString('pt-BR')}` : ''}
                {im.quartos ? ` · ${im.quartos as number}q` : ''}
                {im.bairro ? ` · ${im.bairro as string}` : ''}
              </p>
              {(
                <AcoesImovelSugerido
                  solicitacaoId={solicitacaoId}
                  imovelId={id}
                  enviado={!!im.enviado}
                  recusado={!!im.recusado}
                  motivoRecusa={(im.motivoRecusa as string | null) ?? null}
                  onAlterado={(m) => atualizarCompativel(id, m)}
                />
              )}
            </div>
            <button
              type="button"
              disabled={jaFeito || matchLoading === id}
              onClick={() => proporParceria(id)}
              style={{
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                borderRadius: '8px',
                border: jaFeito ? '1px solid #3d5a3e' : '1px solid #1D4ED8',
                backgroundColor: jaFeito ? 'rgba(21,128,61,0.1)' : 'transparent',
                color: jaFeito ? '#15803D' : '#1D4ED8',
                cursor: jaFeito ? 'default' : 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {matchLoading === id ? 'Enviando...' : jaFeito ? '✓ Interesse enviado' : 'Tenho interesse'}
            </button>
          </div>
        )
      })}
    </div>
  )
}
