import { NextRequest, NextResponse } from 'next/server'
import { sessaoAdmin } from '@/lib/admin-auth'
import { clienteAdmin } from '@/lib/supabase/rota'
import { recalcularScores, registrarStrike } from '@/lib/score'

export const dynamic = 'force-dynamic'

// GET: alertas de redirecionamento (PRD 5.3) + ranking de score/strikes (PRD 6)
export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const admin = clienteAdmin()
  const [{ data: alertas }, { data: corretores }] = await Promise.all([
    admin.from('alertas_admin')
      .select('id, tipo, titulo, mensagem, created_at, imovel:imoveis(id, tipo_imovel, tipo_negocio, cidade, bairro, valor), solicitacao:solicitacoes(id, tipo_imovel, tipo_negocio, cidade, bairro_desejado, valor_max)')
      .eq('resolvido', false)
      .order('created_at', { ascending: false })
      .limit(100),
    admin.from('corretores')
      .select('id, full_name, city, score, score_a, score_v, score_q, strikes, leads_bloqueados_ate, score_calculado_em, role')
      .eq('is_active', true)
      .neq('role', 'admin')
      .order('score', { ascending: false }),
  ])
  return NextResponse.json({ alertas: alertas || [], corretores: corretores || [] })
}

// POST: { acao: 'redirecionar', alertaId, corretorId } | { acao: 'strike', corretorId, motivo, imovelId? } | { acao: 'recalcular' }
export async function POST(req: NextRequest) {
  const sessao = await sessaoAdmin()
  if (!sessao) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const admin = clienteAdmin()
  const b = (await req.json().catch(() => ({}))) as { acao?: string; alertaId?: string; corretorId?: string; motivo?: string; imovelId?: string }

  if (b.acao === 'recalcular') {
    const r = await recalcularScores(admin)
    return NextResponse.json({ ok: true, corretores: r.length })
  }

  if (b.acao === 'strike') {
    if (!b.corretorId || !b.motivo?.trim()) return NextResponse.json({ error: 'Corretor e motivo obrigatórios' }, { status: 400 })
    const r = await registrarStrike(admin, b.corretorId, b.motivo.trim(), b.imovelId || null, sessao.email)
    await admin.from('audit_log').insert({ action: 'strike', entity_type: 'corretor', entity_id: b.corretorId, performed_by: sessao.id, details: { motivo: b.motivo, imovel_id: b.imovelId || null, ...r } })
    return NextResponse.json({ ok: true, ...r })
  }

  if (b.acao === 'redirecionar') {
    if (!b.alertaId || !b.corretorId) return NextResponse.json({ error: 'Alerta e corretor obrigatórios' }, { status: 400 })
    const { data: al } = await admin.from('alertas_admin').select('id, imovel_id, solicitacao_id, resolvido').eq('id', b.alertaId).maybeSingle()
    if (!al || al.resolvido) return NextResponse.json({ error: 'Alerta não encontrado ou já resolvido' }, { status: 404 })
    const agora = new Date().toISOString()

    if (al.imovel_id) {
      await admin.from('imoveis').update({ corretor_id: b.corretorId, atribuido_em: agora, gestor_status: 'aceito' }).eq('id', al.imovel_id)
    }
    if (al.solicitacao_id) {
      await admin.from('solicitacoes').update({ corretor_id: b.corretorId, atribuido_em: agora }).eq('id', al.solicitacao_id)
    }
    await admin.from('alertas_admin').update({ resolvido: true, resolvido_em: agora }).eq('id', al.id)
    await admin.from('notificacoes').insert({
      corretor_id: b.corretorId,
      tipo: 'lead_redirecionado',
      titulo: 'Novo lead redirecionado pela equipe BID',
      mensagem: al.imovel_id ? 'Um imóvel cadastrado na home do BID foi atribuído a você.' : 'Um pedido de cliente da home do BID foi atribuído a você.',
      imovel_id: al.imovel_id,
      solicitacao_id: al.solicitacao_id,
      rota: al.imovel_id ? '/imoveis' : '/solicitacoes',
      lida: false,
    })
    await admin.from('audit_log').insert({ action: 'lead_redirecionado', entity_type: 'alerta', entity_id: al.id, performed_by: sessao.id, details: { corretor_id: b.corretorId } })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
}
