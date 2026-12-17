'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { X } from 'lucide-react'
import type { OpcoesBusca } from './BuscaInicio'
import { baseSite } from '@/lib/site/dominios'

const PRECOS = {
  comprar: [200000, 350000, 500000, 800000, 1200000],
  alugar: [1000, 1500, 2500, 4000],
}

function rotuloPreco(v: number) {
  if (v >= 1000000) return `Até R$ ${(v / 1000000).toLocaleString('pt-BR')} mi`
  if (v >= 10000) return `Até R$ ${v / 1000} mil`
  return `Até R$ ${v.toLocaleString('pt-BR')}`
}

export function BarraFiltros({ slug, opcoes }: { slug: string; opcoes: OpcoesBusca }) {
  const router = useRouter()
  const sp = useSearchParams()
  const negocio = sp.get('negocio') === 'alugar' ? 'alugar' : 'comprar'
  const cidade = sp.get('cidade') || ''

  const mudar = (chave: string, valor: string) => {
    const q = new URLSearchParams(sp.toString())
    if (valor) q.set(chave, valor)
    else q.delete(chave)
    if (chave === 'negocio') q.delete('preco')
    if (chave === 'cidade') q.delete('bairro')
    router.replace(`${baseSite(slug)}/imoveis?${q.toString()}`, { scroll: false })
  }

  const bairros = cidade ? opcoes.bairrosPorCidade[cidade] || [] : [...new Set(Object.values(opcoes.bairrosPorCidade).flat())].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const temFiltro = ['cidade', 'bairro', 'tipo', 'quartos', 'preco'].some((k) => sp.get(k))

  return (
    <div className="md:sticky md:top-20 z-30 bg-white border-b border-[var(--im-borda)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex gap-2 overflow-x-auto sem-barra items-center">
        <div className="flex shrink-0 rounded-full bg-[var(--im-bg-2)] p-1">
          {(['comprar', 'alugar'] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => mudar('negocio', n)}
              className={`px-4 h-8 rounded-full text-sm font-semibold ${
                negocio === n ? 'bg-white shadow-sm text-[var(--im-pri)]' : 'text-[var(--im-muted)]'
              }`}
            >
              {n === 'comprar' ? 'Comprar' : 'Alugar'}
            </button>
          ))}
        </div>
        <Chip valor={cidade} onChange={(v) => mudar('cidade', v)} vazio="Cidade" opcoes={opcoes.cidades.map((c) => [c, c])} />
        <Chip valor={sp.get('bairro') || ''} onChange={(v) => mudar('bairro', v)} vazio="Bairro" opcoes={bairros.map((b) => [b, b])} />
        <Chip valor={sp.get('tipo') || ''} onChange={(v) => mudar('tipo', v)} vazio="Tipo de imóvel" opcoes={opcoes.tipos.map((t) => [t, t])} />
        <Chip
          valor={sp.get('preco') || ''}
          onChange={(v) => mudar('preco', v)}
          vazio={negocio === 'comprar' ? 'Valor do imóvel' : 'Valor do aluguel'}
          opcoes={PRECOS[negocio].map((p) => [String(p), rotuloPreco(p)])}
        />
        <Chip valor={sp.get('quartos') || ''} onChange={(v) => mudar('quartos', v)} vazio="Quartos" opcoes={[1, 2, 3, 4].map((q) => [String(q), `${q}+ quartos`])} />
        <Chip
          valor={sp.get('ordem') || ''}
          onChange={(v) => mudar('ordem', v)}
          vazio="Mais recentes"
          opcoes={[
            ['menor-preco', 'Menor preço'],
            ['maior-preco', 'Maior preço'],
          ]}
        />
        {temFiltro && (
          <button
            type="button"
            onClick={() => router.replace(`${baseSite(slug)}/imoveis?negocio=${negocio}`, { scroll: false })}
            className="shrink-0 inline-flex items-center gap-1 h-9 px-3 rounded-full text-sm font-medium text-[var(--im-muted)] hover:text-[var(--im-ink)]"
          >
            <X className="w-4 h-4" aria-hidden /> Limpar
          </button>
        )}
      </div>
    </div>
  )
}

function Chip({ valor, onChange, vazio, opcoes }: { valor: string; onChange: (v: string) => void; vazio: string; opcoes: [string, string][] }) {
  const ativo = Boolean(valor)
  return (
    <select
      aria-label={vazio}
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      className={`shrink-0 h-9 pl-4 pr-8 rounded-full text-sm font-medium border appearance-none bg-no-repeat bg-[length:12px] bg-[right_12px_center] cursor-pointer ${
        ativo
          ? 'border-[var(--im-pri)] bg-[var(--im-pri-claro)] text-[var(--im-pri)]'
          : 'border-[var(--im-borda)] bg-white text-[var(--im-ink)] hover:border-[var(--im-muted)]'
      }`}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236B7685' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
      }}
    >
      <option value="">{vazio}</option>
      {opcoes.map(([v, r]) => (
        <option key={v} value={v}>{r}</option>
      ))}
    </select>
  )
}
