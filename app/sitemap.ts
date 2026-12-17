import { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'
import { clienteAdmin } from '@/shared/supabase/admin'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/vitrine`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/corretores`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/login`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
  ]

  try {
    const supabase = clienteAdmin()
    const { data: corretores } = await supabase
      .from('corretores')
      .select('slug, updated_at')
      .eq('site_ativo', true)
      .not('slug', 'is', null)

    const corretorPages: MetadataRoute.Sitemap = (corretores || []).map(c => ({
      url: `${base}/corretor/${c.slug}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }))

    return [...staticPages, ...corretorPages]
  } catch {
    return staticPages
  }
}
