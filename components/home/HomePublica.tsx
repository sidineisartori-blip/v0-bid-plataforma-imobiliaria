'use client'
import { regrasDoTipo } from '@/lib/tipos-imovel'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

// Roteiro de captacao do PRD 3.3
const TIPOS = ['Residencial', 'Comercial', 'Terreno', 'Rural', 'Temporada']
const PRAZOS = ['Urgente (até 1 mês)', 'Até 3 meses', 'Até 6 meses', 'Sem prazo definido']

const cor = {
  fundo: '#F4F6FA', card: '#FFFFFF', borda: '#EEF2F6', texto: '#0F172A', mudo: '#64748B', ouro: '#1D4ED8', erro: '#DC2626',
}
const input: React.CSSProperties = {
  width: '100%', background: '#F8FAFC', border: `1px solid ${cor.borda}`, borderRadius: 8,
  color: cor.texto, padding: '10px 12px', fontSize: 14, outline: 'none', boxSizing: 'border-box',
}
const label: React.CSSProperties = { display: 'block', fontSize: 12, color: cor.mudo, marginBottom: 6 }

type Aba = 'imovel' | 'busca'

function numero(v: string) {
  const n = Number(v.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : undefined
}
function inteiro(v: string) {
  const n = parseInt(v, 10)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** embutido: só o formulário (dentro do site do BID, que já tem cabeçalho e título). */
export default function HomePublica({ embutido = false }: { embutido?: boolean } = {}) {
  const router = useRouter()
  const [aba, setAba] = useState<Aba>('busca')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  const [f, setF] = useState<Record<string, string | boolean>>({
    negocio: 'Venda', tipo: 'Residencial', prazo: PRAZOS[1],
    piscina: false, mobiliado: false, quintal: false, optin: false,
  })
  const set = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }))
  const t = (k: string) => (f[k] as string) || ''
  // Campos que existem no tipo escolhido (terreno nao tem quartos etc.)
  const regras = regrasDoTipo(t('tipo'))

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const whatsapp = t('whatsapp').replace(/\D/g, '')
    const base = { nome: t('nome'), whatsapp, email: t('email'), cidade: t('cidade'), observacoes: t('obs') || undefined, whatsapp_optin: !!f.optin }

    const dados = aba === 'imovel'
      ? {
          ...base,
          tipo_negocio: t('negocio') === 'Venda' ? 'Venda' : 'Locação',
          tipo_imovel: t('tipo'),
          bairro: t('bairro') || undefined,
          endereco: t('endereco') || undefined,
          valor: numero(t('valor')),
          quartos: regras.quartos ? inteiro(t('quartos')) : null, banheiros: regras.banheiros ? inteiro(t('banheiros')) : null, vagas: regras.vagas ? inteiro(t('vagas')) : null,
          piscina: regras.piscina && !!f.piscina, mobiliado: regras.mobiliado && !!f.mobiliado, quintal: regras.quintal && !!f.quintal,
        }
      : {
          ...base,
          tipo_negocio: t('negocio') === 'Venda' ? 'Comprar' : 'Alugar',
          tipo_imovel: t('tipo'),
          bairros_desejados: t('bairros').split(',').map((b) => b.trim()).filter(Boolean),
          bairro_desejado: t('bairros') || undefined,
          valor_max: numero(t('valor')),
          quartos: regras.quartos ? inteiro(t('quartos')) : null, banheiros: regras.banheiros ? inteiro(t('banheiros')) : null, vagas: regras.vagas ? inteiro(t('vagas')) : null,
          prazo: t('prazo'),
          quer_piscina: regras.piscina && !!f.piscina, quer_mobiliado: regras.mobiliado && !!f.mobiliado, quer_quintal: regras.quintal && !!f.quintal,
        }

    try {
      const res = await fetch('/api/public/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: aba, dados }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        const det = j.details ? Object.values(j.details).flat().join(' · ') : ''
        throw new Error(det || j.error || 'Não foi possível enviar.')
      }
      if (j.gestorUrl) { router.push(j.gestorUrl); return }
      setSucesso(j.semCorretor
        ? j.message
        : aba === 'busca'
          ? 'Pedido recebido! Um corretor credenciado vai entrar em contato pelo WhatsApp.'
          : 'Imóvel recebido! O corretor responsável vai entrar em contato pelo WhatsApp.')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao enviar.')
    } finally {
      setEnviando(false)
    }
  }

  const chk = (k: string, txt: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: cor.texto, cursor: 'pointer' }}>
      <input type="checkbox" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} /> {txt}
    </label>
  )

  return (
    <main style={embutido ? { color: cor.texto } : { minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '0 16px 64px' }}>
      {!embutido && (<>
      <header style={{ maxWidth: 960, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 0' }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: cor.ouro, letterSpacing: '0.12em' }}>BID</span>
        <Link href="/login" style={{ fontSize: 13, color: cor.mudo, textDecoration: 'none' }}>Sou corretor · Entrar</Link>
      </header>

      <section style={{ maxWidth: 720, margin: '32px auto 28px', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 5vw, 44px)', lineHeight: 1.15, margin: 0 }}>
          Balcão Imobiliário Digital
        </h1>
        <p style={{ color: cor.mudo, fontSize: 16, lineHeight: 1.6, marginTop: 14 }}>
          Diga o que você procura ou o que quer anunciar. Corretores credenciados cruzam sua necessidade com o mercado
          e seus dados só são compartilhados quando há interesse dos dois lados.
        </p>
      </section>
      </>)}

      <section style={{ maxWidth: 640, margin: '0 auto', background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8 }}>
        <div role="tablist" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: `1px solid ${cor.borda}` }}>
          {([['busca', 'Quero um imóvel'], ['imovel', 'Quero anunciar meu imóvel']] as [Aba, string][]).map(([k, txt]) => (
            <button
              key={k} role="tab" aria-selected={aba === k} type="button"
              onClick={() => { setAba(k); setSucesso(''); setErro('') }}
              style={{
                padding: '14px 8px', fontSize: 14, fontWeight: 600, cursor: 'pointer', border: 'none',
                background: aba === k ? 'rgba(29,78,216,0.12)' : 'transparent',
                color: aba === k ? cor.ouro : cor.mudo,
                borderBottom: aba === k ? `2px solid ${cor.ouro}` : '2px solid transparent',
              }}
            >{txt}</button>
          ))}
        </div>

        {sucesso ? (
          <div style={{ padding: 32, textAlign: 'center' }}>
            <p style={{ fontSize: 18, margin: 0 }}>{sucesso}</p>
            <button type="button" onClick={() => setSucesso('')} style={{ marginTop: 20, background: 'transparent', color: cor.ouro, border: `1px solid ${cor.ouro}`, padding: '8px 18px', borderRadius: 8, cursor: 'pointer' }}>
              Enviar outro
            </button>
          </div>
        ) : (
          <form onSubmit={enviar} style={{ padding: 20, display: 'grid', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
              <div>
                <label style={label} htmlFor="negocio">{aba === 'busca' ? 'Comprar ou alugar' : 'Venda ou locação'}</label>
                <select id="negocio" style={input} value={t('negocio')} onChange={(e) => set('negocio', e.target.value)}>
                  <option value="Venda">{aba === 'busca' ? 'Comprar' : 'Venda'}</option>
                  <option value="Locacao">{aba === 'busca' ? 'Alugar' : 'Locação'}</option>
                </select>
              </div>
              <div>
                <label style={label} htmlFor="tipo">Tipo do imóvel</label>
                <select id="tipo" style={input} value={t('tipo')} onChange={(e) => set('tipo', e.target.value)}>
                  {TIPOS.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
              <div>
                <label style={label} htmlFor="cidade">Cidade *</label>
                <input id="cidade" required style={input} value={t('cidade')} onChange={(e) => set('cidade', e.target.value)} />
              </div>
              {aba === 'busca' ? (
                <div>
                  <label style={label} htmlFor="bairros">Bairros (separe por vírgula; vazio = todos)</label>
                  <input id="bairros" style={input} value={t('bairros')} onChange={(e) => set('bairros', e.target.value)} />
                </div>
              ) : (
                <div>
                  <label style={label} htmlFor="bairro">Bairro</label>
                  <input id="bairro" style={input} value={t('bairro')} onChange={(e) => set('bairro', e.target.value)} />
                </div>
              )}
            </div>

            {aba === 'imovel' && (
              <div>
                <label style={label} htmlFor="endereco">Endereço completo</label>
                <input id="endereco" style={input} value={t('endereco')} onChange={(e) => set('endereco', e.target.value)} />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 12 }}>
              {([['quartos', 'Quartos'], ['banheiros', 'Banheiros'], ['vagas', 'Vagas']] as const).filter(([k]) => regras[k]).map(([k, txt]) => (
                <div key={k}>
                  <label style={label} htmlFor={k}>{txt}</label>
                  <input id={k} inputMode="numeric" style={input} value={t(k)} onChange={(e) => set(k, e.target.value.replace(/\D/g, ''))} />
                </div>
              ))}
              <div>
                <label style={label} htmlFor="valor">{aba === 'busca' ? 'Orçamento máx. (R$)' : 'Preço (R$) *'}</label>
                <input id="valor" inputMode="numeric" required={aba === 'imovel'} style={input} value={t('valor')} onChange={(e) => set('valor', e.target.value.replace(/[^\d.,]/g, ''))} />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
              {regras.mobiliado && chk('mobiliado', 'Mobiliado')}{regras.piscina && chk('piscina', 'Piscina')}{regras.quintal && chk('quintal', 'Quintal')}
            </div>

            {aba === 'busca' && (
              <div>
                <label style={label} htmlFor="prazo">Prazo</label>
                <select id="prazo" style={input} value={t('prazo')} onChange={(e) => set('prazo', e.target.value)}>
                  {PRAZOS.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
            )}

            <div>
              <label style={label} htmlFor="obs">Observações</label>
              <textarea id="obs" rows={2} style={{ ...input, resize: 'vertical' }} value={t('obs')} onChange={(e) => set('obs', e.target.value)} />
            </div>

            <div style={{ borderTop: `1px solid ${cor.borda}`, paddingTop: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div>
                <label style={label} htmlFor="nome">Seu nome *</label>
                <input id="nome" required minLength={3} style={input} value={t('nome')} onChange={(e) => set('nome', e.target.value)} />
              </div>
              <div>
                <label style={label} htmlFor="whatsapp">WhatsApp com DDD *</label>
                <input id="whatsapp" required inputMode="tel" style={input} value={t('whatsapp')} onChange={(e) => set('whatsapp', e.target.value)} />
              </div>
              <div>
                <label style={label} htmlFor="email">E-mail</label>
                <input id="email" type="email" style={input} value={t('email')} onChange={(e) => set('email', e.target.value)} />
              </div>
            </div>

            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, color: cor.texto, cursor: 'pointer', lineHeight: 1.5 }}>
              <input type="checkbox" checked={!!f.optin} onChange={(e) => set('optin', e.target.checked)} style={{ marginTop: 3 }} />
              Quero receber pelo WhatsApp avisos do BID sobre imóveis ou clientes compatíveis. Posso cancelar quando quiser respondendo SAIR.
            </label>

            {erro && <p role="alert" style={{ color: cor.erro, fontSize: 13, margin: 0 }}>{erro}</p>}

            <button type="submit" disabled={enviando} style={{ background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 8, padding: '12px 16px', fontSize: 15, fontWeight: 700, cursor: 'pointer', opacity: enviando ? 0.6 : 1 }}>
              {enviando ? 'Enviando...' : aba === 'busca' ? 'Enviar meu pedido' : 'Cadastrar meu imóvel'}
            </button>
            <p style={{ fontSize: 11, color: cor.mudo, margin: 0, lineHeight: 1.5 }}>
              Ao enviar, você concorda com os <Link href="/termos" style={{ color: cor.mudo }}>termos</Link> e a{' '}
              <Link href="/privacidade" style={{ color: cor.mudo }}>política de privacidade</Link>. Seus dados de contato só são
              revelados a outro corretor depois de aceite mútuo.
            </p>
          </form>
        )}
      </section>
    </main>
  )
}
