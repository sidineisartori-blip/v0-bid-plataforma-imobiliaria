import { cookies } from 'next/headers'
import { verifyAdminToken, type AdminTokenPayload } from '@/lib/admin-session'

/** Sessao do painel admin (cookie admin_token, JWT proprio) ou null. */
export async function sessaoAdmin(): Promise<AdminTokenPayload | null> {
  const token = (await cookies()).get('admin_token')?.value
  if (!token) return null
  try {
    return await verifyAdminToken(token)
  } catch {
    return null
  }
}
