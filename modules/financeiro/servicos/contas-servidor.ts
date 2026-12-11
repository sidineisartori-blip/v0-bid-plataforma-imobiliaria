import type { SupabaseClient } from '@supabase/supabase-js'
import { acentuar } from '@/modules/core/equipe/regras/equipe'
import { fimDoMes } from '../regras/razao'
import { rotuloParcelaVenda, type ContaPrevista, type ParcelaVendaTela } from '../regras/contas'
import { SemAcesso } from './razao-servidor'

/**
 * Leitura do "A pagar e receber": previstos do razao e parcelas de venda em aberto.
 * Cliente do usuario: a RLS do razao (dono/gestor/financeiro) e das parcelas decide o que aparece.
 * No mes atual (ou passado) entram tambem os atrasados de meses anteriores.
 */
export interface DadosContas {
  mes: string
  hoje: string
  previstos: ContaPrevista[]
  parcelas: ParcelaVendaTela[]
  podeLancar: boolean
}

export async function dadosDasContas(sb: SupabaseClient, userId: string, mes: string, hoje: string): Promise<DadosContas> {
  const { data: m } = await sb.from('membros').select('org_id, papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  if (!m?.org_id || !['dono', 'gestor', 'financeiro'].includes(m.papel as string)) throw new SemAcesso('Sem acesso ao caixa.')
  const org = m.org_id as string
  const inicio = `${mes}-01`
  const fim = fimDoMes(mes)
  const comAtrasados = mes <= hoje.slice(0, 7)

  let q = sb.from('lancamentos')
    .select('id, tipo, categoria, descricao, valor, vencimento, data, origem_tabela, grupo_id')
    .eq('org_id', org).eq('status', 'previsto').lte('vencimento', fim)
  if (!comAtrasados) q = q.gte('vencimento', inicio)
  const { data: lanc, error } = await q.order('vencimento', { ascending: true }).limit(1000)
  if (error) throw new Error(error.message)

  let qp = sb.from('contrato_parcelas')
    .select('id, contrato_id, tipo, numero_parcela, total_parcelas, valor, data_vencimento, contratos(cliente_nome)')
    .eq('org_id', org).not('tipo', 'in', '(aluguel,acordo)').in('status', ['aberto', 'atrasado']).lte('data_vencimento', fim)
  if (!comAtrasados) qp = qp.gte('data_vencimento', inicio)
  const { data: parc, error: e2 } = await qp.order('data_vencimento', { ascending: true }).limit(1000)
  if (e2) throw new Error(e2.message)

  const previstos: ContaPrevista[] = (lanc || []).map((l) => ({
    id: l.id as string,
    tipo: l.tipo === 'entrada' ? 'entrada' : 'saida',
    categoria: l.categoria as string,
    descricao: acentuar((l.descricao as string) || ''),
    valor: Number(l.valor),
    vencimento: ((l.vencimento || l.data) as string),
    origem: (l.origem_tabela as string) || null,
    grupoId: (l.grupo_id as string) || null,
  }))
  const parcelas: ParcelaVendaTela[] = (parc || []).map((p) => {
    const c = (Array.isArray(p.contratos) ? p.contratos[0] : p.contratos) as { cliente_nome?: string } | null
    return {
      id: p.id as string,
      contratoId: p.contrato_id as string,
      cliente: c?.cliente_nome || 'Cliente',
      rotulo: rotuloParcelaVenda(p.tipo as string, (p.numero_parcela as number) ?? null, (p.total_parcelas as number) ?? null),
      valor: Number(p.valor),
      vencimento: p.data_vencimento as string,
    }
  })
  return { mes, hoje, previstos, parcelas, podeLancar: m.papel === 'dono' || m.papel === 'financeiro' }
}
