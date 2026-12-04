import type { SupabaseClient } from '@supabase/supabase-js'
import { fimDoMes } from '../regras/razao'
import type { ContratoDespesa, DespesaTela, RepasseTela, StatusRepasse } from '../regras/repasses'

/**
 * Repasses e despesas do proprietario (0032), pelo cliente do usuario: a RLS decide o que
 * aparece (corretor: dos seus contratos; dono, gestor e financeiro: da imobiliaria).
 * Mostra os do mes (competencia) e, sempre, os pendentes de meses anteriores e as
 * despesas que ainda esperam um aluguel para serem descontadas.
 * Repassar, desfazer e lancar despesa: so dono e financeiro (o banco confere de novo).
 */

export interface DadosRepasses {
  mes: string
  repasses: RepasseTela[]
  despesas: DespesaTela[]
  contratos: ContratoDespesa[]
  podeRepassar: boolean
}

type Contrato = {
  cliente_nome?: string | null
  proprietario_nome?: string | null
  proprietario_phone?: string | null
  proprietario_token?: string | null
  imovel?: { titulo?: string | null } | null
} | null

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))
const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)

const CONTRATO = 'contrato:contratos(cliente_nome, proprietario_nome, proprietario_phone, proprietario_token, imovel:imoveis(titulo))'

export async function dadosDosRepasses(sb: SupabaseClient, userId: string, mes: string): Promise<DadosRepasses> {
  const inicio = `${mes}-01`
  const fim = fimDoMes(mes)
  const [membro, rep, desp, contratos] = await Promise.all([
    sb.from('membros').select('papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle(),
    sb.from('repasses')
      .select(`id, contrato_id, competencia, valor_aluguel, encargos, taxa_pct, taxa_administracao, despesas_proprietario,
        valor_liquido, status, recebido_em, previsto_para, data_repasse, ${CONTRATO}`)
      .neq('status', 'cancelado')
      .or(`and(competencia.gte.${inicio},competencia.lte.${fim}),and(status.eq.pendente,competencia.lt.${inicio})`)
      .order('previsto_para', { ascending: true, nullsFirst: false })
      .limit(1000),
    sb.from('despesas_proprietario')
      .select(`id, contrato_id, categoria, descricao, valor, data, status, repasse_id, repasse:repasses(status), ${CONTRATO}`)
      .eq('status', 'ativa')
      .or(`and(data.gte.${inicio},data.lte.${fim}),repasse_id.is.null`)
      .order('data', { ascending: false })
      .limit(500),
    sb.from('contratos')
      .select('id, cliente_nome, proprietario_nome, imovel:imoveis(titulo)')
      .eq('tipo', 'locacao').eq('status', 'ativo')
      .order('cliente_nome')
      .limit(1000),
  ])
  if (rep.error) throw new Error(rep.error.message)
  if (desp.error) throw new Error(desp.error.message)

  const repasses: RepasseTela[] = ((rep.data || []) as unknown as (Record<string, unknown> & { contrato: Contrato })[]).map((r) => {
    const encargos = num(r.encargos)
    return {
      id: r.id as string,
      contratoId: r.contrato_id as string,
      competencia: r.competencia as string,
      aluguel: Math.round((num(r.valor_aluguel) - encargos) * 100) / 100,
      encargos,
      taxaPct: r.taxa_pct === null || r.taxa_pct === undefined ? null : num(r.taxa_pct),
      taxa: num(r.taxa_administracao),
      despesas: num(r.despesas_proprietario),
      liquido: num(r.valor_liquido),
      status: r.status as StatusRepasse,
      recebidoEm: txt(r.recebido_em),
      previstoPara: txt(r.previsto_para),
      dataRepasse: txt(r.data_repasse),
      inquilino: r.contrato?.cliente_nome || '—',
      proprietario: txt(r.contrato?.proprietario_nome),
      proprietarioWhatsapp: txt(r.contrato?.proprietario_phone),
      proprietarioToken: txt(r.contrato?.proprietario_token),
      imovel: txt(r.contrato?.imovel?.titulo),
    }
  })

  const despesas: DespesaTela[] = ((desp.data || []) as unknown as (Record<string, unknown> & { contrato: Contrato; repasse: { status?: string } | null })[]).map((d) => ({
    id: d.id as string,
    contratoId: d.contrato_id as string,
    categoria: d.categoria as string,
    descricao: txt(d.descricao),
    valor: num(d.valor),
    data: d.data as string,
    status: d.status as 'ativa' | 'cancelada',
    repasseId: txt(d.repasse_id),
    repasseStatus: (d.repasse?.status as StatusRepasse) || null,
    inquilino: d.contrato?.cliente_nome || '—',
    proprietario: txt(d.contrato?.proprietario_nome),
  }))

  const lista: ContratoDespesa[] = ((contratos.data || []) as unknown as (Record<string, unknown> & { imovel: { titulo?: string } | null })[]).map((c) => ({
    id: c.id as string,
    inquilino: (c.cliente_nome as string) || '—',
    proprietario: txt(c.proprietario_nome),
    imovel: txt(c.imovel?.titulo),
  }))

  const papel = membro.data?.papel
  return { mes, repasses, despesas, contratos: lista, podeRepassar: papel === 'dono' || papel === 'financeiro' }
}
