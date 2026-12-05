import type { Consumidor } from '../tipos'
import { formatarMes } from '@/lib/vencimento'

/**
 * mes.fechado -> aviso no app para o(s) dono(s) da imobiliaria (menos quem fechou),
 * com o mes e o saldo guardado. Idempotente pelo indice unico (evento_id, corretor_id).
 */
export const notificarMesFechado: Consumidor = {
  nome: 'notificar_mes_fechado',
  async executar(admin, evento) {
    if (!evento.org_id) return
    const por = (evento.payload.por as string) || null
    const competencia = String(evento.payload.competencia || '').slice(0, 7)
    const saldos = Array.isArray(evento.payload.saldos) ? evento.payload.saldos as { saldo?: number }[] : []
    const total = saldos.reduce((s, x) => s + Number(x.saldo || 0), 0)

    const { data: donos, error } = await admin.from('membros').select('usuario_id')
      .eq('org_id', evento.org_id).eq('status', 'ativo').eq('papel', 'dono')
    if (error) throw new Error(`membros: ${error.message}`)
    const alvos = (donos || []).map((d) => d.usuario_id as string).filter((id) => id !== por)
    if (!alvos.length) return

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))
    const valor = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(total)
    const novas = alvos.filter((id) => !avisados.has(id)).map((cid) => ({
      corretor_id: cid,
      org_id: evento.org_id,
      tipo: 'financeiro',
      titulo: 'Mês fechado',
      mensagem: `${competencia ? formatarMes(competencia) : 'O mês'} foi fechado. Saldo das contas no fim do mês: ${valor}.`,
      rota: '/erp',
      lida: false,
      metadata: { competencia },
      evento_id: evento.id,
    }))
    if (!novas.length) return
    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
