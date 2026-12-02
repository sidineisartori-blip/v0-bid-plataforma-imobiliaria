'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const cor = { fundo: '#F4F6FA', card: '#FFFFFF', borda: '#EEF2F6', texto: '#0F172A', mudo: '#64748B', ouro: '#1D4ED8', verde: '#15803D', verm: '#DC2626' }

export default function AutorizarClient({ token, texto, status, autorizadaEm, autorizadaPor, hash }: {
  token: string; texto: string; status: string | null; autorizadaEm: string | null; autorizadaPor: string | null; hash: string | null
}) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [li, setLi] = useState(false)
  const [enviando, setEnviando] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  async function responder(acao: 'autorizar' | 'recusar') {
    if (acao === 'recusar' && !confirm('Recusar esta autorização? O corretor será avisado.')) return
    setEnviando(acao); setErro('')
    const res = await fetch(`/api/public/autorizar/${token}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, nome }),
    })
    const j = await res.json().catch(() => ({}))
    setEnviando(null)
    if (!res.ok) { setErro(j.error || 'Não foi possível registrar.'); return }
    router.refresh()
  }

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '40px 16px' }}>
      <style>{`@media print { form, .no-print { display: none !important } main { background: #fff !important; color: #FFFFFF !important } }`}</style>
      <div style={{ maxWidth: 760, margin: '0 auto', display: 'grid', gap: 16 }}>
        <p style={{ fontFamily: 'var(--font-display)', color: cor.ouro, letterSpacing: '0.15em', fontWeight: 700, margin: 0 }}>BID</p>

        {status === 'autorizada' && (
          <div role="status" style={{ border: `1px solid ${cor.verde}`, background: 'rgba(21,128,61,0.1)', borderRadius: 8, padding: 16 }}>
            <strong style={{ color: cor.verde }}>Autorizado.</strong> Por {autorizadaPor} em{' '}
            {autorizadaEm ? new Date(autorizadaEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''}. Guarde este link como comprovante.
          </div>
        )}
        {status === 'recusada' && (
          <div role="status" style={{ border: `1px solid ${cor.verm}`, borderRadius: 8, padding: 16 }}>Você recusou esta autorização. O corretor foi avisado.</div>
        )}

        <article style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 'clamp(16px, 4vw, 28px)' }}>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-display)', fontSize: 14, lineHeight: 1.65, margin: 0, color: 'inherit' }}>{texto}</pre>
          {hash && <p style={{ marginTop: 20, paddingTop: 10, borderTop: `1px solid ${cor.borda}`, fontSize: 11, color: cor.mudo, wordBreak: 'break-all' }}>Integridade (SHA-256): {hash}</p>}
        </article>

        {status === 'pendente' && (
          <form onSubmit={(e) => { e.preventDefault(); responder('autorizar') }} style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 20, display: 'grid', gap: 12 }}>
            <label htmlFor="nome" style={{ fontSize: 13, color: cor.mudo }}>Seu nome completo (igual ao do cadastro)</label>
            <input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name"
              style={{ background: '#F8FAFC', border: `1px solid ${cor.borda}`, color: cor.texto, borderRadius: 8, padding: '10px 12px', fontSize: 15 }} />
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} style={{ marginTop: 4 }} />
              Li o documento acima e autorizo o corretor nas condições descritas. Entendo que este aceite eletrônico tem valor de assinatura.
            </label>
            {erro && <p role="alert" style={{ color: cor.verm, fontSize: 13, margin: 0 }}>{erro}</p>}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button type="submit" disabled={!li || !nome.trim() || !!enviando}
                style={{ flex: '1 1 200px', background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 8, padding: 12, fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !li || !nome.trim() ? 0.5 : 1 }}>
                {enviando === 'autorizar' ? 'Registrando...' : 'Autorizo'}
              </button>
              <button type="button" disabled={!!enviando} onClick={() => responder('recusar')}
                style={{ flex: '1 1 140px', background: 'transparent', color: cor.texto, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 12, fontSize: 15, cursor: 'pointer' }}>
                {enviando === 'recusar' ? '...' : 'Recusar'}
              </button>
            </div>
          </form>
        )}
        {status === 'autorizada' && (
          <button type="button" className="no-print" onClick={() => window.print()} style={{ justifySelf: 'start', background: 'transparent', color: cor.ouro, border: `1px solid ${cor.ouro}`, borderRadius: 8, padding: '8px 16px', cursor: 'pointer' }}>
            Imprimir / salvar PDF
          </button>
        )}
      </div>
    </main>
  )
}
