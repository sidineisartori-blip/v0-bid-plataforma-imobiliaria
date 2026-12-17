import { buscarCatalogo, buscarSite, caminhoImovel } from '@/lib/site/vitrine'
import { baseSite, urlDoSite } from '@/lib/site/dominios'

export const revalidate = 3600

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Sitemap do site do corretor (no domínio próprio, servido em /sitemap.xml). */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const site = await buscarSite(slug)
  if (!site) return new Response('Not found', { status: 404 })
  const lista = await buscarCatalogo(slug)
  const base = baseSite(slug)
  const urls = [
    { loc: urlDoSite(slug, base || '/'), prio: '1.0' },
    { loc: urlDoSite(slug, `${base}/imoveis`), prio: '0.9' },
    ...lista.map((i) => ({ loc: urlDoSite(slug, caminhoImovel(slug, i)), prio: '0.8' })),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><priority>${u.prio}</priority></url>`).join('\n')}
</urlset>
`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
