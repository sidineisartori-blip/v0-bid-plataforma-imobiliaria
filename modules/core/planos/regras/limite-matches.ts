/**
 * Limite do plano nos matches (RSK-14 / migracao 0017). A regra mora no banco
 * (gatilho trg_matches_limite_plano + campos calculados lead_bloqueado_plano e
 * tentativas_esgotadas_plano); aqui ficam so a traducao do erro e os textos.
 *
 * (a) Cada imovel recebe no maximo N leads de outros corretores (Free 2, Pro 5).
 * (b) Cada lead tenta parceria com no maximo M imoveis (Free 1, Pro 3).
 * Premium e Imobiliaria: sem limite. Valores na tabela planos.
 */
export type CodigoLimitePlano = 'BID_LIMITE_PLANO_IMOVEL' | 'BID_LIMITE_PLANO_LEAD'

export const MENSAGEM_LIMITE_PLANO: Record<CodigoLimitePlano, string> = {
  BID_LIMITE_PLANO_IMOVEL:
    'Este imóvel já recebeu o número de leads do seu plano. Evolua o plano para aceitar este lead.',
  BID_LIMITE_PLANO_LEAD:
    'Este lead já tentou parceria com o número de imóveis do seu plano. Evolua o plano para oferecer outro imóvel.',
}

/** Reconhece o erro do gatilho do banco (vem em error.message do PostgREST). */
export function codigoLimitePlano(mensagem: string | null | undefined): CodigoLimitePlano | null {
  if (!mensagem) return null
  if (mensagem.includes('BID_LIMITE_PLANO_IMOVEL')) return 'BID_LIMITE_PLANO_IMOVEL'
  if (mensagem.includes('BID_LIMITE_PLANO_LEAD')) return 'BID_LIMITE_PLANO_LEAD'
  return null
}

export interface MatchComLimite {
  status?: string | null
  tipo?: string | null
  lead_bloqueado_plano?: boolean | null
  tentativas_esgotadas_plano?: boolean | null
  imovel?: { corretor_id?: string | null } | null
  solicitacao?: { corretor_id?: string | null } | null
}

/**
 * Qual limite trava o corretor logado neste match (null = nenhum). Cada lado
 * so e travado pelo proprio limite: o dono do imovel pelo (a), o dono do lead pelo (b).
 */
export function bloqueioDoPlano(m: MatchComLimite, corretorId: string): CodigoLimitePlano | null {
  if (m.status !== 'pendente' || m.tipo === 'interno') return null
  if (m.imovel?.corretor_id === corretorId && m.lead_bloqueado_plano) return 'BID_LIMITE_PLANO_IMOVEL'
  if (m.solicitacao?.corretor_id === corretorId && m.tentativas_esgotadas_plano) return 'BID_LIMITE_PLANO_LEAD'
  return null
}
