'use client'


import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminSetupPage() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    setup_key: '',
  })
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<{ success?: boolean; message?: string; error?: string } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setResultado(null)

    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const data = await res.json()

      if (res.ok) {
        setResultado({ success: true, message: data.message })
        setTimeout(() => router.push('/admin/login'), 2000)
      } else {
        setResultado({ error: data.error })
      }
    } catch {
      setResultado({ error: 'Erro ao criar admin. Tente novamente.' })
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

      <div style={{ position: 'relative', width: '100%', maxWidth: '480px' }}>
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
            Configuracao Inicial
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
            Criar Admin Master
          </h2>
          <p
            style={{
              fontSize: '15px',
              color: '#64748B',
              margin: '0 0 24px',
              textAlign: 'center',
            }}
          >
            Configure o primeiro administrador da plataforma
          </p>

          {/* Aviso de seguranca */}
          <div
            style={{
              backgroundColor: 'rgba(29,78,216,0.08)',
              border: '1px solid rgba(29,78,216,0.3)',
              borderRadius: '8px',
              padding: '14px 16px',
              marginBottom: '24px',
              fontSize: '13px',
              color: '#1E40AF',
              lineHeight: 1.5,
            }}
          >
            <strong>Atencao:</strong> Esta pagina so pode ser usada uma vez para criar o admin inicial. 
            Apos o primeiro uso, remova a variavel ADMIN_SETUP_KEY do ambiente para desabilitar esta rota.
          </div>

          {resultado?.error && (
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
              {resultado.error}
            </div>
          )}

          {resultado?.success && (
            <div
              style={{
                backgroundColor: 'rgba(21,128,61,0.1)',
                border: '1px solid rgba(21,128,61,0.3)',
                borderRadius: '8px',
                padding: '14px 16px',
                marginBottom: '24px',
                fontSize: '15px',
                color: '#15803D',
              }}
            >
              {resultado.message} Redirecionando...
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
                Nome Completo
              </label>
              <input
                type="text"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Administrador Master"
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
                E-mail Admin
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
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
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Crie uma senha forte"
                required
                minLength={8}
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
                Chave de Setup
              </label>
              <input
                type="text"
                value={formData.setup_key}
                onChange={(e) => setFormData({ ...formData, setup_key: e.target.value })}
                placeholder="BID_SETUP_2024"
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
              <p style={{ fontSize: '12px', color: '#64748B', marginTop: '8px' }}>
                Defina a variavel de ambiente ADMIN_SETUP_KEY no servidor.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: '8px',
                padding: '16px',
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
              {loading ? 'Criando...' : 'Criar Admin Master'}
            </button>
          </form>

          <div
            style={{
              marginTop: '32px',
              paddingTop: '24px',
              borderTop: '1px solid #E2E8F0',
            }}
          >
            <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center', margin: 0 }}>
              Ja tem uma conta?{' '}
              <Link href="/admin/login" style={{ color: '#1D4ED8', textDecoration: 'none' }}>
                Fazer Login
              </Link>
            </p>
          </div>
        </div>

        <p
          style={{
            fontSize: '12px',
            color: '#DC2626',
            textAlign: 'center',
            marginTop: '24px',
            backgroundColor: 'rgba(220,38,38,0.08)',
            padding: '12px 16px',
            borderRadius: '8px',
          }}
        >
          Remova ADMIN_SETUP_KEY das variaveis de ambiente apos criar o admin.
        </p>
      </div>
    </div>
  )
}
