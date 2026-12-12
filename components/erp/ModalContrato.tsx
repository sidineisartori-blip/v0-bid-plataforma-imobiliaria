'use client'
import CampoReais from '@/components/bid/CampoReais'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useOpcoes } from '@/lib/opcoes-client'
import { createClient } from '@/lib/supabase/client'
import type { Contrato } from './ERPClient'
import { cliqueFora } from '@/components/ui/clique-fora'
import { Escolhas } from '@/components/ui/Escolhas'
import { BlocoConsumo, BlocoGarantiaSeguro, BlocoRepasse, EscolhaFinalidade } from './CadastroLocacao'
import { DURACOES_MESES, cadastroDoContrato, duracaoDe, fimPorDuracao, payloadCadastro, validarCadastro } from '@/modules/financeiro/regras/contrato-cadastro'
import {
  JUROS_PADRAO, MULTA_PADRAO, REPASSE_OPCOES, TAXAS_ADMINISTRACAO, primeiroVencimentoPadrao, rotuloRepasse,
} from '@/modules/financeiro/regras/cobrancas'

interface ModalContratoProps {
  contrato: Contrato | null
  imoveis: { id: string; titulo: string; cidade: string; bairro: string | null }[]
  corretorId: string
  onClose: () => void
  onSucesso?: (mensagem: string) => void
}

const INPUT = {
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: 8,
  minHeight: 44,
  padding: '10px 12px',
  fontSize: 15,
  color: '#0F172A',
  width: '100%',
  outline: 'none',
} as React.CSSProperties

const LABEL = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#334155',
  marginBottom: 6,
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={LABEL}>{label}</label>
      {children}
    </div>
  )
}

export default function ModalContrato({ contrato, imoveis, corretorId, onClose, onSucesso }: ModalContratoProps) {
  const router = useRouter()
  const supabase = createClient()
  const isEdicao = !!contrato

  const [tipo, setTipo]                       = useState<'locacao' | 'venda'>(contrato?.tipo || 'locacao')
  const [status, setStatus]                   = useState(contrato?.status || 'rascunho')
  const [imovelId, setImovelId]               = useState(contrato?.imovel_id || '')
  const [clienteNome, setClienteNome]         = useState(contrato?.cliente_nome || '')
  const [clienteCpf, setClienteCpf]           = useState(contrato?.cliente_cpf_cnpj || '')
  const [clienteEmail, setClienteEmail]       = useState(contrato?.cliente_email || '')
  const [clienteWhats, setClienteWhats]       = useState(contrato?.cliente_whatsapp || '')
  const [valorContrato, setValorContrato]     = useState(String(contrato?.valor_contrato || ''))
  const [valorComissao, setValorComissao]     = useState(String(contrato?.valor_comissao || ''))
  const [percComissao, setPercComissao]       = useState(String(contrato?.percentual_comissao || ''))
  const [formaPagamento, setFormaPagamento]   = useState(contrato?.forma_pagamento || '')
  const [dataInicio, setDataInicio]           = useState(contrato?.data_inicio || '')
  const [dataFim, setDataFim]                 = useState(contrato?.data_fim || '')
  const [dataAssinatura, setDataAssinatura]   = useState(contrato?.data_assinatura || '')
  const [valorAluguel, setValorAluguel]       = useState(String(contrato?.valor_aluguel || ''))
  const [diaVencimento, setDiaVencimento]     = useState(String(contrato?.dia_vencimento || ''))
  const [indiceReajuste, setIndiceReajuste]   = useState(contrato?.indice_reajuste || 'IGPM')
  const [garantia, setGarantia]               = useState(contrato?.garantia || '')
  const [observacoes, setObservacoes]         = useState(contrato?.observacoes || '')
  const [propNome, setPropNome]               = useState(contrato?.proprietario_nome || '')
  const [propEmail, setPropEmail]             = useState(contrato?.proprietario_email || '')
  const [propPhone, setPropPhone]             = useState(contrato?.proprietario_phone || '')
  // Fase 4, Etapa 2: cobranca do aluguel (opcoes prontas; padroes D1-D3)
  const taxaIni = contrato?.taxa_administracao_pct != null ? Number(contrato.taxa_administracao_pct) : 10
  const [taxaAdm, setTaxaAdm]                 = useState(String(taxaIni))
  const [taxaOutra, setTaxaOutra]             = useState(!(TAXAS_ADMINISTRACAO as readonly number[]).includes(taxaIni))
  const multaIni = contrato?.multa_pct != null ? Number(contrato.multa_pct) : MULTA_PADRAO
  const jurosIni = contrato?.juros_mes_pct != null ? Number(contrato.juros_mes_pct) : JUROS_PADRAO
  const [encargosProprios, setEncargosProprios] = useState(multaIni !== MULTA_PADRAO || jurosIni !== JUROS_PADRAO)
  const [multaPct, setMultaPct]               = useState(String(multaIni))
  const [jurosPct, setJurosPct]               = useState(String(jurosIni))
  const [repasseDias, setRepasseDias]         = useState(contrato?.repasse_dias != null ? Number(contrato.repasse_dias) : 5)
  const [primeiroVenc, setPrimeiroVenc]       = useState(contrato?.primeiro_vencimento || '')
  const [escolherPrimeiro, setEscolherPrimeiro] = useState(!!contrato?.primeiro_vencimento)
  // 0044: cadastro do contrato de locação (garantia, fiador, seguro, repasse, contas)
  const [cad, setCad]                         = useState(() => cadastroDoContrato(contrato as unknown as Record<string, unknown> | null))
  const [duracao, setDuracao]                 = useState<number | null>(() => duracaoDe(contrato?.data_inicio, contrato?.data_fim))
  const [fimManual, setFimManual]             = useState(() => !!contrato?.data_fim && duracaoDe(contrato?.data_inicio, contrato?.data_fim) == null)
  const [loading, setLoading]                 = useState(false)
  const [error, setError]                     = useState<string | null>(null)

  const { opcoes: formasPagOpcoes } = useOpcoes('forma_pagamento', [
    'À vista', 'Financiamento bancário', 'FGTS', 'Permuta', 'Parcelado direto com proprietário',
  ])
  const { opcoes: indicesOpcoes } = useOpcoes('indice_reajuste', ['IGPM', 'IPCA', 'INPC', 'IGP-DI'])
  const { opcoes: garantiaOpcoes } = useOpcoes('garantia', [
    'Caução', 'Fiador', 'Seguro Fiança', 'Título de Capitalização',
  ])

  async function handleSalvar() {
    if (!clienteNome.trim()) { setError('Nome do cliente é obrigatório.'); return }
    if (!valorContrato || isNaN(Number(valorContrato))) { setError('Valor do contrato inválido.'); return }

    const taxaN = Number(String(taxaAdm).replace(',', '.'))
    const multaN = encargosProprios ? Number(String(multaPct).replace(',', '.')) : MULTA_PADRAO
    const jurosN = encargosProprios ? Number(String(jurosPct).replace(',', '.')) : JUROS_PADRAO
    if (tipo === 'locacao') {
      if (!Number.isFinite(taxaN) || taxaN < 0 || taxaN > 50) { setError('Taxa de administração deve ficar entre 0% e 50%.'); return }
      if (!Number.isFinite(multaN) || multaN < 0 || multaN > 20) { setError('Multa deve ficar entre 0% e 20%.'); return }
      if (!Number.isFinite(jurosN) || jurosN < 0 || jurosN > 10) { setError('Juros devem ficar entre 0% e 10% ao mês.'); return }
      const erroCad = validarCadastro(cad, garantia || null)
      if (erroCad) { setError(erroCad); return }
    }

    setLoading(true)
    setError(null)

    const payload = {
      corretor_id: corretorId,
      imovel_id: imovelId || null,
      tipo,
      status,
      cliente_nome: clienteNome.trim(),
      cliente_cpf_cnpj: clienteCpf || null,
      cliente_email: clienteEmail || null,
      cliente_whatsapp: clienteWhats || null,
      valor_contrato: Number(valorContrato),
      valor_comissao: valorComissao ? Number(valorComissao) : null,
      percentual_comissao: percComissao ? Number(percComissao) : null,
      forma_pagamento: formaPagamento || null,
      data_inicio: dataInicio || null,
      data_fim: dataFim || null,
      data_assinatura: dataAssinatura || null,
      valor_aluguel: tipo === 'locacao' && valorAluguel ? Number(valorAluguel) : null,
      dia_vencimento: tipo === 'locacao' && diaVencimento ? Number(diaVencimento) : null,
      indice_reajuste: tipo === 'locacao' ? indiceReajuste : null,
      garantia: tipo === 'locacao' ? (garantia || null) : null,
      ...(tipo === 'locacao' ? {
        taxa_administracao_pct: taxaN,
        multa_pct: multaN,
        juros_mes_pct: jurosN,
        repasse_dias: repasseDias,
        primeiro_vencimento: escolherPrimeiro && primeiroVenc ? primeiroVenc : null,
        ...payloadCadastro(cad, garantia || null),
      } : {}),
      observacoes: observacoes || null,
      proprietario_nome: propNome || null,
      proprietario_email: propEmail || null,
      proprietario_phone: propPhone || null,
    }

    try {
      if (isEdicao) {
        // Contrato da equipe: o dono do contrato continua o mesmo; quem pode alterar a RLS decide.
        const { corretor_id: _dono, ...alteracao } = payload
        void _dono
        const { data: gravado, error: e } = await supabase
          .from('contratos')
          .update(alteracao)
          .eq('id', contrato!.id)
          .select('id')
        if (e) throw e
        if (!gravado?.length) throw new Error('Você não tem permissão para alterar este contrato.')
      } else {
        const { error: e } = await supabase.from('contratos').insert(payload)
        if (e) throw e
      }
      router.refresh()
      onSucesso?.(isEdicao ? 'Contrato atualizado com sucesso!' : 'Contrato criado com sucesso!')
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar contrato.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="bid-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(2px)' }}
      {...cliqueFora(onClose)}
    >
      <div
        className="bid-modal"
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 16,
          boxShadow: '0 24px 48px rgba(15,23,42,.18)',
          width: '100%',
          maxWidth: 680,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '28px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--color-text)' }}>
            {isEdicao ? 'Editar contrato' : 'Novo contrato'}
          </h2>
          <button type="button" aria-label="Fechar" onClick={onClose} style={{ width: 40, height: 40, borderRadius: 8, background: '#F1F5F9', border: 'none', color: '#334155', cursor: 'pointer', fontSize: 24, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
        </div>

        {/* Tipo + Status */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Tipo">
            <select value={tipo} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setTipo(e.target.value as 'locacao' | 'venda')} style={INPUT}>
              <option value="locacao">Locação</option>
              <option value="venda">Venda</option>
            </select>
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setStatus(e.target.value as 'ativo' | 'aguardando_assinatura' | 'rascunho' | 'encerrado' | 'cancelado')} style={INPUT}>
              <option value="rascunho">Rascunho</option>
              <option value="aguardando_assinatura">Ag. Assinatura</option>
              <option value="ativo">Ativo</option>
              <option value="encerrado">Encerrado</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </Field>
        </div>

        {/* Imóvel */}
        <Field label="Imóvel (opcional)">
          <select value={imovelId} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setImovelId(e.target.value)} style={INPUT}>
            <option value="">— Selecionar imóvel —</option>
            {imoveis.map((im) => (
              <option key={im.id} value={im.id}>
                {im.titulo} · {[im.bairro, im.cidade].filter(Boolean).join(', ')}
              </option>
            ))}
          </select>
        </Field>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
            Dados do Cliente
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Nome *">
              <input value={clienteNome} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteNome(e.target.value)} style={INPUT} placeholder="Nome completo" />
            </Field>
            <Field label="CPF / CNPJ">
              <input value={clienteCpf} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteCpf(e.target.value)} style={INPUT} placeholder="000.000.000-00" />
            </Field>
            <Field label="E-mail">
              <input type="email" value={clienteEmail} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteEmail(e.target.value)} style={INPUT} placeholder="email@exemplo.com" />
            </Field>
            <Field label="WhatsApp">
              <input value={clienteWhats} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteWhats(e.target.value)} style={INPUT} placeholder="(11) 99999-9999" />
            </Field>
          </div>
        </div>

        {/* Valores */}
        <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
            Valores & Comissão
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <Field label={tipo === 'locacao' ? 'Valor Total (R$) *' : 'Valor de Venda (R$) *'}>
              <CampoReais value={valorContrato} onChange={setValorContrato} style={INPUT} />
            </Field>
            <Field label="Comissão (R$)">
              <CampoReais value={valorComissao} onChange={setValorComissao} style={INPUT} />
            </Field>
            <Field label="Comissão (%)">
              <input type="number" value={percComissao} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPercComissao(e.target.value)} style={INPUT} placeholder="6" />
            </Field>
          </div>
          <div style={{ marginTop: 12 }}>
            <Field label="Forma de Pagamento">
              <select value={formaPagamento} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setFormaPagamento(e.target.value)} style={INPUT}>
                <option value="">— Selecionar —</option>
                {formasPagOpcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        {/* Datas */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <Field label="Início do Contrato">
            <input type="date" value={dataInicio} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setDataInicio(e.target.value); if (tipo === 'locacao' && duracao && e.target.value) setDataFim(fimPorDuracao(e.target.value, duracao)) }} style={INPUT} />
          </Field>
          {tipo === 'locacao' && (
            <Field label="Fim do Contrato">
              <input type="date" value={dataFim} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setDataFim(e.target.value); const d = duracaoDe(dataInicio, e.target.value); setDuracao(d); setFimManual(d == null) }} style={INPUT} />
            </Field>
          )}
          <Field label="Data de Assinatura">
            <input type="date" value={dataAssinatura} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDataAssinatura(e.target.value)} style={INPUT} />
          </Field>
        </div>
        {tipo === 'locacao' && (
          <Field label="Duração">
            <Escolhas rotulo="Duração do contrato" opcoes={[...DURACOES_MESES.map((n) => `${n} meses`), 'Outra data']}
              marcadas={[fimManual ? 'Outra data' : (duracao ? `${duracao} meses` : '')]}
              onChange={(m) => {
                if (m[0] === 'Outra data') { setFimManual(true); setDuracao(null); return }
                const n = parseInt(m[0], 10)
                setFimManual(false); setDuracao(n)
                if (dataInicio) setDataFim(fimPorDuracao(dataInicio, n))
              }} />
            {!dataInicio && <p style={{ fontSize: 12, color: '#64748B', margin: '6px 0 0' }}>Preencha o início para o fim ser calculado.</p>}
          </Field>
        )}

        {/* Locação: campos específicos */}
        {tipo === 'locacao' && (
          <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
              Dados da Locação
            </p>
            <div style={{ marginBottom: 14 }}><EscolhaFinalidade valor={cad} onChange={setCad} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12 }}>
              <Field label="Aluguel (R$/mês)">
                <CampoReais value={valorAluguel} onChange={setValorAluguel} style={INPUT} />
              </Field>
              <Field label="Dia Vencimento">
                <input type="number" min="1" max="31" value={diaVencimento} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDiaVencimento(e.target.value)} style={INPUT} placeholder="5" />
              </Field>
              <Field label="Índice Reajuste">
                <select value={indiceReajuste} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setIndiceReajuste(e.target.value)} style={INPUT}>
                  {indicesOpcoes.map((o) => (
                    <option key={o.valor} value={o.valor}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Garantia">
                <select value={garantia} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setGarantia(e.target.value)} style={INPUT}>
                  <option value="">—</option>
                  {garantiaOpcoes.map((o) => (
                    <option key={o.valor} value={o.valor}>{o.label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div style={{ marginTop: 14 }}><BlocoGarantiaSeguro valor={cad} onChange={setCad} garantia={garantia} /></div>
            {/* Cobranca do aluguel (Fase 4, Etapa 2): opcoes prontas */}
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ fontSize: 13, color: '#475569', margin: 0 }}>
                Com o contrato <strong>Ativo</strong>, o BID cria a cobrança de cada mês sozinho, com multa e juros se atrasar.
              </p>
              <Field label="Primeiro aluguel vence em">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  {!escolherPrimeiro ? (
                    <>
                      <span style={{ fontSize: 15, color: '#0F172A' }}>
                        {primeiroVencimentoPadrao(dataInicio, Number(diaVencimento))
                          ? new Date(primeiroVencimentoPadrao(dataInicio, Number(diaVencimento)) + 'T00:00:00').toLocaleDateString('pt-BR')
                          : 'Preencha o início e o dia de vencimento'}
                      </span>
                      <button type="button" onClick={() => setEscolherPrimeiro(true)} style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0 }}>Escolher outra data</button>
                    </>
                  ) : (
                    <>
                      <input type="date" value={primeiroVenc} onChange={(e) => setPrimeiroVenc(e.target.value)} style={{ ...INPUT, width: 'auto' }} aria-label="Primeiro vencimento" />
                      <button type="button" onClick={() => { setEscolherPrimeiro(false); setPrimeiroVenc('') }} style={{ background: 'none', border: 'none', color: '#1D4ED8', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0 }}>Usar o padrão</button>
                    </>
                  )}
                </div>
              </Field>
              <Field label="Taxa de administração">
                <Escolhas rotulo="Taxa de administração" opcoes={[...TAXAS_ADMINISTRACAO.map((t) => `${t}%`), 'Outro']}
                  marcadas={[taxaOutra ? 'Outro' : `${taxaAdm}%`]}
                  onChange={(m) => { if (m[0] === 'Outro') { setTaxaOutra(true) } else { setTaxaOutra(false); setTaxaAdm(m[0].replace('%', '')) } }} />
                {taxaOutra && (
                  <input inputMode="decimal" value={taxaAdm} onChange={(e) => setTaxaAdm(e.target.value)} style={{ ...INPUT, width: 120, marginTop: 8 }} aria-label="Taxa de administração (%)" placeholder="%" />
                )}
              </Field>
              <Field label="Multa e juros por atraso">
                <Escolhas rotulo="Multa e juros" opcoes={[`Padrão (${MULTA_PADRAO}% + ${JUROS_PADRAO}% ao mês)`, 'Personalizar']}
                  marcadas={[encargosProprios ? 'Personalizar' : `Padrão (${MULTA_PADRAO}% + ${JUROS_PADRAO}% ao mês)`]}
                  onChange={(m) => { const p = m[0] === 'Personalizar'; setEncargosProprios(p); if (!p) { setMultaPct(String(MULTA_PADRAO)); setJurosPct(String(JUROS_PADRAO)) } }} />
                {encargosProprios && (
                  <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                    <label style={{ fontSize: 13, color: '#334155' }}>Multa (%)<input inputMode="decimal" value={multaPct} onChange={(e) => setMultaPct(e.target.value)} style={{ ...INPUT, width: 110, display: 'block', marginTop: 4 }} /></label>
                    <label style={{ fontSize: 13, color: '#334155' }}>Juros ao mês (%)<input inputMode="decimal" value={jurosPct} onChange={(e) => setJurosPct(e.target.value)} style={{ ...INPUT, width: 110, display: 'block', marginTop: 4 }} /></label>
                  </div>
                )}
              </Field>
              <Field label="Repasse ao proprietário">
                <Escolhas rotulo="Repasse ao proprietário"
                  opcoes={[...REPASSE_OPCOES.map((r) => r.rotulo), ...(REPASSE_OPCOES.some((r) => r.dias === repasseDias) ? [] : [rotuloRepasse(repasseDias)])]}
                  marcadas={[rotuloRepasse(repasseDias)]}
                  onChange={(m) => { const r = REPASSE_OPCOES.find((x) => x.rotulo === m[0]); if (r) setRepasseDias(r.dias) }} />
              </Field>
            </div>
          </div>
        )}

        {/* Dados do Proprietário (para notificações de chamados de locação) */}
        {tipo === 'locacao' && (
          <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
              Proprietário <span style={{ fontSize: 11, color: 'var(--color-muted)', textTransform: 'none', letterSpacing: 0 }}>(avisos e repasse)</span>
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <Field label="Nome">
                <input value={propNome} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropNome(e.target.value)} style={INPUT} placeholder="Nome do proprietário" />
              </Field>
              <Field label="WhatsApp">
                <input value={propPhone} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropPhone(e.target.value)} style={INPUT} placeholder="(11) 99999-9999" />
              </Field>
              <Field label="E-mail">
                <input type="email" value={propEmail} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropEmail(e.target.value)} style={INPUT} placeholder="email@proprietario.com" />
              </Field>
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <BlocoRepasse valor={cad} onChange={setCad} />
              <BlocoConsumo valor={cad} onChange={setCad} />
            </div>
          </div>
        )}

        {/* Observações */}
        <Field label="Observações">
          <textarea
            value={observacoes}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setObservacoes(e.target.value)}
            rows={3}
            style={{ ...INPUT, resize: 'vertical' }}
            placeholder="Combinados, notas adicionais..."
          />
        </Field>

        {error && <p style={{ fontSize: 12, color: '#DC2626' }}>{error}</p>}

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', position: 'sticky', bottom: -28, zIndex: 1, backgroundColor: '#FFFFFF', borderTop: '1px solid #E2E8F0', margin: '4px -28px -28px', padding: '14px 28px' }}>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: '1px solid #CBD5E1',
              borderRadius: 8,
              padding: '12px 22px',
              minHeight: 46,
              fontSize: 15,
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={handleSalvar}
            disabled={loading}
            style={{
              background: loading ? 'rgba(29,78,216,0.5)' : 'var(--color-gold)',
              border: 'none',
              borderRadius: 8,
              padding: '12px 22px',
              minHeight: 46,
              fontSize: 15,
              fontWeight: 600,
              color: '#FFFFFF',
              cursor: loading ? 'default' : 'pointer',
            }}
          >
            {loading ? 'Salvando...' : isEdicao ? 'Salvar alterações' : 'Criar contrato'}
          </button>
        </div>
      </div>
    </div>
  )
}
