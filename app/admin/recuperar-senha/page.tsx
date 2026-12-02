'use client'

import Link from 'next/link'
import { useState } from 'react'

export default function AdminRecuperarSenhaPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'erro'>('idle')
  const [msg, setMsg] = useState('')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setStatus('loading')
    try {
      const res = await fetch('/api/admin/recuperar-senha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (res.ok) {
        setStatus('ok')
        setMsg('Link de redefinição enviado. Verifique seu e-mail.')
      } else {
        setStatus('erro')
        setMsg(data.error || 'Erro ao enviar.')
      }
    } catch {
      setStatus('erro')
      setMsg('Falha na conexão.')
    }
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F4F6FA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 400, backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '48px 40px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700, color: '#1D4ED8', textAlign: 'center', margin: '0 0 8px' }}>BID</h1>
        <p style={{ fontSize: 14, color: '#64748B', textAlign: 'center', margin: '0 0 36px' }}>Recuperar acesso Master</p>

        {status === 'ok' ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>✉️</div>
            <p style={{ fontSize: 15, color: '#15803D' }}>{msg}</p>
            <Link href="/admin/login" style={{ display: 'inline-block', marginTop: 24, fontSize: 14, color: '#1D4ED8', textDecoration: 'none' }}>← Voltar ao login</Link>
          </div>
        ) : (
          <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ fontSize: 12, color: '#64748B', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>E-mail Master</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="seu@email.com"
                style={{ width: '100%', padding: '12px 14px', backgroundColor: '#F4F6FA', border: '1px solid #E2E8F0', borderRadius: 8, color: '#0F172A', fontSize: 15, outline: 'none', boxSizing: 'border-box' }}
              />
            </div>

            {status === 'erro' && (
              <p style={{ fontSize: 13, color: '#DC2626', margin: 0 }}>{msg}</p>
            )}

            <button
              type="submit"
              disabled={status === 'loading'}
              style={{ backgroundColor: '#1D4ED8', border: 'none', borderRadius: 8, color: '#FFFFFF', fontSize: 15, fontWeight: 700, padding: '14px', cursor: status === 'loading' ? 'not-allowed' : 'pointer', opacity: status === 'loading' ? 0.7 : 1 }}
            >
              {status === 'loading' ? 'Enviando...' : 'Enviar link de acesso'}
            </button>

            <Link href="/admin/login" style={{ fontSize: 13, color: '#64748B', textAlign: 'center', textDecoration: 'none', marginTop: 4 }}>← Voltar ao login</Link>
          </form>
        )}
      </div>
    </div>
  )
}
