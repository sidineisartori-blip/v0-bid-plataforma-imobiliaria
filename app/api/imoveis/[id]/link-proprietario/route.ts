import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { chaveFone, criarAcesso, linkArea, primeiroNome } from '@/lib/site/area-cliente'

// POST /api/imoveis/[id]/link-proprietario — o corretor gera o link do relatório do imóvel
// para mandar ao proprietário pelo próprio WhatsApp.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { data: im } = await supabase.from('imoveis').select('id, codigo, prop_nome, prop_whatsapp')
    .eq('id', id).eq('corretor_id', user.id).maybeSingle()
  if (!im) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
  const chave = chaveFone(im.prop_whatsapp)
  if (!chave) return NextResponse.json({ error: 'Cadastre o WhatsApp do proprietário (com DDD) no imóvel.' }, { status: 400 })

  const { data: corretor } = await supabase.from('corretores').select('slug, site_ativo').eq('id', user.id).maybeSingle()
  if (!corretor?.slug || !corretor.site_ativo) return NextResponse.json({ error: 'Ative o seu site em Meu site para usar o relatório do proprietário.' }, { status: 400 })

  const bruto = await criarAcesso(clienteAdmin(), user.id, chave, 'corretor', 'proprietario')
  const link = linkArea(corretor.slug, bruto, 'proprietario')
  const nome = primeiroNome(im.prop_nome)
  const texto = `Olá${nome ? `, ${nome}` : ''}! Neste link você acompanha o seu imóvel${im.codigo ? ` (${im.codigo})` : ''}: quantas pessoas viram no site, contatos, visitas e propostas. ${link}`
  const digitos = (im.prop_whatsapp || '').replace(/\D/g, '')
  const whatsapp = `https://wa.me/${digitos.startsWith('55') ? digitos : `55${digitos}`}?text=${encodeURIComponent(texto)}`
  return NextResponse.json({ link, whatsapp })
}
