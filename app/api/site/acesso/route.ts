import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { clienteAdmin } from '@/shared/supabase/admin'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'
import { acessosRecentes, chaveFone, criarAcesso, linkArea, pedidosDoCliente, primeiroNome } from '@/lib/site/area-cliente'

// POST /api/site/acesso — o cliente digita o WhatsApp no site e recebe o link da área dele.
// A resposta é sempre a mesma (não revela se o número tem pedido).
const corpo = z.object({ slug: z.string().min(1).max(80), telefone: z.string().min(8).max(30) })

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

  const admin = clienteAdmin()
  const { data: corretor } = await admin.from('corretores').select('id, full_name, imobiliaria_nome')
    .eq('slug', r.data.slug).eq('is_active', true).eq('site_ativo', true).maybeSingle()
  if (!corretor) return NextResponse.json(RESPOSTA)

  const pedidos = await pedidosDoCliente(admin, corretor.id, chave)
  if (!pedidos.length) return NextResponse.json(RESPOSTA)
  if ((await acessosRecentes(admin, corretor.id, chave)) >= 3) return NextResponse.json(RESPOSTA)

  const bruto = await criarAcesso(admin, corretor.id, chave, 'site')
  const link = linkArea(r.data.slug, bruto)
  const p = pedidos[0]
  const nomeSite = corretor.imobiliaria_nome || corretor.full_name || 'seu corretor'

  after(async () => {
    const envio = await notificarWhatsApp(admin, p.cliente_phone, 'acesso_cliente', [primeiroNome(p.cliente_nome) || 'tudo bem', nomeSite, link], { solicitacao_id: p.id })
    if (!envio.ok) {
      await admin.from('notificacoes').insert({
        corretor_id: corretor.id,
        tipo: 'area_cliente',
        titulo: 'Cliente pediu o link da área do cliente',
        mensagem: `${p.cliente_nome || 'Um cliente'} pediu pelo site o link para acompanhar a busca, mas o WhatsApp automático não enviou. Envie pelo botão "Link da área do cliente" no pedido.`,
        solicitacao_id: p.id,
        rota: '/solicitacoes',
        lida: false,
      })
    }
  })
  return NextResponse.json(RESPOSTA)
}
