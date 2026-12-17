'use client'

import { useState, useCallback } from 'react'
import TextosAnuncio from '@/modules/intelligence/componentes/TextosAnuncio'
import ArteImovel from '@/modules/site/componentes/ArteImovel'

interface Imovel {
  id: string
  titulo: string
  bairro: string | null
  cidade: string
  valor: number
  quartos: number | null
  banheiros: number | null
  vagas: number | null
  tipo_imovel: string
  tipo_negocio: string
  aceita_animal: boolean | null
  area_total: number | null
  lancamento: boolean | null
  descricao: string | null
}

export interface Canal {
  key: string
  nome: string
  cat: string
  plano: string
  ativo: boolean
  leads: number
  rastreavel: boolean
}

function Toggle({ ativo, onChange, loading }: { ativo: boolean; onChange: () => void; loading: boolean }) {
  return (
    <button
      onClick={onChange}
      disabled={loading}
      role="switch"
      aria-checked={ativo}
      // Area de toque de 40 px em volta da chave de 34x18 (N-22); o visual nao muda
      className="relative before:absolute before:-inset-x-[3px] before:-inset-y-[11px] before:content-['']"
      style={{
        width: 34, height: 18, borderRadius: 9,
        backgroundColor: ativo ? 'rgba(29,78,216,0.28)' : 'var(--color-dark-4)',
        position: 'relative', flexShrink: 0,
        border: ativo ? '1px solid rgba(29,78,216,0.5)' : '1px solid rgba(15,23,42,0.08)',
        transition: 'background-color 0.2s',
        cursor: loading ? 'default' : 'pointer',
        opacity: loading ? 0.5 : 1,
      }}
    >
      <span
        style={{
          position: 'absolute', top: 2, left: ativo ? 17 : 2,
          width: 13, height: 13, borderRadius: '50%',
          backgroundColor: ativo ? 'var(--color-gold)' : 'var(--color-muted)',
          transition: 'left 0.2s',
        }}
      />
    </button>
  )
}

const CAT_ORDEM = ['Portal', 'Rede Social', 'Mensageria', 'Site Próprio', 'API']

interface Props {
  imoveis: Imovel[]
  canaisIniciais: Canal[]
}

export default function HubClient({ imoveis, canaisIniciais }: Props) {
  const [canais, setCanais] = useState<Canal[]>(canaisIniciais)
  const [toggling, setToggling] = useState<string | null>(null)
  const [imovelSelecionado, setImovelSelecionado] = useState<string>('')

  const toggleCanal = useCallback(async (key: string) => {
    const canal = canais.find((c) => c.key === key)
    if (!canal || toggling) return

    const novoAtivo = !canal.ativo
    // Optimistic update
    setCanais((prev) => prev.map((c) => c.key === key ? { ...c, ativo: novoAtivo } : c))
    setToggling(key)

    try {
      await fetch(`/api/hub/canais/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ativo: novoAtivo }),
      })
    } catch {
      // Revert on error
      setCanais((prev) => prev.map((c) => c.key === key ? { ...c, ativo: !novoAtivo } : c))
    } finally {
      setToggling(null)
    }
  }, [canais, toggling])

  const imovel = imoveis.find((i) => i.id === imovelSelecionado) || null

  // "Usar no anuncio": grava a descricao so com o clique (Fase 5, Etapa 2)
  const usarNoAnuncio = async (texto: string) => {
    if (!imovel) return
    const r = await fetch(`/api/imoveis/${imovel.id}/descricao`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ descricao: texto }),
    })
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Não foi possível salvar.')
  }

  // Métricas
  const canaisAtivos = canais.filter((c) => c.ativo)
  const leadsTotal = canaisAtivos.reduce((acc, c) => acc + c.leads, 0)
  const canalTop = [...canais].filter((c) => c.leads > 0).sort((a, b) => b.leads - a.leads)[0]

  const canaisPorCat = CAT_ORDEM.map((cat) => ({
    cat,
    items: canais.filter((c) => c.cat === cat),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="bid-pagina p-8" style={{ color: 'var(--color-text)' }}>
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
          Hub de Publicação
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--color-muted)' }}>
          Gerencie a distribuição dos seus imóveis e gere os textos do anúncio com IA.
        </p>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-1 gap-4 mb-6 sm:grid-cols-3">
        {[
          { label: 'Leads via Site (30d)', valor: leadsTotal, cor: 'var(--color-gold)' },
          { label: 'Canal Mais Eficiente', valor: canalTop?.nome || '—', cor: 'var(--color-green)' },
          { label: 'Canais Ativos', valor: canaisAtivos.length, cor: 'var(--color-blue)' },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-sm border p-4"
            style={{ backgroundColor: 'var(--color-dark-2)', borderColor: 'rgba(29,78,216,0.12)' }}
          >
            <p className="text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--color-muted)' }}>
              {m.label}
            </p>
            <p className="font-serif text-xl font-bold" style={{ color: m.cor }}>
              {m.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Canais de Distribuição */}
        <div
          className="rounded-sm border p-5"
          style={{ backgroundColor: 'var(--color-dark-2)', borderColor: 'rgba(29,78,216,0.12)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--color-text)' }}>
              Canais de Distribuição
            </h2>
            <span style={{ fontSize: 11, color: '#64748B' }}>Preferências salvas automaticamente</span>
          </div>

          <div className="flex flex-col gap-5">
            {canaisPorCat.map(({ cat, items }) => (
              <div key={cat}>
                <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: 'var(--color-muted)' }}>
                  {cat}
                </p>
                <div className="flex flex-col gap-2">
                  {items.map((canal) => (
                    <div
                      key={canal.key}
                      className="flex items-center justify-between rounded-sm px-3 py-2.5"
                      style={{ backgroundColor: 'var(--color-dark-3)', border: '1px solid rgba(29,78,216,0.07)' }}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] font-medium" style={{ color: 'var(--color-text)' }}>
                          {canal.nome}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          {canal.rastreavel && canal.leads > 0 && (
                            <span className="text-[10px]" style={{ color: 'var(--color-green)' }}>
                              {canal.leads} leads (30d)
                            </span>
                          )}
                          {canal.rastreavel && canal.leads === 0 && (
                            <span className="text-[10px]" style={{ color: 'var(--color-muted)' }}>
                              0 leads (30d)
                            </span>
                          )}
                          {!canal.rastreavel && canal.ativo && (
                            <span className="text-[10px]" style={{ color: '#64748B' }}>
                              rastreio manual
                            </span>
                          )}
                        </div>
                      </div>
                      <Toggle
                        ativo={canal.ativo}
                        onChange={() => toggleCanal(canal.key)}
                        loading={toggling === canal.key}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Nota informativa */}
          <div style={{
            marginTop: 16, padding: '10px 12px', borderRadius: 8,
            background: 'rgba(3,105,161,0.05)', border: '1px solid rgba(3,105,161,0.12)',
          }}>
            <p style={{ fontSize: 11, color: '#0369A1', lineHeight: 1.6 }}>
              Leads do <strong>Site do Corretor</strong> são contados automaticamente.
              Portais externos (ZAP, OLX, etc.) requerem cadastro manual nos respectivos sites.
            </p>
          </div>
        </div>

        {/* Gerador de Copy com IA */}
        <div
          className="rounded-sm border p-5 flex flex-col"
          style={{ backgroundColor: 'var(--color-dark-2)', borderColor: 'rgba(29,78,216,0.12)' }}
        >
          <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--color-text)' }}>
            Textos do anúncio com IA
          </h2>
          <p className="text-[12px] mt-1 mb-4 leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            Escolha o imóvel, o tom e o tamanho: a IA escreve os textos do Portal, do Instagram e do WhatsApp.
          </p>

          <div className="mb-4">
            <label className="text-[11px] uppercase tracking-wider block mb-1.5" style={{ color: 'var(--color-muted)' }}>
              Selecionar Imóvel
            </label>
            <select
              value={imovelSelecionado}
              onChange={(e) => setImovelSelecionado(e.target.value)}
              className="w-full rounded-sm px-3 py-2 text-[13px] outline-none"
              style={{
                backgroundColor: 'var(--color-dark-3)',
                border: '1px solid rgba(29,78,216,0.2)',
                color: imovelSelecionado ? 'var(--color-text)' : 'var(--color-muted)',
              }}
            >
              <option value="">Escolha um imóvel ativo...</option>
              {imoveis.map((im) => (
                <option key={im.id} value={im.id}>
                  {im.titulo} — {im.bairro ? im.bairro + ', ' : ''}{im.cidade}
                </option>
              ))}
            </select>
          </div>

          {imovel ? (
            <TextosAnuncio
              key={imovel.id}
              imovelId={imovel.id}
              onUsar={usarNoAnuncio}
              avisoUsar="Descrição do imóvel atualizada com o texto do portal."
            />
          ) : (
            <div
              className="flex-1 flex items-center justify-center rounded-sm border"
              style={{ minHeight: 200, borderColor: 'rgba(29,78,216,0.1)', backgroundColor: 'var(--color-dark-3)' }}
            >
              <p className="text-[13px]" style={{ color: 'var(--color-muted)' }}>
                Selecione um imóvel para gerar os textos.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Arte do post: pronta a partir do cadastro do imóvel escolhido acima */}
      <div
        className="mt-5 rounded-sm border p-5"
        style={{ backgroundColor: 'var(--color-dark-2)', borderColor: 'rgba(29,78,216,0.12)' }}
      >
        <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--color-text)' }}>
          Arte do post
        </h2>
        <p className="text-[12px] mt-1 mb-4 leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          Feed e story prontos com as fotos e os dados do imóvel, sua marca, WhatsApp e Creci. É só baixar e postar.
        </p>
        {imovel ? (
          <ArteImovel key={imovel.id} imovelId={imovel.id} />
        ) : (
          <p className="text-[13px]" style={{ color: 'var(--color-muted)' }}>
            Selecione um imóvel acima para ver a arte.
          </p>
        )}
      </div>
    </div>
  )
}
