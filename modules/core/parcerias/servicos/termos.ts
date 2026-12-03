import type { MatchTermos } from '../regras/contraproposta'

/** Monta os dados de termos de um match lido com matchComLados (lib/supabase/rota). */
export function matchTermosDe(
  match: Record<string, unknown>,
  im: { corretor_id: string } | null,
  sol: { corretor_id: string } | null,
): MatchTermos {
  return {
    aceite_imovel_em: (match.aceite_imovel_em as string | null) ?? null,
    aceite_solicitacao_em: (match.aceite_solicitacao_em as string | null) ?? null,
    termos_rodada: (match.termos_rodada as number | null) ?? 0,
    termos_por: (match.termos_por as string | null) ?? null,
    termos_historico: match.termos_historico,
    imovel_corretor_id: im?.corretor_id ?? null,
    solicitacao_corretor_id: sol?.corretor_id ?? null,
  }
}
