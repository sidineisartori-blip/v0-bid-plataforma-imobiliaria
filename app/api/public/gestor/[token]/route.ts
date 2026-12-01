import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { candidatosParaLead, alertarRedirecionamento } from '@/lib/distribuicao'

export const dynamic = 'force-dynamic'

/**
 * PRD 3.2 / 6.0.1: o proprietario que cadastrou o imovel direto na home ve o
 * corretor sugerido (mais proximo, maior score) e pode aceitar ou trocar.
 * Trocar passa para o proximo da fila com os mesmos criterios.
 * O token do link e a unica credencial: nao expoe dados de outros imoveis.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  const { acao } = (await req.json().catch(() => ({}))) as { acao?: string }
  if (acao !== 'aceitar' && acao !== 'trocar') return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })

  const admin = clienteAdmin()
  const { data: im } = await admin
    .from('imoveis')
    .select('id, corretor_id, cidade, bairro, tipo_imovel, gestor_status, gestor_recusados')
    .eq('gestor_token', token)
    .maybeSingle()
  if (!im) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  if (im.gestor_status !== 'sugerido' || !im.corretor_id) {
    return NextResponse.json({ error: 'A escolha do corretor já foi concluída.' }, { status: 409 })
  }

  if (acao === 'aceitar') {
    await admin.from('imoveis').update({ gestor_status: 'aceito' }).eq('id', im.id).eq('gestor_status', 'sugerido')
    await admin.from('notificacoes').insert({
      corretor_id: im.corretor_id, tipo: 'gestor_aceito', titulo: 'O proprietário confirmou você como gestor!',
      mensagem: `${im.tipo_imovel} em ${im.cidade}${im.bairro ? ` · ${im.bairro}` : ''}. Entre em contato e colete a autorização de venda.`,
      imovel_id: im.id, rota: '/imoveis', lida: false,
    })
    return NextResponse.json({ ok: true, status: 'aceito' })
  }

  // Trocar: o atual vai para a lista de recusados e o proximo da fila assume
  const recusados = [...new Set([...(im.gestor_recusados || []), im.corretor_id])]
  const [proximo] = await candidatosParaLead(admin, { tipo: 'imovel', cidade: im.cidade, bairro: im.bairro }, recusados)

  await admin.from('notificacoes').insert({
    corretor_id: im.corretor_id, tipo: 'gestor_trocado', titulo: 'O proprietário escolheu outro corretor',
    mensagem: `${im.tipo_imovel} em ${im.cidade}: o imóvel foi passado ao próximo corretor da fila.`,
    rota: '/imoveis', lida: false,
  })

  if (!proximo) {
    await admin.from('imoveis').update({ corretor_id: null, gestor_status: 'sem_corretor', gestor_recusados: recusados, atribuido_em: null }).eq('id', im.id)
    await alertarRedirecionamento(admin, { tipo: 'imovel', id: im.id, cidade: im.cidade, bairro: im.bairro },
      'O proprietário recusou os corretores sugeridos e não há outro elegível na região.')
    return NextResponse.json({ ok: true, status: 'sem_corretor' })
  }

  await admin.from('imoveis').update({
    corretor_id: proximo.id, gestor_recusados: recusados, atribuido_em: new Date().toISOString(),
  }).eq('id', im.id)
  await admin.from('notificacoes').insert({
    corretor_id: proximo.id, tipo: 'lead_organico', titulo: 'Você foi sugerido como gestor de um imóvel',
    mensagem: `${im.tipo_imovel} em ${im.cidade}${im.bairro ? ` · ${im.bairro}` : ''} — aguardando o proprietário confirmar você.`,
    imovel_id: im.id, rota: '/imoveis', lida: false,
  })
  return NextResponse.json({ ok: true, status: 'trocado' })
}
