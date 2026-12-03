/**
 * Link de uma notificacao. A fonte oficial e a coluna `rota` (Fase 2, 0021);
 * `metadata.redirect` era o formato antigo e so e lido como reserva ate o fim
 * da fase. So aceita caminho interno ("/..."), nunca URL externa.
 */
export function rotaDaNotificacao(n: { rota?: string | null; metadata?: Record<string, unknown> | null }): string | null {
  const candidatos = [n.rota, n.metadata?.redirect]
  for (const c of candidatos) {
    if (typeof c === 'string' && c.startsWith('/') && !c.startsWith('//')) return c
  }
  return null
}
