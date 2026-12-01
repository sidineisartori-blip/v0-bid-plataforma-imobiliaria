'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'

interface Lead { id: string; tipo_imovel: string | null; tipo_negocio: string | null; cidade: string | null; bairro?: string | null; bairro_desejado?: string | null; valor?: number | null; valor_max?: number | null }
interface Alerta { id: string; titulo: string; mensagem: string | null; created_at: string; imovel: Lead | null; solicitacao: Lead | null }
interface Corretor {
  id: string; full_name: string | null; city: string | null; score: number | null; score_a: number | null; score_v: number | null; score_q: number | null
  strikes: number; leads_bloqueados_ate: string | null; score_calculado_em: string | null
}

const cor = { fundo: '#0E0E0F', card: '#181819', borda: '#232324', texto: '#F0EDE6', mudo: '#9B9690', ouro: '#C9A84C', verm: '#E05C5C', verde: '#5CB88A' }
const input: React.CSSProperties = { background: '#232324', border: `1px solid ${cor.borda}`, color: cor.texto, borderRadius: 2, padding: '8px 10px', fontSize: 13 }
const btn: React.CSSProperties = { background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 2, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const fmt = (n: number | null | undefined) => (n == null ? '—' : Number(n).toFixed(0))
const brl = (n: number | null | undefined) => (n ? `R$ ${Number(n).toLocaleString('pt-BR')}` : '')

export default function DistribuicaoClient() {
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [corretores, setCorretores] = useState<Corretor[]>([])
  const [carregando, setCarregando] = useState(true)
  const [msg, setMsg] = useState('')
  const [escolha, setEscolha] = useState<Record<string, string>>({})
  const [strike, setStrike] = useState({ corretorId: '', motivo: 'Imóvel vendido/locado mas ainda ativo na plataforma', imovelId: '' })

  const carregar = useCallback(async () => {
    setCarregando(true)
    const res = await fetch('/api/admin/distribuicao')
    if (res.status === 401) { window.location.href = '/admin/login'; return }
    const j = await res.json()
    setAlertas(j.alertas || []); setCorretores(j.corretores || [])
    setCarregando(false)
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function acao(body: object, ok: string) {
    setMsg('')
    const res = await fetch('/api/admin/distribuicao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await res.json().catch(() => ({}))
    setMsg(res.ok ? ok : j.error || 'Erro')
    if (res.ok) carregar()
  }

  const bloqueado = (c: Corretor) => !!c.leads_bloqueados_ate && new Date(c.leads_bloqueados_ate) > new Date()

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '32px 16px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gap: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Link href="/admin/painel" style={{ color: cor.mudo, fontSize: 13 }}>← Painel</Link>
            <h1 style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 24, margin: '6px 0 0' }}>Distribuição de leads e Score</h1>
          </div>
          <button style={btn} onClick={() => acao({ acao: 'recalcular' }, 'Scores recalculados.')}>Recalcular scores</button>
        </div>
        {msg && <p role="status" style={{ margin: 0, color: cor.ouro, fontSize: 13 }}>{msg}</p>}

        <section>
          <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>Redirecionamento manual ({alertas.length})</h2>
          <p style={{ fontSize: 12, color: cor.mudo, margin: '0 0 12px' }}>Leads da home sem corretor elegível (score, cota 2x ou trava). PRD 5.3.</p>
          {carregando ? <p style={{ color: cor.mudo }}>Carregando...</p> : alertas.length === 0 ? (
            <p style={{ color: cor.mudo, fontSize: 13 }}>Nenhum lead aguardando redirecionamento.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {alertas.map((a) => {
                const l = a.imovel || a.solicitacao
                return (
                  <div key={a.id} style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: 14 }}>{a.titulo}</p>
                      <p style={{ margin: '2px 0 0', fontSize: 12, color: cor.mudo }}>
                        {[l?.tipo_imovel, l?.tipo_negocio, l?.bairro || l?.bairro_desejado, brl(l?.valor || l?.valor_max)].filter(Boolean).join(' · ')}
                        {' · '}{new Date(a.created_at).toLocaleDateString('pt-BR')}
                      </p>
                      {a.mensagem && <p style={{ margin: '4px 0 0', fontSize: 12, color: cor.mudo }}>{a.mensagem}</p>}
                    </div>
                    <select aria-label="Corretor" style={input} value={escolha[a.id] || ''} onChange={(e) => setEscolha({ ...escolha, [a.id]: e.target.value })}>
                      <option value="">Escolha o corretor…</option>
                      {corretores.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.city || 'sem cidade'}) · score {fmt(c.score)}</option>)}
                    </select>
                    <button style={btn} disabled={!escolha[a.id]} onClick={() => acao({ acao: 'redirecionar', alertaId: a.id, corretorId: escolha[a.id] }, 'Lead redirecionado.')}>Redirecionar</button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section>
          <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>Ranking de Score</h2>
          <p style={{ fontSize: 12, color: cor.mudo, margin: '0 0 12px' }}>Score = Aproveitamento × 0,50 + Volume × 0,25 + Qualidade × 0,25. 1 strike = −30%; 2 strikes = score zerado e 30 dias sem leads.</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ color: cor.mudo, textAlign: 'left' }}>
                  {['Corretor', 'Cidade', 'Score', 'A', 'V', 'Q', 'Strikes', 'Situação'].map((h) => <th key={h} style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}`, fontWeight: 500 }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {corretores.map((c) => (
                  <tr key={c.id}>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}` }}>{c.full_name}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}`, color: cor.mudo }}>{c.city || '—'}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}`, fontWeight: 700, color: cor.ouro }}>{fmt(c.score)}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}` }}>{fmt(c.score_a)}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}` }}>{fmt(c.score_v)}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}` }}>{fmt(c.score_q)}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}`, color: c.strikes ? cor.verm : cor.mudo }}>{c.strikes}</td>
                    <td style={{ padding: '8px 10px', borderBottom: `1px solid ${cor.borda}`, color: bloqueado(c) ? cor.verm : cor.verde }}>
                      {bloqueado(c) ? `Sem leads até ${new Date(c.leads_bloqueados_ate!).toLocaleDateString('pt-BR')}` : 'Recebendo leads'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: 16 }}>
          <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>Registrar falha (strike)</h2>
          <p style={{ fontSize: 12, color: cor.mudo, margin: '0 0 12px' }}>PRD 6.1 — Segunda Chance. O imóvel informado é pausado.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select aria-label="Corretor" style={input} value={strike.corretorId} onChange={(e) => setStrike({ ...strike, corretorId: e.target.value })}>
              <option value="">Corretor…</option>
              {corretores.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.strikes} strike{c.strikes === 1 ? '' : 's'})</option>)}
            </select>
            <input aria-label="Motivo" style={{ ...input, flex: '1 1 260px' }} value={strike.motivo} onChange={(e) => setStrike({ ...strike, motivo: e.target.value })} />
            <input aria-label="ID do imóvel (opcional)" placeholder="ID do imóvel (opcional)" style={{ ...input, flex: '1 1 200px' }} value={strike.imovelId} onChange={(e) => setStrike({ ...strike, imovelId: e.target.value.trim() })} />
            <button
              style={{ ...btn, background: cor.verm, color: '#fff' }}
              disabled={!strike.corretorId}
              onClick={() => { if (confirm('Registrar falha para este corretor? Ele será notificado.')) acao({ acao: 'strike', ...strike, imovelId: strike.imovelId || undefined }, 'Strike registrado.') }}
            >Registrar strike</button>
          </div>
        </section>
      </div>
    </main>
  )
}
