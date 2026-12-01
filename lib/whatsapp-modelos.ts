/**
 * Modelos de mensagem do WhatsApp oficial (Meta Cloud API).
 *
 * Mensagem iniciada pela empresa (fora da janela de 24h depois do cliente
 * escrever) so pode usar modelo aprovado pela Meta. Esta lista e a fonte
 * unica: /api/admin/whatsapp/modelos envia para aprovacao e o envio usa o
 * mesmo texto (inclusive no modo reserva pela Evolution).
 *
 * Todos oferecem "responda SAIR" (opt-out exigido pela Meta e pela LGPD).
 */
export interface ModeloWhatsApp {
  nome: string
  categoria: 'UTILITY' | 'MARKETING'
  corpo: string // variaveis {{1}}, {{2}}...
  exemplo: string[]
}

export const MODELOS = {
  // PRD 5.4 — match acima de 70% avisa o solicitante
  match_cliente: {
    nome: 'bid_match_cliente',
    categoria: 'UTILITY',
    corpo: 'Olá, {{1}}! Encontramos um imóvel com {{2}}% de compatibilidade com o que você procura em {{3}}. O corretor {{4}} vai falar com você em breve. Para não receber mais avisos do BID, responda SAIR.',
    exemplo: ['Maria', '85', 'Jacareí', 'Sidinei Sartori'],
  },
  // PRD 5.4 — match acima de 70% avisa o proprietario
  match_proprietario: {
    nome: 'bid_match_proprietario',
    categoria: 'UTILITY',
    corpo: 'Olá, {{1}}! Há um cliente procurando um imóvel como o seu em {{2}}, com {{3}}% de compatibilidade. O corretor {{4}} vai falar com você em breve. Para não receber mais avisos do BID, responda SAIR.',
    exemplo: ['João', 'Jacareí', '90', 'Sidinei Sartori'],
  },
  // PRD 8.1 — cliente sem match continua aquecido
  busca_ativa: {
    nome: 'bid_busca_ativa',
    categoria: 'UTILITY',
    corpo: 'Olá, {{1}}! O BID e seus credenciados estão varrendo o mercado para atendê-lo na busca por {{2}} em {{3}}. Assim que surgir uma opção compatível, avisaremos por aqui. Para não receber mais avisos, responda SAIR.',
    exemplo: ['Maria', 'casa para comprar', 'Jacareí'],
  },
  // Follow-up do corretor com o cliente (cron de follow-ups)
  followup_cliente: {
    nome: 'bid_followup_cliente',
    categoria: 'UTILITY',
    corpo: 'Olá, {{1}}! Aqui é {{2}}, corretor(a) do BID. Ainda está procurando {{3}} em {{4}}? Responda esta mensagem que eu te ajudo. Para não receber mais mensagens, responda SAIR.',
    exemplo: ['Maria', 'Sidinei', 'casa para comprar', 'Jacareí'],
  },
  // Aviso ao corretor de novo lead
  novo_lead_corretor: {
    nome: 'bid_novo_lead_corretor',
    categoria: 'UTILITY',
    corpo: 'Novo lead no BID: {{1}} — {{2}} em {{3}}. Acesse o painel do BID para ver os detalhes e entrar em contato.',
    exemplo: ['Maria Souza', 'procura casa para comprar', 'Jacareí'],
  },
} as const satisfies Record<string, ModeloWhatsApp>

export type ChaveModelo = keyof typeof MODELOS

/** Texto final com as variaveis preenchidas (para log e para o modo reserva). */
export function renderizarModelo(chave: ChaveModelo, params: string[]): string {
  return MODELOS[chave].corpo.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] ?? '')
}
