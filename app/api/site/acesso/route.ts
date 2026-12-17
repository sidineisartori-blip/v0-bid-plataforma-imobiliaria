import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { clienteAdmin } from '@/shared/supabase/admin'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'
import { acessosRecentes, chaveFone, criarAcesso, linkArea, pedidosDoCliente, primeiroNome } from '@/lib/site/area-cliente'
import { imoveisDoDono } from '@/lib/site/area-proprietario'

// POST /api/site/acesso — o cliente (ou o proprietário) digita o WhatsApp no site e recebe
// o link da área dele. A resposta é sempre a mesma (não revela se o número tem cadastro).
const corpo = z.object({
  slug: z.string().min(1).max(80),
  telefone: z.string().min(8).max(30),
  perfil: z.enum(['cliente', 'proprietario']).default('cliente'),
})

const porIp = new Map<string, { n: number; ate: number }>()
function liberado(ip: string) {
  const agora = Date.now()
  const e = porIp.get(ip)
  if (!e || e.ate < agora) { porIp.set(ip, { n: 1, ate: agora + 60 * 60 * 1000 }); return true }
  e.n += 1
  return e.n <= 8
}

const RESPOSTA = { ok: true }

export async function POST(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'x'
  if (!liberado(ip)) return NextResponse.json({ error: 'Muitas tentativas. Tente de novo em uma hora.' }, { status: 429 })

  const r = corpo.safeParse(await req.json().catch(() => null))
  if (!r.success) return NextResponse.json({ error: 'Digite o WhatsApp com DDD.' }, { status: 400 })
  const chave = chaveFone(r.data.telefone)
  if (!chave) return NextResponse.json({ error: 'Digite o WhatsApp com DDD.' }, { status: 400 })
  const { perfil, slug } = r.data

  const admin = clienteAdmin()
  const { data: corretor } = await admin.from('corretores').select('id, full_name, imobiliaria_nome')
    .eq('slug', slug).eq('is_active', true).eq('site_ativo', true).maybeSingle()
  if (!corretor) return NextResponse.json(RESPOSTA)

  // Quem é o dono do número: o pedido mais recente (cliente) ou o imóvel mais recente (proprietário)
  let alvo: { nome: string | null; telefone: string | null; ref: { solicitacao_id?: string; imovel_id?: string }; assunto: string } | null = null
  if (perfil === 'cliente') {
    const pedidos = await pedidosDoCliente(admin, corretor.id, chave)
    if (pedidos[0]) alvo = { nome: pedidos[0].cliente_nome, telefone: pedidos[0].cliente_phone, ref: { solicitacao_id: pedidos[0].id }, assunto: 'a sua busca de imóvel' }
  } else {
    const imoveis = await imoveisDoDono(admin, corretor.id, chave)
    const im = imoveis[0]
    if (im) {
      const fone = chaveFone(im.prop_whatsapp) === chave ? im.prop_whatsapp : im.prop_conjuge_whatsapp
      alvo = { nome: chaveFone(im.prop_whatsapp) === chave ? im.prop_nome : null, telefone: fone, ref: { imovel_id: im.id }, assunto: imoveis.length > 1 ? 'os seus imóveis anunciados' : 'o seu imóvel anunciado' }
    }
  }
  if (!alvo) return NextResponse.json(RESPOSTA)
  if ((await acessosRecentes(admin, corretor.id, chave, perfil)) >= 3) return NextResponse.json(RESPOSTA)

  const bruto = await criarAcesso(admin, corretor.id, chave, 'site', perfil)
  const link = linkArea(slug, bruto, perfil)
  const nomeSite = corretor.imobiliaria_nome || corretor.full_name || 'seu corretor'
  const a = alvo

  after(async () => {
    const envio = await notificarWhatsApp(admin, a.telefone, 'acesso_cliente', [primeiroNome(a.nome) || 'tudo bem', a.assunto, nomeSite, link], a.ref)
    if (!envio.ok) {
      const quem = a.nome || (perfil === 'cliente' ? 'Um cliente' : 'Um proprietário')
      await admin.from('notificacoes').insert({
        corretor_id: corretor.id,
        tipo: 'area_cliente',
        titulo: perfil === 'cliente' ? 'Cliente pediu o link da área do cliente' : 'Proprietário pediu o link do relatório',
        mensagem: perfil === 'cliente'
          ? `${quem} pediu pelo site o link para acompanhar a busca, mas o WhatsApp automático não enviou. Envie pelo botão "Link da área do cliente" no pedido.`
          : `${quem} pediu pelo site o link do relatório do imóvel, mas o WhatsApp automático não enviou. Envie pelo botão "Link do relatório do proprietário" no imóvel.`,
        ...a.ref,
        rota: perfil === 'cliente' ? '/solicitacoes' : '/imoveis',
        lida: false,
      })
    }
  })
  return NextResponse.json(RESPOSTA)
}
