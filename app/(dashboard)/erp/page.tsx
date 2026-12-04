import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ERPClient from '@/components/erp/ERPClient'

export const dynamic = 'force-dynamic'

export default async function ERPPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fase 3, Etapa 2: assistente nao usa o ERP financeiro (o banco ja nao libera os dados da equipe)
  const { data: membro } = await supabase.from('membros').select('papel').eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()
  if (membro?.papel === 'assistente') redirect('/dashboard')

  const [
    { data: contratos },
    { data: imoveis },
    { count: cobrancasAtrasadas },
    { data: repasses },
  ] = await Promise.all([
    supabase
      .from('contratos')
      .select('*, imovel:imoveis(titulo,cidade,bairro)')
      .eq('corretor_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('imoveis')
      .select('id,titulo,cidade,bairro')
      .eq('corretor_id', user.id)
      .order('titulo'),
    // Cobranças de aluguel atrasadas (badge). A RLS mostra as do corretor ou, à gestão, as da imobiliária.
    supabase
      .from('contrato_parcelas')
      .select('id', { count: 'exact', head: true })
      .eq('tipo', 'aluguel')
      .eq('status', 'atrasado'),
    // Repasses — tabela pode ainda não existir, usar try
    supabase
      .from('repasses')
      .select(`
        *,
        contrato:contratos(
          cliente_nome,
          imovel:imoveis(titulo, cidade)
        )
      `)
      .eq('corretor_id', user.id)
      .order('competencia', { ascending: false }),
  ])

  // Fase 4: o Extrato le o livro-razao pela API (/api/financeiro/extrato); nao e mais montado aqui.
  return (
    <ERPClient
      contratos={contratos || []}
      cobrancasAtrasadas={cobrancasAtrasadas || 0}
      repasses={(repasses || []) as unknown as React.ComponentProps<typeof ERPClient>['repasses']}
      imoveis={imoveis || []}
      corretorId={user.id}
    />
  )
}
