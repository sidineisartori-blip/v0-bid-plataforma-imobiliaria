import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { rotuloDespesa } from '@/modules/financeiro/regras/repasses'

export const dynamic = 'force-dynamic'

/**
 * GET — extrato do proprietário (Fase 4, Etapa 3): repasses do contrato (feitos e
 * previstos, com a conta de cada um) e despesas que ainda esperam desconto.
 * Só leitura, pelo token do proprietário (contratos.proprietario_token). Não mostra
 * dados do inquilino além do primeiro nome.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  const db = clienteAdmin()

  const { data: contrato } = await db.from('contratos')
    .select('id, proprietario_nome, cliente_nome, valor_aluguel, imovel:imoveis(titulo, cidade, bairro)')
    .eq('proprietario_token', token).eq('tipo', 'locacao').maybeSingle()
  if (!contrato) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })

  const [rep, desp, abertas] = await Promise.all([
    db.from('repasses')
      .select('id, competencia, valor_aluguel, encargos, taxa_pct, taxa_administracao, despesas_proprietario, valor_liquido, status, recebido_em, previsto_para, data_repasse')
      .eq('contrato_id', contrato.id).in('status', ['pendente', 'realizado'])
      .order('competencia', { ascending: false }).limit(24),
    db.from('despesas_proprietario')
      .select('id, categoria, descricao, valor, data, repasse_id')
      .eq('contrato_id', contrato.id).eq('status', 'ativa')
      .order('data', { ascending: false }).limit(100),
    db.from('contrato_parcelas')
      .select('competencia, data_vencimento, status')
      .eq('contrato_id', contrato.id).in('tipo', ['aluguel', 'acordo']).in('status', ['aberto', 'atrasado'])
      .order('competencia', { ascending: true }).limit(3),
  ])
  if (rep.error || desp.error) return NextResponse.json({ error: 'Não foi possível carregar.' }, { status: 500 })

  const despesas = (desp.data || []).map((d) => ({
    id: d.id as string,
    rotulo: rotuloDespesa(d.categoria as string) + (d.descricao ? ` · ${d.descricao}` : ''),
    valor: Number(d.valor),
    data: d.data as string,
    repasseId: (d.repasse_id as string) || null,
  }))
  const repasses = (rep.data || []).map((r) => {
    const encargos = Number(r.encargos || 0)
    return {
      id: r.id as string,
      competencia: r.competencia as string,
      aluguel: Math.round((Number(r.valor_aluguel) - encargos) * 100) / 100,
      encargos,
      taxaPct: r.taxa_pct === null ? null : Number(r.taxa_pct),
      taxa: Number(r.taxa_administracao),
      liquido: Number(r.valor_liquido),
      status: r.status as string,
      recebidoEm: (r.recebido_em as string) || null,
      previstoPara: (r.previsto_para as string) || null,
      dataRepasse: (r.data_repasse as string) || null,
      despesas: despesas.filter((d) => d.repasseId === r.id).map(({ rotulo, valor }) => ({ rotulo, valor })),
    }
  })
  const imovel = contrato.imovel as { titulo?: string; cidade?: string; bairro?: string | null } | null

  return NextResponse.json({
    proprietario: contrato.proprietario_nome || null,
    inquilino: (contrato.cliente_nome || '').trim().split(/\s+/)[0] || null,
    imovel: imovel ? [imovel.titulo, imovel.bairro, imovel.cidade].filter(Boolean).join(' · ') : null,
    repasses,
    despesasEsperando: despesas.filter((d) => !d.repasseId).map(({ rotulo, valor, data }) => ({ rotulo, valor, data })),
    aguardandoAluguel: (abertas.data || []).map((p) => ({ competencia: p.competencia as string, vencimento: (p.data_vencimento as string) || null, atrasado: p.status === 'atrasado' })),
  })
}
