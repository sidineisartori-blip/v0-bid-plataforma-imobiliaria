'use client'


import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrar] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setLoading(true)

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
      })

      const data = await res.json()

      if (!res.ok || !data.ok) {
        setErro(data.error || 'Credenciais invalidas.')
        setLoading(false)
        return
      }

      // Cookie httpOnly ja foi definido pela API - apenas redireciona
      router.push('/admin/painel')
    } catch {
      setErro('Erro ao fazer login. Tente novamente.')
    }
    setLoading(false)
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F4F6FA',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      {/* Grid background */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: `
            linear-gradient(rgba(29,78,216,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(29,78,216,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', width: '100%', maxWidth: '440px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '56px',
              fontWeight: 700,
              color: '#1D4ED8',
              margin: 0,
              lineHeight: 1,
            }}
          >
            BID
          </h1>
          <p
            style={{
              fontSize: '13px',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              color: '#64748B',
              marginTop: '12px',
            }}
          >
            Painel Administrativo
          </p>
        </div>

        {/* Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid rgba(29,78,216,0.2)',
            borderRadius: '8px',
            padding: '48px',
          }}
        >
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '24px',
              fontWeight: 600,
              color: '#0F172A',
              margin: '0 0 8px',
              textAlign: 'center',
            }}
          >
            Acesso Master
          </h2>
          <p
            style={{
              fontSize: '15px',
              color: '#64748B',
              margin: '0 0 32px',
              textAlign: 'center',
            }}
          >
            Controle total da plataforma
          </p>

          {erro && (
            <div
              style={{
                backgroundColor: 'rgba(220,38,38,0.1)',
                border: '1px solid rgba(220,38,38,0.3)',
                borderRadius: '8px',
                padding: '14px 16px',
                marginBottom: '24px',
                fontSize: '15px',
                color: '#DC2626',
              }}
            >
              {erro}
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '13px',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#64748B',
                  marginBottom: '10px',
                  fontWeight: 500,
                }}
              >
                E-mail Admin
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@bid.app.br"
                required
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '8px',
                  color: '#0F172A',
                  fontSize: '16px',
                  outline: 'none',
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '13px',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#64748B',
                  marginBottom: '10px',
                  fontWeight: 500,
                }}
              >
                Senha Master
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="********"
                  required
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    paddingRight: '48px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    color: '#0F172A',
                    fontSize: '16px',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setMostrar((p) => !p)}
                  style={{
                    position: 'absolute',
                    right: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                    fontSize: '18px',
                    lineHeight: 1,
                    padding: 0,
                  }}
                >
                  {mostrarSenha ? '○' : '●'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '14px',
                backgroundColor: '#1D4ED8',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                fontSize: '15px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
                letterSpacing: '0.05em',
              }}
            >
              {loading ? 'Entrando...' : 'Acessar Painel'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Link
              href="/admin/recuperar-senha"
              style={{ fontSize: '13px', color: '#64748B', textDecoration: 'none' }}
            >
              Esqueci minha senha
            </Link>
            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
              Acesso restrito a administradores
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
