/**
 * Regras da equipe (Fase 3, Etapa 1). As guardas de verdade vivem no banco
 * (0025: aceitar_convite, equipe_alterar_membro, equipe_sair); aqui ficam os
 * rotulos, as escolhas padronizadas e a validacao do formulario.
 */

export type Papel = 'dono' | 'gestor' | 'corretor' | 'financeiro' | 'assistente'
export type PapelConvite = Exclude<Papel, 'dono'>

export const PAPEIS: { id: Papel; rotulo: string; descricao: string }[] = [
  { id: 'dono', rotulo: 'Dono', descricao: 'Tudo, inclusive a equipe e a assinatura' },
  { id: 'gestor', rotulo: 'Gestor', descricao: 'Vê a carteira de todos e organiza a equipe' },
  { id: 'corretor', rotulo: 'Corretor', descricao: 'Atende os próprios clientes e imóveis' },
  { id: 'financeiro', rotulo: 'Financeiro', descricao: 'ERP, comissões e repasses' },
  { id: 'assistente', rotulo: 'Assistente', descricao: 'Apoia o atendimento, sem apagar nada' },
]

/** Papel ja marcado no convite: o caso mais comum. */
export const PAPEL_CONVITE_PADRAO: PapelConvite = 'corretor'

export function rotuloPapel(p: string | null | undefined): string {
  return PAPEIS.find((x) => x.id === p)?.rotulo ?? 'Membro'
}

export function podeGerirEquipe(papel: string | null | undefined): boolean {
  return papel === 'dono' || papel === 'gestor'
}

/** Quem le a carteira da equipe (mesmos papeis da politica org_ler de imoveis/pedidos). */
export function podeVerCarteiraEquipe(papel: string | null | undefined): boolean {
  return papel === 'dono' || papel === 'gestor' || papel === 'assistente'
}

/** Itens do menu escondidos por papel (B do plano). O banco ja barra o acesso; aqui so limpa o menu. */
export function menuOculto(papel: string | null | undefined): string[] {
  if (papel === 'assistente') return ['erp']
  return []
}

/** Papeis que quem gere pode dar a outra pessoa (gestor nao cria dono). */
export function papeisQuePodeDar(meuPapel: string | null | undefined, paraConvite = false): Papel[] {
  if (!podeGerirEquipe(meuPapel)) return []
  const todos = PAPEIS.map((p) => p.id)
  return todos.filter((p) => p !== 'dono' || (!paraConvite && meuPapel === 'dono'))
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validarConvite(entrada: unknown): { email: string; papel: PapelConvite } | { erro: string } {
  const e = (entrada ?? {}) as { email?: unknown; papel?: unknown }
  const email = typeof e.email === 'string' ? e.email.trim().toLowerCase() : ''
  if (!EMAIL.test(email) || email.length > 200) return { erro: 'Informe um e-mail válido.' }
  const papel = (typeof e.papel === 'string' ? e.papel : PAPEL_CONVITE_PADRAO) as PapelConvite
  if (!['gestor', 'corretor', 'financeiro', 'assistente'].includes(papel)) return { erro: 'Escolha um papel da lista.' }
  return { email, papel }
}

/** Mensagem pronta para o WhatsApp (o corretor escolhe o contato no proprio app). */
export function mensagemConvite(org: string, papel: string, link: string): string {
  return `Olá! Você foi convidado(a) para a equipe ${org} no BID como ${rotuloPapel(papel)}. ` +
    `Entre com o seu e-mail e aceite por este link (vale 7 dias): ${link}`
}

export function linkWhatsApp(texto: string, fone?: string | null): string {
  const d = (fone || '').replace(/\D/g, '')
  const numero = d ? (d.startsWith('55') ? d : `55${d}`) : ''
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

/** Erros do banco (P0001/42501) ja vem em portugues; o resto vira mensagem generica. */
export function mensagemDeErro(err: { code?: string; message?: string } | null | undefined, padrao: string): string {
  if (!err) return padrao
  if ((err.code === 'P0001' || err.code === '42501') && err.message) return acentuar(err.message)
  return padrao
}

/** As mensagens das funcoes do banco sao gravadas sem acento; aqui voltam acentuadas. */
const PALAVRAS: Record<string, string> = {
  Voce: 'Você', voce: 'você', invalido: 'inválido', invalida: 'inválida', ja: 'já', Peca: 'Peça',
  nao: 'não', situacao: 'situação', participacao: 'participação', propria: 'própria', unico: 'único',
  organizacao: 'organização', Comissao: 'Comissão', comissao: 'comissão', peca: 'peça', So: 'Só', imovel: 'imóvel', anuncio: 'anúncio', ve: 'vê',
  lanca: 'lança', lancado: 'lançado', Lancamento: 'Lançamento', lancamento: 'lançamento', imobiliaria: 'imobiliária', saida: 'saída',
  ate: 'até', Recorrencia: 'Recorrência', cobranca: 'cobrança', Cobranca: 'Cobrança', maximo: 'máximo', Ha: 'Há', Desfaca: 'Desfaça', locacao: 'locação',
  administracao: 'administração', proprietario: 'proprietário', Condominio: 'Condomínio', Manutencao: 'Manutenção', Honorarios: 'Honorários',
  mes: 'mês',
}
const FRASES: [string, string][] = [['Você e o ', 'Você é o '], ['Esta e a ', 'Esta é a '], ['pessoa esta ', 'pessoa está '], ['De um nome', 'Dê um nome'], ['A data e ', 'A data é '], ['lançamento e de ', 'lançamento é de '],
  ['mês esta fechado', 'mês está fechado'], ['já esta fechado', 'já está fechado'], ['não esta fechado', 'não está fechado'], ['Só da para', 'Só dá para'], ['Cobrança so casa com credito', 'Cobrança só casa com crédito']]

export function acentuar(t: string): string {
  const palavras = t.replace(/[A-Za-z]+/g, (w) => PALAVRAS[w] ?? w)
  return FRASES.reduce((acc, [de, para]) => acc.split(de).join(para), palavras)
}
