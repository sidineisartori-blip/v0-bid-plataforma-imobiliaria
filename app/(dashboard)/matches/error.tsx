'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  const router = useRouter()

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '60vh', flexDirection: 'column', gap: 16, padding: '0 24px',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 8,
        backgroundColor: 'rgba(220,38,38,0.08)',
        border: '1px solid rgba(220,38,38,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 22, color: '#DC2626',
      }}>!</div>
      <h2 style={{
        fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600,
        color: '#0F172A', margin: 0, textAlign: 'center',
      }}>
        Erro ao carregar esta página
      </h2>
      <p style={{ fontSize: 13, color: '#64748B', margin: 0, textAlign: 'center', maxWidth: 320, lineHeight: 1.6 }}>
        {error.message || 'Ocorreu um erro inesperado. Tente novamente.'}
      </p>
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          onClick={reset}
          style={{
            backgroundColor: '#1D4ED8', color: '#FFFFFF',
            border: 'none', borderRadius: 8, padding: '9px 20px',
            fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}
        >
          Tentar novamente
        </button>
        <button
          onClick={() => router.push('/dashboard')}
          style={{
            backgroundColor: 'transparent', color: '#0F172A',
            border: '1px solid #E2E8F0', borderRadius: 8, padding: '9px 20px',
            fontSize: 13, cursor: 'pointer',
          }}
        >
          Voltar ao início
        </button>
      </div>
    </div>
  )
}
