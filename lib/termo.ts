import { createHash } from 'crypto'

/**
 * Termo de Parceria gerado automaticamente no aceite mutuo do match (PRD 7.1).
 * O texto e congelado em parcerias.termo_texto e o SHA-256 em term_hash, para
 * que qualquer alteracao posterior seja detectavel. O aceite de cada corretor
 * na plataforma (com data/hora) vale como assinatura eletronica simples.
 */

export interface DadosTermo {
  parceriaId: string
  matchId: string
  score: number
  proponente: { nome: string; creci: string | null; aceiteEm: string }
  receptor: { nome: string; creci: string | null; aceiteEm: string }
  imovel: { titulo: string | null; tipo: string | null; bairro: string | null; cidade: string | null; negocio: string | null }
  comissaoSplit: string
  responsavel: string
  prazoDias: number
  observacoes: string | null
  geradoEm: string
  /** contrapropostas feitas antes do aceite (0022); 0 = proposta inicial aceita */
  rodadas?: number
}

function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

function corretor(c: DadosTermo['proponente']) {
  return `${c.nome}${c.creci ? `, CRECI ${c.creci}` : ''}`
}

/** "Proponente"/"Receptor" com o nome do corretor; valores antigos ("Proponente (eu)") tambem. */
function responsavelPorExtenso(d: DadosTermo): string {
  const r = d.responsavel.trim().toLowerCase()
  if (r.startsWith('proponente')) return `o Corretor Proponente (${d.proponente.nome})`
  if (r.startsWith('receptor')) return `o Corretor Receptor (${d.receptor.nome})`
  if (r.startsWith('ambos')) return 'ambos os corretores'
  return d.responsavel
}

export function gerarTermoParceria(d: DadosTermo): string {
  const local = [d.imovel.bairro, d.imovel.cidade].filter(Boolean).join(', ')
  const [pctProp, pctRec] = d.comissaoSplit.split('/').map((s) => s.trim())

  return `TERMO DE PARCERIA ENTRE CORRETORES — B.I.D. Balcão Imobiliário Digital

Parceria nº ${d.parceriaId}
Match nº ${d.matchId} (compatibilidade ${d.score}%)

PARTES
Corretor Proponente: ${corretor(d.proponente)}.
Corretor Receptor: ${corretor(d.receptor)}.

OBJETO
Atuação conjunta na intermediação do imóvel "${d.imovel.titulo || 'sem título'}"${d.imovel.tipo ? ` (${d.imovel.tipo})` : ''}${local ? `, localizado em ${local}` : ''}${d.imovel.negocio ? `, para ${d.imovel.negocio.toLowerCase()}` : ''}, com o cliente apresentado no match acima.

CLÁUSULA 1 — HONORÁRIOS
Os honorários efetivamente recebidos neste negócio serão divididos na proporção ${pctProp || '50'}% para o Proponente e ${pctRec || '50'}% para o Receptor.

CLÁUSULA 2 — ATENDIMENTO
O atendimento direto ao cliente fica sob responsabilidade de: ${responsavelPorExtenso(d)}.

CLÁUSULA 3 — PRAZO
Esta parceria vigora por ${d.prazoDias} dias a contar do aceite, prorrogando-se automaticamente enquanto houver negociação ativa no Kanban do B.I.D.

CLÁUSULA 4 — SIGILO E NÃO-CAPTAÇÃO
Os dados do cliente e do proprietário, liberados somente após o aceite mútuo, são confidenciais. Nenhuma das partes poderá contatar diretamente o cliente ou o proprietário da outra para concluir o negócio fora desta parceria, sob pena de pagar à outra parte a totalidade dos honorários que lhe caberiam.

CLÁUSULA 5 — TRANSPARÊNCIA
As partes registrarão o andamento da negociação (Match, Contato, Visita, Proposta e Fechamento) no Kanban compartilhado do B.I.D., visível a ambas.

CLÁUSULA 6 — FECHAMENTO
Concluído o negócio, o imóvel será inativado automaticamente na plataforma.${d.observacoes ? `\n\nOBSERVAÇÕES\n${d.observacoes}` : ''}

ACEITE ELETRÔNICO${d.rodadas ? `
Os termos acima são os finais, aceitos após ${d.rodadas} contraproposta${d.rodadas > 1 ? 's' : ''} registrada${d.rodadas > 1 ? 's' : ''} na plataforma.` : ''}
As partes declaram concordar com este termo por meio do aceite registrado na plataforma B.I.D. (assinatura eletrônica, Lei 14.063/2020):
- ${d.proponente.nome}: aceite em ${dataHora(d.proponente.aceiteEm)}
- ${d.receptor.nome}: aceite em ${dataHora(d.receptor.aceiteEm)}

Documento gerado em ${dataHora(d.geradoEm)}.`
}

export function hashTermo(texto: string): string {
  return createHash('sha256').update(texto, 'utf8').digest('hex')
}
