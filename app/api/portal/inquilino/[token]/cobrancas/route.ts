import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { valorDoDia } from '@/modules/financeiro/regras/cobrancas'

export const dynamic = 'force-dynamic'

const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

/**
 * GET — aluguéis do contrato do inquilino (Fase 4, Etapa 2): os em aberto, com o
 * valor de hoje (multa e juros se atrasou), e os últimos pagos. Só leitura, pelo token.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  const db = clienteAdmin()

  const { data: contrato } = await db.from('contratos')
    .select('id, multa_pct, juros_mes_pct').eq('portal_token', token).maybeSingle()
  if (!contrato) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })

  const { data, error } = await db.from('contrato_parcelas')
    .select('id, competencia, data_vencimento, valor, status, data_pagamento, valor_pago')
    .eq('contrato_id', contrato.id).in('tipo', ['aluguel', 'acordo']).in('status', ['aberto', 'atrasado', 'pago'])
    .order('competencia', { ascending: false }).limit(24)
  if (error) return NextResponse.json({ error: 'Não foi possível carregar.' }, { status: 500 })

  const hoje = hojeSP()
  const multaPct = Number(contrato.multa_pct ?? 2)
  const jurosMesPct = Number(contrato.juros_mes_pct ?? 1)
  const lista = (data || []).map((p) => {
    const aberta = p.status === 'aberto' || p.status === 'atrasado'
    const valor = Number(p.valor)
    const dia = aberta ? valorDoDia({ valor, vencimento: p.data_vencimento as string | null, multaPct, jurosMesPct }, hoje) : null
    return {
      id: p.id as string,
      competencia: p.competencia as string,
      vencimento: (p.data_vencimento as string) || null,
      valor,
      status: p.status as string,
      dataPagamento: (p.data_pagamento as string) || null,
      valorPago: p.valor_pago === null ? null : Number(p.valor_pago),
      valorHoje: dia ? dia.total : null,
      diasAtraso: dia ? dia.dias : 0,
    }
  })
  const abertas = lista.filter((c) => c.status !== 'pago').reverse()
  const pagas = lista.filter((c) => c.status === 'pago').slice(0, 6)
  return NextResponse.json({ abertas, pagas })
}
