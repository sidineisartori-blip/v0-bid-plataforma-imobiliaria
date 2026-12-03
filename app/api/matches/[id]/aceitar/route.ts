import { NextRequest, NextResponse } from 'next/server'
import { usuarioDaRequisicao, clienteAdmin, matchComLados } from '@/lib/supabase/rota'
import { ETAPA_INICIAL, chaveEtapa } from '@/lib/kanban'
import { salvarTermoParceria } from '@/lib/termo-db'
import { codigoLimitePlano, MENSAGEM_LIMITE_PLANO } from '@/modules/core/planos/regras/limite-matches'

export const dynamic = 'force-dynamic'

/**
 * Aceite de match com sigilo (PRD 4.2): cada lado (corretor do imovel e
 * corretor da solicitacao) aceita separadamente. So quando os DOIS aceitam
 * a parceria e criada, os dados sao liberados e as negociacoes aparecem no
 * kanban dos dois. Match interno (mesmo corretor nos dois lados) fecha na hora.
 *
 * Body opcional (termos propostos por quem aceita primeiro):
 *   { comissao_split, responsavel_atendimento, prazo_dias, observacoes }
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = clienteAdmin()
  const { id } = await params
  const ctx = await matchComLados(admin, id, user.id)
  if (!ctx || (!ctx.ladoImovel && !ctx.ladoSolicitacao)) {
    return NextResponse.json({ error: 'Match não encontrado' }, { status: 404 })
  }
  const { match, im, sol, ladoImovel, ladoSolicitacao } = ctx
  if (!im || !sol) return NextResponse.json({ error: 'Imóvel ou solicitação do match não existe mais' }, { status: 409 })
  if (match.status !== 'pendente') {
    return NextResponse.json({ error: `Match já está ${match.status}` }, { status: 409 })
  }

  const body = (await req.json().catch(() => ({}))) as {
    comissao_split?: string; responsavel_atendimento?: string; prazo_dias?: number; observacoes?: string
  }

  const agora = new Date().toISOString()
  const primeiro = !match.aceite_imovel_em && !match.aceite_solicitacao_em
  const upd: Record<string, unknown> = { updated_at: agora }
  if (ladoImovel && !match.aceite_imovel_em) upd.aceite_imovel_em = agora
  if (ladoSolicitacao && !match.aceite_solicitacao_em) upd.aceite_solicitacao_em = agora
  if (primeiro) {
    if (body.comissao_split) upd.comissao_split = body.comissao_split
    if (body.responsavel_atendimento) upd.responsavel_atend = body.responsavel_atendimento
    if (body.prazo_dias) upd.prazo_parceria_dias = Number(body.prazo_dias)
    if (body.observacoes) upd.obs_parceria = body.observacoes
  }

  const aceiteImovel = (upd.aceite_imovel_em as string) || match.aceite_imovel_em
  const aceiteSol = (upd.aceite_solicitacao_em as string) || match.aceite_solicitacao_em
  const ambos = !!aceiteImovel && !!aceiteSol
  if (ambos) {
    upd.status = 'aceito'
    upd.partnership_status = 'aceito'
    upd.kanban_stage = chaveEtapa(ETAPA_INICIAL)
  }

  // .eq('status','pendente') evita criar parceria duas vezes em cliques simultaneos
  const { data: atualizado, error: updErr } = await admin
    .from('matches').update(upd).eq('id', id).eq('status', 'pendente').select('id')
  if (updErr) {
    // Limite do plano (0017): o gatilho do banco recusa o aceite
    const limite = codigoLimitePlano(updErr.message)
    if (limite) return NextResponse.json({ error: MENSAGEM_LIMITE_PLANO[limite], limitePlano: limite }, { status: 403 })
    return NextResponse.json({ error: updErr.message }, { status: 500 })
  }
  if (!atualizado?.length) return NextResponse.json({ error: 'Match já foi atualizado' }, { status: 409 })

  const outroId = ladoImovel && ladoSolicitacao ? null : ladoImovel ? sol.corretor_id : im.corretor_id
  const titulo = im.titulo || 'imóvel compatível'

  if (!ambos) {
    if (outroId) {
      await admin.from('notificacoes').insert({
        corretor_id: outroId,
        tipo: 'parceria',
        titulo: 'Proposta de parceria',
        mensagem: `Um corretor aceitou o match "${titulo}" (score ${match.score}%). Aceite também para liberar os dados e iniciar a negociação.`,
        rota: '/matches',
        lida: false,
      })
    }
    return NextResponse.json({ ok: true, status: 'aguardando_parceiro' })
  }

  // Os dois aceitaram: quem aceitou primeiro e o proponente
  const proponente = match.aceite_imovel_em ? im.corretor_id : match.aceite_solicitacao_em ? sol.corretor_id : user.id
  const receptor = proponente === im.corretor_id ? sol.corretor_id : im.corretor_id

  const { data: parceria, error: pErr } = await admin
    .from('parcerias')
    .insert({
      match_id: id,
      corretor_proponente_id: proponente,
      corretor_receptor_id: receptor,
      comissao_split: match.comissao_split || (upd.comissao_split as string) || '50/50',
      responsavel_atendimento: match.responsavel_atend || (upd.responsavel_atend as string) || 'Proponente',
      prazo_dias: match.prazo_parceria_dias || (upd.prazo_parceria_dias as number) || 30,
      observacoes: match.obs_parceria || (upd.obs_parceria as string) || null,
      status: 'ativa',
      dados_liberados: true,
      is_partnership: proponente !== receptor,
    })
    .select('id')
    .single()
  if (pErr || !parceria) {
    // desfaz o aceite para permitir nova tentativa
    await admin.from('matches').update({ status: 'pendente' }).eq('id', id)
    return NextResponse.json({ error: pErr?.message || 'Erro ao criar parceria' }, { status: 500 })
  }

  const donos = [...new Set([proponente, receptor])]
  await admin.from('negociacoes').insert(donos.map((c) => ({ parceria_id: parceria.id, coluna: ETAPA_INICIAL, corretor_id: c })))

  // Termo de parceria automatico (PRD 7.1), congelado com hash
  try {
    await salvarTermoParceria(admin, parceria.id)
  } catch (e) {
    console.error('[aceitar] termo:', e)
  }

  if (outroId) {
    await admin.from('notificacoes').insert({
      corretor_id: outroId,
      tipo: 'parceria',
      titulo: 'Parceria confirmada!',
      mensagem: `Os dois lados aceitaram o match "${titulo}". Os dados foram liberados, o termo de parceria foi gerado e a negociação está no CRM.`,
      rota: '/crm',
      lida: false,
    })
  }

  return NextResponse.json({ ok: true, status: 'aceito', parceriaId: parceria.id })
}
