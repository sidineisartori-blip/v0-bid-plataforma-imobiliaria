'use client'

import { useState } from 'react'
import type { Oportunidade } from '@/lib/oportunidades'
import type { BandaMatch } from '@/lib/matching'

const FAIXAS: { id: BandaMatch; nome: string; faixa: string; cor: string }[] = [
  { id: 'forte', nome: 'Forte', faixa: '80–100%', cor: '#5CB88A' },
  { id: 'medio', nome: 'Médio', faixa: '51–79%', cor: '#C9A84C' },
  { id: 'fraco', nome: 'Fraco', faixa: 'até 50%', cor: '#9B9690' },
]
const brl = (n: number | null) => (n ? `R$ ${Number(n).toLocaleString('pt-BR')}` : '')

// Painel de oportunidades (PRD 5.3) — dados do outro lado ficam em sigilo
export default function PainelOportunidades({ oportunidades }: { oportunidades: Oportunidade[] }) {
  const [faixa, setFaixa] = useState<BandaMatch>(oportunidades.some((o) => o.banda === 'forte') ? 'forte' : 'medio')
  const [propostos, setPropostos] = useState<Set<string>>(new Set(oportunidades.filter((o) => o.jaProposto).map((o) => o.chave)))
  const [enviando, setEnviando] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  const lista = oportunidades.filter((o) => o.banda === faixa)

  async function propor(o: Oportunidade) {
    setEnviando(o.chave); setErro('')
    const res = await fetch('/api/matching', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imovelId: o.imovelId, solicitacaoId: o.solicitacaoId }),
    })
    const j = await res.json().catch(() => ({}))
    setEnviando(null)
    if (!res.ok) { setErro(j.error || 'Não foi possível criar o match.'); return }
    setPropostos((p) => new Set(p).add(o.chave))
  }

  return (
    <section aria-labelledby="oport-titulo" style={{ margin: '24px 32px 0', border: '1px solid var(--color-dark-4, #2E2E30)', borderRadius: 2, background: 'var(--color-dark-2, #18181A)' }}>
      <div style={{ padding: '16px 18px 0' }}>
        <h2 id="oport-titulo" style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 18, margin: 0, color: 'var(--color-text, #F0EDE6)' }}>Oportunidades de match</h2>
        <p style={{ fontSize: 12, color: 'var(--color-muted, #9B9690)', margin: '4px 0 12px' }}>
          Pedidos e imóveis de outros corretores compatíveis com o seu inventário. Os contatos só são liberados após aceite mútuo.
        </p>
        <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-dark-4, #2E2E30)' }}>
          {FAIXAS.map((f) => {
            const n = oportunidades.filter((o) => o.banda === f.id).length
            return (
              <button key={f.id} role="tab" aria-selected={faixa === f.id} onClick={() => setFaixa(f.id)} type="button"
                style={{ padding: '8px 14px', fontSize: 13, cursor: 'pointer', background: 'transparent', border: 'none', borderBottom: faixa === f.id ? `2px solid ${f.cor}` : '2px solid transparent', color: faixa === f.id ? f.cor : 'var(--color-muted, #9B9690)', fontWeight: faixa === f.id ? 600 : 400 }}>
                {f.nome} <span style={{ fontSize: 11, opacity: 0.8 }}>({f.faixa}) · {n}</span>
              </button>
            )
          })}
        </div>
      </div>
      {erro && <p role="alert" style={{ color: '#E05C5C', fontSize: 12, margin: '10px 18px 0' }}>{erro}</p>}
      <div style={{ maxHeight: 360, overflowY: 'auto', padding: '8px 18px 16px' }}>
        {lista.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--color-muted, #9B9690)', padding: '12px 0' }}>Nenhuma oportunidade nesta faixa.</p>
        ) : lista.map((o) => {
          const f = FAIXAS.find((x) => x.id === o.banda)!
          const feito = propostos.has(o.chave)
          return (
            <div key={o.chave} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--color-dark-3, #232324)', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 20, fontWeight: 700, color: f.cor, minWidth: 52 }}>{o.score}%</span>
              <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text, #F0EDE6)' }}>
                  {o.meuLado === 'imovel' ? 'Pedido compatível' : 'Imóvel compatível'}: {[o.outro.tipo_imovel, o.outro.tipo_negocio, o.outro.bairro || o.outro.cidade].filter(Boolean).join(' · ')}
                  {o.outro.valor ? ` · ${o.meuLado === 'imovel' ? 'até ' : ''}${brl(o.outro.valor)}` : ''}
                  {o.outro.quartos ? ` · ${o.outro.quartos}q` : ''}
                </p>
                <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--color-muted, #9B9690)' }}>com: {o.meuTitulo}</p>
              </div>
              <button type="button" disabled={feito || enviando === o.chave} onClick={() => propor(o)}
                style={{ fontSize: 12, padding: '6px 12px', borderRadius: 2, cursor: feito ? 'default' : 'pointer', border: feito ? '1px solid var(--color-dark-4, #2E2E30)' : 'none', background: feito ? 'transparent' : 'var(--color-gold, #C9A84C)', color: feito ? 'var(--color-muted, #9B9690)' : 'var(--color-dark, #0E0E0F)', fontWeight: 600 }}>
                {feito ? 'Match criado' : enviando === o.chave ? 'Criando...' : 'Criar match'}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
