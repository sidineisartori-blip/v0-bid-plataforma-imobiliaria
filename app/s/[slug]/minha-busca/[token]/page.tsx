import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/shared/supabase/admin'
import { buscarCatalogo, buscarSite, linkWhatsApp, montarOpcoes, type ImovelCard } from '@/lib/site/vitrine'
import { imoveisDosPedidos, pedidosDoCliente, primeiroNome, validarAcesso } from '@/lib/site/area-cliente'
import { AreaCliente, type PedidoArea } from '@/components/site-imobiliaria/AreaCliente'
import { baseSite } from '@/lib/site/dominios'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Minha busca', robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function AreaDoCliente({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params
  const site = await buscarSite(slug)
  if (!site) notFound()

  const admin = clienteAdmin()
  const acesso = await validarAcesso(admin, token)
  const pedidos = acesso && acesso.corretor_id === site.id ? await pedidosDoCliente(admin, site.id, acesso.fone_chave) : []

  if (!acesso || acesso.corretor_id !== site.id || !pedidos.length) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 pt-16 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--im-ink)]">Este link expirou</h1>
        <p className="mt-3 text-[var(--im-txt)]">Por segurança, o link da área do cliente vale por 30 dias. Peça um novo, é rapidinho.</p>
        <Link href={`${baseSite(slug)}/minha-busca`} className="mt-6 inline-flex items-center h-12 px-7 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold">Receber um novo link</Link>
      </section>
    )
  }

  const [catalogo, ligados] = await Promise.all([buscarCatalogo(slug), imoveisDosPedidos(admin, site.id, pedidos.map((p) => p.id))])
  const porId = new Map(catalogo.map((i) => [i.id, i]))
  const lista: PedidoArea[] = pedidos.map((p) => ({
    id: p.id,
    tipo_negocio: p.tipo_negocio === 'Alugar' ? 'Alugar' : 'Comprar',
    tipo_imovel: p.tipo_imovel || 'Casa',
    cidade: p.cidade || '',
    bairros: p.bairros_desejados?.length ? p.bairros_desejados : p.bairro_desejado ? p.bairro_desejado.split(/[,;]/).map((b) => b.trim()).filter(Boolean) : [],
    quartos: p.quartos,
    valor_max: p.valor_max ? Number(p.valor_max) : null,
    status: p.status,
    criado_em: p.created_at,
    imoveis: (ligados[p.id] || []).map((m) => porId.get(m.imovel_id)).filter((i): i is ImovelCard => !!i).slice(0, 12),
  }))
  const nome = primeiroNome(pedidos[0].cliente_nome)

  return (
    <AreaCliente
      slug={slug}
      token={token}
      nome={nome}
      pedidos={lista}
      opcoes={montarOpcoes(catalogo)}
      nomeSite={site.nome}
      whatsCorretor={linkWhatsApp(site.telefone, `Olá! Sou ${nome || 'cliente'} e estou acompanhando minha busca de imóvel pelo site.`)}
    />
  )
}
