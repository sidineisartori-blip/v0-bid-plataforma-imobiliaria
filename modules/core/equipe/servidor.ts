import type { SupabaseClient } from '@supabase/supabase-js'

export interface MinhaEquipe {
  orgId: string | null
  papel: string | null
  /** Pessoas ativas da organizacao (id -> nome). */
  ativos: Map<string, string>
  /** Todas as pessoas que ja passaram pela organizacao (id -> nome), para rotular registros. */
  nomes: Map<string, string>
}

/** Organizacao ativa, papel e nomes da equipe do usuario logado (le pelo cliente do usuario). */
export async function minhaEquipe(supabase: SupabaseClient, userId: string): Promise<MinhaEquipe> {
  const [{ data: m }, { data: lista }] = await Promise.all([
    supabase.from('membros').select('org_id, papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle(),
    supabase.rpc('equipe_listar'),
  ])
  const ativos = new Map<string, string>()
  const nomes = new Map<string, string>()
  for (const p of (lista || []) as { usuario_id: string; nome: string; status: string }[]) {
    nomes.set(p.usuario_id, p.nome)
    if (p.status === 'ativo') ativos.set(p.usuario_id, p.nome)
  }
  return { orgId: m?.org_id ?? null, papel: m?.papel ?? null, ativos, nomes }
}
