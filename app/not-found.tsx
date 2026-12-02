import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F4F6FA',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* Radial gradient sutil */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 600px 400px at 50% 40%, rgba(29,78,216,0.06) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Conteudo */}
      <div style={{ position: 'relative', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
        {/* Logo */}
        <p
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '14px',
            letterSpacing: '0.25em',
            color: '#1D4ED8',
            fontWeight: 600,
            marginBottom: '8px',
          }}
        >
          BID
        </p>

        {/* Codigo */}
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '72px',
            fontWeight: 700,
            color: '#0F172A',
            lineHeight: 1,
            margin: 0,
          }}
        >
          404
        </h1>

        {/* Titulo */}
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '22px',
            fontWeight: 400,
            color: '#0F172A',
            margin: 0,
          }}
        >
          Página não encontrada
        </h2>

        {/* Descricao */}
        <p
          style={{
            fontSize: '14px',
            color: '#64748B',
            maxWidth: '340px',
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          O link pode estar incorreto ou a página foi removida.
        </p>

        {/* Divisor */}
        <div
          style={{
            width: '40px',
            height: '1px',
            backgroundColor: 'rgba(29,78,216,0.3)',
            margin: '8px 0',
          }}
        />

        {/* Botoes */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link
            href="/dashboard"
            style={{
              backgroundColor: '#1D4ED8',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 24px',
              fontSize: '13px',
              fontWeight: 600,
              textDecoration: 'none',
              display: 'inline-block',
            }}
          >
            Voltar ao Dashboard
          </Link>
          <Link
            href="/login"
            style={{
              backgroundColor: 'transparent',
              color: '#0F172A',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '10px 24px',
              fontSize: '13px',
              fontWeight: 400,
              textDecoration: 'none',
              display: 'inline-block',
            }}
          >
            Ir para o Login
          </Link>
        </div>
      </div>
    </div>
  )
}
