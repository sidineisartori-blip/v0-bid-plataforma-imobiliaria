import type { Consumidor } from '../tipos'

/**
 * Piloto da Fase 1: match.criado -> aviso no app aos corretores dos dois lados
 * (interno = um aviso so). Mesmo texto que o Instant Match gravava direto.
 *
 * Idempotente:
 * - pula o corretor que ja tem aviso deste evento (indice unico evento_id+corretor_id);
 * - nao faz nada se um fluxo antigo ja avisou deste par imovel/pedido (rota de
 *   parceria manual e matching por pedido ainda avisam direto).
 */
export const notificarCorretoresMatch: Consumidor = {
  nome: 'notificar_corretores_match',
  async executar(admin, evento) {
    const matchId = (evento.payload.match_id as string) || evento.agregado_id
    if (!matchId) return

    const { data: m, error } = await admin
      .from('matches')
      .select('id, score, lead_bloqueado_plano, imovel:imoveis(id, corretor_id, titulo, tipo_imovel, bairro, cidade), solicitacao:solicitacoes(id, corretor_id, cidade)')
      .eq('id', matchId)
      .maybeSingle()
    if (error) throw new Error(`match: ${error.message}`)
    if (!m) return // match apagado: nada a avisar

    const im = m.imovel as unknown as { id: string; corretor_id: string | null; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
    const sol = m.solicitacao as unknown as { id: string; corretor_id: string | null; cidade: string | null } | null
    if (!im || !sol) return

    const lados = [...new Set([im.corretor_id, sol.corretor_id].filter((c): c is string => !!c))]
    if (!lados.length) return

    const { data: ja, error: e2 } = await admin
      .from('notificacoes')
      .select('corretor_id, evento_id')
      .eq('imovel_id', im.id)
      .eq('solicitacao_id', sol.id)
      .in('tipo', ['match_interno', 'match_externo'])
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    // Um fluxo antigo ja avisou deste par (parceria manual, matching por pedido): nao repete
    if ((ja || []).some((n) => n.evento_id !== evento.id)) return
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const interno = im.corretor_id === sol.corretor_id
    // Limite do plano (0017): o dono do imovel sabe que chegou um lead, mas so ve e aceita evoluindo o plano
    const bloqueado = !interno && !!(m as { lead_bloqueado_plano?: boolean | null }).lead_bloqueado_plano
    const novas = lados.filter((cid) => !avisados.has(cid)).map((cid) => ({
      corretor_id: cid,
      tipo: interno ? 'match_interno' : 'match_externo',
      titulo: bloqueado && cid === im.corretor_id ? 'Novo lead bloqueado pelo plano' : `Novo match de ${m.score}%`,
      mensagem: bloqueado && cid === im.corretor_id
        ? `Seu imóvel "${im.titulo || im.tipo_imovel}" recebeu mais um lead (${m.score}%), mas já atingiu o limite de leads do seu plano. Evolua o plano para ver e aceitar.`
        : cid === im.corretor_id
        ? `Seu imóvel "${im.titulo || im.tipo_imovel}" combina com um pedido em ${sol.cidade}.`
        : `Um imóvel em ${im.bairro || im.cidade || ''} combina com o pedido do seu cliente.`,
      imovel_id: im.id,
      solicitacao_id: sol.id,
      rota: bloqueado && cid === im.corretor_id ? '/plano' : '/matches',
      lida: false,
      metadata: { score: m.score, matchId: m.id, ...(bloqueado && cid === im.corretor_id ? { limitePlano: true } : {}) },
      evento_id: evento.id,
    }))
    if (!novas.length) return

    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    // 23505: outra execucao ja gravou o mesmo aviso (indice unico): ok
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
