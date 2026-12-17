import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { chaveFone, criarAcesso, linkArea, primeiroNome } from '@/lib/site/area-cliente'

// POST /api/solicitacoes/[id]/link-cliente — o corretor gera o link da área do cliente
// para mandar pelo próprio WhatsApp (funciona mesmo sem o WhatsApp automático).
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { data: pedido } = await supabase.from('solicitacoes').select('id, corretor_id, cliente_nome, cliente_phone')
    .eq('id', id).eq('corretor_id', user.id).maybeSingle()
  if (!pedido) return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 })
  const chave = chaveFone(pedido.cliente_phone)
  if (!chave) return NextResponse.json({ error: 'O pedido não tem um WhatsApp válido com DDD.' }, { status: 400 })

  const { data: corretor } = await supabase.from('corretores').select('slug, site_ativo').eq('id', user.id).maybeSingle()
  if (!corretor?.slug || !corretor.site_ativo) return NextResponse.json({ error: 'Ative o seu site em Meu site para usar a área do cliente.' }, { status: 400 })

  const bruto = await criarAcesso(clienteAdmin(), user.id, chave, 'corretor')
  const link = linkArea(corretor.slug, bruto)
  const nome = primeiroNome(pedido.cliente_nome)
  const texto = `Olá${nome ? `, ${nome}` : ''}! Por este link você acompanha sua busca de imóvel, vê os imóveis que separei para você e pode alterar o que procura: ${link}`
  const digitos = (pedido.cliente_phone || '').replace(/\D/g, '')
  const whatsapp = `https://wa.me/${digitos.startsWith('55') ? digitos : `55${digitos}`}?text=${encodeURIComponent(texto)}`
  return NextResponse.json({ link, whatsapp })
}
