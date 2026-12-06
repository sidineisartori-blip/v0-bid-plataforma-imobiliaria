import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { gerarComIA, usoDoMes } from '@/modules/intelligence/servicos/gateway'
import {
  FORMATO_MENSAGEM, FORMATO_RESUMO, MensagemIA, OBJETIVOS, ResumoIA, SISTEMA_MENSAGEM, SISTEMA_RESUMO,
  mensagemPedido, personalizar, promptCopiar, resumoPedido, type ContextoLead,
} from '@/modules/intelligence/prompts/atendimento'
import { descreverInteracao } from '@/modules/crm/regras/linha-do-tempo'
import { ROTULO_STATUS } from '@/modules/crm/regras/visitas'
import { ROTULO_STATUS_PROPOSTA } from '@/modules/crm/regras/propostas'
import { COLUNAS_LEAD } from '@/modules/crm/componentes/tipos'

// Fase 5, Etapa 4: rascunho de mensagem de retorno e resumo do atendimento de um lead.
// Tudo lido com o cliente do usuario (RLS). Nada e gravado nem enviado aqui: a mensagem so sai
// pelo wa.me com o clique do corretor, e o texto gerado nao fica guardado (D5).
export const maxDuration = 60

const Pedido = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('mensagem'), solicitacaoId: z.string().uuid(), objetivo: z.enum(OBJETIVOS) }),
  z.object({ tipo: z.literal('resumo'), solicitacaoId: z.string().uuid() }),
])

const um = <T,>(v: unknown): T | null => (Array.isArray(v) ? (v[0] as T) ?? null : (v as T) ?? null)

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const p = Pedido.safeParse(await req.json().catch(() => null))
  if (!p.success) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  const id = p.data.solicitacaoId

  const { data: lead } = await supabase.from('solicitacoes')
    .select('id, cliente_nome, tipo_negocio, tipo_imovel, cidade, bairro_desejado, bairros_desejados, valor_min, valor_max, quartos, kanban_coluna, status, created_at')
    .eq('id', id).maybeSingle()
  if (!lead) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })

  const [inter, vis, prop] = await Promise.all([
    supabase.from('interacoes').select('tipo, canal, resultado, detalhe, ocorreu_em, imovel:imoveis(titulo)')
      .eq('solicitacao_id', id).order('ocorreu_em', { ascending: false }).limit(25),
    supabase.from('visitas').select('agendada_para, status, interesse, feedback_cliente, imovel:imoveis(titulo)')
      .eq('solicitacao_id', id).order('agendada_para', { ascending: false }).limit(10),
    supabase.from('propostas').select('valor, status, validade, imovel:imoveis(titulo)')
      .eq('solicitacao_id', id).order('created_at', { ascending: false }).limit(10),
  ])

  const bairros = [...new Set([...(lead.bairros_desejados ?? []), lead.bairro_desejado].filter((b): b is string => !!b))]
  const contexto: ContextoLead = {
    tipo_negocio: lead.tipo_negocio, tipo_imovel: lead.tipo_imovel, cidade: lead.cidade, bairros,
    valor_min: lead.valor_min, valor_max: lead.valor_max, quartos: lead.quartos,
    etapa: COLUNAS_LEAD.find((c) => c.key === lead.kanban_coluna)?.label ?? lead.kanban_coluna,
    perdido: lead.status === 'perdida', criado_em: lead.created_at,
    historico: (inter.data ?? []).map((i) => {
      const titulo = um<{ titulo: string | null }>(i.imovel)?.titulo
      return { quando: i.ocorreu_em, texto: `${descreverInteracao(i)}${titulo ? `: ${titulo}` : ''}${i.detalhe ? ` — ${String(i.detalhe).slice(0, 300)}` : ''}` }
    }),
    visitas: (vis.data ?? []).map((v) => ({
      quando: v.agendada_para, status: ROTULO_STATUS[v.status as keyof typeof ROTULO_STATUS] ?? v.status,
      imovel: um<{ titulo: string | null }>(v.imovel)?.titulo ?? null, interesse: v.interesse, feedback: v.feedback_cliente,
    })),
    propostas: (prop.data ?? []).map((x) => ({
      valor: x.valor, status: ROTULO_STATUS_PROPOSTA[x.status as keyof typeof ROTULO_STATUS_PROPOSTA] ?? x.status,
      validade: x.validade, imovel: um<{ titulo: string | null }>(x.imovel)?.titulo ?? null,
    })),
  }
  const nomes = [lead.cliente_nome].filter((n): n is string => !!n)

  if (p.data.tipo === 'mensagem') {
    const prompt = promptCopiar('mensagem', contexto, nomes, p.data.objetivo)
    const r = await gerarComIA(supabase, {
      caso: 'mensagem', sistema: SISTEMA_MENSAGEM, mensagem: mensagemPedido(contexto, p.data.objetivo), nomes,
      formato: FORMATO_MENSAGEM as unknown as Record<string, unknown>, validar: MensagemIA, maxTokens: 4000, esforco: 'low',
    })
    const uso = await usoDoMes(supabase)
    if (r.situacao !== 'ok') return NextResponse.json({ ...r, prompt, uso })
    // o nome so entra aqui, depois da resposta da IA
    return NextResponse.json({ situacao: 'ok', dados: { mensagem: personalizar(r.dados.mensagem, lead.cliente_nome) }, prompt, uso })
  }

  const prompt = promptCopiar('resumo', contexto, nomes)
  const r = await gerarComIA(supabase, {
    caso: 'resumo', sistema: SISTEMA_RESUMO, mensagem: resumoPedido(contexto), nomes,
    formato: FORMATO_RESUMO as unknown as Record<string, unknown>, validar: ResumoIA, maxTokens: 4000, esforco: 'low',
  })
  const uso = await usoDoMes(supabase)
  return NextResponse.json({ ...r, prompt, uso })
}
