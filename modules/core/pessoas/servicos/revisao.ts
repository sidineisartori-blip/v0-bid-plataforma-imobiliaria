import type { SupabaseClient } from '@supabase/supabase-js'
import {
  MOTIVO_DADOS_DIVERGENTES, atualizacaoDaPessoa, colunaPessoa, decisaoValida, lerDadosNovos, lerRegistro, tipoPorDocumento,
  type Decisao,
} from '../regras/revisao'

/**
 * "Contatos para revisar": casos ambiguos que o algoritmo de associacao nao
 * decidiu sozinho (mesmo telefone com outro nome, nome curto parecido).
 *
 * - pessoas_diferentes / mantido: so marca a revisao como resolvida.
 * - atualizado (dados divergentes): aplica os dados novos na pessoa.
 * - separado (dados divergentes): o pedido/imovel de origem ganha uma pessoa
 *   propria com os dados novos (historico, visitas e propostas do pedido vao junto).
 * - mesma_pessoa: passa os registros da pessoa nova para a pessoa escolhida,
 *   completa o e-mail se faltar e apaga a pessoa nova. As colunas antigas
 *   (cliente_nome etc.) nao mudam. A revisao fica guardada com a decisao.
 *
 * Quem chama ja confirmou a permissao (a revisao precisa estar visivel pela
 * RLS do usuario: responsavel, dono ou gestor). Aqui roda com o cliente admin.
 */

export type { Decisao }

interface Candidato { id: string; nome?: string | null; telefone?: string | null }

export interface Revisao {
  id: string
  org_id: string
  pessoa_id: string | null
  candidatos: unknown
  motivo: string
  dados_novos?: unknown
  registro?: unknown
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
  if (!decisaoValida(revisao.motivo, decisao)) throw new Error('Decisao invalida para este item.')

  if (revisao.motivo === MOTIVO_DADOS_DIVERGENTES) {
    await resolverDivergencia(admin, revisao, decisao, resolvido)
    return
  }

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

/** Item "dados divergentes": o pedido/imovel mudou o contato de uma pessoa compartilhada. */
async function resolverDivergencia(
  admin: SupabaseClient,
  revisao: Revisao,
  decisao: Decisao,
  resolvido: { status: Decisao; resolvido_por: string; resolvido_em: string },
): Promise<void> {
  const pessoaId = revisao.pessoa_id
  const dados = lerDadosNovos(revisao.dados_novos)

  if (decisao === 'atualizado' || decisao === 'separado') {
    if (!pessoaId) throw new Error('Revisao sem pessoa vinculada.')
    const { data: pessoa } = await admin
      .from('pessoas').select('id, org_id, tipo, responsavel_id').eq('id', pessoaId).maybeSingle()
    if (!pessoa || pessoa.org_id !== revisao.org_id) throw new Error('Contato nao encontrado.')

    if (decisao === 'atualizado') {
      const up = atualizacaoDaPessoa(dados, pessoa.tipo === 'PJ' ? 'PJ' : 'PF')
      if (Object.keys(up).length) {
        const { error } = await admin.from('pessoas').update(up).eq('id', pessoaId)
        if (error) throw new Error(error.message)
      }
    } else {
      const registro = lerRegistro(revisao.registro)
      if (!registro) throw new Error('Registro de origem invalido.')
      const coluna = colunaPessoa(registro.tabela)
      const { data: reg } = await admin
        .from(registro.tabela).select(`id, org_id, corretor_id, ${coluna}`).eq('id', registro.id).maybeSingle()
      const atual = reg ? (reg as Record<string, unknown>)[coluna] : null
      if (!reg || reg.org_id !== revisao.org_id) throw new Error('Pedido ou imovel de origem nao encontrado.')
      if (atual !== pessoaId) throw new Error('O registro ja nao esta ligado a este contato.')

      const { data: nova, error: eIns } = await admin.from('pessoas').insert({
        org_id: revisao.org_id,
        responsavel_id: reg.corretor_id ?? pessoa.responsavel_id,
        tipo: tipoPorDocumento(dados.documento),
        nome: dados.nome || 'Sem nome',
        telefone: dados.telefone ?? null,
        email: dados.email ?? null,
        documento: dados.documento ?? null,
        origem: 'revisao',
        legado: { separada_de: pessoaId, revisao_id: revisao.id },
      }).select('id').single()
      if (eIns || !nova) throw new Error(eIns?.message || 'Falha ao criar o contato.')

      const { error: eReg } = await admin.from(registro.tabela).update({ [coluna]: nova.id }).eq('id', registro.id)
      if (eReg) throw new Error(eReg.message)
      if (registro.tabela === 'solicitacoes') {
        for (const tabela of ['interacoes', 'visitas', 'propostas']) {
          const { error } = await admin.from(tabela).update({ pessoa_id: nova.id })
            .eq('solicitacao_id', registro.id).eq('pessoa_id', pessoaId)
          if (error) throw new Error(`${tabela}: ${error.message}`)
        }
      }
    }
  }

  const { error } = await admin.from('pessoas_revisao').update(resolvido).eq('id', revisao.id).eq('status', 'pendente')
  if (error) throw new Error(error.message)
}
