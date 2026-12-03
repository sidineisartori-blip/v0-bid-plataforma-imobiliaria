import type { Consumidor } from '../tipos'
import { destinatariosAviso } from '@/modules/crm/regras/avisos'
import { formatarValor, ROTULO_AUTOR, type AutorProposta } from '@/modules/crm/regras/propostas'

/**
 * proposta.criada -> aviso no app ao outro lado da parceria (e ao responsavel,
 * quando outra pessoa registrou por ele). Idempotente pelo indice unico
 * (evento_id, corretor_id).
 */
export const notificarPropostaCriada: Consumidor = {
  nome: 'notificar_proposta_criada',
  async executar(admin, evento) {
    const propostaId = (evento.payload.proposta_id as string) || evento.agregado_id
    if (!propostaId) return

    const { data: p, error } = await admin
      .from('propostas')
      .select('id, status, corretor_id, created_by, valor, autor, proposta_anterior_id, imovel_id, solicitacao_id, imovel:imoveis(titulo, tipo_imovel, bairro, cidade), parceria:parcerias(corretor_proponente_id, corretor_receptor_id, dados_liberados)')
      .eq('id', propostaId)
      .maybeSingle()
    if (error) throw new Error(`proposta: ${error.message}`)
    if (!p) return

    const parceria = p.parceria as unknown as { corretor_proponente_id: string | null; corretor_receptor_id: string | null; dados_liberados: boolean | null } | null
    const im = p.imovel as unknown as { titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
    const destinos = destinatariosAviso({ corretor_id: p.corretor_id, created_by: p.created_by, parceria })
    if (!destinos.length) return

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const nomeImovel = im?.titulo || [im?.tipo_imovel, im?.bairro || im?.cidade].filter(Boolean).join(' · ') || 'imóvel'
    const contra = !!p.proposta_anterior_id
    const novas = destinos.filter((c) => !avisados.has(c)).map((cid) => ({
      corretor_id: cid,
      tipo: 'proposta',
      titulo: contra ? 'Nova contraproposta' : 'Nova proposta',
      mensagem: `${ROTULO_AUTOR[p.autor as AutorProposta] || 'Cliente'}: ${formatarValor(Number(p.valor))} pelo ${nomeImovel}.`,
      imovel_id: p.imovel_id,
      solicitacao_id: p.solicitacao_id,
      rota: '/crm',
      lida: false,
      metadata: { propostaId: p.id, valor: p.valor },
      evento_id: evento.id,
    }))
    if (!novas.length) return

    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
