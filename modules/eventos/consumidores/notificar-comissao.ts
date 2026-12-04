import type { SupabaseClient } from '@supabase/supabase-js'
import type { Consumidor, Evento } from '../tipos'
import { ROTULO_PAPEL, brl, type Papel } from '@/modules/comissoes/regras/comissoes'

/**
 * Avisos de comissao a cada corretor que recebe parte (a parte da imobiliaria nao tem corretor).
 * comissao.conferida (0028): "aguarda pagamento"; comissao.paga (0033): "foi paga".
 * Idempotente por (evento_id, corretor_id). Corretor que saiu da imobiliaria nao recebe
 * aviso (a notificacao exige membro ativo da org).
 */
async function avisarPartes(
  admin: SupabaseClient, evento: Evento, titulo: string,
  mensagem: (papeis: string, valor: string) => string,
) {
  const comissaoId = evento.agregado_id
  if (!comissaoId) return
  const { data: partes, error } = await admin.from('comissoes_partes')
    .select('corretor_id, org_id, papel, valor').eq('comissao_id', comissaoId)
  if (error) throw new Error(`comissoes_partes: ${error.message}`)

  const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
  if (e2) throw new Error(`notificacoes: ${e2.message}`)
  const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

  const ids = [...new Set((partes || []).map((p) => p.corretor_id as string | null).filter((x): x is string => !!x))]
  const orgId = (partes || [])[0]?.org_id as string | undefined
  const ativos = new Set<string>()
  if (ids.length && orgId) {
    const { data: m, error: e4 } = await admin.from('membros').select('usuario_id')
      .eq('org_id', orgId).eq('status', 'ativo').in('usuario_id', ids)
    if (e4) throw new Error(`membros: ${e4.message}`)
    for (const x of m || []) ativos.add(x.usuario_id as string)
  }

  // Mesmo corretor em dois papeis recebe um aviso so, com a soma
  const porCorretor = new Map<string, { org_id: string; valor: number; papeis: string[] }>()
  for (const p of partes || []) {
    if (!p.corretor_id || avisados.has(p.corretor_id) || !ativos.has(p.corretor_id)) continue
    const atual = porCorretor.get(p.corretor_id) || { org_id: p.org_id as string, valor: 0, papeis: [] as string[] }
    atual.valor += Number(p.valor || 0)
    atual.papeis.push(ROTULO_PAPEL[p.papel as Papel] || p.papel)
    porCorretor.set(p.corretor_id, atual)
  }
  const novas = [...porCorretor.entries()].map(([corretor_id, a]) => ({
    corretor_id,
    org_id: a.org_id,
    tipo: 'comissao',
    titulo,
    mensagem: mensagem(a.papeis.join(' e ').toLowerCase(), brl(a.valor)),
    rota: '/erp',
    lida: false,
    metadata: { comissaoId },
    evento_id: evento.id,
  }))
  if (!novas.length) return
  const { error: e3 } = await admin.from('notificacoes').insert(novas)
  if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
}

export const notificarComissaoConferida: Consumidor = {
  nome: 'notificar_comissao_conferida',
  async executar(admin, evento) {
    await avisarPartes(admin, evento, 'Comissão conferida',
      (papeis, valor) => `Sua comissão (${papeis}) de ${valor} foi conferida e aguarda pagamento.`)
  },
}

export const notificarComissaoPaga: Consumidor = {
  nome: 'notificar_comissao_paga',
  async executar(admin, evento) {
    await avisarPartes(admin, evento, 'Comissão paga',
      (papeis, valor) => `Sua comissão (${papeis}) de ${valor} foi paga.`)
  },
}
