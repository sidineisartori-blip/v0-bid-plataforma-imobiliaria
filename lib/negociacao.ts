import type { clienteAdmin } from '@/lib/supabase/rota'
import { ETAPA_FINAL, chaveEtapa, normalizarEtapa, type Etapa } from '@/lib/kanban'
import { recalcularScores } from '@/lib/score'
import { SITE_URL } from '@/lib/site-url'

type Admin = ReturnType<typeof clienteAdmin>

interface NegCtx {
  id: string
  corretor_id: string
  parceria_id: string | null
  coluna: string
  match: { id: string; imovel_id: string; solicitacao_id: string } | null
}

/** Carrega a negociacao do usuario com o match da parceria (ou null se nao for dele). */
export async function carregarNegociacao(admin: Admin, negId: string, userId: string): Promise<NegCtx | null> {
  const { data: neg } = await admin
    .from('negociacoes')
    .select('id, corretor_id, parceria_id, coluna, parceria:parcerias(match:matches(id, imovel_id, solicitacao_id))')
    .eq('id', negId)
    .maybeSingle()
  if (!neg || neg.corretor_id !== userId) return null
  const p = (Array.isArray(neg.parceria) ? neg.parceria[0] : neg.parceria) as { match: unknown } | null
  const m = p ? (Array.isArray(p.match) ? p.match[0] : p.match) : null
  return {
    id: neg.id,
    corretor_id: neg.corretor_id,
    parceria_id: neg.parceria_id,
    coluna: neg.coluna,
    match: (m as NegCtx['match']) || null,
  }
}

/**
 * Move a negociacao para uma etapa. Kanban espelhado (PRD 7.1): a negociacao
 * dos DOIS corretores da parceria muda junto, e o match guarda kanban_stage.
 * Fechamento conclui o negocio e inativa o imovel (PRD 9.2).
 */
export async function moverNegociacao(admin: Admin, ctx: NegCtx, etapa: Etapa, userId: string) {
  const agora = new Date().toISOString()
  const anterior = normalizarEtapa(ctx.coluna)

  const alvo = admin.from('negociacoes').update({ coluna: etapa, updated_at: agora })
  const { error } = ctx.parceria_id ? await alvo.eq('parceria_id', ctx.parceria_id) : await alvo.eq('id', ctx.id)
  if (error) throw new Error(error.message)

  // Historico (falha aqui nao desfaz o movimento)
  await admin.from('negociacao_historico').insert({
    negociacao_id: ctx.id,
    coluna_anterior: anterior,
    coluna_nova: etapa,
    movido_por: userId,
  })

  if (ctx.match) {
    await admin.from('matches').update({ kanban_stage: chaveEtapa(etapa), updated_at: agora }).eq('id', ctx.match.id)
  }

  let imovelInativado = false
  if (etapa === ETAPA_FINAL) {
    imovelInativado = await concluirNegocio(admin, ctx)
    // Comissao prevista na hora (o consumidor gerar_comissao do negocio.fechado faz o mesmo, sem duplicar)
    const { error: eCom } = await admin.rpc('comissao_gerar', { p_negociacao: ctx.id })
    if (eCom) console.error('[concluir] comissao:', eCom.message)
  }
  return { imovelInativado }
}

/** Fecha parceria, match e solicitacao, e tira o imovel do ecossistema. */
async function concluirNegocio(admin: Admin, ctx: NegCtx) {
  const agora = new Date().toISOString()
  if (ctx.parceria_id) {
    await admin.from('parcerias').update({ status: 'concluida', encerrado_em: agora, motivo_encerramento: 'fechamento' }).eq('id', ctx.parceria_id)
  }
  if (!ctx.match) return false

  await admin.from('matches').update({ partnership_status: 'concluido' }).eq('id', ctx.match.id)

  const { error } = await admin
    .from('imoveis')
    .update({ status: 'concluido', matching_ativo: false, publico_no_site: false, updated_at: agora })
    .eq('id', ctx.match.imovel_id)
  if (error) console.error('[concluir] imovel:', error.message)

  // Outros matches pendentes do mesmo imovel deixam de valer
  await admin.from('matches').update({ status: 'recusado' }).eq('imovel_id', ctx.match.imovel_id).eq('status', 'pendente')
  await admin.from('solicitacoes').update({ status: 'concluida' }).eq('id', ctx.match.solicitacao_id)

  await pedirAvaliacoesClientes(admin, ctx).catch((e) => console.error('[concluir] avaliacoes:', e))
  await recalcularScores(admin).catch((e) => console.error('[concluir] score:', e))
  return !error
}

/**
 * PRD 6 (Q): no fechamento, cada corretor recebe um link unico para o seu
 * cliente avaliar o atendimento (proprietario avalia o corretor do imovel,
 * solicitante avalia o corretor da solicitacao). Envio fica com o corretor.
 */
async function pedirAvaliacoesClientes(admin: Admin, ctx: NegCtx) {
  if (!ctx.match) return
  const { data: m } = await admin
    .from('matches').select('property_corretor_id, request_corretor_id').eq('id', ctx.match.id).maybeSingle()
  if (!m) return
  const base = SITE_URL
  const pedidos = [
    { corretor_id: m.property_corretor_id, origem: 'proprietario', quem: 'o proprietário' },
    { corretor_id: m.request_corretor_id, origem: 'solicitante', quem: 'o cliente comprador/locatário' },
  ].filter((p) => p.corretor_id)

  for (const p of pedidos) {
    const { data: av } = await admin.from('avaliacoes_cliente').insert({
      corretor_id: p.corretor_id, origem: p.origem, imovel_id: ctx.match.imovel_id,
      solicitacao_id: ctx.match.solicitacao_id, parceria_id: ctx.parceria_id,
    }).select('token').single()
    if (!av) continue
    await admin.from('notificacoes').insert({
      corretor_id: p.corretor_id,
      tipo: 'avaliacao_cliente',
      titulo: 'Negócio fechado! Peça a avaliação do seu cliente',
      mensagem: `Envie este link para ${p.quem} avaliar seu atendimento (conta no seu Score BID): ${base}/avaliar/${av.token}`,
      rota: '/crm',
      lida: false,
    })
  }
}
