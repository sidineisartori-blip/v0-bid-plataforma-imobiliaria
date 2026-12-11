import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ERPClient from '@/components/erp/ERPClient'
import { clienteAdmin } from '@/shared/supabase/admin'
import { hojeSP } from '@/modules/crm/regras/propostas'
import { intervaloDoMes, somarComissaoPendente, somarEntradas } from '@/modules/financeiro/regras/indicadores'

export const dynamic = 'force-dynamic'

export default async function ERPPage({ searchParams }: { searchParams: Promise<{ aba?: string; contrato?: string }> }) {
  const { aba, contrato: contratoFoco } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fase 3, Etapa 2: assistente nao usa o ERP financeiro (o banco ja nao libera os dados da equipe)
  const { data: membro } = await supabase.from('membros').select('papel').eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()
  if (membro?.papel === 'assistente') redirect('/dashboard')
  // Dono, gestor e financeiro veem os contratos da imobiliaria (a RLS org_ler decide o alcance);
  // o corretor, so os dele.
  const verEquipe = ['dono', 'gestor', 'financeiro'].includes(membro?.papel ?? '')
  let consultaContratos = supabase
    .from('contratos')
    .select('*, imovel:imoveis(titulo,cidade,bairro,logradouro,numero,complemento,codigo,tipo_imovel,quartos,suites,banheiros,vagas,piscina,mobiliado)')
    .order('created_at', { ascending: false })
  if (!verEquipe) consultaContratos = consultaContratos.eq('corretor_id', user.id)

  // N-18: topo do ERP le o livro-razao e as comissoes (a RLS decide o alcance de cada papel)
  const mes = intervaloDoMes(hojeSP())
  const [
    { data: contratos },
    { data: imoveis },
    { count: cobrancasAtrasadas },
    { count: repassesPendentes },
    { data: entradasMes },
    { data: comissoesAbertas },
    { data: checklistMarcados },
    { data: parcelasAtrasadas },
    { data: reajustesRecentes },
  ] = await Promise.all([
    consultaContratos,
    supabase
      .from('imoveis')
      .select('id,titulo,cidade,bairro')
      .eq('corretor_id', user.id)
      .order('titulo'),
    // Cobranças de aluguel atrasadas (badge). A RLS mostra as do corretor ou, à gestão, as da imobiliária.
    supabase
      .from('contrato_parcelas')
      .select('id', { count: 'exact', head: true })
      .in('tipo', ['aluguel', 'acordo'])
      .eq('status', 'atrasado'),
    // Repasses ao proprietário pendentes (badge). A tela lê pela API /api/financeiro/repasses.
    supabase
      .from('repasses')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pendente'),
    supabase
      .from('lancamentos')
      .select('valor')
      .eq('tipo', 'entrada').eq('status', 'realizado').is('estornado_em', null)
      .gte('realizado_em', mes.inicio).lt('realizado_em', mes.fim),
    supabase
      .from('comissoes')
      .select('status, valor_lado')
      .in('status', ['prevista', 'conferida']),
    // Pendências da ficha (0041): checklist marcado, atrasadas por contrato e reajuste já aplicado.
    supabase.from('contrato_checklist').select('contrato_id, fase, item').limit(5000),
    supabase.from('contrato_parcelas').select('contrato_id').in('tipo', ['aluguel', 'acordo']).eq('status', 'atrasado').limit(2000),
    supabase.from('contrato_reajustes').select('contrato_id').gte('aplicado_em', new Date(Date.now() - 45 * 86_400_000).toISOString()),
  ])

  const checklistPorContrato: Record<string, { fase: string; item: string }[]> = {}
  for (const m of checklistMarcados || []) (checklistPorContrato[m.contrato_id] ||= []).push({ fase: m.fase, item: m.item })
  const atrasadasPorContrato: Record<string, number> = {}
  for (const p of parcelasAtrasadas || []) atrasadasPorContrato[p.contrato_id] = (atrasadasPorContrato[p.contrato_id] || 0) + 1
  const reajustados = [...new Set((reajustesRecentes || []).map((r) => r.contrato_id as string))]

  // Nome do corretor de cada contrato da equipe. A RLS de corretores so mostra o proprio
  // cadastro; aqui so se busca o nome dos donos dos contratos que a RLS ja liberou.
  const outros = [...new Set((contratos || []).map((c) => c.corretor_id as string).filter((id) => id && id !== user.id))]
  const nomesCorretores: Record<string, string> = {}
  if (outros.length) {
    const { data: cs } = await clienteAdmin().from('corretores').select('id, nome, full_name').in('id', outros)
    for (const c of (cs || []) as { id: string; nome: string | null; full_name: string | null }[]) {
      nomesCorretores[c.id] = c.nome || c.full_name || 'Corretor'
    }
  }

  // Fase 4: o Extrato le o livro-razao pela API (/api/financeiro/extrato); nao e mais montado aqui.
  return (
    <ERPClient
      contratos={contratos || []}
      cobrancasAtrasadas={cobrancasAtrasadas || 0}
      repassesPendentes={repassesPendentes || 0}
      entradasMes={somarEntradas(entradasMes || [])}
      comissaoPendente={somarComissaoPendente(comissoesAbertas || [])}
      imoveis={imoveis || []}
      corretorId={user.id}
      papel={membro?.papel ?? null}
      nomesCorretores={nomesCorretores}
      abaInicial={aba}
      contratoFoco={contratoFoco}
      checklistPorContrato={checklistPorContrato}
      atrasadasPorContrato={atrasadasPorContrato}
      reajustados={reajustados}
    />
  )
}
