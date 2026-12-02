import type { SupabaseClient } from '@supabase/supabase-js'

export interface Evento {
  id: string
  tipo: string
  chave_idempotencia: string
  org_id: string | null
  agregado: string
  agregado_id: string | null
  payload: Record<string, unknown>
  status: string
  tentativas: number
  created_at: string
}

/**
 * Consumidor de evento. Precisa ser idempotente: pode rodar mais de uma vez
 * para o mesmo evento (reprocessamento, queda no meio).
 */
export interface Consumidor {
  nome: string
  executar(admin: SupabaseClient, evento: Evento): Promise<void>
}
