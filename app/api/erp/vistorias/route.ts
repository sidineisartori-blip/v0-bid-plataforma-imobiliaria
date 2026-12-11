import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { ehModeloVistoria, modeloSugerido, montarItensVistoria, type DadosImovelVistoria } from '@/modules/financeiro/regras/vistoria-modelos'

// Benchmark P3 item 10: os itens vêm do modelo (Casa, Apartamento, Comercial, Terreno)
// montado com os quartos, banheiros e vagas do cadastro do imóvel.

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const contratoId = searchParams.get('contrato_id')

  let query = supabase
    .from('vistorias')
    .select(`
      *,
      contrato:contratos(
        cliente_nome,
        imovel:imoveis(titulo, cidade)
      )
    `)
    .eq('corretor_id', user.id)
    .order('created_at', { ascending: false })

  if (contratoId) query = query.eq('contrato_id', contratoId)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { contrato_id, tipo, data_vistoria, modelo } = await req.json()

  if (!contrato_id || !tipo) {
    return NextResponse.json({ error: 'Campos obrigatórios: contrato_id, tipo' }, { status: 400 })
  }
  if (!['entrada', 'saida'].includes(tipo)) {
    return NextResponse.json({ error: 'tipo deve ser "entrada" ou "saida"' }, { status: 400 })
  }

  // IDOR: verificar que contrato pertence ao corretor
  const { data: contrato } = await supabase
    .from('contratos')
    .select('id, imovel:imoveis(tipo_imovel, quartos, suites, banheiros, vagas, piscina, mobiliado)')
    .eq('id', contrato_id)
    .eq('corretor_id', user.id)
    .single()

  if (!contrato) return NextResponse.json({ error: 'Contrato não encontrado' }, { status: 404 })

  const admin = clienteAdmin()

  const { data: vistoria, error } = await admin
    .from('vistorias')
    .insert({
      contrato_id,
      corretor_id: user.id,
      tipo,
      status: 'em_preenchimento',
      data_vistoria: data_vistoria || null,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Gerar itens a partir do template
  const imovel = ((contrato as { imovel?: DadosImovelVistoria | null }).imovel) || {}
  const escolhido = ehModeloVistoria(modelo) ? modelo : modeloSugerido(imovel.tipo_imovel)
  const itens = montarItensVistoria(escolhido, imovel).map((t) => ({
    vistoria_id: vistoria.id,
    ambiente: t.ambiente,
    item: t.item,
    estado: 'bom',
    observacao: null,
    foto_urls: [],
  }))

  await admin.from('vistoria_itens').insert(itens)

  return NextResponse.json({ ...vistoria, total_itens: itens.length }, { status: 201 })
}
