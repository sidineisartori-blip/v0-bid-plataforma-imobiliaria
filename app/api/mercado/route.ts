import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { lerComparaveis, lerDemanda } from '@/modules/intelligence/regras/mercado'

export const dynamic = 'force-dynamic'

/**
 * Fase 5, Etapa 5: "Preco e mercado" (sem IA). As funcoes do banco (0037) so devolvem agregados de
 * toda a base do BID e so com 5+ na amostra; aqui nada le imovel ou pedido de outra pessoa.
 * Referencia da base, nao avaliacao.
 */
const Pedido = z.object({
  cidade: z.string().trim().min(1).max(120),
  tipoImovel: z.string().trim().min(1).max(60),
  tipoNegocio: z.string().trim().min(1).max(30),
  bairro: z.string().trim().max(120).optional().nullable(),
  quartos: z.number().int().min(0).max(50).optional().nullable(),
  valor: z.number().min(0).max(1e10).optional().nullable(),
  excluir: z.string().uuid().optional().nullable(),
})

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const p = Pedido.safeParse(await req.json().catch(() => null))
  if (!p.success) return NextResponse.json({ error: 'Preencha cidade, tipo e negócio do imóvel.' }, { status: 400 })
  const d = p.data

  const [comp, dem] = await Promise.all([
    supabase.rpc('mercado_comparaveis', {
      p_cidade: d.cidade, p_tipo_imovel: d.tipoImovel, p_tipo_negocio: d.tipoNegocio,
      p_bairro: d.bairro || null, p_quartos: d.quartos ?? null, p_excluir: d.excluir || null,
    }),
    supabase.rpc('mercado_demanda', {
      p_cidade: d.cidade, p_tipo_imovel: d.tipoImovel, p_tipo_negocio: d.tipoNegocio, p_valor: d.valor || null,
    }),
  ])
  if (comp.error || dem.error) {
    console.error('[mercado]', comp.error?.message || dem.error?.message)
    return NextResponse.json({ error: 'Não foi possível consultar o mercado agora.' }, { status: 500 })
  }
  const um = (x: unknown) => (Array.isArray(x) ? x[0] : x) as Record<string, unknown> | undefined
  return NextResponse.json({ comparaveis: lerComparaveis(um(comp.data)), demanda: lerDemanda(um(dem.data)) })
}
