'use client'
import CampoReais from '@/components/bid/CampoReais'
import { regrasDoTipo, limparPorTipo } from '@/lib/tipos-imovel'

import React, { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Solicitacao, Cidade } from '@/types/bid'
import BairroCombobox from '@/components/localidades/BairroCombobox'
import { useOpcoes } from '@/lib/opcoes-client'
import NovaCidadeForm from '@/components/localidades/NovaCidadeForm'
import AcoesImovelSugerido from './AcoesImovelSugerido'

interface ModalSolicitacaoProps {
  solicitacao?: Solicitacao | null
  corretorId: string
  cidades: Cidade[]
  onClose: (salvo?: boolean) => void
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '44px',
  backgroundColor: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: '8px',
  padding: '10px 12px',
  fontSize: '15px',
  color: '#0F172A',
  outline: 'none',
}

const labelStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: 500,
  color: '#334155',
  marginBottom: '6px',
  display: 'block',
}

type FormData = {
  cliente_nome: string
  cliente_phone: string
  cliente_email: string
  tipo_negocio: string
  tipo_imovel: string
  cidade: string
  bairro_desejado: string
  valor_min: string
  valor_max: string
  quartos: string
  banheiros: string
  vagas: string
  tem_animal: boolean
  bairros: string[]
  quer_piscina: boolean
  quer_mobiliado: boolean
  quer_quintal: boolean
  prazo_fechar: string
  observacoes: string
}

export default function ModalSolicitacao({
  solicitacao,
  corretorId,
  cidades,
  onClose,
}: ModalSolicitacaoProps) {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'dados' | 'compativeis'>('dados')
  const [compativeis, setCompativeis] = useState<Record<string, unknown>[]>([])
  const [compativeisLoading, setCompativeisLoading] = useState(false)
  const [compativeisErro, setCompativeisErro] = useState('')
  // Fase 2 (D3): recusados pelo cliente ficam escondidos so nesta lista; o score nao muda
  const [mostrarRecusados, setMostrarRecusados] = useState(false)
  const qtdRecusados = compativeis.filter((c) => c.recusado).length
  const visiveis = mostrarRecusados ? compativeis : compativeis.filter((c) => !c.recusado)
  const atualizarCompativel = (id: string, mudanca: Record<string, unknown>) =>
    setCompativeis((lista) => lista.map((c) => (c.id === id ? { ...c, ...mudanca } : c)))
  const [matchLoading, setMatchLoading] = useState<string | null>(null)
  const [matchFeito, setMatchFeito] = useState<Set<string>>(new Set())
  const [matchErro, setMatchErro] = useState('')
  const [cidadesList, setCidadesList] = useState<Cidade[]>(cidades)
  const [showNovaCidade, setShowNovaCidade] = useState(false)

  const { opcoes: tiposNegocioBusca } = useOpcoes('tipo_negocio_busca', ['Comprar', 'Alugar'])
  const { opcoes: tiposImovel } = useOpcoes('tipo_imovel', [
    'Apartamento', 'Casa', 'Casa em Condomínio', 'Terreno', 'Sala Comercial',
    'Loja', 'Galpão', 'Chácara / Sítio', 'Flat', 'Studio',
  ])

  const [form, setForm] = useState<FormData>({
    cliente_nome: solicitacao?.cliente_nome || '',
    cliente_phone: solicitacao?.cliente_phone || '',
    cliente_email: solicitacao?.cliente_email || '',
    tipo_negocio: solicitacao?.tipo_negocio || 'Comprar',
    tipo_imovel: solicitacao?.tipo_imovel || 'Apartamento',
    cidade: solicitacao?.cidade || '',
    bairro_desejado: solicitacao?.bairro_desejado || '',
    valor_min: solicitacao?.valor_min?.toString() || '',
    valor_max: solicitacao?.valor_max?.toString() || '',
    quartos: solicitacao?.quartos?.toString() || '',
    banheiros: solicitacao?.banheiros?.toString() || '',
    vagas: solicitacao?.vagas?.toString() || '0',
    tem_animal: solicitacao?.tem_animal || false,
    bairros: solicitacao?.bairros_desejados?.length
      ? solicitacao.bairros_desejados
      : (solicitacao?.bairro_desejado || '').split(/[,;]/).map((b) => b.trim()).filter(Boolean),
    quer_piscina: solicitacao?.quer_piscina || false,
    quer_mobiliado: solicitacao?.quer_mobiliado || false,
    quer_quintal: solicitacao?.quer_quintal || false,
    prazo_fechar: solicitacao?.prazo_fechar || 'Sem prazo',
    observacoes: solicitacao?.observacoes || '',
  })

  const set = (field: keyof FormData, value: unknown) =>
    setForm((prev) => {
      const novo = { ...prev, [field]: value }
      // Trocou o tipo: limpa exigencias que nao existem nele (ex.: quartos de terreno)
      return field === 'tipo_imovel'
        ? limparPorTipo(String(value), novo, { quartos: 'quartos', banheiros: 'banheiros', vagas: 'vagas', piscina: 'quer_piscina', quintal: 'quer_quintal', mobiliado: 'quer_mobiliado', animal: 'tem_animal' }, { numero: '', booleano: false })
        : novo
    })
  const regras = regrasDoTipo(form.tipo_imovel)

  // city_id da cidade selecionada (igualdade exata pelo nome canônico)
  const cityId = cidadesList.find((c) => c.name === form.cidade)?.id ?? null

  // Após criar/reaproveitar cidade: re-busca a lista, seleciona a nova e fecha o mini-form
  async function handleCidadeCriada(cidade: Cidade) {
    try {
      const res = await fetch('/api/localidades/cidades')
      if (res.ok) {
        const json = await res.json()
        setCidadesList(json.cidades ?? cidadesList)
      }
    } catch {
      // mantém a lista atual; ainda assim seleciona a cidade retornada
    }
    setForm((prev) => ({ ...prev, cidade: cidade.name, bairro_desejado: '', bairros: [] }))
    setShowNovaCidade(false)
  }

  async function fetchCompativeis() {
    if (!solicitacao?.id) return
    setCompativeisLoading(true)
    setCompativeisErro('')
    try {
      const res = await fetch(`/api/matching/preview?solicitacaoId=${solicitacao.id}`)
      if (!res.ok) throw new Error('Erro ao buscar compatíveis')
      const json = await res.json()
      setCompativeis(json.compativeis || [])
      const jaFeitos = new Set<string>(
        (json.compativeis || []).filter((c: Record<string, unknown>) => c.jaTemMatch).map((c: Record<string, unknown>) => c.id as string)
      )
      setMatchFeito(jaFeitos)
    } catch {
      setCompativeisErro('Não foi possível carregar os imóveis compatíveis. Tente novamente.')
    }
    setCompativeisLoading(false)
  }

  async function proporParceria(imovelId: string) {
    setMatchLoading(imovelId)
    setMatchErro('')
    try {
      const res = await fetch('/api/matching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imovelId, solicitacaoId: solicitacao?.id }),
      })
      if (res.ok) {
        setMatchFeito((prev) => new Set(prev).add(imovelId))
      } else {
        const data = await res.json()
        setMatchErro(data.error || 'Erro ao registrar interesse.')
      }
    } catch {
      setMatchErro('Falha na conexão. Verifique sua internet.')
    }
    setMatchLoading(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const payload: Record<string, unknown> = {
      corretor_id: corretorId,
      cliente_nome: form.cliente_nome,
      cliente_phone: form.cliente_phone,
      cliente_email: form.cliente_email || null,
      tipo_negocio: form.tipo_negocio,
      tipo_imovel: form.tipo_imovel,
      cidade: form.cidade,
      // Varios bairros (PRD 4.1); o texto antigo guarda a lista para exibicao
      bairros_desejados: form.bairros.length ? form.bairros : null,
      bairro_desejado: form.bairros.length ? form.bairros.join(', ') : null,
      quer_piscina: regras.piscina && form.quer_piscina,
      quer_mobiliado: regras.mobiliado && form.quer_mobiliado,
      quer_quintal: regras.quintal && form.quer_quintal,
      valor_min: form.valor_min ? parseFloat(form.valor_min) : null,
      valor_max: form.valor_max ? parseFloat(form.valor_max) : null,
      // Exigencias que nao existem no tipo (ex.: quartos em terreno) nao vao para o match
      quartos: regras.quartos && form.quartos ? parseInt(form.quartos) : null,
      banheiros: regras.banheiros && form.banheiros ? parseInt(form.banheiros) : null,
      vagas: regras.vagas ? parseInt(form.vagas || '0') : 0,
      tem_animal: regras.animal && form.tem_animal,
      prazo_fechar: form.prazo_fechar,
      observacoes: form.observacoes || null,
      status: 'ativa',
    }

    if (solicitacao?.id) payload.id = solicitacao.id

    const { error: err } = await supabase.from('solicitacoes').upsert(payload)
    if (err) {
      setError(err.message)
      setLoading(false)
      return
    }

    router.refresh()
    onClose(true)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15,23,42,0.55)',
        backdropFilter: 'blur(2px)',
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          boxShadow: '0 24px 48px rgba(15,23,42,.18)',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '92vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            backgroundColor: '#FFFFFF',
            zIndex: 1,
          }}
        >
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 700, color: '#0F172A' }}>
            {solicitacao ? 'Editar solicitação' : 'Nova solicitação'}
          </h2>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Fechar"
            style={{ width: 40, height: 40, borderRadius: 8, background: '#F1F5F9', border: 'none', color: '#334155', cursor: 'pointer', fontSize: '24px', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            &times;
          </button>
        </div>

        {/* Tabs — só exibe quando editando solicitação existente */}
        {solicitacao?.id && (
          <div style={{ display: 'flex', borderBottom: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', position: 'sticky', top: '73px', zIndex: 1 }}>
            {(['dados', 'compativeis'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab)
                  if (tab === 'compativeis' && compativeis.length === 0) fetchCompativeis()
                }}
                style={{
                  padding: '12px 20px',
                  fontSize: '14px',
                  fontWeight: 600,
                  border: 'none',
                  borderBottom: activeTab === tab ? '2px solid #1D4ED8' : '2px solid transparent',
                  backgroundColor: 'transparent',
                  color: activeTab === tab ? '#1D4ED8' : '#64748B',
                  cursor: 'pointer',
                }}
              >
                {tab === 'dados' ? 'Dados' : 'Compatíveis'}
              </button>
            ))}
          </div>
        )}

        {/* Aba Compatíveis */}
        {solicitacao?.id && activeTab === 'compativeis' && (
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {compativeisLoading && (
              <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Calculando compatibilidades...</p>
            )}
            {compativeisErro && (
              <div style={{ backgroundColor: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.25)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p style={{ fontSize: '13px', color: '#DC2626', margin: 0 }}>{compativeisErro}</p>
                <button type="button" onClick={fetchCompativeis} style={{ fontSize: 12, color: '#DC2626', background: 'none', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer' }}>Tentar novamente</button>
              </div>
            )}
            {matchErro && (
              <p style={{ fontSize: '12px', color: '#DC2626', margin: 0 }}>{matchErro}</p>
            )}
            {!compativeisLoading && !compativeisErro && compativeis.length === 0 && (
              <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Nenhum imóvel compatível encontrado (score ≥ 70).</p>
            )}
            {qtdRecusados > 0 && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#475569' }}>
                <input type="checkbox" checked={mostrarRecusados} onChange={(e) => setMostrarRecusados(e.target.checked)} />
                Mostrar recusados pelo cliente ({qtdRecusados})
              </label>
            )}
            {visiveis.map((im) => {
              const id = im.id as string
              const jaFeito = matchFeito.has(id)
              return (
                <div key={id} style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>{im.titulo as string}</span>
                      <span style={{ fontSize: '11px', backgroundColor: 'rgba(29,78,216,0.15)', color: '#1D4ED8', padding: '2px 6px', borderRadius: '8px' }}>Score {im.score as number}%</span>
                      {!!(im.corretor as Record<string, unknown>)?.nome && (
                        <span style={{ fontSize: '11px', color: '#64748B' }}>via {(im.corretor as Record<string, unknown>).nome as string}</span>
                      )}
                    </div>
                    <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                      {im.tipo_imovel as string} · {im.tipo_negocio as string} · {im.cidade as string}
                      {im.valor ? ` · R$ ${(im.valor as number).toLocaleString('pt-BR')}` : ''}
                      {im.quartos ? ` · ${im.quartos as number}q` : ''}
                      {im.bairro ? ` · ${im.bairro as string}` : ''}
                    </p>
                    {solicitacao?.id && (
                      <AcoesImovelSugerido
                        solicitacaoId={solicitacao.id}
                        imovelId={id}
                        enviado={!!im.enviado}
                        recusado={!!im.recusado}
                        motivoRecusa={(im.motivoRecusa as string | null) ?? null}
                        onAlterado={(m) => atualizarCompativel(id, m)}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={jaFeito || matchLoading === id}
                    onClick={() => proporParceria(id)}
                    style={{
                      padding: '7px 14px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '8px',
                      border: jaFeito ? '1px solid #3d5a3e' : '1px solid #1D4ED8',
                      backgroundColor: jaFeito ? 'rgba(21,128,61,0.1)' : 'transparent',
                      color: jaFeito ? '#15803D' : '#1D4ED8',
                      cursor: jaFeito ? 'default' : 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {matchLoading === id ? 'Enviando...' : jaFeito ? '✓ Interesse enviado' : 'Tenho interesse'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ padding: '24px', display: activeTab === 'dados' ? 'flex' : 'none', flexDirection: 'column', gap: '16px' }}>
          {/* Cliente */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Nome do Cliente *</label>
              <input
                required
                type="text"
                style={inputStyle}
                value={form.cliente_nome}
                onChange={(e) => set('cliente_nome', e.target.value)}
                placeholder="Nome completo"
              />
            </div>
            <div>
              <label style={labelStyle}>WhatsApp *</label>
              <input
                required
                type="text"
                style={inputStyle}
                value={form.cliente_phone}
                onChange={(e) => set('cliente_phone', e.target.value)}
                placeholder="(00) 00000-0000"
              />
            </div>
          </div>

          {/* Tipo negocio + tipo imovel */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Tipo de negócio</label>
              <select style={inputStyle} value={form.tipo_negocio} onChange={(e) => set('tipo_negocio', e.target.value)}>
                {tiposNegocioBusca.map((t) => (
                  <option key={t.valor} value={t.valor}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Tipo de Imóvel</label>
              <select style={inputStyle} value={form.tipo_imovel} onChange={(e) => set('tipo_imovel', e.target.value)}>
                {tiposImovel.map((t) => (
                  <option key={t.valor} value={t.valor}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Cidade + Bairro */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>Cidade *</label>
                <button
                  type="button"
                  onClick={() => setShowNovaCidade((v) => !v)}
                  style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: '11px', cursor: 'pointer', padding: 0 }}
                >
                  + Nova cidade
                </button>
              </div>
              <select
                required
                style={inputStyle}
                value={form.cidade}
                onChange={(e) => setForm((prev) => ({ ...prev, cidade: e.target.value, bairro_desejado: '', bairros: [] }))}
              >
                <option value="">Selecione...</option>
                {cidadesList.map((c) => (
                  <option key={c.id} value={c.name}>{c.name} — {c.state}</option>
                ))}
              </select>
              {showNovaCidade && (
                <NovaCidadeForm
                  inputStyle={inputStyle}
                  onCreated={handleCidadeCriada}
                  onError={setError}
                  onCancel={() => setShowNovaCidade(false)}
                />
              )}
            </div>
            <div>
              <label style={labelStyle}>
                Bairros desejados{' '}
                <span style={{ color: '#15803D', fontSize: '11px' }}>vazio = todos</span>
              </label>
              {form.bairros.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  {form.bairros.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => set('bairros', form.bairros.filter((x) => x !== b))}
                      style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'rgba(29,78,216,0.12)', color: '#1D4ED8', cursor: 'pointer' }}
                      aria-label={`Remover bairro ${b}`}
                    >
                      {b} ×
                    </button>
                  ))}
                </div>
              )}
              <BairroCombobox
                cityId={cityId}
                value={form.bairro_desejado}
                onChange={(name) => {
                  if (name && !form.bairros.includes(name)) set('bairros', [...form.bairros, name])
                  set('bairro_desejado', '')
                }}
                onError={setError}
                disabledWhenNoCity
                placeholder={form.bairros.length ? 'Adicionar outro bairro' : 'Todos os bairros'}
                inputStyle={inputStyle}
              />
            </div>
          </div>

          {regras.aviso && (
            <p style={{ fontSize: 13, color: '#0369A1', backgroundColor: '#F0F9FF', border: '1px solid rgba(3,105,161,.2)', borderRadius: 8, padding: '8px 12px' }}>
              {regras.aviso}
            </p>
          )}
          {/* Extras usados no match (PRD 4.1): +5 cada quando atendido */}
          {(regras.piscina || regras.mobiliado || regras.quintal) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            {regras.piscina && <div>
              <label style={labelStyle}>Piscina</label>
              <select style={inputStyle} value={form.quer_piscina ? 'true' : 'false'} onChange={(e) => set('quer_piscina', e.target.value === 'true')}>
                <option value="false">Indiferente</option>
                <option value="true">Exige</option>
              </select>
            </div>}
            {regras.mobiliado && <div>
              <label style={labelStyle}>Mobiliado</label>
              <select style={inputStyle} value={form.quer_mobiliado ? 'true' : 'false'} onChange={(e) => set('quer_mobiliado', e.target.value === 'true')}>
                <option value="false">Indiferente</option>
                <option value="true">Exige</option>
              </select>
            </div>}
            {regras.quintal && <div>
              <label style={labelStyle}>Quintal</label>
              <select style={inputStyle} value={form.quer_quintal ? 'true' : 'false'} onChange={(e) => set('quer_quintal', e.target.value === 'true')}>
                <option value="false">Indiferente</option>
                <option value="true">Exige</option>
              </select>
            </div>}
          </div>
          )}

          {/* Faixa de valor */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Valor mínimo (R$)</label>
              <CampoReais style={inputStyle} value={form.valor_min} onChange={(v) => set('valor_min', v)} placeholder="Ex.: 200.000" />
            </div>
            <div>
              <label style={labelStyle}>Valor máximo (R$)</label>
              <CampoReais style={inputStyle} value={form.valor_max} onChange={(v) => set('valor_max', v)} placeholder="Ex.: 350.000" />
            </div>
          </div>

          {/* Quartos / Banheiros / Vagas: so os que existem no tipo */}
          {regras.comodos && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            {regras.quartos && <div>
              <label style={labelStyle}>Quartos</label>
              <select style={inputStyle} value={form.quartos} onChange={(e) => set('quartos', e.target.value)}>
                <option value="">Qualquer</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n === 6 ? '6+' : n}</option>
                ))}
              </select>
            </div>}
            {regras.banheiros && <div>
              <label style={labelStyle}>Banheiros</label>
              <select style={inputStyle} value={form.banheiros} onChange={(e) => set('banheiros', e.target.value)}>
                <option value="">Qualquer</option>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>}
            {regras.vagas && <div>
              <label style={labelStyle}>Vagas</label>
              <select style={inputStyle} value={form.vagas} onChange={(e) => set('vagas', e.target.value)}>
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>}
          </div>
          )}

          {/* Animal + Prazo */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
            {regras.animal && <div>
              <label style={labelStyle}>
                Tem Animal?
              </label>
              <select style={inputStyle} value={form.tem_animal ? 'true' : 'false'} onChange={(e) => set('tem_animal', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>}
            <div>
              <label style={labelStyle}>Prazo para fechar</label>
              <select style={inputStyle} value={form.prazo_fechar} onChange={(e) => set('prazo_fechar', e.target.value)}>
                <option value="Imediato">Imediato</option>
                <option value="30 dias">30 dias</option>
                <option value="60 dias">60 dias</option>
                <option value="90 dias">90 dias</option>
                <option value="Sem prazo">Sem prazo</option>
              </select>
            </div>
          </div>

          {/* Observacoes */}
          <div>
            <label style={labelStyle}>
              Observacoes{' '}
              <span style={{ color: '#64748B', fontSize: '11px' }}>
                — Visivel ao parceiro somente apos aceite
              </span>
            </label>
            <textarea
              style={{ ...inputStyle, minHeight: '72px', resize: 'vertical' }}
              value={form.observacoes}
              onChange={(e) => set('observacoes', e.target.value)}
              placeholder="Preferencias adicionais do cliente..."
            />
          </div>

          {error && (
            <p style={{ fontSize: '12px', color: '#DC2626' }}>{error}</p>
          )}

          {/* Botoes: rodape fixo, sempre visivel enquanto o formulario rola */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap', position: 'sticky', bottom: 0, zIndex: 1, backgroundColor: '#FFFFFF', borderTop: '1px solid #E2E8F0', margin: '8px -24px -24px', padding: '14px 24px' }}>
            <button
              type="button"
              onClick={() => onClose()}
              style={{
                padding: '12px 22px',
                minHeight: '46px',
                flex: '1 1 140px',
                maxWidth: '280px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#334155',
                fontSize: '15px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '12px 22px',
                minHeight: '46px',
                flex: '1 1 140px',
                maxWidth: '280px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: loading ? '#1E40AF' : '#1D4ED8',
                color: '#FFFFFF',
                fontSize: '15px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Salvando...' : 'Salvar solicitação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
