import { NextRequest, NextResponse } from 'next/server'
import { usuarioDaRequisicao, clienteAdmin, matchComLados } from '@/lib/supabase/rota'
import { codigoLimitePlano, MENSAGEM_LIMITE_PLANO } from '@/modules/core/planos/regras/limite-plano'
import {
  estadoTermos, lerHistorico, rotuloRodada, validarTermos, MAX_RODADAS,
} from '@/modules/core/parcerias/regras/contraproposta'
import { matchTermosDe } from '@/modules/core/parcerias/servicos/termos'

export const dynamic = 'force-dynamic'

/**
 * Contraproposta de parceria (Fase 2, 0022; requisitos v2, modulo 07).
 * Quem recebeu os termos pode, em vez de aceitar, propor outros. Conta como o
 * aceite do match por este lado (dados do cliente continuam fechados ate o
 * outro lado aceitar os termos novos). No maximo 2 contrapropostas; na 2a o
 * outro lado so aceita ou recusa.
 *
 * Body: { comissao_split, responsavel_atendimento, prazo_dias, observacoes }
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = clienteAdmin()
  const { id } = await params
  const ctx = await matchComLados(admin, id, user.id)
  if (!ctx || (!ctx.ladoImovel && !ctx.ladoSolicitacao)) {
    return NextResponse.json({ error: 'Match não encontrado' }, { status: 404 })
  }
  const { match, im, sol, ladoImovel, ladoSolicitacao } = ctx
  if (!im || !sol) return NextResponse.json({ error: 'Imóvel ou solicitação do match não existe mais' }, { status: 409 })
  if (match.status !== 'pendente') return NextResponse.json({ error: `Match já está ${match.status}` }, { status: 409 })
  if (ladoImovel && ladoSolicitacao) return NextResponse.json({ error: 'Match da sua própria carteira não tem contraproposta' }, { status: 400 })

  const estado = estadoTermos(matchTermosDe(match, im, sol), user.id)
  if (estado.tipo === 'propor') return NextResponse.json({ error: 'Ainda não há proposta para contrapropor' }, { status: 409 })
  if (estado.tipo === 'aguardando') return NextResponse.json({ error: 'Aguardando o parceiro responder aos seus termos' }, { status: 409 })
  if (!estado.podeContrapropor) {
    return NextResponse.json({ error: `Limite de ${MAX_RODADAS} contrapropostas atingido: aceite ou recuse` }, { status: 409 })
  }

  const v = validarTermos(await req.json().catch(() => null))
  if ('erro' in v) return NextResponse.json({ error: v.erro }, { status: 400 })
  const t = v.termos

  const agora = new Date().toISOString()
  const rodada = estado.rodada + 1
  const historico = lerHistorico(match.termos_historico)
  // Match antigo sem historico: registra a proposta que estava em mesa
  if (!historico.length) {
    const autor = match.aceite_imovel_em ? im.corretor_id : sol.corretor_id
    historico.push({
      rodada: 0, acao: 'proposta', por: autor, em: (match.aceite_imovel_em || match.aceite_solicitacao_em || agora) as string,
      comissao_split: match.comissao_split || '50/50', responsavel_atendimento: match.responsavel_atend || 'Proponente',
      prazo_dias: match.prazo_parceria_dias || 30, observacoes: match.obs_parceria || null,
    })
  }
  historico.push({ rodada, acao: 'contraproposta', por: user.id, em: agora, ...t })

  const upd: Record<string, unknown> = {
    comissao_split: t.comissao_split,
    responsavel_atend: t.responsavel_atendimento,
    prazo_parceria_dias: t.prazo_dias,
    obs_parceria: t.observacoes,
    termos_rodada: rodada,
    termos_por: user.id,
    termos_historico: historico,
    updated_at: agora,
  }
  if (ladoImovel && !match.aceite_imovel_em) upd.aceite_imovel_em = agora
  if (ladoSolicitacao && !match.aceite_solicitacao_em) upd.aceite_solicitacao_em = agora

  const { data: atualizado, error } = await admin
    .from('matches').update(upd)
    .eq('id', id).eq('status', 'pendente').eq('termos_rodada', estado.rodada)
    .select('id')
  if (error) {
    const limite = codigoLimitePlano(error.message)
    if (limite) return NextResponse.json({ error: MENSAGEM_LIMITE_PLANO[limite], limitePlano: limite }, { status: 403 })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!atualizado?.length) return NextResponse.json({ error: 'Os termos mudaram enquanto você respondia. Recarregue a página.' }, { status: 409 })

  const outroId = ladoImovel ? sol.corretor_id : im.corretor_id
  const final = rodada >= MAX_RODADAS
  await admin.from('notificacoes').insert({
    corretor_id: outroId,
    tipo: 'parceria',
    titulo: 'Contraproposta de parceria',
    mensagem: `${rotuloRodada(rodada)} no match "${im.titulo || 'imóvel compatível'}": divisão ${t.comissao_split}, prazo de ${t.prazo_dias} dias. ${final ? 'É a última rodada: aceite ou recuse em Matches.' : 'Em Matches você pode aceitar, contrapropor ou recusar.'}`,
    rota: '/matches',
    lida: false,
  })

  return NextResponse.json({ ok: true, rodada })
}
