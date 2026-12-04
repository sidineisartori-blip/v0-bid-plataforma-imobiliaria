import type { Consumidor } from '../tipos'
import { ROTULO_PARTE, type Parte } from '@/modules/core/aceites/regras'

/**
 * aceite.registrado / aceite.recusado (0027) -> aviso no app.
 * Termo de parceria: os dois corretores; quando os dois lados aceitaram, o aviso diz isso.
 * Contrato: o corretor do contrato. Idempotente por (evento_id, corretor_id).
 */
export const notificarAceite: Consumidor = {
  nome: 'notificar_aceite',
  async executar(admin, evento) {
    const p = evento.payload as { documento_tipo?: string; documento_id?: string; parte?: string; nome?: string }
    if (!p.documento_id) return
    const aceitou = evento.tipo === 'aceite.registrado'
    const rotulo = ROTULO_PARTE[p.parte as Parte] || 'Uma parte'
    const avisos: { corretor_id: string; org_id: string | null; titulo: string; mensagem: string; rota: string }[] = []

    if (p.documento_tipo === 'termo_parceria') {
      const { data: parc, error } = await admin.from('parcerias')
        .select('id, corretor_proponente_id, corretor_receptor_id, org_proponente_id, org_receptor_id')
        .eq('id', p.documento_id).maybeSingle()
      if (error) throw new Error(`parcerias: ${error.message}`)
      if (!parc) return
      let dois = false
      if (aceitou) {
        const { data: aceitos } = await admin.from('aceites').select('parte, aceito_em')
          .eq('documento_tipo', 'termo_parceria').eq('documento_id', parc.id).not('aceito_em', 'is', null)
        // "Os dois aceitaram" so no aviso de quem aceitou por ultimo: se os dois eventos forem
        // processados juntos (cron a cada 5 min), o primeiro aceite nao repete o mesmo aviso.
        const quando = (parte: string) => (aceitos || []).filter((a) => a.parte === parte)
          .map((a) => a.aceito_em as string).sort().pop()
        const meu = quando(p.parte || '')
        const outro = quando(p.parte === 'proponente' ? 'receptor' : 'proponente')
        dois = !!meu && !!outro && outro <= meu
      }
      const titulo = !aceitou ? 'Termo de parceria recusado' : dois ? 'Termo aceito pelos dois corretores' : 'Termo de parceria aceito'
      const mensagem = !aceitou
        ? `${rotulo} recusou o termo de parceria. Converse e gere um novo link se necessário.`
        : dois ? 'Os dois corretores aceitaram o termo de parceria. O comprovante fica no termo.'
          : `${p.nome || rotulo} aceitou o termo de parceria. Falta o aceite do outro corretor.`
      avisos.push(
        { corretor_id: parc.corretor_proponente_id, org_id: parc.org_proponente_id, titulo, mensagem, rota: '/crm' },
        { corretor_id: parc.corretor_receptor_id, org_id: parc.org_receptor_id, titulo, mensagem, rota: '/crm' },
      )
    } else if (p.documento_tipo === 'contrato') {
      const { data: c, error } = await admin.from('contratos').select('id, corretor_id, org_id, cliente_nome').eq('id', p.documento_id).maybeSingle()
      if (error) throw new Error(`contratos: ${error.message}`)
      if (!c) return
      avisos.push({
        corretor_id: c.corretor_id,
        org_id: c.org_id,
        titulo: aceitou ? 'Contrato aceito' : 'Contrato recusado',
        mensagem: aceitou
          ? `${rotulo} (${p.nome || ''}) aceitou o contrato de ${c.cliente_nome || 'cliente'}.`
          : `${rotulo} recusou o contrato de ${c.cliente_nome || 'cliente'}. Converse e gere um novo link se necessário.`,
        rota: '/erp',
      })
    }

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))
    const novas = avisos.filter((a) => a.corretor_id && a.org_id && !avisados.has(a.corretor_id)).map((a) => ({
      ...a, tipo: 'aceite', lida: false, metadata: { documentoTipo: p.documento_tipo, documentoId: p.documento_id }, evento_id: evento.id,
    }))
    if (!novas.length) return
    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
