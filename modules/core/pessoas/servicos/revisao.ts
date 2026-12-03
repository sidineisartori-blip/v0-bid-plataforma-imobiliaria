import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * "Contatos para revisar": casos ambiguos que o algoritmo de associacao nao
 * decidiu sozinho (mesmo telefone com outro nome, nome curto parecido).
 *
 * - pessoas_diferentes: so marca a revisao como resolvida.
 * - mesma_pessoa: passa os registros da pessoa nova para a pessoa escolhida,
 *   completa o e-mail se faltar e apaga a pessoa nova. As colunas antigas
 *   (cliente_nome etc.) nao mudam. A revisao fica guardada com a decisao.
 *
 * Quem chama ja confirmou a permissao (a revisao precisa estar visivel pela
 * RLS do usuario: responsavel, dono ou gestor). Aqui roda com o cliente admin.
 */

export type Decisao = 'mesma_pessoa' | 'pessoas_diferentes'

interface Candidato { id: string; nome?: string | null; telefone?: string | null }

export interface Revisao {
  id: string
  org_id: string
  pessoa_id: string | null
  candidatos: unknown
}

export function candidatosDaRevisao(r: { candidatos: unknown }): Candidato[] {
  return Array.isArray(r.candidatos)
    ? (r.candidatos as Candidato[]).filter((c) => c && typeof c.id === 'string')
    : []
}

const LIGACOES: { tabela: string; coluna: string }[] = [
  { tabela: 'solicitacoes', coluna: 'pessoa_id' },
  { tabela: 'imoveis', coluna: 'proprietario_pessoa_id' },
  { tabela: 'contratos', coluna: 'pessoa_id' },
  { tabela: 'fichas_cadastrais', coluna: 'pessoa_id' },
  // Fase 2: historico, visitas e propostas do CRM
  { tabela: 'interacoes', coluna: 'pessoa_id' },
  { tabela: 'visitas', coluna: 'pessoa_id' },
  { tabela: 'propostas', coluna: 'pessoa_id' },
]

export async function resolverRevisao(
  admin: SupabaseClient,
  revisao: Revisao,
  decisao: Decisao,
  usuarioId: string,
  pessoaEscolhidaId?: string,
): Promise<void> {
  const resolvido = { status: decisao, resolvido_por: usuarioId, resolvido_em: new Date().toISOString() }

  if (decisao === 'pessoas_diferentes') {
    const { error } = await admin.from('pessoas_revisao').update(resolvido).eq('id', revisao.id).eq('status', 'pendente')
    if (error) throw new Error(error.message)
    return
  }

  const nova = revisao.pessoa_id
  if (!nova) throw new Error('Revisao sem pessoa vinculada.')
  if (!pessoaEscolhidaId || !candidatosDaRevisao(revisao).some((c) => c.id === pessoaEscolhidaId)) {
    throw new Error('Escolha um dos contatos sugeridos.')
  }

  const { data: escolhida } = await admin
    .from('pessoas').select('id, org_id, email').eq('id', pessoaEscolhidaId).maybeSingle()
  if (!escolhida || escolhida.org_id !== revisao.org_id) throw new Error('Contato escolhido nao encontrado.')

  for (const { tabela, coluna } of LIGACOES) {
    const { error } = await admin.from(tabela).update({ [coluna]: escolhida.id }).eq(coluna, nova)
    if (error) throw new Error(`${tabela}: ${error.message}`)
  }

  if (!escolhida.email) {
    const { data: n } = await admin.from('pessoas').select('email').eq('id', nova).maybeSingle()
    if (n?.email) await admin.from('pessoas').update({ email: n.email }).eq('id', escolhida.id)
  }

  // Solta a revisao da pessoa nova antes de apagar (senao a revisao cairia em cascata).
  const { error: eRev } = await admin
    .from('pessoas_revisao')
    .update({ ...resolvido, pessoa_id: null })
    .eq('id', revisao.id)
  if (eRev) throw new Error(eRev.message)

  const { error: eDel } = await admin.from('pessoas').delete().eq('id', nova)
  if (eDel) throw new Error(eDel.message)
}
