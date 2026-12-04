'use client'

import { useCallback, useEffect, useState } from 'react'
import { SecaoPainel } from '@/modules/crm/componentes/PainelDetalhe'
import CartaoComissao from './CartaoComissao'
import type { ComissaoTela } from '../servicos/comissoes-servidor'

/**
 * Secao "Comissao" do painel da negociacao. A comissao nasce no fechamento
 * (prevista); antes disso a secao so explica. Na parceria, mostra o seu lado.
 */
export default function ComissaoNegocio({ negociacaoId, fechado }: { negociacaoId: string; fechado: boolean }) {
  const [dados, setDados] = useState<{ comissoes: ComissaoTela[]; gestao: boolean; financeiro?: boolean; usuarioId: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const r = await fetch(`/api/negociacoes/${negociacaoId}/comissao`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível carregar a comissão.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    }
  }, [negociacaoId])

  useEffect(() => { carregar() }, [carregar])

  if (!dados && !erro) return null
  const lista = dados?.comissoes || []
  if (!lista.length && !fechado) return null

  return (
    <SecaoPainel titulo="Comissão">
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      {dados && !lista.length && (
        <p className="text-[13px] text-[var(--bid-muted)]">A comissão aparece aqui alguns minutos depois do fechamento.</p>
      )}
      {dados && lista.map((c) => (
        <CartaoComissao key={c.id} c={c} gestao={dados.gestao} financeiro={!!dados.financeiro} usuarioId={dados.usuarioId} onAlterado={carregar} />
      ))}
    </SecaoPainel>
  )
}
