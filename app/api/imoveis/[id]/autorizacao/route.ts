import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { usuarioDaRequisicao, clienteAdmin } from '@/lib/supabase/rota'
import { camposFaltando, gerarTextoAutorizacao } from '@/lib/autorizacao'

export const dynamic = 'force-dynamic'

/**
 * POST — corretor gera o link de Autorizacao de Venda (PRD 3.2) para o
 * proprietario aprovar. O texto e congelado agora; gerar de novo invalida o
 * link anterior (por exemplo depois de corrigir o valor).
 * O envio do link fica com o corretor (WhatsApp dele): nada e disparado aqui.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = clienteAdmin()
  const { id } = await params
  const { data: im } = await admin.from('imoveis').select('*').eq('id', id).eq('corretor_id', user.id).maybeSingle()
  if (!im) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
  if (im.authorization_status === 'autorizada') {
    return NextResponse.json({ error: 'Este imóvel já foi autorizado pelo proprietário.' }, { status: 409 })
  }

  const faltam = camposFaltando(im)
  if (faltam.length) {
    return NextResponse.json({ error: `Complete antes de enviar: ${faltam.join(', ')}.`, faltam }, { status: 422 })
  }

  const { data: c } = await admin.from('corretores').select('full_name, creci').eq('id', user.id).maybeSingle()
  const agora = new Date()
  const token = randomUUID()
  const texto = gerarTextoAutorizacao(im, { nome: c?.full_name || 'Corretor', creci: c?.creci || null }, agora)

  const { error } = await admin.from('imoveis').update({
    autorizacao_token: token,
    autorizacao_texto: texto,
    autorizacao_enviada_em: agora.toISOString(),
    authorization_status: 'pendente',
  }).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://v0-bid-plataforma-imobiliaria.vercel.app'
  const link = `${base}/autorizar/${token}`
  const fone = (im.prop_whatsapp || '').replace(/\D/g, '')
  const msg = `Olá, ${String(im.prop_nome).split(' ')[0]}! Para eu divulgar seu imóvel no BID, preciso da sua autorização. ` +
    `Leia e aprove por este link (leva 1 minuto): ${link}`
  const whatsappUrl = fone ? `https://wa.me/${fone.startsWith('55') ? fone : `55${fone}`}?text=${encodeURIComponent(msg)}` : null

  return NextResponse.json({ ok: true, link, whatsappUrl })
}
