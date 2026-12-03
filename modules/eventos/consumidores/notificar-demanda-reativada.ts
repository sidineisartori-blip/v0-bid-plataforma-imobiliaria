import type { Consumidor } from '../tipos'
import { destinatariosAviso } from '@/modules/crm/regras/avisos'

/**
 * demanda.reativada -> aviso no app ao responsavel pelo lead, quando outra
 * pessoa (dono/gestor da equipe) reativou por ele. Quem reativou nao recebe.
 * Idempotente pelo indice unico (evento_id, corretor_id).
 */
export const notificarDemandaReativada: Consumidor = {
  nome: 'notificar_demanda_reativada',
  async executar(admin, evento) {
    const solicitacaoId = (evento.payload.solicitacao_id as string) || evento.agregado_id
    if (!solicitacaoId) return

    const { data: s, error } = await admin
      .from('solicitacoes').select('id, status, corretor_id, cliente_nome').eq('id', solicitacaoId).maybeSingle()
    if (error) throw new Error(`solicitacao: ${error.message}`)
    if (!s || s.status !== 'ativa') return // perdida de novo ou apagada: aviso perdeu o sentido

    const destinos = destinatariosAviso({
      corretor_id: s.corretor_id,
      created_by: (evento.payload.reativada_por as string | null) ?? null,
    })
    if (!destinos.length) return

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const novas = destinos.filter((c) => !avisados.has(c)).map((cid) => ({
      corretor_id: cid,
      tipo: 'lead',
      titulo: 'Lead reativado',
      mensagem: `O lead de ${s.cliente_nome || 'um cliente'} voltou para "Em Contato".`,
      solicitacao_id: s.id,
      rota: '/crm',
      lida: false,
      metadata: { solicitacaoId: s.id, reativado: true },
      evento_id: evento.id,
    }))
    if (!novas.length) return

    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
