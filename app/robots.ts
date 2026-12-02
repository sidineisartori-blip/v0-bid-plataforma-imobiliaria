import { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'

export default function robots(): MetadataRoute.Robots {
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
