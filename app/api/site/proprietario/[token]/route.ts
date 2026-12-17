import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { clienteAdmin } from '@/shared/supabase/admin'
import { validarAcesso } from '@/lib/site/area-cliente'
import { imoveisDoDono, PEDIDOS_DONO } from '@/lib/site/area-proprietario'

// POST /api/site/proprietario/[token] — o proprietário pede algo ao corretor sobre o imóvel.
// Não muda o anúncio sozinho: o corretor recebe o aviso e decide com ele.
const corpo = z.object({ imovel_id: z.string().uuid(), pedido: z.enum(Object.keys(PEDIDOS_DONO) as [keyof typeof PEDIDOS_DONO]) })
const ultimo = new Map<string, number>()

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = clienteAdmin()
  const acesso = await validarAcesso(admin, token, 'proprietario')
  if (!acesso) return NextResponse.json({ error: 'Seu link expirou. Peça um novo na página Meu imóvel.' }, { status: 401 })
  const r = corpo.safeParse(await req.json().catch(() => null))
  if (!r.success) return NextResponse.json({ error: 'Escolha uma opção.' }, { status: 400 })

  const imoveis = await imoveisDoDono(admin, acesso.corretor_id, acesso.fone_chave)
  const im = imoveis.find((i) => i.id === r.data.imovel_id)
  if (!im) return NextResponse.json({ error: 'Imóvel não encontrado.' }, { status: 404 })

  const k = `${acesso.id}|${im.id}|${r.data.pedido}`
  if ((ultimo.get(k) || 0) > Date.now()) return NextResponse.json({ ok: true })
  ultimo.set(k, Date.now() + 10 * 60 * 1000)

  const ref = im.codigo || im.titulo || 'imóvel'
  await admin.from('notificacoes').insert({
    corretor_id: acesso.corretor_id,
    tipo: 'area_cliente',
    titulo: `Proprietário: ${PEDIDOS_DONO[r.data.pedido]}`,
    mensagem: `${im.prop_nome || 'O proprietário'} pediu pelo relatório do site (${ref}${im.bairro ? ` · ${im.bairro}` : ''}): "${PEDIDOS_DONO[r.data.pedido]}". Combine com ele pelo WhatsApp.`,
    imovel_id: im.id,
    rota: '/imoveis',
    lida: false,
  })
  return NextResponse.json({ ok: true })
}
