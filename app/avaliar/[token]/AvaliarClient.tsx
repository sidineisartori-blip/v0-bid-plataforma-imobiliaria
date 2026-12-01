'use client'

import { useState } from 'react'

const cor = { fundo: '#0E0E0F', card: '#18181A', borda: '#2E2E30', texto: '#F0EDE6', mudo: '#9B9690', ouro: '#C9A84C' }
const ROTULO = ['', 'Ruim', 'Regular', 'Bom', 'Muito bom', 'Excelente']

export default function AvaliarClient({ token, corretor, jaRespondida }: { token: string; corretor: string; jaRespondida: boolean }) {
  const [nota, setNota] = useState(0)
  const [comentario, setComentario] = useState('')
  const [estado, setEstado] = useState<'form' | 'enviando' | 'ok'>(jaRespondida ? 'ok' : 'form')
  const [erro, setErro] = useState('')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!nota) { setErro('Escolha uma nota.'); return }
    setEstado('enviando'); setErro('')
    const res = await fetch(`/api/public/avaliar/${token}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nota, comentario }),
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) { setErro(j.error || 'Não foi possível enviar.'); setEstado('form'); return }
    setEstado('ok')
  }

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '48px 16px' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 4, padding: 24 }}>
        <p style={{ fontFamily: 'var(--font-serif, serif)', color: cor.ouro, letterSpacing: '0.15em', fontWeight: 700, margin: 0 }}>BID</p>
        {estado === 'ok' ? (
          <h1 style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 24 }}>Obrigado pela avaliação!</h1>
        ) : (
          <form onSubmit={enviar}>
            <h1 style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 24, margin: '10px 0 6px' }}>Como foi o atendimento de {corretor}?</h1>
            <p style={{ color: cor.mudo, fontSize: 14, marginTop: 0 }}>Sua nota ajuda a ranquear os corretores do BID.</p>
            <div role="radiogroup" aria-label="Nota de 1 a 5" style={{ display: 'flex', gap: 8, margin: '18px 0 6px' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} — ${ROTULO[n]}`}
                  onClick={() => setNota(n)}
                  style={{ flex: 1, padding: '12px 0', fontSize: 22, cursor: 'pointer', borderRadius: 2, border: `1px solid ${nota >= n ? cor.ouro : cor.borda}`, background: nota >= n ? 'rgba(201,168,76,0.15)' : 'transparent', color: nota >= n ? cor.ouro : cor.mudo }}
                >★</button>
              ))}
            </div>
            <p style={{ fontSize: 13, color: cor.mudo, minHeight: 18, margin: '0 0 14px' }}>{ROTULO[nota]}</p>
            <label htmlFor="comentario" style={{ fontSize: 12, color: cor.mudo }}>Comentário (opcional)</label>
            <textarea id="comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: 6, background: '#232324', border: `1px solid ${cor.borda}`, color: cor.texto, borderRadius: 2, padding: 10, fontSize: 14 }} />
            {erro && <p role="alert" style={{ color: '#E07A6B', fontSize: 13 }}>{erro}</p>}
            <button type="submit" disabled={estado === 'enviando'} style={{ width: '100%', marginTop: 14, background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 2, padding: '12px', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
              {estado === 'enviando' ? 'Enviando...' : 'Enviar avaliação'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
