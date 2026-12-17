import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { clienteAdmin } from '@/shared/supabase/admin'

// POST /api/site/metrica — soma 1 visualização ou contato no imóvel (relatório do proprietário).
// Sem cookie e sem guardar IP: o IP só serve, em memória, para não contar repetido em 30 min.
const corpo = z.object({ imovel_id: z.string().uuid(), tipo: z.enum(['visualizacao', 'contato']) })
const visto = new Map<string, number>()

export async function POST(req: NextRequest) {
  const r = corpo.safeParse(await req.json().catch(() => null))
  if (!r.success) return new NextResponse(null, { status: 204 })
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'x'
  const chave = `${ip}|${r.data.imovel_id}|${r.data.tipo}`
  const agora = Date.now()
  if ((visto.get(chave) || 0) > agora) return new NextResponse(null, { status: 204 })
  visto.set(chave, agora + 30 * 60 * 1000)
  if (visto.size > 20000) for (const [k, v] of visto) if (v < agora) visto.delete(k)
  await clienteAdmin().rpc('imovel_registrar_metrica', { p_imovel: r.data.imovel_id, p_tipo: r.data.tipo })
  return NextResponse.json({ ok: true })
}
