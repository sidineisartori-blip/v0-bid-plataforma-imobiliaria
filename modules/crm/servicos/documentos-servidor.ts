import type { SupabaseClient } from '@supabase/supabase-js'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'

/**
 * Negociacao vista pelo cliente DO USUARIO (com RLS). Se a RLS nao mostra,
 * a rota responde 404 e nada mais acontece (nem URL de envio, nem leitura).
 */
export async function negociacaoVisivel(supabase: SupabaseClient, id: string) {
  if (!ehUuid(id)) return null
  const { data } = await supabase.from('negociacoes')
    .select('id, org_id, parceria_id, corretor_id, checklist')
    .eq('id', id).maybeSingle()
  return data as { id: string; org_id: string; parceria_id: string | null; corretor_id: string | null; checklist: unknown } | null
}
