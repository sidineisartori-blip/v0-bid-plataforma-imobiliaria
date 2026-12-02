import type { Consumidor } from '../tipos'
import { destinatariosAvisoVisita, formatarQuando } from '@/modules/crm/regras/visitas'

/**
 * visita.agendada -> aviso no app ao parceiro (e ao responsavel, quando outra
 * pessoa da equipe agendou por ele). Sem WhatsApp ao cliente (decisao D5).
 * Idempotente pelo indice unico (evento_id, corretor_id).
 */
export const notificarVisitaAgendada: Consumidor = {
  nome: 'notificar_visita_agendada',
  async executar(admin, evento) {
    const visitaId = (evento.payload.visita_id as string) || evento.agregado_id
    if (!visitaId) return

    const { data: v, error } = await admin
      .from('visitas')
      .select('id, status, corretor_id, created_by, agendada_para, imovel_id, solicitacao_id, imovel:imoveis(titulo, tipo_imovel, bairro, cidade), parceria:parcerias(corretor_proponente_id, corretor_receptor_id, dados_liberados)')
      .eq('id', visitaId)
      .maybeSingle()
    if (error) throw new Error(`visita: ${error.message}`)
    if (!v || v.status !== 'agendada') return // apagada ou ja concluida/cancelada: aviso perdeu o sentido

    const parceria = v.parceria as unknown as { corretor_proponente_id: string | null; corretor_receptor_id: string | null; dados_liberados: boolean | null } | null
    const im = v.imovel as unknown as { titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
    const destinos = destinatariosAvisoVisita({ corretor_id: v.corretor_id, created_by: v.created_by, parceria })
    if (!destinos.length) return

    const { data: ja, error: e2 } = await admin
      .from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const nomeImovel = im?.titulo || [im?.tipo_imovel, im?.bairro || im?.cidade].filter(Boolean).join(' · ') || 'imóvel'
    const novas = destinos.filter((c) => !avisados.has(c)).map((cid) => ({
      corretor_id: cid,
      tipo: 'visita_agendada',
      titulo: 'Visita agendada',
      mensagem: `Visita ao ${nomeImovel} em ${formatarQuando(v.agendada_para as string)}.`,
      imovel_id: v.imovel_id,
      solicitacao_id: v.solicitacao_id,
      rota: '/crm',
      lida: false,
      metadata: { visitaId: v.id },
      evento_id: evento.id,
    }))
    if (!novas.length) return

    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
