import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { clienteAdmin } from '@/shared/supabase/admin'
import { gerarMatchesAutomaticos } from '@/lib/match-auto'
import { chaveFone, resumoPedido, validarAcesso } from '@/lib/site/area-cliente'

// POST /api/site/area/[token] — o cliente altera, encerra ou reativa o próprio pedido.
const editar = z.object({
  acao: z.literal('editar'),
  pedido_id: z.string().uuid(),
  dados: z.object({
    tipo_negocio: z.enum(['Comprar', 'Alugar']),
    tipo_imovel: z.string().trim().min(2).max(40),
    cidade: z.string().trim().min(2).max(80),
    bairros: z.array(z.string().trim().min(1).max(60)).max(5),
    quartos: z.number().int().min(1).max(10).nullable(),
    valor_max: z.number().min(0).max(100_000_000).nullable(),
  }),
})
const encerrar = z.object({ acao: z.literal('encerrar'), pedido_id: z.string().uuid(), motivo: z.enum(['encontrei', 'desisti']) })
const reativar = z.object({ acao: z.literal('reativar'), pedido_id: z.string().uuid() })
const corpo = z.discriminatedUnion('acao', [editar, encerrar, reativar])

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = clienteAdmin()
  const acesso = await validarAcesso(admin, token)
  if (!acesso) return NextResponse.json({ error: 'Seu link expirou. Peça um novo na página Minha busca.' }, { status: 401 })

  const r = corpo.safeParse(await req.json().catch(() => null))
  if (!r.success) return NextResponse.json({ error: 'Confira as escolhas e tente de novo.' }, { status: 400 })
  const d = r.data

  const { data: pedido } = await admin.from('solicitacoes')
    .select('id, corretor_id, cliente_nome, cliente_phone, tipo_negocio, tipo_imovel, cidade, quartos, valor_max, status')
    .eq('id', d.pedido_id).maybeSingle()
  if (!pedido || pedido.corretor_id !== acesso.corretor_id || chaveFone(pedido.cliente_phone) !== acesso.fone_chave) {
    return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
  }
  const nome = pedido.cliente_nome || 'O cliente'
  const agora = new Date().toISOString()
  let titulo = ''
  let mensagem = ''

  if (d.acao === 'editar') {
    if (pedido.status !== 'ativa') return NextResponse.json({ error: 'Só dá para alterar uma busca ativa.' }, { status: 409 })
    const novo = {
      tipo_negocio: d.dados.tipo_negocio,
      tipo_imovel: d.dados.tipo_imovel,
      cidade: d.dados.cidade,
      bairro_desejado: d.dados.bairros[0] ?? null,
      bairros_desejados: d.dados.bairros.length ? d.dados.bairros : null,
      quartos: d.dados.quartos,
      valor_max: d.dados.valor_max || null,
      ultima_interacao_em: agora,
    }
    const { error } = await admin.from('solicitacoes').update(novo).eq('id', pedido.id)
    if (error) return NextResponse.json({ error: 'Não foi possível salvar agora.' }, { status: 500 })
    titulo = 'Cliente alterou o pedido pelo site'
    mensagem = `${nome} mudou a busca. Antes: ${resumoPedido(pedido)}. Agora: ${resumoPedido(novo)}${d.dados.bairros.length ? ` (bairros: ${d.dados.bairros.join(', ')})` : ''}.`
  } else if (d.acao === 'encerrar') {
    if (pedido.status !== 'ativa') return NextResponse.json({ error: 'Esta busca já está encerrada.' }, { status: 409 })
    const { error } = await admin.from('solicitacoes').update({
      status: 'perdida',
      motivo_perda: d.motivo === 'encontrei' ? 'comprou_com_outro' : 'desistiu',
      motivo_perda_detalhe: d.motivo === 'encontrei' ? 'Informado pelo cliente no site: já encontrei um imóvel' : 'Informado pelo cliente no site: desisti por enquanto',
      ultima_interacao_em: agora,
    }).eq('id', pedido.id)
    if (error) return NextResponse.json({ error: 'Não foi possível encerrar agora.' }, { status: 500 })
    titulo = 'Cliente encerrou a busca pelo site'
    mensagem = `${nome} encerrou a busca (${resumoPedido(pedido)}): ${d.motivo === 'encontrei' ? '"já encontrei um imóvel"' : '"desisti por enquanto"'}. Vale um contato para entender.`
  } else {
    if (pedido.status !== 'perdida') return NextResponse.json({ error: 'Esta busca já está ativa.' }, { status: 409 })
    const { error } = await admin.from('solicitacoes').update({ status: 'ativa', ultima_interacao_em: agora }).eq('id', pedido.id)
    if (error) return NextResponse.json({ error: 'Não foi possível reativar agora.' }, { status: 500 })
    titulo = 'Cliente voltou a procurar imóvel'
    mensagem = `${nome} reativou a busca pelo site: ${resumoPedido(pedido)}.`
  }

  await admin.from('notificacoes').insert({
    corretor_id: acesso.corretor_id, tipo: 'area_cliente', titulo, mensagem,
    solicitacao_id: pedido.id, rota: '/solicitacoes', lida: false,
  })
  if (d.acao !== 'encerrar') {
    after(() => gerarMatchesAutomaticos(admin, { solicitacaoIds: [pedido.id] }).then(() => undefined).catch((e) => console.error('[area-cliente] matching:', e)))
  }
  return NextResponse.json({ ok: true })
}
