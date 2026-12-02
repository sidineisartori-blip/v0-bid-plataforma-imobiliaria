export default function Loading() {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F4F6FA',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        fontFamily: 'var(--font-body)',
      }}
    >
      <style>{`
        @keyframes bid-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.3; }
        }
        @keyframes bid-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Logo pulsando */}
      <p
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: '32px',
          fontWeight: 700,
          color: '#1D4ED8',
          letterSpacing: '0.15em',
          margin: 0,
          animation: 'bid-pulse 1.8s ease-in-out infinite',
        }}
      >
        BID
      </p>

      {/* Spinner */}
      <div
        style={{
          width: '24px',
          height: '24px',
          border: '2px solid rgba(29,78,216,0.2)',
          borderTopColor: '#1D4ED8',
          borderRadius: '50%',
          animation: 'bid-spin 0.8s linear infinite',
        }}
      />

      {/* Subtitulo */}
      <p
        style={{
          fontSize: '12px',
          color: '#64748B',
          margin: 0,
          letterSpacing: '0.08em',
        }}
      >
        Carregando...
      </p>
    </div>
  )
}
