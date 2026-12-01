import type { NextRequest } from 'next/server'

/**
 * Autoriza as rotas /api/cron/* (chamadas pelo GitHub Actions com
 * Authorization: Bearer CRON_SECRET). Ignora espacos e quebras de linha nas
 * pontas, que costumam entrar ao colar o segredo no GitHub ou na Vercel.
 */
export function cronAutorizado(req: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET || '').trim()
  if (!secret) return false
  const auth = (req.headers.get('authorization') || '').trim()
  return auth === `Bearer ${secret}`
}
