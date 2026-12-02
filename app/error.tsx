'use client'

import Link from 'next/link'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F4F6FA',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-body)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 500px 300px at 50% 40%, rgba(220,38,38,0.04) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          maxWidth: '440px',
          padding: '0 24px',
        }}
      >
        {/* Icone */}
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '8px',
            backgroundColor: 'rgba(220,38,38,0.1)',
            border: '1px solid rgba(220,38,38,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px',
          }}
        >
          !
        </div>

        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '26px',
            fontWeight: 600,
            color: '#0F172A',
            margin: 0,
          }}
        >
          Algo deu errado
        </h1>

        {error.message && (
          <p
            style={{
              fontSize: '13px',
              color: '#64748B',
              lineHeight: 1.6,
              margin: 0,
              fontFamily: 'var(--font-mono, monospace)',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '10px 14px',
              width: '100%',
              textAlign: 'left',
              wordBreak: 'break-word',
            }}
          >
            {error.message}
          </p>
        )}

        <div
          style={{
            width: '40px',
            height: '1px',
            backgroundColor: 'rgba(29,78,216,0.3)',
            margin: '4px 0',
          }}
        />

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            onClick={reset}
            style={{
              backgroundColor: '#1D4ED8',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 24px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Tentar novamente
          </button>
          <Link
            href="/dashboard"
            style={{
              backgroundColor: 'transparent',
              color: '#0F172A',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '10px 24px',
              fontSize: '13px',
              textDecoration: 'none',
              display: 'inline-block',
            }}
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  )
}
