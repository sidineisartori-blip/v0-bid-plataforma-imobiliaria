'use client'
import CampoReais from '@/components/bid/CampoReais'
import { comprimirFoto } from '@/shared/imagem/comprimir'
import { regrasDoTipo, limparPorTipo } from '@/lib/tipos-imovel'

import React, { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Imovel, Cidade } from '@/types/bid'
import BairroCombobox from '@/components/localidades/BairroCombobox'
import { useOpcoes } from '@/lib/opcoes-client'
import { mensagemLimitePlano } from '@/modules/core/planos/regras/limite-plano'
import { cliqueFora } from '@/components/ui/clique-fora'
import TextosAnuncio from '@/modules/intelligence/componentes/TextosAnuncio'
import PrecoMercado from '@/modules/intelligence/componentes/PrecoMercado'

interface ModalImovelProps {
  imovel?: Imovel | null
  corretorId: string
  corretorNome?: string
  corretorCreci?: string
  cidades: Cidade[]
  /** imovelId: o id salvo (usado para abrir a arte do post depois de um cadastro novo) */
  onClose: (salvo?: boolean, imovelId?: string) => void
}

interface ViaCepResponse {
  cep: string
  logradouro: string
  bairro: string
  localidade: string
  uf: string
  erro?: boolean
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

const sectionTitleStyle: React.CSSProperties = {
  fontFamily: 'var(--font-display)',
  fontSize: '16px',
  fontWeight: 700,
  color: '#0F172A',
  marginBottom: '14px',
  paddingBottom: '10px',
  borderBottom: '1px solid #E2E8F0',
}

type FormData = {
  tipo_negocio: string
  tipo_imovel: string
  titulo: string
  descricao: string
  cep: string
  cidade: string
  estado: string
  bairro: string
  logradouro: string
  numero: string
  complemento: string
  quartos: number
  banheiros: number
  vagas: number
  area_total: string
  valor: string
  aceita_animal: boolean
  piscina: boolean
  mobiliado: boolean
  tem_quintal: boolean
  lancamento: boolean
  publico_no_site: boolean
  // Proprietário
  prop_nome: string
  prop_cpf_cnpj: string
  prop_nacionalidade: string
  prop_estado_civil: string
  prop_profissao: string
  prop_rg: string
  prop_whatsapp: string
  prop_email: string
  // Cônjuge (condicional)
  prop_conjuge_nome: string
  prop_conjuge_cpf: string
  prop_conjuge_whatsapp: string
  // Imóvel
  prop_matricula: string
  cartorio_registro: string
  // Condições financeiras
  percentual_comissao: string
  formas_pagamento: string[]
  aceita_negociacao: string
  // Prazo
  validade_autorizacao: string
  exclusividade: string
}

const MIN_FOTOS = 5
const MAX_FOTOS = 30

export default function ModalImovel({ imovel, corretorId, corretorNome = 'Corretor', corretorCreci = '', cidades, onClose }: ModalImovelProps) {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [textosIA, setTextosIA] = useState(false)
  const [cepLoading, setCepLoading] = useState(false)
  const [cepError, setCepError] = useState('')
  const [cepOk, setCepOk] = useState(false)
  const [activeTab, setActiveTab] = useState<'dados' | 'compativeis'>('dados')
  const [compativeis, setCompativeis] = useState<Record<string, unknown>[]>([])
  const [compativeisLoading, setCompativeisLoading] = useState(false)
  const [matchLoading, setMatchLoading] = useState<string | null>(null)
  const [matchFeito, setMatchFeito] = useState<Set<string>>(new Set())

  // Opções dinâmicas
  const { opcoes: tiposNegocio, adicionarOpcao: addTipoNegocio } = useOpcoes('tipo_negocio_imovel', ['Venda', 'Locação'])
  const { opcoes: tiposImovel, adicionarOpcao: addTipoImovel } = useOpcoes('tipo_imovel', [
    'Apartamento', 'Casa', 'Casa em Condomínio', 'Terreno', 'Sala Comercial',
    'Loja', 'Galpão', 'Chácara / Sítio', 'Flat', 'Studio',
  ])
  const { opcoes: formasPagOpcoes } = useOpcoes('forma_pagamento', [
    'À vista', 'Financiamento bancário', 'FGTS', 'Permuta', 'Parcelado direto com proprietário',
  ])
  const [adicionandoNegocio, setAdicionandoNegocio] = useState(false)
  const [novoNegocio, setNovoNegocio] = useState('')
  const [adicionandoImovel, setAdicionandoImovel] = useState(false)
  const [novoImovel, setNovoImovel] = useState('')

  async function salvarNovoNegocio() {
    if (!novoNegocio.trim()) return
    const nova = await addTipoNegocio(novoNegocio.trim())
    if (nova) { set('tipo_negocio', nova.valor); setNovoNegocio(''); setAdicionandoNegocio(false) }
  }
  async function salvarNovoImovel() {
    if (!novoImovel.trim()) return
    const nova = await addTipoImovel(novoImovel.trim())
    if (nova) { set('tipo_imovel', nova.valor); setNovoImovel(''); setAdicionandoImovel(false) }
  }

  // Fotos
  const [fotos, setFotos] = useState<File[]>([])
  const [fotosExistentes, setFotosExistentes] = useState<string[]>(imovel?.image_urls || [])
  const [fotosUploadando, setFotosUploadando] = useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<FormData>({
    tipo_negocio: imovel?.tipo_negocio || 'Venda',
    tipo_imovel: imovel?.tipo_imovel || 'Apartamento',
    titulo: imovel?.titulo || '',
    descricao: imovel?.descricao || '',
    cep: imovel?.cep ? imovel.cep.replace(/(\d{5})(\d{3})/, '$1-$2') : '',
    cidade: imovel?.cidade || '',
    estado: imovel?.estado || '',
    bairro: imovel?.bairro || '',
    logradouro: imovel?.logradouro || '',
    numero: imovel?.numero || '',
    complemento: imovel?.complemento || '',
    quartos: imovel?.quartos || 0,
    banheiros: imovel?.banheiros || 0,
    vagas: imovel?.vagas || 0,
    area_total: imovel?.area_total?.toString() || '',
    valor: imovel?.valor?.toString() || '',
    aceita_animal: imovel?.aceita_animal || false,
    piscina: imovel?.piscina || false,
    mobiliado: imovel?.mobiliado || false,
    tem_quintal: imovel?.tem_quintal || false,
    lancamento: imovel?.lancamento || false,
    publico_no_site: imovel?.publico_no_site || false,
    prop_nome: imovel?.prop_nome || '',
    prop_cpf_cnpj: imovel?.prop_cpf_cnpj || '',
    prop_nacionalidade: imovel?.prop_nacionalidade || '',
    prop_estado_civil: imovel?.prop_estado_civil || '',
    prop_profissao: imovel?.prop_profissao || '',
    prop_rg: imovel?.prop_rg || '',
    prop_whatsapp: imovel?.prop_whatsapp || '',
    prop_email: imovel?.prop_email || '',
    prop_conjuge_nome: imovel?.prop_conjuge_nome || '',
    prop_conjuge_cpf: imovel?.prop_conjuge_cpf || '',
    prop_conjuge_whatsapp: imovel?.prop_conjuge_whatsapp || '',
    prop_matricula: imovel?.prop_matricula || '',
    cartorio_registro: imovel?.cartorio_registro || '',
    percentual_comissao: imovel?.percentual_comissao || '',
    formas_pagamento: imovel?.formas_pagamento || [],
    aceita_negociacao: imovel?.aceita_negociacao || '',
    validade_autorizacao: imovel?.validade_autorizacao || '',
    exclusividade: imovel?.exclusividade || '',
  })

  const mostrarConjuge = form.prop_estado_civil === 'Casado(a)' || form.prop_estado_civil === 'União Estável'

  function toggleFormaPagamento(forma: string) {
    setForm((prev) => {
      const atual = prev.formas_pagamento
      return {
        ...prev,
        formas_pagamento: atual.includes(forma)
          ? atual.filter((f) => f !== forma)
          : [...atual, forma],
      }
    })
  }

  async function buscarCep(cepRaw: string) {
    const cep = cepRaw.replace(/\D/g, '')
    if (cep.length !== 8) return
    setCepLoading(true)
    setCepError('')
    setCepOk(false)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const data: ViaCepResponse = await res.json()
      if (data.erro) {
        setCepError('CEP não encontrado. Verifique o número e tente novamente.')
        setCepLoading(false)
        return
      }
      // Usa o nome canônico do DB quando há match (ignora case/acento leve)
      const cidadeDB = cidades.find(
        (c) => c.name.toLowerCase() === data.localidade.toLowerCase()
      )
      setForm((prev) => ({
        ...prev,
        cidade: cidadeDB?.name ?? data.localidade,
        estado: data.uf,
        bairro: data.bairro || prev.bairro,
        logradouro: data.logradouro || '',
      }))
      setCepOk(true)
    } catch {
      setCepError('Erro ao consultar CEP. Verifique sua conexão.')
    }
    setCepLoading(false)
  }

  function handleCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 8)
    const formatted = raw.length > 5 ? `${raw.slice(0, 5)}-${raw.slice(5)}` : raw
    set('cep', formatted)
    if (raw.length === 8) buscarCep(raw)
  }

  const set = (field: keyof FormData, value: unknown) =>
    setForm((prev) => {
      const novo = { ...prev, [field]: value }
      // Trocou o tipo: zera o que nao existe nele (ex.: quartos de um terreno)
      return field === 'tipo_imovel'
        ? limparPorTipo(String(value), novo, { quartos: 'quartos', banheiros: 'banheiros', vagas: 'vagas', piscina: 'piscina', quintal: 'tem_quintal', mobiliado: 'mobiliado', animal: 'aceita_animal' })
        : novo
    })
  const regras = regrasDoTipo(form.tipo_imovel)

  // city_id — comparação case-insensitive para suportar variações do ViaCEP
  const cityId = cidades.find(
    (c) => c.name.toLowerCase() === form.cidade.toLowerCase()
  )?.id ?? null

  function handleFotosChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    const total = fotos.length + fotosExistentes.length + files.length
    if (total > MAX_FOTOS) {
      alert(`Máximo de ${MAX_FOTOS} fotos permitido.`)
      return
    }
    setFotos((prev) => [...prev, ...files])
    // Limpa o input para permitir selecionar os mesmos arquivos novamente
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function removerFotoNova(index: number) {
    setFotos((prev) => prev.filter((_, i) => i !== index))
  }

  function removerFotoExistente(url: string) {
    setFotosExistentes((prev) => prev.filter((u) => u !== url))
  }

  async function uploadFotos(imovelId: string): Promise<string[]> {
    if (fotos.length === 0) return fotosExistentes
    setFotosUploadando(true)
    const urls: string[] = [...fotosExistentes]
    for (const original of fotos) {
      // N-28: reduz a foto no navegador antes de enviar (1600 px, JPEG)
      const file = await comprimirFoto(original)
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${corretorId}/${imovelId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      const { error: uploadErr } = await supabase.storage
        .from('imoveis')
        .upload(path, file, { upsert: true })
      if (!uploadErr) {
        const { data } = supabase.storage.from('imoveis').getPublicUrl(path)
        urls.push(data.publicUrl)
      }
    }
    setFotosUploadando(false)
    return urls
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (!form.cidade) {
      setError('Informe um CEP válido para preencher a cidade automaticamente.')
      setLoading(false)
      return
    }

    const payload: Record<string, unknown> = {
      corretor_id: corretorId,
      tipo_negocio: form.tipo_negocio,
      tipo_imovel: form.tipo_imovel,
      titulo: form.titulo,
      descricao: form.descricao || null,
      cep: form.cep.replace(/\D/g, '') || null,
      cidade: form.cidade,
      estado: form.estado || null,
      bairro: form.bairro || null,
      logradouro: form.logradouro || null,
      numero: form.numero || null,
      complemento: form.complemento || null,
      // Campos que nao existem no tipo (ex.: quartos de terreno) vao zerados
      quartos: regras.quartos ? form.quartos : 0,
      banheiros: regras.banheiros ? form.banheiros : 0,
      vagas: regras.vagas ? form.vagas : 0,
      area_total: form.area_total ? parseFloat(form.area_total) : null,
      valor: parseFloat(form.valor || '0'),
      aceita_animal: regras.animal && form.aceita_animal,
      piscina: regras.piscina && form.piscina,
      mobiliado: regras.mobiliado && form.mobiliado,
      tem_quintal: regras.quintal && form.tem_quintal,
      lancamento: form.lancamento,
      publico_no_site: form.publico_no_site,
      matching_ativo: imovel?.matching_ativo ?? false,
      status: imovel?.status || 'aguardando_assinatura',
      // Proprietário
      prop_nome: form.prop_nome || null,
      prop_cpf_cnpj: form.prop_cpf_cnpj || null,
      prop_nacionalidade: form.prop_nacionalidade || null,
      prop_estado_civil: form.prop_estado_civil || null,
      prop_profissao: form.prop_profissao || null,
      prop_rg: form.prop_rg || null,
      prop_whatsapp: form.prop_whatsapp || null,
      prop_email: form.prop_email || null,
      prop_conjuge_nome: mostrarConjuge ? (form.prop_conjuge_nome || null) : null,
      prop_conjuge_cpf: mostrarConjuge ? (form.prop_conjuge_cpf || null) : null,
      prop_conjuge_whatsapp: mostrarConjuge ? (form.prop_conjuge_whatsapp || null) : null,
      // Imóvel
      prop_matricula: form.prop_matricula || null,
      cartorio_registro: form.cartorio_registro || null,
      // Condições financeiras
      percentual_comissao: form.percentual_comissao || null,
      formas_pagamento: form.formas_pagamento.length > 0 ? form.formas_pagamento : null,
      aceita_negociacao: form.aceita_negociacao || null,
      // Prazo
      validade_autorizacao: form.validade_autorizacao || null,
      exclusividade: form.exclusividade || null,
    }

    if (imovel?.id) payload.id = imovel.id

    // Primeiro upsert para obter o id do imóvel
    const { data: imovelSalvo, error: err } = await supabase
      .from('imoveis')
      .upsert(payload)
      .select('id')
      .single()

    if (err || !imovelSalvo) {
      // Limite do plano (0018): mensagem amigavel em vez do codigo do banco
      setError(mensagemLimitePlano(err?.message) || err?.message || 'Erro ao salvar imóvel.')
      setLoading(false)
      return
    }

    // Upload das fotos e atualiza image_urls
    if (fotos.length > 0 || fotosExistentes.length !== (imovel?.image_urls?.length ?? 0)) {
      const imageUrls = await uploadFotos(imovelSalvo.id)
      await supabase
        .from('imoveis')
        .update({ image_urls: imageUrls })
        .eq('id', imovelSalvo.id)
    }

    router.refresh()

    // PRD 3.2: imovel novo aguardando assinatura -> gera o link de autorizacao
    // e abre o WhatsApp do corretor com a mensagem pronta para o proprietario
    if (!imovel?.id && imovelSalvo?.id && form.prop_whatsapp && form.prop_nome) {
      const res = await fetch(`/api/imoveis/${imovelSalvo.id}/autorizacao`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.whatsappUrl) window.open(j.whatsappUrl, '_blank', 'noopener')

      setToast(res.ok
        ? 'Imóvel salvo! WhatsApp aberto com o link de autorização para o proprietário.'
        : `Imóvel salvo. Para enviar a autorização: ${j.error || 'use o botão Enviar autorização.'}`)
      setLoading(false)
      setTimeout(() => {
        setToast('')
        onClose(true, imovelSalvo.id)
      }, 3500)
      return
    }

    onClose(true, imovelSalvo.id)
  }

  const totalFotos = fotos.length + fotosExistentes.length
  async function fetchCompativeis() {
    if (!imovel?.id) return
    setCompativeisLoading(true)
    try {
      const res = await fetch(`/api/matching/preview?imovelId=${imovel.id}`)
      const json = await res.json()
      setCompativeis(json.compativeis || [])
      const jaFeitos = new Set<string>(
        (json.compativeis || []).filter((c: Record<string, unknown>) => c.jaTemMatch).map((c: Record<string, unknown>) => c.id as string)
      )
      setMatchFeito(jaFeitos)
    } catch {
      // silencioso
    }
    setCompativeisLoading(false)
  }

  async function proporParceria(solicitacaoId: string) {
    setMatchLoading(solicitacaoId)
    try {
      const res = await fetch('/api/matching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imovelId: imovel?.id, solicitacaoId }),
      })
      if (res.ok) {
        setMatchFeito((prev) => new Set(prev).add(solicitacaoId))
      }
    } catch {
      // silencioso
    }
    setMatchLoading(null)
  }

  const loadingGeral = loading || fotosUploadando

  // Fecha ao pressionar Esc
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
      {...cliqueFora(() => onClose())}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          boxShadow: '0 24px 48px rgba(15,23,42,.18)',
          width: '100%',
          maxWidth: '760px',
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
            {imovel ? 'Editar imóvel' : 'Cadastrar imóvel'}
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

        {/* Tabs — só exibe quando editando um imóvel existente */}
        {imovel?.id && (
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
                  transition: 'color 0.15s',
                }}
              >
                {tab === 'dados' ? 'Dados' : 'Compatíveis'}
              </button>
            ))}
          </div>
        )}

        {/* Aba Compatíveis */}
        {imovel?.id && activeTab === 'compativeis' && (
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {compativeisLoading && (
              <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Calculando compatibilidades...</p>
            )}
            {!compativeisLoading && compativeis.length === 0 && (
              <p style={{ fontSize: '13px', color: '#64748B', textAlign: 'center' }}>Nenhuma solicitação compatível encontrada (score ≥ 70).</p>
            )}
            {compativeis.map((sol) => {
              const id = sol.id as string
              const jaFeito = matchFeito.has(id)
              return (
                <div key={id} style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>{(sol.cliente_nome as string) || 'Cliente sigiloso'}</span>
                      <span style={{ fontSize: '11px', backgroundColor: 'rgba(29,78,216,0.15)', color: '#1D4ED8', padding: '2px 6px', borderRadius: '8px' }}>Score {sol.score as number}%{sol.banda ? ` · ${sol.banda === 'medio' ? 'médio' : sol.banda}` : ''}</span>
                      {!!(sol.corretor as Record<string, unknown>)?.nome && (
                        <span style={{ fontSize: '11px', color: '#64748B' }}>via {(sol.corretor as Record<string, unknown>).nome as string}</span>
                      )}
                    </div>
                    <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                      {sol.tipo_imovel as string} · {sol.tipo_negocio as string} · {sol.cidade as string}
                      {sol.valor_max ? ` · até R$ ${(sol.valor_max as number).toLocaleString('pt-BR')}` : ''}
                      {sol.quartos ? ` · ${sol.quartos as number}q` : ''}
                    </p>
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
                    {matchLoading === id ? 'Enviando...' : jaFeito ? '✓ Parceria proposta' : 'Propor parceria'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ padding: '24px', display: activeTab === 'dados' ? 'flex' : 'none', flexDirection: 'column', gap: '20px' }}>

          {/* Toast de sucesso (WhatsApp) */}
          {toast && (
            <div style={{
              backgroundColor: 'rgba(21,128,61,0.1)',
              border: '1px solid rgba(21,128,61,0.3)',
              borderRadius: '8px',
              padding: '14px 16px',
              fontSize: '13px',
              color: '#15803D',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}>
              <span style={{ fontSize: '16px' }}>✓</span>
              {toast}
            </div>
          )}

          {/* Erro */}
          {error && (
            <div style={{
              backgroundColor: 'rgba(220,38,38,0.1)',
              border: '1px solid rgba(220,38,38,0.3)',
              borderRadius: '8px',
              padding: '14px 16px',
              fontSize: '13px',
              color: '#DC2626',
            }}>
              {error}
            </div>
          )}

          {/* Tipo de Negocio + Tipo de Imovel */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Tipo de Negócio</label>
              <select style={inputStyle} value={form.tipo_negocio} onChange={(e) => set('tipo_negocio', e.target.value)}>
                {tiposNegocio.map((t) => (
                  <option key={t.valor} value={t.valor}>{t.label}</option>
                ))}
              </select>
              {!adicionandoNegocio ? (
                <button type="button" onClick={() => setAdicionandoNegocio(true)}
                  style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: '11px', cursor: 'pointer', padding: '4px 0 0', textDecoration: 'underline' }}>
                  + Adicionar tipo personalizado
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                  <input value={novoNegocio} onChange={(e) => setNovoNegocio(e.target.value)}
                    placeholder="Ex: Temporada"
                    style={{ ...inputStyle, flex: 1, padding: '6px 10px', fontSize: '12px' }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); salvarNovoNegocio() } }}
                    autoFocus />
                  <button type="button" onClick={salvarNovoNegocio}
                    style={{ background: '#1D4ED8', border: 'none', color: '#FFFFFF', borderRadius: '8px', padding: '0 10px', fontSize: '12px', cursor: 'pointer' }}>
                    Salvar
                  </button>
                  <button type="button" onClick={() => { setAdicionandoNegocio(false); setNovoNegocio('') }}
                    style={{ background: '#EEF2F6', border: 'none', color: '#64748B', borderRadius: '8px', padding: '0 8px', cursor: 'pointer' }}>
                    ✕
                  </button>
                </div>
              )}
            </div>
            <div>
              <label style={labelStyle}>Tipo de Imóvel</label>
              <select style={inputStyle} value={form.tipo_imovel} onChange={(e) => set('tipo_imovel', e.target.value)}>
                {tiposImovel.map((t) => (
                  <option key={t.valor} value={t.valor}>{t.label}</option>
                ))}
              </select>
              {!adicionandoImovel ? (
                <button type="button" onClick={() => setAdicionandoImovel(true)}
                  style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: '11px', cursor: 'pointer', padding: '4px 0 0', textDecoration: 'underline' }}>
                  + Adicionar tipo personalizado
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                  <input value={novoImovel} onChange={(e) => setNovoImovel(e.target.value)}
                    placeholder="Ex: Chalé"
                    style={{ ...inputStyle, flex: 1, padding: '6px 10px', fontSize: '12px' }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); salvarNovoImovel() } }}
                    autoFocus />
                  <button type="button" onClick={salvarNovoImovel}
                    style={{ background: '#1D4ED8', border: 'none', color: '#FFFFFF', borderRadius: '8px', padding: '0 10px', fontSize: '12px', cursor: 'pointer' }}>
                    Salvar
                  </button>
                  <button type="button" onClick={() => { setAdicionandoImovel(false); setNovoImovel('') }}
                    style={{ background: '#EEF2F6', border: 'none', color: '#64748B', borderRadius: '8px', padding: '0 8px', cursor: 'pointer' }}>
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Titulo */}
          <div>
            <label style={labelStyle}>Nome / Título do Imóvel *</label>
            <input
              required
              type="text"
              style={inputStyle}
              value={form.titulo}
              onChange={(e) => set('titulo', e.target.value)}
              placeholder="Ex: Apartamento Jardim America"
            />
          </div>

          {/* Descricao */}
          <div>
            <label style={labelStyle}>Descrição</label>
            <textarea
              style={{ ...inputStyle, minHeight: '72px', resize: 'vertical' }}
              value={form.descricao}
              onChange={(e) => set('descricao', e.target.value)}
              placeholder="Descrição do imóvel..."
            />
            {imovel?.id ? (
              <div style={{ marginTop: '8px' }}>
                {!textosIA ? (
                  <button type="button" onClick={() => setTextosIA(true)}
                    className="text-[12px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline">
                    + Gerar textos do anúncio com IA
                  </button>
                ) : (
                  <div className="rounded-md border border-[var(--bid-border)] p-3">
                    <TextosAnuncio
                      imovelId={imovel.id}
                      onUsar={(texto) => set('descricao', texto)}
                      avisoUsar="Texto colocado na descrição. Clique em Salvar para gravar."
                    />
                  </div>
                )}
              </div>
            ) : (
              <p style={{ marginTop: '6px', fontSize: '11px', color: '#64748B' }}>
                Depois de salvar o imóvel, você pode gerar os textos do anúncio com IA.
              </p>
            )}
          </div>

          {/* Fotos */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <label style={labelStyle}>
                Fotos do Imóvel
                <span style={{ color: '#64748B', fontWeight: 400 }}> (mín. {MIN_FOTOS}, máx. {MAX_FOTOS})</span>
              </label>
              <span style={{
                fontSize: '11px',
                color: totalFotos >= MIN_FOTOS ? '#15803D' : '#64748B',
              }}>
                {totalFotos} {totalFotos === 1 ? 'foto selecionada' : 'fotos selecionadas'}
              </span>
            </div>

            {/* Área de drop / clique */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: '100%',
                padding: '20px',
                border: `1px dashed ${totalFotos >= MIN_FOTOS ? 'rgba(21,128,61,0.4)' : 'rgba(29,78,216,0.3)'}`,
                borderRadius: '8px',
                backgroundColor: 'rgba(29,78,216,0.03)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
                marginBottom: totalFotos > 0 ? '12px' : '0',
              }}
            >
              <span style={{ fontSize: '20px', color: '#1D4ED8' }}>+</span>
              <span style={{ fontSize: '12px', color: '#64748B' }}>
                Clique para adicionar fotos
              </span>
              <span style={{ fontSize: '11px', color: '#64748B', opacity: 0.7 }}>
                JPG, PNG, WEBP · Restam {MAX_FOTOS - totalFotos} slots
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleFotosChange}
            />

            {/* Grid de previews */}
            {totalFotos > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
                gap: '8px',
              }}>
                {/* Fotos já salvas */}
                {fotosExistentes.map((url) => (
                  <div key={url} style={{ position: 'relative' }}>
                    <img
                      src={url}
                      alt="Foto do imóvel"
                      style={{
                        width: '100%',
                        height: '80px',
                        objectFit: 'cover',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        display: 'block',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => removerFotoExistente(url)}
                      style={{
                        position: 'absolute',
                        top: '3px',
                        right: '3px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0 1px 3px rgba(15,23,42,.3)',
                        border: 'none',
                        color: '#DC2626',
                        fontSize: '11px',
                        lineHeight: '18px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0,
                      }}
                    >
                      &times;
                    </button>
                  </div>
                ))}
                {/* Novas fotos (preview local) */}
                {fotos.map((file, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      style={{
                        width: '100%',
                        height: '80px',
                        objectFit: 'cover',
                        borderRadius: '8px',
                        border: '1px solid rgba(29,78,216,0.3)',
                        display: 'block',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => removerFotoNova(i)}
                      style={{
                        position: 'absolute',
                        top: '3px',
                        right: '3px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0 1px 3px rgba(15,23,42,.3)',
                        border: 'none',
                        color: '#DC2626',
                        fontSize: '11px',
                        lineHeight: '18px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0,
                      }}
                    >
                      &times;
                    </button>
                    {/* Badge "novo" */}
                    <span style={{
                      position: 'absolute',
                      bottom: '3px',
                      left: '3px',
                      fontSize: '11px',
                      backgroundColor: 'rgba(29,78,216,0.85)',
                      color: '#FFFFFF',
                      padding: '1px 4px',
                      borderRadius: '1px',
                      fontWeight: 600,
                      letterSpacing: '0.03em',
                    }}>
                      NOVO
                    </span>
                  </div>
                ))}
              </div>
            )}

            {totalFotos > 0 && totalFotos < MIN_FOTOS && (
              <p style={{ fontSize: '11px', color: '#1E40AF', marginTop: '8px' }}>
                Adicione mais {MIN_FOTOS - totalFotos} foto(s) para atingir o mínimo recomendado.
              </p>
            )}
          </div>

          {/* CEP */}
          <div>
            <label style={labelStyle}>CEP *</label>
            <div style={{ position: 'relative' }}>
              <input
                required
                type="text"
                inputMode="numeric"
                maxLength={9}
                style={{
                  ...inputStyle,
                  paddingRight: '40px',
                  borderColor: cepOk ? 'rgba(21,128,61,0.5)' : cepError ? 'rgba(220,38,38,0.5)' : '#E2E8F0',
                }}
                value={form.cep}
                onChange={handleCepChange}
                placeholder="00000-000"
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: '13px',
                color: cepLoading ? '#64748B' : cepOk ? '#15803D' : '#64748B',
              }}>
                {cepLoading ? '...' : cepOk ? '✓' : ''}
              </span>
            </div>
            {cepError && (
              <p style={{ fontSize: '11px', color: '#DC2626', marginTop: '4px' }}>{cepError}</p>
            )}
          </div>

          {/* Cidade + Estado (preenchidos automaticamente) */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Cidade *</label>
              <input
                required
                type="text"
                style={{
                  ...inputStyle,
                  backgroundColor: cepOk ? '#1a2a20' : '#FFFFFF',
                  color: cepOk ? '#15803D' : '#64748B',
                  cursor: 'default',
                }}
                value={form.cidade}
                readOnly
                placeholder="Preenchido automaticamente via CEP"
              />
            </div>
            <div>
              <label style={labelStyle}>Estado</label>
              <input
                type="text"
                style={{
                  ...inputStyle,
                  backgroundColor: cepOk ? '#1a2a20' : '#FFFFFF',
                  color: cepOk ? '#15803D' : '#64748B',
                  cursor: 'default',
                }}
                value={form.estado}
                readOnly
                placeholder="UF"
              />
            </div>
          </div>

          {/* Bairro + Logradouro */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Bairro</label>
              <BairroCombobox
                cityId={cityId}
                value={form.bairro}
                onChange={(name) => set('bairro', name)}
                onError={setError}
                placeholder="Bairro (auto ou manual)"
                inputStyle={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Logradouro</label>
              <input
                type="text"
                style={inputStyle}
                value={form.logradouro}
                onChange={(e) => set('logradouro', e.target.value)}
                placeholder="Rua, Av. (auto ou manual)"
              />
            </div>
          </div>

          {regras.aviso && (
            <p style={{ fontSize: 13, color: '#0369A1', backgroundColor: '#F0F9FF', border: '1px solid rgba(3,105,161,.2)', borderRadius: 8, padding: '8px 12px' }}>
              {regras.aviso}
            </p>
          )}
          {/* Quartos / Banheiros / Vagas: so os que existem no tipo */}
          {regras.comodos && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            {(['quartos', 'banheiros', 'vagas'] as const).filter((f) => regras[f]).map((field) => (
              <div key={field}>
                <label style={labelStyle}>{field.charAt(0).toUpperCase() + field.slice(1)}</label>
                <select style={inputStyle} value={form[field]} onChange={(e) => set(field, parseInt(e.target.value))}>
                  {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>{n === 6 ? '6+' : n}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          )}

          {/* Area + Valor */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>{regras.rotuloArea}</label>
              <input
                type="number"
                style={inputStyle}
                value={form.area_total}
                onChange={(e) => set('area_total', e.target.value)}
                placeholder="0"
                min="0"
              />
            </div>
            <div>
              <label style={labelStyle}>Valor (R$) *</label>
              <CampoReais required style={inputStyle} value={form.valor} onChange={(v) => set('valor', v)} placeholder="Ex.: 290.000" />
            </div>
          </div>
          <PrecoMercado dados={{
            cidade: form.cidade, tipoImovel: form.tipo_imovel, tipoNegocio: form.tipo_negocio, bairro: form.bairro,
            quartos: regras.quartos ? form.quartos : null, valor: parseFloat(form.valor || '0') || null, imovelId: imovel?.id ?? null,
          }} />

          {/* Flags */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            {regras.animal && <div>
              <label style={labelStyle}>Aceita Animal?</label>
              <select style={inputStyle} value={form.aceita_animal ? 'true' : 'false'} onChange={(e) => set('aceita_animal', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>}
            <div>
              <label style={labelStyle}>Lançamento?</label>
              <select style={inputStyle} value={form.lancamento ? 'true' : 'false'} onChange={(e) => set('lancamento', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Visível no Site?</label>
              <select style={inputStyle} value={form.publico_no_site ? 'true' : 'false'} onChange={(e) => set('publico_no_site', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>
          </div>

          {/* Extras usados no match (PRD 4.1): so os que existem no tipo */}
          {(regras.piscina || regras.mobiliado || regras.quintal) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
            {regras.piscina && <div>
              <label style={labelStyle}>Piscina?</label>
              <select style={inputStyle} value={form.piscina ? 'true' : 'false'} onChange={(e) => set('piscina', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>}
            {regras.mobiliado && <div>
              <label style={labelStyle}>Mobiliado?</label>
              <select style={inputStyle} value={form.mobiliado ? 'true' : 'false'} onChange={(e) => set('mobiliado', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>}
            {regras.quintal && <div>
              <label style={labelStyle}>Quintal?</label>
              <select style={inputStyle} value={form.tem_quintal ? 'true' : 'false'} onChange={(e) => set('tem_quintal', e.target.value === 'true')}>
                <option value="false">Não</option>
                <option value="true">Sim</option>
              </select>
            </div>}
          </div>
          )}

          {/* ── BLOCO: DADOS DO PROPRIETÁRIO ─────────────────── */}
          <div>
            <p style={sectionTitleStyle}>Dados do Proprietário (Privados)</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

              {/* Nome + CPF/CNPJ */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Nome Completo *</label>
                  {/* Nome e sobrenome: e o que o proprietario digita para assinar a autorizacao */}
                  <input required type="text" style={inputStyle} value={form.prop_nome}
                    pattern="\s*\S+(\s+\S+)+\s*" title="Informe nome e sobrenome do proprietário"
                    onChange={(e) => set('prop_nome', e.target.value)} placeholder="Ex.: Cláudio Ferreira da Silva" />
                  <p style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>O proprietário vai digitar este nome para confirmar a autorização.</p>
                </div>
                <div>
                  <label style={labelStyle}>CPF / CNPJ *</label>
                  <input required type="text" style={inputStyle} value={form.prop_cpf_cnpj}
                    onChange={(e) => set('prop_cpf_cnpj', e.target.value)} placeholder="000.000.000-00" />
                </div>
              </div>

              {/* Nacionalidade + Estado Civil */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Nacionalidade *</label>
                  <input required type="text" style={inputStyle} value={form.prop_nacionalidade}
                    onChange={(e) => set('prop_nacionalidade', e.target.value)} placeholder="Brasileiro(a)" />
                </div>
                <div>
                  <label style={labelStyle}>Estado Civil *</label>
                  <select required style={inputStyle} value={form.prop_estado_civil}
                    onChange={(e) => set('prop_estado_civil', e.target.value)}>
                    <option value="">Selecione...</option>
                    <option>Solteiro(a)</option>
                    <option>Casado(a)</option>
                    <option>Divorciado(a)</option>
                    <option>{'Viúvo(a)'}</option>
                    <option>União Estável</option>
                  </select>
                </div>
              </div>

              {/* Profissão + RG */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Profissão *</label>
                  <input required type="text" style={inputStyle} value={form.prop_profissao}
                    onChange={(e) => set('prop_profissao', e.target.value)} placeholder="Ex: Médico, Comerciante" />
                </div>
                <div>
                  <label style={labelStyle}>RG *</label>
                  <input required type="text" style={inputStyle} value={form.prop_rg}
                    onChange={(e) => set('prop_rg', e.target.value)} placeholder="0.000.000-0" />
                </div>
              </div>

              {/* WhatsApp + E-mail */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>WhatsApp *</label>
                  <input required type="text" style={inputStyle} value={form.prop_whatsapp}
                    onChange={(e) => set('prop_whatsapp', e.target.value)} placeholder="(00) 00000-0000" />
                </div>
                <div>
                  <label style={labelStyle}>E-mail</label>
                  <input type="email" style={inputStyle} value={form.prop_email}
                    onChange={(e) => set('prop_email', e.target.value)} placeholder="proprietario@email.com" />
                </div>
              </div>
            </div>
          </div>

          {/* ── BLOCO: CÔNJUGE (condicional) ──────────────────── */}
          {mostrarConjuge && (
            <div>
              <p style={sectionTitleStyle}>
                Dados do Cônjuge / Companheiro(a)
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Nome do Cônjuge *</label>
                  <input required type="text" style={inputStyle} value={form.prop_conjuge_nome}
                    onChange={(e) => set('prop_conjuge_nome', e.target.value)} placeholder="Nome completo" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={labelStyle}>CPF do Cônjuge *</label>
                    <input required type="text" style={inputStyle} value={form.prop_conjuge_cpf}
                      onChange={(e) => set('prop_conjuge_cpf', e.target.value)} placeholder="000.000.000-00" />
                  </div>
                  <div>
                    <label style={labelStyle}>WhatsApp do Cônjuge *</label>
                    <input required type="text" style={inputStyle} value={form.prop_conjuge_whatsapp}
                      onChange={(e) => set('prop_conjuge_whatsapp', e.target.value)} placeholder="(00) 00000-0000" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── BLOCO: DADOS DO IMÓVEL ────────────────────────── */}
          <div>
            <p style={sectionTitleStyle}>Dados Registrais do Imóvel</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Número / Compl.</label>
                  <input type="text" style={inputStyle} value={form.numero}
                    onChange={(e) => set('numero', e.target.value)} placeholder="123 / Apto 4B" />
                </div>
                <div>
                  <label style={labelStyle}>Matrícula do Imóvel *</label>
                  <input required type="text" style={inputStyle} value={form.prop_matricula}
                    onChange={(e) => set('prop_matricula', e.target.value)} placeholder="Ex: 12345" />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Cartório de Registro *</label>
                <input required type="text" style={inputStyle} value={form.cartorio_registro}
                  onChange={(e) => set('cartorio_registro', e.target.value)}
                  placeholder="Ex: 1º Cartório de Registro de Imóveis de Jacarezinho" />
              </div>
            </div>
          </div>

          {/* ── BLOCO: CONDIÇÕES FINANCEIRAS ──────────────────── */}
          <div>
            <p style={sectionTitleStyle}>Condições Financeiras</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

              {/* Comissão + Aceita negociação */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Percentual de Comissão *</label>
                  <select required style={inputStyle} value={form.percentual_comissao}
                    onChange={(e) => set('percentual_comissao', e.target.value)}>
                    <option value="">Selecione...</option>
                    <option value="6%">6%</option>
                    <option value="7%">7%</option>
                    <option value="8%">8%</option>
                    <option value="A combinar">A combinar</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Aceita Negociação de Preço?</label>
                  <select style={inputStyle} value={form.aceita_negociacao}
                    onChange={(e) => set('aceita_negociacao', e.target.value)}>
                    <option value="">Selecione...</option>
                    <option value="Sim">Sim</option>
                    <option value="Não">Não</option>
                    <option value="Consultar">Consultar</option>
                  </select>
                </div>
              </div>

              {/* Formas de pagamento */}
              <div>
                <label style={labelStyle}>Formas de Pagamento Aceitas *</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                  {formasPagOpcoes.map((opcao) => (
                    <label
                      key={opcao.valor}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        cursor: 'pointer',
                        fontSize: '13px',
                        color: '#0F172A',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={form.formas_pagamento.includes(opcao.valor)}
                        onChange={() => toggleFormaPagamento(opcao.valor)}
                        style={{
                          width: '14px',
                          height: '14px',
                          accentColor: '#1D4ED8',
                          cursor: 'pointer',
                        }}
                      />
                      {opcao.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── BLOCO: PRAZO DA AUTORIZAÇÃO ───────────────────── */}
          <div>
            <p style={sectionTitleStyle}>Prazo da Autorização</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Validade da Autorização *</label>
                <select required style={inputStyle} value={form.validade_autorizacao}
                  onChange={(e) => set('validade_autorizacao', e.target.value)}>
                  <option value="">Selecione...</option>
                  <option value="30 dias">30 dias</option>
                  <option value="60 dias">60 dias</option>
                  <option value="90 dias">90 dias</option>
                  <option value="180 dias">180 dias</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Exclusividade *</label>
                <select required style={inputStyle} value={form.exclusividade}
                  onChange={(e) => set('exclusividade', e.target.value)}>
                  <option value="">Selecione...</option>
                  <option value="Não exclusiva">Não exclusiva</option>
                  <option value="Exclusiva">Exclusiva</option>
                </select>
              </div>
            </div>
          </div>

          {/* Nota */}
          <p
            style={{
              fontSize: '11px',
              color: '#64748B',
              backgroundColor: '#F8FAFC',
              padding: '10px 12px',
              borderRadius: '8px',
              borderLeft: '2px solid #1D4ED8',
            }}
          >
            Ao salvar, o BID gera o link de autorização e abre o WhatsApp para você enviar ao proprietário. O imóvel entra no matching assim que ele confirmar.
          </p>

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
              disabled={loadingGeral}
              style={{
                padding: '12px 22px',
                minHeight: '46px',
                flex: '1 1 140px',
                maxWidth: '280px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: loadingGeral ? '#1E40AF' : '#1D4ED8',
                color: '#FFFFFF',
                fontSize: '15px',
                fontWeight: 600,
                cursor: loadingGeral ? 'not-allowed' : 'pointer',
              }}
            >
              {fotosUploadando
                ? `Enviando fotos...`
                : loading
                ? 'Salvando...'
                : 'Salvar e enviar autorização'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
