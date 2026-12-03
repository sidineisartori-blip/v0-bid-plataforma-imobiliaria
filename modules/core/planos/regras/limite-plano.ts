/**
 * Limites do plano. A regra mora no banco; aqui ficam a traducao dos erros dos
 * gatilhos, os textos e o que conta no limite (espelho do banco).
 *
 * Cadastro (0018, RSK-14): imoveis ativos e pedidos ativos que o proprio
 * corretor cadastra ou reativa (limite_imoveis / limite_solicitacoes).
 * Matches (0017): (a) leads de parceria por imovel; (b) imoveis que cada lead
 * tenta em parceria (limite_leads_por_imovel / limite_parcerias_por_lead).
 * -1 = sem limite. Valores na tabela planos (editaveis no admin).
 */
export type CodigoLimitePlano =
  | 'BID_LIMITE_PLANO_IMOVEIS'
  | 'BID_LIMITE_PLANO_PEDIDOS'
  | 'BID_LIMITE_PLANO_IMOVEL'
  | 'BID_LIMITE_PLANO_LEAD'

export const MENSAGEM_LIMITE_PLANO: Record<CodigoLimitePlano, string> = {
  BID_LIMITE_PLANO_IMOVEIS:
    'Você atingiu o número de imóveis ativos do seu plano. Evolua o plano para cadastrar mais.',
  BID_LIMITE_PLANO_PEDIDOS:
    'Você atingiu o número de pedidos ativos do seu plano. Evolua o plano para cadastrar ou reativar mais.',
  BID_LIMITE_PLANO_IMOVEL:
    'Este imóvel já recebeu o número de leads do seu plano. Evolua o plano para aceitar este lead.',
  BID_LIMITE_PLANO_LEAD:
    'Este lead já tentou parceria com o número de imóveis do seu plano. Evolua o plano para oferecer outro imóvel.',
}

// Ordem importa: BID_LIMITE_PLANO_IMOVEL e prefixo de BID_LIMITE_PLANO_IMOVEIS
const ORDEM: CodigoLimitePlano[] = ['BID_LIMITE_PLANO_IMOVEIS', 'BID_LIMITE_PLANO_PEDIDOS', 'BID_LIMITE_PLANO_IMOVEL', 'BID_LIMITE_PLANO_LEAD']

/** Reconhece o erro dos gatilhos do banco (vem em error.message do PostgREST). */
export function codigoLimitePlano(mensagem: string | null | undefined): CodigoLimitePlano | null {
  if (!mensagem) return null
  return ORDEM.find((c) => mensagem.includes(c)) ?? null
}

/** Mensagem amigavel se o erro for de limite do plano; senao null. */
export function mensagemLimitePlano(mensagem: string | null | undefined): string | null {
  const c = codigoLimitePlano(mensagem)
  return c ? MENSAGEM_LIMITE_PLANO[c] : null
}

// Espelho de privado.imovel_conta_no_plano / privado.pedido_conta_no_plano (0018)
export const STATUS_IMOVEL_NO_LIMITE = ['aguardando_assinatura', 'ativo', 'disponivel']
export const ORIGENS_DISTRIBUIDAS = ['slug', 'organico', 'landing_page']

export interface LimitesPlano {
  limite_imoveis: number
  limite_solicitacoes: number
  limite_leads_por_imovel: number
  limite_parcerias_por_lead: number
}

/** Linhas de limite para o cartao do plano (lidas da tabela, nao fixas). */
export function linhasDeLimite(l: LimitesPlano): string[] {
  const linhas: string[] = []
  linhas.push(l.limite_imoveis < 0 ? 'Imóveis ilimitados' : `${l.limite_imoveis} ${l.limite_imoveis === 1 ? 'imóvel ativo' : 'imóveis ativos'}`)
  linhas.push(l.limite_solicitacoes < 0 ? 'Solicitações ilimitadas' : `${l.limite_solicitacoes} ${l.limite_solicitacoes === 1 ? 'solicitação ativa' : 'solicitações ativas'}`)
  if (l.limite_leads_por_imovel < 0 && l.limite_parcerias_por_lead < 0) {
    linhas.push('Leads e parcerias sem limite')
  } else {
    linhas.push(l.limite_leads_por_imovel < 0 ? 'Leads de parceria por imóvel sem limite' : `Até ${l.limite_leads_por_imovel} ${l.limite_leads_por_imovel === 1 ? 'lead' : 'leads'} de parceria por imóvel`)
    linhas.push(l.limite_parcerias_por_lead < 0 ? 'Cada lead tenta parceria sem limite' : `Cada lead tenta parceria com ${l.limite_parcerias_por_lead === 1 ? '1 imóvel' : `até ${l.limite_parcerias_por_lead} imóveis`}`)
  }
  return linhas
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

export const CAMPOS_LIMITE = ['limite_imoveis', 'limite_solicitacoes', 'limite_leads_por_imovel', 'limite_parcerias_por_lead'] as const

/** Valida um limite vindo do admin: inteiro >= -1 (-1 = sem limite). */
export function lerLimite(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null
  const n = Number(v)
  return Number.isInteger(n) && n >= -1 ? n : null
}
