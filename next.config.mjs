/** @type {import('next').NextConfig} */

if (!process.env.NEXT_PUBLIC_SUPABASE_HOSTNAME && process.env.NODE_ENV === 'production') {
  console.warn('[BID] ATENÇÃO: NEXT_PUBLIC_SUPABASE_HOSTNAME não definido. Upload e exibição de imagens do Supabase Storage não funcionará.')
}

const nextConfig = {
  experimental: {
    ppr: false,
  },
  images: {
    remotePatterns: [
      // Supabase Storage — wildcard cobre qualquer projeto
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      // Fotos do catálogo importado da Superlógica (piloto Sartori) — até serem copiadas para o Storage
      { protocol: 'https', hostname: 'static.arboimoveis.com.br', pathname: '/**' },
      // Fotos antigas do projeto v0 (Vercel Blob)
      { protocol: 'https', hostname: 'mmm4avattsom3vcd.public.blob.vercel-storage.com', pathname: '/**' },
      // Hostname explícito via env (retrocompatibilidade)
      ...(process.env.NEXT_PUBLIC_SUPABASE_HOSTNAME
        ? [{ protocol: 'https', hostname: process.env.NEXT_PUBLIC_SUPABASE_HOSTNAME, pathname: '/storage/v1/object/public/**' }]
        : []),
    ],
  },
}

export default nextConfig
