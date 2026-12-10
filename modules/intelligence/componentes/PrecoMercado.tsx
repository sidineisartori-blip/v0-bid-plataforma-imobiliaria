'use client'

import { useState } from 'react'
import {
  MINIMO_AMOSTRA, ROTULO_NIVEL, TEXTO_POSICAO, posicaoDoValor, type Comparaveis, type Demanda,
} from '@/modules/intelligence/regras/mercado'

/**
 * "Preco e mercado" (Fase 5, Etapa 5): faixa de valor dos imoveis parecidos e quantos pedidos ativos
 * procuram esse tipo na cidade. Sem IA e sem gasto. So agregados, so com 5+ (D6).
 * Referencia da base do BID, nao e avaliacao.
 */
export interface DadosMercado {
  cidade: string
  tipoImovel: string
  tipoNegocio: string
  bairro?: string | null
  quartos?: number | null
  valor?: number | null
  imovelId?: string | null
}

const reais = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)
const COR_POSICAO = { abaixo: 'text-[var(--bid-primary)]', na_faixa: 'text-[var(--bid-success)]', acima: 'text-[var(--bid-danger)]' } as const

export default function PrecoMercado({ dados }: { dados: DadosMercado }) {
  const [estado, setEstado] = useState<'parado' | 'carregando' | 'pronto' | 'erro'>('parado')
  const [res, setRes] = useState<{ comparaveis: Comparaveis; demanda: Demanda } | null>(null)
  const [erro, setErro] = useState('')
  const faltando = !dados.cidade?.trim() || !dados.tipoImovel?.trim() || !dados.tipoNegocio?.trim()

  async function consultar() {
    setEstado('carregando'); setErro('')
    try {
      const r = await fetch('/api/mercado', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cidade: dados.cidade, tipoImovel: dados.tipoImovel, tipoNegocio: dados.tipoNegocio,
          bairro: dados.bairro || null, quartos: dados.quartos ? dados.quartos : null,
          valor: dados.valor && dados.valor > 0 ? dados.valor : null, excluir: dados.imovelId || null,
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível consultar agora.'); setEstado('erro'); return }
      setRes(j); setEstado('pronto')
    } catch {
      setErro('Sem conexão. Tente de novo.'); setEstado('erro')
    }
  }

  if (estado === 'parado') {
    return (
      <button type="button" onClick={consultar} disabled={faltando}
        title={faltando ? 'Preencha cidade, tipo e negócio' : undefined}
        className="text-[12px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline disabled:opacity-50">
        Ver preço e mercado
      </button>
    )
  }

  const c = res?.comparaveis
  const d = res?.demanda
  const pos = c ? posicaoDoValor(dados.valor, c) : null
  const negocio = /loc|alug/i.test(dados.tipoNegocio) ? 'para alugar' : 'à venda'

  return (
    <div className="rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] p-3 text-[13px]" aria-live="polite">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-semibold">Preço e mercado</p>
        <button type="button" onClick={consultar} disabled={estado === 'carregando' || faltando}
          className="text-[12px] font-medium text-[var(--bid-primary)] hover:underline disabled:opacity-50">
          {estado === 'carregando' ? 'Consultando…' : 'Atualizar'}
        </button>
      </div>

      {estado === 'erro' && <p className="text-[var(--bid-danger)]">{erro}</p>}

      {c && (
        c.mediana !== null && c.q1 !== null && c.q3 !== null ? (
          <div className="mb-2">
            <p>
              {c.quantidade} imóveis parecidos {negocio} {ROTULO_NIVEL[c.nivel]}.
              Metade deles pede entre <b>{reais(c.q1)}</b> e <b>{reais(c.q3)}</b> (valor do meio: {reais(c.mediana)}).
            </p>
            {c.m2Mediana !== null && <p className="text-[var(--bid-muted)]">Valor do meio por m²: {reais(c.m2Mediana)}.</p>}
            {pos && <p className={`mt-1 font-medium ${COR_POSICAO[pos]}`}>{TEXTO_POSICAO[pos]}</p>}
          </div>
        ) : (
          <p className="mb-2 text-[var(--bid-muted)]">
            {c.quantidade === 0 ? 'Nenhum imóvel parecido na base ainda' : `Só ${c.quantidade} ${c.quantidade === 1 ? 'imóvel parecido' : 'imóveis parecidos'} na base`}:
            {' '}é preciso pelo menos {MINIMO_AMOSTRA} para mostrar uma faixa de valor.
          </p>
        )
      )}

      {d && (
        <p className="mb-2">
          {d.pedidos === 0 ? 'Nenhum pedido ativo procura esse tipo de imóvel na cidade agora.' : (
            <>
              <b>{d.pedidos}</b> {d.pedidos === 1 ? 'pedido ativo procura' : 'pedidos ativos procuram'} esse tipo de imóvel na cidade.
              {d.valorMaxQ1 !== null && d.valorMaxQ3 !== null && (
                <> A maioria aceita pagar até entre {reais(d.valorMaxQ1)} e {reais(d.valorMaxQ3)}.</>
              )}
              {d.cabemNoValor !== null && <> {d.cabemNoValor} aceitam o valor pedido.</>}
            </>
          )}
        </p>
      )}

      {res && (
        <p className="text-[11px] text-[var(--bid-muted)]">
          Referência da base do BID (imóveis anunciados por todas as imobiliárias), não é avaliação. Mostra só totais, nunca um imóvel ou cliente.
        </p>
      )}
    </div>
  )
}
