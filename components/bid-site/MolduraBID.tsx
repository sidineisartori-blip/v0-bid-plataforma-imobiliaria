import Link from 'next/link'
import { UserRound } from 'lucide-react'

/** Cores do site do BID (mesmas variáveis --im-* do site dos corretores, para reaproveitar os cards). */
export const PALETA_BID = {
  '--im-pri': '#1D4ED8',
  '--im-pri-esc': '#1E40AF',
  '--im-pri-claro': '#EEF3FF',
  '--im-ink': '#0B1220',
  '--im-txt': '#3B4656',
  '--im-muted': '#6B7685',
  '--im-borda': '#E3E7ED',
  '--im-bg': '#FFFFFF',
  '--im-bg-2': '#F5F7FA',
} as React.CSSProperties

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="BID — início">
      <span className="grid place-items-center w-10 h-10 rounded-xl bg-[var(--im-pri)] text-white font-bold tracking-wider text-sm">BID</span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold text-[var(--im-ink)]">Balcão Imobiliário Digital</span>
        <span className="block text-xs text-[var(--im-muted)]">Corretores credenciados, um só balcão</span>
      </span>
    </Link>
  )
}

export function MolduraBID({ children }: { children: React.ReactNode }) {
  return (
    <div style={PALETA_BID} className="min-h-screen bg-[var(--im-bg)] text-[var(--im-txt)] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[var(--im-borda)]">
        <div className="max-w-6xl mx-auto px-4 h-16 md:h-20 flex items-center justify-between gap-4">
          <Logo />
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-[var(--im-ink)]" aria-label="Principal">
            <Link href="/vitrine" className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">Imóveis</Link>
            <Link href="/corretores" className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">Corretores</Link>
            <Link href="/#como-funciona" className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">Como funciona</Link>
            <Link href="/#pedido" className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">Pedir ou anunciar</Link>
          </nav>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[var(--im-borda)] text-sm font-semibold text-[var(--im-ink)] hover:bg-[var(--im-bg-2)]"
          >
            <UserRound className="w-4 h-4" aria-hidden /> Sou corretor
          </Link>
        </div>
        <nav className="md:hidden flex gap-2 overflow-x-auto px-4 pb-3 text-sm font-medium text-[var(--im-ink)]" aria-label="Principal (celular)">
          <Link href="/vitrine" className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">Imóveis</Link>
          <Link href="/corretores" className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">Corretores</Link>
          <Link href="/#como-funciona" className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">Como funciona</Link>
          <Link href="/#pedido" className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">Pedir ou anunciar</Link>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-[var(--im-ink)] text-white/80">
        <div className="max-w-6xl mx-auto px-4 py-12 grid gap-8 md:grid-cols-3 text-sm">
          <div>
            <p className="text-white text-lg font-semibold">BID — Balcão Imobiliário Digital</p>
            <p className="mt-2 leading-relaxed">
              Uma plataforma onde corretores credenciados reúnem imóveis e pedidos de clientes para fechar negócios em parceria.
            </p>
          </div>
          <ul className="space-y-2">
            <li><Link className="hover:text-white" href="/vitrine">Imóveis da plataforma</Link></li>
            <li><Link className="hover:text-white" href="/corretores">Corretores credenciados</Link></li>
            <li><Link className="hover:text-white" href="/#pedido">Pedir um imóvel ou anunciar o seu</Link></li>
          </ul>
          <ul className="space-y-2">
            <li><Link className="hover:text-white" href="/cadastro">Quero me credenciar (corretor)</Link></li>
            <li><Link className="hover:text-white" href="/login">Área do corretor</Link></li>
            <li><Link className="hover:text-white" href="/termos">Termos de uso</Link></li>
            <li><Link className="hover:text-white" href="/privacidade">Privacidade</Link></li>
          </ul>
        </div>
        <div className="border-t border-white/10">
          <p className="max-w-6xl mx-auto px-4 py-5 text-xs text-white/60">© {new Date().getFullYear()} BID — Balcão Imobiliário Digital</p>
        </div>
      </footer>
    </div>
  )
}
