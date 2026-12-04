import type { Consumidor } from '../tipos'
import { rotuloPapel } from '@/modules/core/equipe/regras/equipe'

/**
 * membro.entrou -> aviso no app para dono(s) e gestor(es) da equipe (menos a
 * pessoa que entrou). Idempotente pelo indice unico (evento_id, corretor_id).
 */
export const notificarMembroEntrou: Consumidor = {
  nome: 'notificar_membro_entrou',
  async executar(admin, evento) {
    const novo = (evento.payload.usuario_id as string) || evento.agregado_id
    if (!novo || !evento.org_id) return

    const { data: gestores, error } = await admin.from('membros').select('usuario_id')
      .eq('org_id', evento.org_id).eq('status', 'ativo').in('papel', ['dono', 'gestor']).neq('usuario_id', novo)
    if (error) throw new Error(`membros: ${error.message}`)
    if (!gestores?.length) return

    const { data: c } = await admin.from('corretores').select('full_name').eq('id', novo).maybeSingle()
    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const novas = gestores.map((g) => g.usuario_id as string).filter((id) => !avisados.has(id)).map((cid) => ({
      corretor_id: cid,
      org_id: evento.org_id,
      tipo: 'equipe',
      titulo: 'Nova pessoa na equipe',
      mensagem: `${c?.full_name || 'Uma pessoa'} aceitou o convite e entrou como ${rotuloPapel(evento.payload.papel as string)}.`,
      rota: '/equipe',
      lida: false,
      metadata: { usuarioId: novo },
      evento_id: evento.id,
    }))
    if (!novas.length) return
    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
