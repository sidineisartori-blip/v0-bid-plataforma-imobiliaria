import { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { SITE_URL } from '@/lib/site-url'
import { slugDoHost } from '@/lib/site/dominios'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host')
  // Domínio próprio de um site: só o site é indexado; as áreas pessoais não
  if (slugDoHost(host)) {
    return {
      rules: [{ userAgent: '*', allow: ['/'], disallow: ['/api/', '/minha-busca', '/meu-imovel', '/portal'] }],
      sitemap: `https://${host}/sitemap.xml`,
    }
  }
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/corretor/'],
        disallow: ['/dashboard', '/api/', '/admin', '/imprimir', '/portal', '/autorizar', '/avaliar', '/escolha-corretor', '/ficha'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
