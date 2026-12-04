import type { Consumidor } from '../tipos'
import { ROTULO_PAPEL, brl, type Papel } from '@/modules/comissoes/regras/comissoes'

/**
 * comissao.conferida (0028) -> aviso a cada corretor que recebe parte da comissao
 * (a parte da imobiliaria nao tem corretor). Idempotente por (evento_id, corretor_id).
 */
export const notificarComissaoConferida: Consumidor = {
  nome: 'notificar_comissao_conferida',
  async executar(admin, evento) {
    const comissaoId = evento.agregado_id
    if (!comissaoId) return
    const { data: partes, error } = await admin.from('comissoes_partes')
      .select('corretor_id, org_id, papel, valor').eq('comissao_id', comissaoId)
    if (error) throw new Error(`comissoes_partes: ${error.message}`)

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    // Mesmo corretor em dois papeis (nao acontece hoje) recebe um aviso so, com a soma
    const porCorretor = new Map<string, { org_id: string; valor: number; papeis: string[] }>()
    for (const p of partes || []) {
      if (!p.corretor_id || avisados.has(p.corretor_id)) continue
      const atual = porCorretor.get(p.corretor_id) || { org_id: p.org_id as string, valor: 0, papeis: [] as string[] }
      atual.valor += Number(p.valor || 0)
      atual.papeis.push(ROTULO_PAPEL[p.papel as Papel] || p.papel)
      porCorretor.set(p.corretor_id, atual)
    }
    const novas = [...porCorretor.entries()].map(([corretor_id, a]) => ({
      corretor_id,
      org_id: a.org_id,
      tipo: 'comissao',
      titulo: 'Comissão conferida',
      mensagem: `Sua comissão (${a.papeis.join(' e ').toLowerCase()}) de ${brl(a.valor)} foi conferida e aguarda pagamento.`,
      rota: '/erp',
      lida: false,
      metadata: { comissaoId },
      evento_id: evento.id,
    }))
    if (!novas.length) return
    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
