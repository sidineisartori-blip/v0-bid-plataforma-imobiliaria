import type { SupabaseClient } from '@supabase/supabase-js'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'

/** Contrato visto pelo cliente DO USUÁRIO (com RLS). Se a RLS não mostra, a rota responde 404. */
export async function contratoVisivel(supabase: SupabaseClient, id: string) {
  if (!ehUuid(id)) return null
  const { data } = await supabase.from('contratos').select('id, org_id').eq('id', id).maybeSingle()
  return data as { id: string; org_id: string } | null
}
