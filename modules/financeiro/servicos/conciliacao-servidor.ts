import type { SupabaseClient } from '@supabase/supabase-js'
import { lerOfx, textoDoArquivo, type ExtratoOfx, type LinhaOfx, type Sugestao } from '../regras/ofx'
import { SemAcesso, saldosDasContas } from './razao-servidor'

/**
 * Conciliacao OFX (Fase 4, Etapa 6). O arquivo e lido aqui, em memoria, e descartado:
 * so as linhas vao para conciliacao_sugestoes (que confere o papel). Cliente do usuario.
 */

export interface ContaConciliacao { id: string; nome: string; principal: boolean }

export async function contasParaConciliar(sb: SupabaseClient, userId: string): Promise<{ contas: ContaConciliacao[]; podeConciliar: boolean }> {
  const { data: m } = await sb.from('membros').select('papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  if (!m || !['dono', 'gestor', 'financeiro'].includes(m.papel as string)) throw new SemAcesso('Sem acesso ao caixa.')
  const contas = (await saldosDasContas(sb, null)).filter((c) => c.ativa).map((c) => ({ id: c.id, nome: c.nome, principal: c.principal }))
  return { contas, podeConciliar: m.papel === 'dono' || m.papel === 'financeiro' }
}

export interface LinhaConciliacao extends LinhaOfx { conferida: string | null; sugestoes: Sugestao[] }
export interface ResultadoLeitura extends Omit<ExtratoOfx, 'linhas'> { linhas: LinhaConciliacao[] }

export async function lerEConciliar(sb: SupabaseClient, conta: string, bytes: Uint8Array): Promise<ResultadoLeitura> {
  const extrato = lerOfx(textoDoArquivo(bytes))
  if (extrato.linhas.length > 3000) throw new RangeError('Arquivo grande demais: exporte um período menor (até 3.000 movimentos).')
  const linhas: LinhaConciliacao[] = []
  for (let i = 0; i < extrato.linhas.length; i += 1000) {
    const lote = extrato.linhas.slice(i, i + 1000)
    const { data, error } = await sb.rpc('conciliacao_sugestoes', {
      p_conta: conta,
      p_itens: lote.map((l) => ({ fitid: l.fitid, data: l.data, valor: l.valor })),
    })
    if (error) {
      if (error.code === '42501') throw new SemAcesso(error.message)
      throw Object.assign(new Error(error.message), { code: error.code })
    }
    const porFitid = new Map(((data || []) as { fitid: string; ja_conciliado: string | null; sugestoes: unknown }[])
      .map((r) => [r.fitid, r]))
    for (const l of lote) {
      const r = porFitid.get(l.fitid)
      const sugestoes = (Array.isArray(r?.sugestoes) ? r.sugestoes as Record<string, unknown>[] : []).map((s) => ({
        origem: s.origem as Sugestao['origem'],
        id: s.id as string,
        descricao: (s.descricao as string) || '',
        valor: Number(s.valor),
        data: s.data as string,
        dias: Number(s.dias),
      }))
      linhas.push({ ...l, conferida: r?.ja_conciliado ?? null, sugestoes })
    }
  }
  // mais recentes primeiro, como no extrato do banco
  linhas.sort((a, b) => b.data.localeCompare(a.data))
  return { ...extrato, linhas }
}
