import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ImoveisClient from '@/components/imoveis/ImoveisClient'
import { CarteiraEquipe, SeletorCarteira } from '@/components/equipe/CarteiraEquipe'
import { minhaEquipe } from '@/modules/core/equipe/servidor'
import { podeVerCarteiraEquipe } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

const reais = (v: number | null) => (v ? `R$ ${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` : 'Sem valor')

export default async function ImoveisPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fase 3, Etapa 2: dono, gestor e assistente veem a carteira da equipe (so leitura)
  const equipe = await minhaEquipe(supabase, user.id)
  const temEquipe = podeVerCarteiraEquipe(equipe.papel) && equipe.ativos.size > 1 && !!equipe.orgId
  const verEquipe = temEquipe && (await searchParams).ver === 'equipe'

  if (verEquipe) {
    const { data } = await supabase.from('imoveis')
      .select('id, titulo, tipo_imovel, tipo_negocio, bairro, cidade, valor, valor_aluguel, status, corretor_id')
      .eq('org_id', equipe.orgId!).order('created_at', { ascending: false })
    return (
      <>
        <SeletorCarteira base="/imoveis" atual="equipe" pessoas={equipe.ativos.size} />
        <CarteiraEquipe titulo="Imóveis" vazio="A equipe ainda não tem imóveis."
          linhas={(data || []).map((i) => ({
            id: i.id,
            titulo: i.titulo || i.tipo_imovel || 'Imóvel',
            detalhe: [i.bairro, i.cidade, reais(i.tipo_negocio === 'aluguel' ? i.valor_aluguel : i.valor)].filter(Boolean).join(' · '),
            situacao: i.status || '—',
            responsavel: equipe.nomes.get(i.corretor_id) || 'Sem responsável',
          }))} />
      </>
    )
  }

  const [{ data: imoveis }, { data: cidades }, { data: corretor }] = await Promise.all([
    supabase
      .from('imoveis')
      .select('*')
      .eq('corretor_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('cities').select('id, name, state').eq('active', true).order('name'),
    supabase.from('corretores').select('full_name, creci').eq('id', user.id).single(),
  ])

  return (
    <>
      {temEquipe && <SeletorCarteira base="/imoveis" atual="minha" pessoas={equipe.ativos.size} />}
      <ImoveisClient
        imoveis={imoveis || []}
        cidades={cidades || []}
        corretorId={user.id}
        corretorNome={corretor?.full_name || user.email || ''}
        corretorCreci={corretor?.creci || ''}
      />
    </>
  )
}
