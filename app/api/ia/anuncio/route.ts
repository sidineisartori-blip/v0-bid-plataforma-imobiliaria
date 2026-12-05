import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { gerarComIA, usoDoMes } from '@/modules/intelligence/servicos/gateway'
import {
  FORMATO_ANUNCIO, SISTEMA_ANUNCIO, TAMANHOS, TONS, TextosAnuncio,
  mensagemAnuncio, nomesDoImovel, promptAnuncio, type ImovelAnuncio,
} from '@/modules/intelligence/prompts/anuncio'

// Fase 5, Etapa 2: tres textos do anuncio. O imovel e lido com o cliente do usuario (RLS);
// nada e gravado aqui: o texto so entra no imovel pelo "Usar no anuncio" (rota da descricao).
export const maxDuration = 60

const Pedido = z.object({
  imovelId: z.string().uuid(),
  tom: z.enum(TONS),
  tamanho: z.enum(TAMANHOS),
})

const CAMPOS = 'titulo, tipo_negocio, tipo_imovel, bairro, cidade, valor, quartos, banheiros, vagas, area_total, aceita_animal, tem_quintal, piscina, mobiliado, lancamento, descricao, logradouro, numero, prop_nome, prop_conjuge_nome'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const p = Pedido.safeParse(await req.json().catch(() => null))
  if (!p.success) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })

  const { data: imovel } = await supabase.from('imoveis').select(CAMPOS).eq('id', p.data.imovelId).maybeSingle()
  if (!imovel) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
  const im = imovel as unknown as ImovelAnuncio

  const prompt = promptAnuncio(im, p.data.tom, p.data.tamanho)
  const r = await gerarComIA(supabase, {
    caso: 'anuncio',
    sistema: SISTEMA_ANUNCIO,
    mensagem: mensagemAnuncio(im, p.data.tom, p.data.tamanho),
    nomes: nomesDoImovel(im),
    formato: FORMATO_ANUNCIO as unknown as Record<string, unknown>,
    validar: TextosAnuncio,
    maxTokens: 8000,
    esforco: 'low',
  })
  const uso = await usoDoMes(supabase)
  return NextResponse.json({ ...r, prompt, uso })
}
