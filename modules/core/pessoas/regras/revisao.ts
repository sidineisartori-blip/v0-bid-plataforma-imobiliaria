/**
 * Regras puras da fila "Contatos para revisar" (sem banco).
 *
 * Dois tipos de item:
 * - parecidos (Fase 1): mesmo telefone com outro nome, nome curto parecido.
 *   Decisoes: mesma_pessoa (une) ou pessoas_diferentes.
 * - dados_divergentes (Fase 2, 0020): o pedido ou o imovel mudou os dados de
 *   contato, mas a pessoa esta ligada a outros registros e nao foi alterada
 *   sozinha. Decisoes: atualizado (aplica os dados novos na pessoa), mantido
 *   (nada muda) ou separado (o registro ganha uma pessoa propria com os dados novos).
 */

export const MOTIVO_DADOS_DIVERGENTES = 'dados_divergentes'

export const MOTIVOS_REVISAO: Record<string, string> = {
  mesmo_telefone_outro_nome: 'Mesmo telefone, nome diferente',
  nome_curto_parecido: 'Nome curto parecido',
  [MOTIVO_DADOS_DIVERGENTES]: 'Dados divergentes',
}

export type DecisaoParecidos = 'mesma_pessoa' | 'pessoas_diferentes'
export type DecisaoDivergentes = 'atualizado' | 'mantido' | 'separado'
export type Decisao = DecisaoParecidos | DecisaoDivergentes

const PARECIDOS: readonly Decisao[] = ['mesma_pessoa', 'pessoas_diferentes']
const DIVERGENTES: readonly Decisao[] = ['atualizado', 'mantido', 'separado']

/** Decisoes aceitas para o motivo do item. */
export function decisoesPermitidas(motivo: string): readonly Decisao[] {
  return motivo === MOTIVO_DADOS_DIVERGENTES ? DIVERGENTES : PARECIDOS
}

export function decisaoValida(motivo: string, decisao: unknown): decisao is Decisao {
  return typeof decisao === 'string' && (decisoesPermitidas(motivo) as readonly string[]).includes(decisao)
}

export interface DadosContato {
  nome?: string
  telefone?: string
  email?: string
  documento?: string
}

const CAMPOS: (keyof DadosContato)[] = ['nome', 'telefone', 'email', 'documento']

/** Le dados_novos do banco: so os 4 campos, texto nao vazio, ate 200 caracteres. */
export function lerDadosNovos(v: unknown): DadosContato {
  const out: DadosContato = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out
  for (const c of CAMPOS) {
    const x = (v as Record<string, unknown>)[c]
    if (typeof x === 'string' && x.trim()) out[c] = x.trim().slice(0, 200)
  }
  return out
}

export interface RegistroOrigem {
  tabela: 'solicitacoes' | 'imoveis'
  id: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Le registro do banco ({ tabela, id }); null se nao for pedido ou imovel valido. */
export function lerRegistro(v: unknown): RegistroOrigem | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const { tabela, id } = v as Record<string, unknown>
  if ((tabela !== 'solicitacoes' && tabela !== 'imoveis') || typeof id !== 'string' || !UUID.test(id)) return null
  return { tabela, id }
}

/** Coluna que liga o registro a pessoa. */
export function colunaPessoa(tabela: RegistroOrigem['tabela']): 'pessoa_id' | 'proprietario_pessoa_id' {
  return tabela === 'imoveis' ? 'proprietario_pessoa_id' : 'pessoa_id'
}

/** Tipo da pessoa pelo documento (CNPJ = 14 digitos). */
export function tipoPorDocumento(doc: string | undefined, atual: 'PF' | 'PJ' = 'PF'): 'PF' | 'PJ' {
  const d = (doc || '').replace(/\D/g, '')
  if (d.length === 14) return 'PJ'
  if (d.length === 11) return 'PF'
  return atual
}

/** Campos que a decisao "atualizado" grava na pessoa (nunca apaga um dado existente). */
export function atualizacaoDaPessoa(dados: DadosContato, tipoAtual: 'PF' | 'PJ'): Record<string, string> {
  const up: Record<string, string> = {}
  for (const c of CAMPOS) if (dados[c]) up[c] = dados[c] as string
  if (dados.documento) up.tipo = tipoPorDocumento(dados.documento, tipoAtual)
  return up
}
