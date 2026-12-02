export default function Loading() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '60vh', flexDirection: 'column', gap: 16,
    }}>
      <style>{`@keyframes bid-spin { to { transform: rotate(360deg); } }`}</style>
      <div style={{
        width: 28, height: 28,
        border: '2px solid rgba(29,78,216,0.15)',
        borderTopColor: '#1D4ED8',
        borderRadius: '50%',
        animation: 'bid-spin 0.8s linear infinite',
      }} />
      <p style={{ fontSize: 12, color: '#64748B', margin: 0, letterSpacing: '0.08em' }}>
        Carregando...
      </p>
    </div>
  )
}
