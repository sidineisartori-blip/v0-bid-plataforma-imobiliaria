/**
 * Quem recebe o aviso no app de algo registrado num negocio (visita agendada,
 * proposta nova): o responsavel (quando outra pessoa registrou por ele) e os
 * dois lados da parceria, se os dados ja foram liberados. Nunca quem registrou.
 */
export function destinatariosAviso(v: {
  corretor_id: string | null
  created_by: string | null
  parceria?: { corretor_proponente_id: string | null; corretor_receptor_id: string | null; dados_liberados: boolean | null } | null
}): string[] {
  const ids = new Set<string>()
  if (v.corretor_id) ids.add(v.corretor_id)
  if (v.parceria?.dados_liberados) {
    if (v.parceria.corretor_proponente_id) ids.add(v.parceria.corretor_proponente_id)
    if (v.parceria.corretor_receptor_id) ids.add(v.parceria.corretor_receptor_id)
  }
  if (v.created_by) ids.delete(v.created_by)
  return [...ids]
}
