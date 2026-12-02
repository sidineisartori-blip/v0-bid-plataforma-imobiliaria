import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Cliente Supabase com service role (ignora RLS).
 *
 * Unico ponto do projeto que le SUPABASE_SERVICE_ROLE_KEY. Regras de uso
 * (docs/DEVELOPMENT-STANDARDS.md):
 * - so em codigo de servidor (route handlers, server components, crons);
 * - sempre DEPOIS de verificar quem e o usuario (ou o token/segredo da rota);
 * - toda consulta deve filtrar explicitamente pelo dono (corretor_id etc.),
 *   porque aqui a RLS nao protege.
 */
export function clienteAdmin(): SupabaseClient {
  if (typeof window !== 'undefined') {
    throw new Error('clienteAdmin() nao pode ser usado no navegador.')
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) {
    throw new Error('Supabase admin: NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente.')
  }
  return createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
