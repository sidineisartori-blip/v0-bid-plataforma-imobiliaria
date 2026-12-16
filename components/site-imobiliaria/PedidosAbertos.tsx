'use client'

/**
 * Banner para o proprietário: pedidos de quem está procurando imóvel agora (0049),
 * atualizado a cada minuto. Ao tocar num pedido, abre o formulário de anunciar já
 * ligado àquele pedido.
 */
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BedDouble, Home, MapPin } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { PedidoAberto } from '@/lib/site/vitrine'
import { Modal } from './Modal'
import { FormAnunciar, type PedidoOferta } from './FormAnunciar'

const ATUALIZAR_MS = 60_000

function valorCurto(v: number | null): string | null {
  if (!v || v <= 0) return null
  if (v >= 1_000_000) return `até R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (v >= 1000) return `até R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return `até R$ ${v.toLocaleString('pt-BR')}`
}

function quando(iso: string): string | null {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'ontem'
  if (dias < 30) return `há ${dias} dias`
  return null
}

function resumoPedido(p: PedidoAberto): string {
  const partes = [
    `${p.nome}, que quer ${p.tipo_negocio === 'Comprar' ? 'comprar' : 'alugar'} ${p.tipo_imovel.toLowerCase()}`,
    p.quartos ? `${p.quartos} quartos` : null,
    valorCurto(p.valor_max),
  ].filter(Boolean)
  return partes.join(', ')
}

export function PedidosAbertos({
  slug,
  corretorId,
  iniciais,
  cidades,
  cidadePadrao,
}: {
  slug: string
  corretorId: string
  iniciais: PedidoAberto[]
  cidades: string[]
  cidadePadrao: string
}) {
  const [pedidos, setPedidos] = useState(iniciais)
  const [filtro, setFiltro] = useState<'todos' | 'Comprar' | 'Alugar'>('todos')
  const [escolhido, setEscolhido] = useState<PedidoAberto | null>(null)
  const [anunciarLivre, setAnunciarLivre] = useState(false)
  const [verTodos, setVerTodos] = useState(false)
  const NO_CELULAR = 4

  useEffect(() => {
    const supabase = createClient()
    const t = setInterval(async () => {
      if (document.hidden) return
      const { data } = await supabase.rpc('site_pedidos_abertos', { p_slug: slug })
      if (data) setPedidos(data as PedidoAberto[])
    }, ATUALIZAR_MS)
    return () => clearInterval(t)
  }, [slug])

  const lista = useMemo(() => (filtro === 'todos' ? pedidos : pedidos.filter((p) => p.tipo_negocio === filtro)), [pedidos, filtro])
  const nCompra = pedidos.filter((p) => p.tipo_negocio === 'Comprar').length
  const nAluguel = pedidos.length - nCompra

  const oferta: PedidoOferta | undefined = escolhido
    ? {
        id: escolhido.id,
        resumo: resumoPedido(escolhido),
        negocio: escolhido.tipo_negocio === 'Comprar' ? 'Venda' : 'Locação',
        tipo: escolhido.tipo_imovel,
        cidade: escolhido.cidade,
      }
    : undefined

  return (
    <div className="h-full rounded-3xl border border-[var(--im-borda)] bg-white p-6 sm:p-7 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <span className="relative flex w-2 h-2">
              <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
              <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-500" />
            </span>
            Ao vivo
          </p>
          <p className="mt-2 text-[24px] sm:text-[28px] font-bold leading-tight tracking-tight text-[var(--im-ink)]">
            Tem um imóvel? Veja quem está procurando agora
          </p>
          <p className="mt-2 text-[var(--im-txt)]">
            {pedidos.length > 0
              ? `${nCompra} ${nCompra === 1 ? 'pessoa quer' : 'pessoas querem'} comprar e ${nAluguel} ${nAluguel === 1 ? 'quer' : 'querem'} alugar. Ofereça seu imóvel direto para quem procura.`
              : 'Ofereça seu imóvel e apresentamos para quem está procurando.'}
          </p>
        </div>
      </div>

      {pedidos.length > 0 && (
        <>
          <div className="mt-5 flex gap-1 rounded-full bg-[var(--im-bg-2)] p-1 self-start">
            {(
              [
                ['todos', 'Todos'],
                ['Comprar', 'Compra'],
                ['Alugar', 'Aluguel'],
              ] as const
            ).map(([v, r]) => (
              <button
                key={v}
                type="button"
                onClick={() => setFiltro(v)}
                className={`px-4 h-8 rounded-full text-sm font-semibold ${filtro === v ? 'bg-white shadow-sm text-[var(--im-pri)]' : 'text-[var(--im-muted)]'}`}
              >
                {r}
              </button>
            ))}
          </div>

          <ul className="mt-4 space-y-3 sm:overflow-y-auto sm:pr-1 sm:max-h-[360px]">
            {lista.map((p, k) => (
              <li key={p.id} className={!verTodos && k >= NO_CELULAR ? 'hidden sm:block' : undefined}>
                <button
                  type="button"
                  onClick={() => setEscolhido(p)}
                  className="group w-full text-left rounded-2xl border border-[var(--im-borda)] bg-[var(--im-bg-2)] hover:border-[var(--im-pri)] hover:bg-white p-4 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[var(--im-ink)]">{p.nome}</p>
                      <p className="text-sm text-[var(--im-muted)]">Procurando {p.tipo_imovel.toLowerCase()}</p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        p.tipo_negocio === 'Comprar' ? 'bg-[var(--im-pri-claro)] text-[var(--im-pri)]' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {p.tipo_negocio === 'Comprar' ? 'Compra' : 'Aluguel'}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-[var(--im-ink)]">
                      <MapPin className="w-3.5 h-3.5 text-[var(--im-muted)]" aria-hidden /> {p.bairro ? `${p.bairro}, ${p.cidade}` : p.cidade}
                    </span>
                    {p.quartos ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-[var(--im-ink)]">
                        <BedDouble className="w-3.5 h-3.5 text-[var(--im-muted)]" aria-hidden /> {p.quartos} quartos
                      </span>
                    ) : null}
                    {valorCurto(p.valor_max) && (
                      <span className="px-2.5 py-1 rounded-lg bg-white font-semibold text-emerald-700">{valorCurto(p.valor_max)}</span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--im-muted)]">{quando(p.criado_em) ? `Pedido ${quando(p.criado_em)}` : 'Procura ativa'}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--im-pri)] group-hover:gap-2 transition-all">
                      Ofertar meu imóvel <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {!verTodos && lista.length > NO_CELULAR && (
            <button
              type="button"
              onClick={() => setVerTodos(true)}
              className="sm:hidden mt-3 h-10 rounded-full border border-[var(--im-borda)] text-sm font-semibold text-[var(--im-pri)]"
            >
              Ver mais {lista.length - NO_CELULAR} pedidos
            </button>
          )}
        </>
      )}

      <button
        type="button"
        onClick={() => setAnunciarLivre(true)}
        className="mt-5 inline-flex items-center justify-center gap-2 h-12 rounded-full bg-[var(--im-ink)] hover:opacity-90 text-white font-semibold"
      >
        <Home className="w-4 h-4" aria-hidden /> Quero anunciar meu imóvel
      </button>

      <Modal aberto={Boolean(escolhido)} onFechar={() => setEscolhido(null)} titulo="Ofertar meu imóvel">
        {oferta && <FormAnunciar key={oferta.id} corretorId={corretorId} cidadePadrao={cidadePadrao} cidades={cidades} pedido={oferta} />}
      </Modal>
      <Modal aberto={anunciarLivre} onFechar={() => setAnunciarLivre(false)} titulo="Anunciar meu imóvel">
        <FormAnunciar corretorId={corretorId} cidadePadrao={cidadePadrao} cidades={cidades} />
      </Modal>
    </div>
  )
}
