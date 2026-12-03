import type { SupabaseClient } from '@supabase/supabase-js'

export interface Vinculos {
  solicitacao_id: string | null
  negociacao_id: string | null
  parceria_id: string | null
  pessoa_id: string | null
}

export type ResultadoVinculos = { ok: true; vinculos: Vinculos } | { ok: false; erro: string; status: number }

/**
 * Resolve os vinculos de um registro do CRM (visita, proposta) a partir do lead
 * ou da negociacao. Usa o cliente do USUARIO: so enxerga o que a RLS deixa.
 *
 * - Negociacao em parceria: grava parceria_id so se os dados ja foram liberados
 *   (antes disso o parceiro nao pode ver nada do cliente).
 * - Lead do proprio corretor: pega a pessoa ligada ao pedido.
 * - Pedido do parceiro (invisivel para mim): fica so o vinculo com a negociacao.
 */
export async function resolverVinculos(
  supabase: SupabaseClient,
  entrada: { solicitacao_id?: string | null; negociacao_id?: string | null },
): Promise<ResultadoVinculos> {
  const v: Vinculos = {
    solicitacao_id: entrada.solicitacao_id || null,
    negociacao_id: entrada.negociacao_id || null,
    parceria_id: null,
    pessoa_id: null,
  }

  if (v.negociacao_id) {
    const { data: n } = await supabase.from('negociacoes')
      .select('id, parceria_id, parceria:parcerias(dados_liberados, match:matches(solicitacao_id))')
      .eq('id', v.negociacao_id).maybeSingle()
    if (!n) return { ok: false, erro: 'Negociação não encontrada', status: 404 }
    const par = n.parceria as unknown as { dados_liberados: boolean | null; match: { solicitacao_id: string | null } | null } | null
    if (n.parceria_id && par?.dados_liberados) v.parceria_id = n.parceria_id
    v.solicitacao_id = v.solicitacao_id || par?.match?.solicitacao_id || null
  }

  if (v.solicitacao_id) {
    const { data: s } = await supabase.from('solicitacoes').select('id, pessoa_id').eq('id', v.solicitacao_id).maybeSingle()
    if (s) v.pessoa_id = s.pessoa_id
    else if (entrada.solicitacao_id) return { ok: false, erro: 'Lead não encontrado', status: 404 }
    else v.solicitacao_id = null
  }

  return { ok: true, vinculos: v }
}
