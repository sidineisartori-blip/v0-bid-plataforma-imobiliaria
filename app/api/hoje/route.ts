import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { hojeSP } from '@/modules/crm/regras/propostas'
import { ETAPAS_COM_DOCUMENTOS, montarItens, somarDias, type DadosHoje } from '@/modules/intelligence/regras/hoje'

export const dynamic = 'force-dynamic'

// Fase 5, Etapa 3: "O que fazer hoje" (regras, sem IA). Tudo lido com o cliente do usuario (RLS);
// cobrancas so aparecem para quem ja le o financeiro (dono/financeiro). Devolve os itens da semana;
// a tela filtra Hoje/Esta semana e guarda "Feito"/"Adiar" no aparelho.
const um = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null)

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const agora = new Date()
  const hoje = hojeSP(agora)
  const fimSemana = somarDias(hoje, 7)

  const [leads, followUps, visitas, propostas, parcelas, negociacoes] = await Promise.all([
    supabase.from('solicitacoes')
      .select('id, cliente_nome, cliente_phone, created_at, ultima_interacao_em, perdida_em, reativada_em')
      .eq('corretor_id', user.id).eq('status', 'ativa').limit(300),
    supabase.from('follow_ups')
      .select('id, solicitacao_id, cliente_nome, cliente_phone, agendado_para')
      .eq('corretor_id', user.id).eq('status', 'pendente')
      .lte('agendado_para', new Date(agora.getTime() + 8 * 86_400_000).toISOString()).limit(100),
    supabase.from('visitas')
      .select('id, agendada_para, status, solicitacao_id, imovel:imoveis(titulo), solicitacao:solicitacoes(cliente_nome)')
      .eq('corretor_id', user.id).eq('status', 'agendada')
      .lte('agendada_para', new Date(agora.getTime() + 8 * 86_400_000).toISOString()).limit(100),
    supabase.from('propostas')
      .select('id, validade, status, valor, imovel:imoveis(titulo)')
      .eq('corretor_id', user.id).in('status', ['enviada', 'contraproposta'])
      .gte('validade', hoje).lte('validade', somarDias(fimSemana, 2)).limit(50),
    supabase.from('contrato_parcelas')
      .select('id, data_vencimento, status, valor')
      .eq('status', 'aberto').lt('data_vencimento', hoje)
      .order('data_vencimento', { ascending: true }).limit(30),
    supabase.from('negociacoes')
      .select('id, coluna, titulo, checklist')
      .eq('corretor_id', user.id).in('coluna', ETAPAS_COM_DOCUMENTOS).limit(50),
  ])

  const idsNeg = (negociacoes.data ?? []).map((n) => n.id)
  const docs = idsNeg.length
    ? await supabase.from('documentos').select('negociacao_id, tipo').in('negociacao_id', idsNeg).is('removido_em', null)
    : { data: [] as { negociacao_id: string; tipo: string }[] }

  const dados: DadosHoje = {
    leads: leads.data ?? [],
    followUps: followUps.data ?? [],
    visitas: (visitas.data ?? []).map((v) => ({
      id: v.id, agendada_para: v.agendada_para, status: v.status, solicitacao_id: v.solicitacao_id,
      imovel_titulo: um(v.imovel as unknown as { titulo: string | null } | null)?.titulo ?? null,
      cliente_nome: um(v.solicitacao as unknown as { cliente_nome: string | null } | null)?.cliente_nome ?? null,
    })),
    propostas: (propostas.data ?? []).map((p) => ({
      id: p.id, validade: p.validade, status: p.status, valor: p.valor,
      imovel_titulo: um(p.imovel as unknown as { titulo: string | null } | null)?.titulo ?? null,
    })),
    parcelas: parcelas.data ?? [],
    negociacoes: (negociacoes.data ?? []).map((n) => ({
      ...n,
      tipos_documentos: (docs.data ?? []).filter((d) => d.negociacao_id === n.id).map((d) => d.tipo),
    })),
  }

  return NextResponse.json({ hoje, itens: montarItens(dados, agora) })
}
