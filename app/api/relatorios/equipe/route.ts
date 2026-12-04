import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { MES_VALIDO, montarPainel, type PainelBruto } from '@/modules/core/equipe/regras/painel'

export const dynamic = 'force-dynamic'

/**
 * GET ?mes=YYYY-MM-01 — painel do gestor (0029). Os numeros vem de
 * public.painel_equipe, que roda com a RLS de quem chama e recusa quem nao e
 * dono/gestor. O cliente admin so busca os nomes dos ids devolvidos.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const pedido = req.nextUrl.searchParams.get('mes') || ''
  const hoje = new Date()
  const mes = MES_VALIDO.test(pedido) ? pedido : `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-01`

  const { data, error } = await supabase.rpc('painel_equipe', { p_mes: mes })
  if (error) {
    const status = error.code === '42501' ? 403 : 500
    return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível carregar o painel da equipe.') }, { status })
  }
  const bruto = data as unknown as PainelBruto
  const ids = new Set<string>()
  for (const m of bruto.membros || []) ids.add(m.usuario_id)
  for (const lista of [bruto.funil, bruto.fechados, bruto.comissoes, bruto.visitas, bruto.propostas]) {
    for (const x of lista || []) if (x.corretor_id) ids.add(x.corretor_id)
  }
  const nomes: Record<string, string> = {}
  if (ids.size) {
    const { data: cs } = await clienteAdmin().from('corretores').select('id, nome, full_name').in('id', [...ids])
    for (const c of cs || []) nomes[c.id] = c.nome || c.full_name || 'Corretor'
  }
  return NextResponse.json({ mes, ...montarPainel(bruto, nomes) })
}
