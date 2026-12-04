'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const cor = { fundo: '#F4F6FA', card: '#FFFFFF', borda: '#E2E8F0', texto: '#0F172A', mudo: '#64748B', azul: '#1D4ED8', verde: '#15803D', verm: '#DC2626' }

const AVISO: Record<string, string> = {
  recusado: 'Você recusou este documento. O corretor foi avisado.',
  substituido: 'Este link foi substituído por um mais recente. Use o último link que você recebeu.',
  vencido: 'Este link venceu. Peça um novo ao corretor.',
  mudou: 'O documento mudou depois do envio. Peça um novo link ao corretor.',
}

export default function AceiteClient({ token, titulo, parte, texto, hashDocumento, situacao, aceitoEm, aceitoPor, hashAceite }: {
  token: string; titulo: string; parte: string; texto: string; hashDocumento: string
  situacao: string; aceitoEm: string | null; aceitoPor: string | null; hashAceite: string | null
}) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [li, setLi] = useState(false)
  const [enviando, setEnviando] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  async function responder(acao: 'aceitar' | 'recusar') {
    if (acao === 'recusar' && !confirm('Recusar este documento? O corretor será avisado.')) return
    setEnviando(acao); setErro('')
    try {
      const res = await fetch(`/api/public/aceite/${token}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, nome }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { setErro(j.error || 'Não foi possível registrar.'); return }
      router.refresh()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setEnviando(null)
    }
  }

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '40px 16px' }}>
      <style>{`@media print { form, .no-print { display: none !important } main { background: #fff !important } }`}</style>
      <div style={{ maxWidth: 760, margin: '0 auto', display: 'grid', gap: 16 }}>
        <div>
          <p style={{ color: cor.azul, letterSpacing: '0.15em', fontWeight: 700, margin: 0 }}>BID</p>
          <h1 style={{ fontSize: 20, margin: '6px 0 0' }}>{titulo}</h1>
          <p style={{ fontSize: 13, color: cor.mudo, margin: '2px 0 0' }}>Aceite como: {parte}</p>
        </div>

        {situacao === 'aceito' && (
          <div role="status" style={{ border: `1px solid ${cor.verde}`, background: 'rgba(21,128,61,0.08)', borderRadius: 8, padding: 16 }}>
            <strong style={{ color: cor.verde }}>Aceito.</strong> Por {aceitoPor} em{' '}
            {aceitoEm ? new Date(aceitoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''}. Guarde este link como comprovante.
          </div>
        )}
        {AVISO[situacao] && (
          <div role="status" style={{ border: `1px solid ${situacao === 'recusado' ? cor.verm : cor.borda}`, background: cor.card, borderRadius: 8, padding: 16 }}>
            {AVISO[situacao]}
          </div>
        )}

        <article style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 'clamp(16px, 4vw, 28px)' }}>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'Georgia, serif', fontSize: 14, lineHeight: 1.65, margin: 0, color: 'inherit' }}>{texto}</pre>
          <p style={{ marginTop: 20, paddingTop: 10, borderTop: `1px solid ${cor.borda}`, fontSize: 11, color: cor.mudo, wordBreak: 'break-all' }}>
            Integridade do documento (SHA-256): {hashDocumento}
            {hashAceite && <><br />Registro do aceite (SHA-256): {hashAceite}</>}
          </p>
        </article>

        {situacao === 'aberto' && (
          <form onSubmit={(e) => { e.preventDefault(); responder('aceitar') }} style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 20, display: 'grid', gap: 12 }}>
            <label htmlFor="nome" style={{ fontSize: 13, color: cor.mudo }}>Seu nome completo (igual ao do cadastro)</label>
            <input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name"
              style={{ background: '#F8FAFC', border: `1px solid ${cor.borda}`, color: cor.texto, borderRadius: 8, padding: '10px 12px', fontSize: 16 }} />
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} style={{ marginTop: 4, width: 18, height: 18 }} />
              Li o documento acima e concordo com ele. Entendo que este aceite eletrônico tem valor de assinatura.
            </label>
            {erro && <p role="alert" style={{ color: cor.verm, fontSize: 13, margin: 0 }}>{erro}</p>}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button type="submit" disabled={!li || !nome.trim() || !!enviando}
                style={{ flex: '1 1 200px', minHeight: 44, background: cor.azul, color: '#fff', border: 'none', borderRadius: 8, padding: 12, fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !li || !nome.trim() ? 0.5 : 1 }}>
                {enviando === 'aceitar' ? 'Registrando…' : 'Li e aceito'}
              </button>
              <button type="button" disabled={!!enviando} onClick={() => responder('recusar')}
                style={{ flex: '1 1 140px', minHeight: 44, background: 'transparent', color: cor.texto, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 12, fontSize: 15, cursor: 'pointer' }}>
                {enviando === 'recusar' ? '…' : 'Recusar'}
              </button>
            </div>
          </form>
        )}
        {situacao === 'aceito' && (
          <button type="button" className="no-print" onClick={() => window.print()} style={{ justifySelf: 'start', minHeight: 40, background: 'transparent', color: cor.azul, border: `1px solid ${cor.azul}`, borderRadius: 8, padding: '8px 16px', cursor: 'pointer' }}>
            Imprimir / salvar PDF
          </button>
        )}
      </div>
    </main>
  )
}
