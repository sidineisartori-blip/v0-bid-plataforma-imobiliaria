import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/shared/supabase/admin'
import { buscarCatalogo, buscarSite, caminhoImovel, capitalizar, linkWhatsApp, moeda, tituloImovel } from '@/lib/site/vitrine'
import { primeiroNome, validarAcesso } from '@/lib/site/area-cliente'
import { imoveisDoDono, relatorios, type ImovelDono } from '@/lib/site/area-proprietario'
import { AreaProprietario, type ImovelRelatorio } from '@/components/site-imobiliaria/AreaProprietario'
import { baseSite } from '@/lib/site/dominios'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Meu imóvel', robots: { index: false, follow: false }, referrer: 'no-referrer' }

function situacao(i: ImovelDono): ImovelRelatorio['situacao'] {
  if (i.status === 'aguardando_assinatura') return { rotulo: 'Aguardando sua autorização', tom: 'alerta' }
  if (['ativo', 'disponivel'].includes(i.status || '')) return i.publico_no_site ? { rotulo: 'Anunciado no site', tom: 'ok' } : { rotulo: 'Em divulgação com o corretor', tom: 'neutro' }
  const s = (i.status || 'sem situação').replace(/_/g, ' ')
  return { rotulo: s.charAt(0).toUpperCase() + s.slice(1), tom: 'neutro' }
}

function preco(i: ImovelDono): string {
  const aluguel = /loca|alug/i.test(i.tipo_negocio || '')
  const venda = /vend/i.test(i.tipo_negocio || '') || !aluguel
  if (venda && i.valor) return moeda(Number(i.valor)) + (aluguel && i.valor_aluguel ? ` · aluguel ${moeda(Number(i.valor_aluguel))}/mês` : '')
  if (i.valor_aluguel) return `${moeda(Number(i.valor_aluguel))}/mês`
  return 'Valor a combinar'
}

export default async function RelatorioDono({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params
  const site = await buscarSite(slug)
  if (!site) notFound()

  const admin = clienteAdmin()
  const acesso = await validarAcesso(admin, token, 'proprietario')
  const imoveis = acesso && acesso.corretor_id === site.id ? await imoveisDoDono(admin, site.id, acesso.fone_chave) : []

  if (!acesso || acesso.corretor_id !== site.id || !imoveis.length) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 pt-16 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--im-ink)]">Este link expirou</h1>
        <p className="mt-3 text-[var(--im-txt)]">Por segurança, o link do relatório vale por 30 dias. Peça um novo, é rapidinho.</p>
        <Link href={`${baseSite(slug)}/meu-imovel`} className="mt-6 inline-flex items-center h-12 px-7 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold">Receber um novo link</Link>
      </section>
    )
  }

  const [catalogo, rel] = await Promise.all([buscarCatalogo(slug), relatorios(admin, imoveis.map((i) => i.id))])
  const porId = new Map(catalogo.map((c) => [c.id, c]))
  const lista: ImovelRelatorio[] = imoveis.map((i) => {
    const card = porId.get(i.id)
    return {
      id: i.id,
      titulo: card ? tituloImovel(card) : `${i.tipo_imovel || 'Imóvel'}${i.bairro ? ` no ${i.bairro}` : ''}`,
      codigo: i.codigo,
      local: [i.bairro, i.cidade].filter(Boolean).map((t) => capitalizar(String(t))).join(', '),
      preco: preco(i),
      foto: i.image_urls?.[0] || null,
      situacao: situacao(i),
      link: card ? caminhoImovel(slug, card) : null,
      anunciadoEm: i.created_at,
      ...rel[i.id],
    }
  })
  const nome = primeiroNome(imoveis.find((i) => i.prop_nome)?.prop_nome)

  return (
    <AreaProprietario
      token={token}
      nome={nome}
      imoveis={lista}
      nomeSite={site.nome}
      whatsCorretor={linkWhatsApp(site.telefone, `Olá! Sou ${nome || 'proprietário'} e estou vendo o relatório do meu imóvel pelo site.`)}
    />
  )
}
