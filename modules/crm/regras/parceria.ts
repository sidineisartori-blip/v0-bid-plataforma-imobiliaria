/**
 * Match da propria carteira (N-15, decisao do usuario em 11/12): quando o
 * imovel e o cliente sao do mesmo corretor nao existe parceria. A negociacao
 * segue so com ele: sem divisao de comissao, sem termo de parceria e sem
 * "corretor receptor". A linha em parcerias continua existindo porque a
 * negociacao se liga ao match por ela (is_partnership = false).
 */
export interface ParceriaResumo {
  id?: string | null
  corretor_proponente_id?: string | null
  corretor_receptor_id?: string | null
  match?: { tipo?: string | null } | null
}

export function ehParceriaReal(p: ParceriaResumo | null | undefined): boolean {
  if (!p?.id) return false
  if (p.match?.tipo === 'interno') return false
  if (p.corretor_proponente_id && p.corretor_proponente_id === p.corretor_receptor_id) return false
  return true
}
