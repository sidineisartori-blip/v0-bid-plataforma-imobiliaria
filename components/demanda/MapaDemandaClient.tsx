'use client'

import { useMemo, useState } from 'react'

export interface CelulaDemanda {
  cidade: string
  bairro: string
  pedidos: number
  ofertas: number
  orcamentoMediano: number | null
  tipos: string[]
}

const brl = (n: number | null) => (n ? `R$ ${Math.round(n).toLocaleString('pt-BR')}` : '—')
const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// Escala sequencial de ouro: mais pedidos = mais intenso
function calor(pedidos: number, max: number) {
  const t = max ? pedidos / max : 0
  return `rgba(29,78,216, ${0.08 + t * 0.72})`
}

export default function MapaDemandaClient({ celulas, cidadeInicial }: { celulas: CelulaDemanda[]; cidadeInicial: string | null }) {
  const cidades = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of celulas) m.set(c.cidade, (m.get(c.cidade) || 0) + c.pedidos)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [celulas])

  const inicial = cidades.find(([c]) => cidadeInicial && semAcento(c) === semAcento(cidadeInicial))?.[0] || cidades[0]?.[0] || ''
  const [cidade, setCidade] = useState(inicial)
  const [sel, setSel] = useState<CelulaDemanda | null>(null)

  const daCidade = celulas.filter((c) => c.cidade === cidade).sort((a, b) => b.pedidos - a.pedidos)
  const max = Math.max(0, ...daCidade.map((c) => c.pedidos))
  const reprimida = [...daCidade].sort((a, b) => (b.pedidos - b.ofertas) - (a.pedidos - a.ofertas)).filter((c) => c.pedidos > c.ofertas).slice(0, 5)

  return (
    <div className="bid-pagina" style={{ padding: 32, display: 'grid', gap: 20, color: 'var(--color-text)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: 0 }}>Mapa de Demanda</h1>
          <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: '4px 0 0' }}>
            Pedidos ativos de clientes por bairro × imóveis disponíveis. Quanto mais forte a cor, maior a procura.
          </p>
        </div>
        <label style={{ fontSize: 12, color: 'var(--color-muted)' }}>
          Cidade{' '}
          <select value={cidade} onChange={(e) => { setCidade(e.target.value); setSel(null) }}
            style={{ marginLeft: 6, background: 'var(--color-dark-3)', border: '1px solid var(--color-dark-4)', color: 'var(--color-text)', padding: '6px 10px', borderRadius: 8 }}>
            {cidades.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
          </select>
        </label>
      </div>

      {daCidade.length === 0 ? (
        <p style={{ color: 'var(--color-muted)' }}>Ainda não há pedidos ativos.</p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
            {daCidade.map((c) => (
              <button key={c.bairro} type="button" onClick={() => setSel(c)}
                aria-label={`${c.bairro}: ${c.pedidos} pedidos, ${c.ofertas} imóveis`}
                style={{
                  textAlign: 'left', padding: '12px 12px 10px', borderRadius: 8, cursor: 'pointer',
                  background: calor(c.pedidos, max), color: c.pedidos / (max || 1) > 0.55 ? '#FFFFFF' : 'var(--color-text)',
                  border: sel?.bairro === c.bairro ? '2px solid var(--color-text)' : '1px solid var(--color-dark-4)',
                }}>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.bairro}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, marginTop: 4 }}>{c.pedidos}</span>
                <span style={{ fontSize: 11, opacity: 0.85 }}>pedidos · {c.ofertas} imóve{c.ofertas === 1 ? 'l' : 'is'}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--color-muted)' }}>
            <span>menos procura</span>
            <span aria-hidden style={{ width: 160, height: 8, borderRadius: 8, background: 'linear-gradient(90deg, rgba(29,78,216,0.08), rgba(29,78,216,0.8))' }} />
            <span>mais procura</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            <section style={{ border: '1px solid var(--color-dark-4)', borderRadius: 8, padding: 16, background: 'var(--color-dark-2)' }}>
              <h2 style={{ fontSize: 14, margin: '0 0 10px' }}>{sel ? sel.bairro : 'Selecione um bairro'}</h2>
              {sel ? (
                <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 14px', fontSize: 13 }}>
                  <dt style={{ color: 'var(--color-muted)' }}>Pedidos ativos</dt><dd style={{ margin: 0 }}>{sel.pedidos}</dd>
                  <dt style={{ color: 'var(--color-muted)' }}>Imóveis disponíveis</dt><dd style={{ margin: 0 }}>{sel.ofertas}</dd>
                  <dt style={{ color: 'var(--color-muted)' }}>Orçamento mediano</dt><dd style={{ margin: 0 }}>{brl(sel.orcamentoMediano)}</dd>
                  <dt style={{ color: 'var(--color-muted)' }}>Mais procurados</dt><dd style={{ margin: 0 }}>{sel.tipos.join(', ') || '—'}</dd>
                </dl>
              ) : <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: 0 }}>Clique em um bairro do mapa para ver o perfil da demanda.</p>}
            </section>
            <section style={{ border: '1px solid var(--color-dark-4)', borderRadius: 8, padding: 16, background: 'var(--color-dark-2)' }}>
              <h2 style={{ fontSize: 14, margin: '0 0 10px' }}>Onde captar primeiro</h2>
              {reprimida.length ? (
                <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: 'grid', gap: 6 }}>
                  {reprimida.map((c) => <li key={c.bairro}><strong>{c.bairro}</strong>: {c.pedidos - c.ofertas} pedido{c.pedidos - c.ofertas === 1 ? '' : 's'} sem imóvel{c.orcamentoMediano ? ` · até ${brl(c.orcamentoMediano)}` : ''}</li>)}
                </ol>
              ) : <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: 0 }}>A oferta cobre a demanda nesta cidade.</p>}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
