/**
 * Assinatura unica do BID (decisao do usuario em 03/12/2026): sem planos,
 * uma mensalidade com acesso livre a todos os modulos e sem limite de uso.
 * O valor tambem esta na linha 'bid' da tabela planos (0024), que o admin le.
 */
export const ASSINATURA = {
  id: 'bid',
  nome: 'BID',
  descricaoCobranca: 'BID — Mensalidade',
  valor: 487,
} as const

export const MODULOS_INCLUIDOS = [
  'Marketplace: imóveis, pedidos e matching',
  'Parcerias entre corretores, termo e chat',
  'CRM: leads, negociações, agenda, visitas e propostas',
  'ERP imobiliário: contratos, locação e financeiro',
  'Site do corretor e publicação',
  'Relatórios e Mapa de demanda',
  'Sem limite de imóveis, pedidos, leads ou parcerias',
] as const

/** "R$ 487,00" */
export function formatarMensalidade(v: number = ASSINATURA.valor): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })
}

/** A assinatura so aceita o plano unico; pedidos antigos de outro plano viram o unico. */
export function planoDaAssinatura(_pedido?: unknown): typeof ASSINATURA.id {
  return ASSINATURA.id
}
