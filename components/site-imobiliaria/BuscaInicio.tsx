'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MapPin, Home, BedDouble, Wallet, Search } from 'lucide-react'
import type { Negocio } from '@/lib/site/vitrine'
import { baseSite } from '@/lib/site/dominios'

export interface OpcoesBusca {
  cidades: string[]
  bairrosPorCidade: Record<string, string[]>
  tipos: string[]
}

const FAIXAS: Record<Negocio, { valor: number; rotulo: string }[]> = {
  comprar: [
    { valor: 200000, rotulo: 'Até R$ 200 mil' },
    { valor: 350000, rotulo: 'Até R$ 350 mil' },
    { valor: 500000, rotulo: 'Até R$ 500 mil' },
    { valor: 800000, rotulo: 'Até R$ 800 mil' },
    { valor: 1200000, rotulo: 'Até R$ 1,2 milhão' },
  ],
  alugar: [
    { valor: 1000, rotulo: 'Até R$ 1.000' },
    { valor: 1500, rotulo: 'Até R$ 1.500' },
    { valor: 2500, rotulo: 'Até R$ 2.500' },
    { valor: 4000, rotulo: 'Até R$ 4.000' },
  ],
}

export function BuscaInicio({ slug, opcoes, cidadePadrao }: { slug: string; opcoes: OpcoesBusca; cidadePadrao?: string }) {
  const router = useRouter()
  const [negocio, setNegocio] = useState<Negocio>('comprar')
  const [cidade, setCidade] = useState(cidadePadrao && opcoes.cidades.includes(cidadePadrao) ? cidadePadrao : '')
  const [bairro, setBairro] = useState('')
  const [tipo, setTipo] = useState('')
  const [quartos, setQuartos] = useState('')
  const [preco, setPreco] = useState('')

  const bairros = useMemo(
    () => (cidade ? opcoes.bairrosPorCidade[cidade] || [] : Object.values(opcoes.bairrosPorCidade).flat()),
    [cidade, opcoes.bairrosPorCidade],
  )

  const buscar = (e: React.FormEvent) => {
    e.preventDefault()
    const q = new URLSearchParams({ negocio })
    if (cidade) q.set('cidade', cidade)
    if (bairro) q.set('bairro', bairro)
    if (tipo) q.set('tipo', tipo)
    if (quartos) q.set('quartos', quartos)
    if (preco) q.set('preco', preco)
    router.push(`${baseSite(slug)}/imoveis?${q.toString()}`)
  }

  return (
    <form onSubmit={buscar} className="bg-white rounded-3xl shadow-xl p-5 sm:p-7 w-full max-w-md">
      <h1 className="text-[28px] sm:text-[34px] leading-[1.1] font-bold text-[var(--im-ink)] tracking-tight">
        {negocio === 'comprar' ? 'Encontre o imóvel para chamar de seu' : 'Alugue um lar do seu jeito'}
      </h1>

      <div role="tablist" className="mt-5 flex gap-6 border-b border-[var(--im-borda)]">
        {(['comprar', 'alugar'] as Negocio[]).map((n) => (
          <button
            key={n}
            type="button"
            role="tab"
            aria-selected={negocio === n}
            onClick={() => {
              setNegocio(n)
              setPreco('')
            }}
            className={`pb-2.5 -mb-px text-[15px] font-semibold border-b-2 transition-colors ${
              negocio === n ? 'border-[var(--im-pri)] text-[var(--im-pri)]' : 'border-transparent text-[var(--im-muted)] hover:text-[var(--im-ink)]'
            }`}
          >
            {n === 'comprar' ? 'Comprar' : 'Alugar'}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--im-borda)] divide-y divide-[var(--im-borda)]">
        <Campo icone={<MapPin className="w-4 h-4" />} rotulo="Cidade">
          <select
            value={cidade}
            onChange={(e) => {
              setCidade(e.target.value)
              setBairro('')
            }}
            className="w-full bg-transparent text-[15px] text-[var(--im-ink)] outline-none"
          >
            <option value="">Todas as cidades</option>
            {opcoes.cidades.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Campo>
        <Campo icone={<Home className="w-4 h-4" />} rotulo="Bairro">
          <select value={bairro} onChange={(e) => setBairro(e.target.value)} className="w-full bg-transparent text-[15px] text-[var(--im-ink)] outline-none">
            <option value="">Todos os bairros</option>
            {[...new Set(bairros)].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </Campo>
        <div className="grid grid-cols-2 divide-x divide-[var(--im-borda)]">
          <Campo icone={<Wallet className="w-4 h-4" />} rotulo={negocio === 'comprar' ? 'Valor' : 'Aluguel'}>
            <select value={preco} onChange={(e) => setPreco(e.target.value)} className="w-full bg-transparent text-[15px] text-[var(--im-ink)] outline-none">
              <option value="">Qualquer</option>
              {FAIXAS[negocio].map((f) => (
                <option key={f.valor} value={f.valor}>{f.rotulo}</option>
              ))}
            </select>
          </Campo>
          <Campo icone={<BedDouble className="w-4 h-4" />} rotulo="Quartos">
            <select value={quartos} onChange={(e) => setQuartos(e.target.value)} className="w-full bg-transparent text-[15px] text-[var(--im-ink)] outline-none">
              <option value="">Qualquer</option>
              {[1, 2, 3, 4].map((q) => (
                <option key={q} value={q}>{q}+ quartos</option>
              ))}
            </select>
          </Campo>
        </div>
        <Campo icone={<Home className="w-4 h-4" />} rotulo="Tipo de imóvel">
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full bg-transparent text-[15px] text-[var(--im-ink)] outline-none">
            <option value="">Todos os tipos</option>
            {opcoes.tipos.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Campo>
      </div>

      <button
        type="submit"
        className="mt-5 w-full h-12 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors"
      >
        <Search className="w-4 h-4" aria-hidden /> Buscar imóveis
      </button>
    </form>
  )
}

function Campo({ icone, rotulo, children }: { icone: React.ReactNode; rotulo: string; children: React.ReactNode }) {
  return (
    <label className="flex gap-3 items-start px-4 py-2.5 cursor-pointer">
      <span className="mt-0.5 text-[var(--im-muted)]">{icone}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold text-[var(--im-ink)]">{rotulo}</span>
        {children}
      </span>
    </label>
  )
}
