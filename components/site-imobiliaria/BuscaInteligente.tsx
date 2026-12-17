'use client'

/**
 * Busca Inteligente: o cliente conta o que procura e o BID cruza o perfil com a carteira
 * (inclusive imóveis que ainda vão entrar) e avisa pelo WhatsApp. Gera um pedido de busca
 * (solicitação) com consentimento de WhatsApp — o cruzamento é o mesmo do painel.
 */
import { useMemo, useState } from 'react'
import { BellRing, CheckCircle2, Sparkles } from 'lucide-react'
import { Modal } from './Modal'
import type { OpcoesBusca } from './BuscaInicio'

export const TIPOS_PADRAO = ['Casa', 'Apartamento', 'Terreno', 'Chácara', 'Comercial']
export const VALORES = {
  Comprar: [
    { v: 250000, r: 'Até R$ 250 mil' },
    { v: 400000, r: 'Até R$ 400 mil' },
    { v: 600000, r: 'Até R$ 600 mil' },
    { v: 900000, r: 'Até R$ 900 mil' },
    { v: 1500000, r: 'Até R$ 1,5 mi' },
    { v: 0, r: 'Acima disso' },
  ],
  Alugar: [
    { v: 1000, r: 'Até R$ 1.000' },
    { v: 1500, r: 'Até R$ 1.500' },
    { v: 2200, r: 'Até R$ 2.200' },
    { v: 3500, r: 'Até R$ 3.500' },
    { v: 0, r: 'Acima disso' },
  ],
}

export function BuscaInteligente({
  corretorId,
  opcoes,
  cidadePadrao,
  variante = 'banner',
}: {
  corretorId: string
  opcoes: OpcoesBusca
  cidadePadrao?: string
  variante?: 'banner' | 'faixa'
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      {variante === 'banner' ? (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="group relative w-full h-full text-left overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--im-pri)] to-[var(--im-ink)] text-white p-7 sm:p-9 flex flex-col"
        >
          <span className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-white/15 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" aria-hidden /> Busca inteligente
          </span>
          <span className="mt-5 text-[26px] sm:text-[32px] font-bold leading-tight tracking-tight">
            Diga o que você precisa.
            <br />A gente encontra por você.
          </span>
          <span className="mt-3 text-white/80 leading-relaxed max-w-md">
            Preencha seu perfil em 1 minuto. Nosso sistema cruza com todos os imóveis da carteira, inclusive os que ainda nem foram
            anunciados, e avisa você no WhatsApp quando aparecer o imóvel certo.
          </span>
          <ul className="mt-5 space-y-1.5 text-sm text-white/85">
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> Sem ficar procurando todo dia</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> Você fica sabendo dos imóveis novos assim que entram</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden /> Grátis e sem compromisso</li>
          </ul>
          <span className="mt-auto pt-7">
            <span className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[var(--im-ink)] font-semibold group-hover:gap-3 transition-all">
              <BellRing className="w-4 h-4" aria-hidden /> Ativar minha busca inteligente
            </span>
          </span>
        </button>
      ) : (
        <div className="rounded-3xl bg-[var(--im-pri-claro)] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex gap-4">
            <span className="grid place-items-center w-12 h-12 shrink-0 rounded-2xl bg-[var(--im-pri)] text-white">
              <Sparkles className="w-6 h-6" aria-hidden />
            </span>
            <div>
              <p className="text-lg font-bold text-[var(--im-ink)]">Não achou o que procura? Ative a Busca Inteligente</p>
              <p className="text-[var(--im-txt)]">Conte o que você precisa e avisamos no WhatsApp quando aparecer o imóvel certo.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="shrink-0 h-11 px-6 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold"
          >
            Ativar agora
          </button>
        </div>
      )}
      <Modal aberto={aberto} onFechar={() => setAberto(false)} titulo="Busca inteligente">
        <FormBuscaInteligente corretorId={corretorId} opcoes={opcoes} cidadePadrao={cidadePadrao} />
      </Modal>
    </>
  )
}

function FormBuscaInteligente({ corretorId, opcoes, cidadePadrao }: { corretorId: string; opcoes: OpcoesBusca; cidadePadrao?: string }) {
  const [negocio, setNegocio] = useState<'Comprar' | 'Alugar'>('Comprar')
  const tipos = useMemo(() => [...new Set([...TIPOS_PADRAO, ...opcoes.tipos])], [opcoes.tipos])
  const [tipo, setTipo] = useState('Casa')
  const [cidade, setCidade] = useState(cidadePadrao || opcoes.cidades[0] || '')
  const [bairros, setBairros] = useState<string[]>([])
  const [quartos, setQuartos] = useState<number | null>(null)
  const [valor, setValor] = useState<number | null>(null)
  const [nome, setNome] = useState('')
  const [whats, setWhats] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'ok'>('livre')
  const [erro, setErro] = useState('')

  const listaBairros = opcoes.bairrosPorCidade[cidade] || []
  const alternarBairro = (b: string) =>
    setBairros((atual) => (atual.includes(b) ? atual.filter((x) => x !== b) : atual.length < 5 ? [...atual, b] : atual))

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const digitos = whats.replace(/\D/g, '')
    if (valor === null) return setErro('Escolha até quanto pretende pagar.')
    if (nome.trim().length < 3) return setErro('Digite seu nome.')
    if (digitos.length < 10 || digitos.length > 11) return setErro('Digite o WhatsApp com DDD.')
    if (!cidade) return setErro('Escolha a cidade.')
    setErro('')
    setEstado('enviando')
    try {
      const res = await fetch('/api/public/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'busca',
          corretorId,
          dados: {
            nome: nome.trim(),
            whatsapp: digitos,
            whatsapp_optin: true,
            tipo_negocio: negocio,
            tipo_imovel: tipo,
            cidade,
            bairro_desejado: bairros[0],
            bairros_desejados: bairros.length ? bairros : undefined,
            quartos: quartos ?? undefined,
            valor_max: valor || undefined,
            observacoes: 'Busca inteligente pelo site',
          },
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || 'Não foi possível enviar agora.')
      }
      setEstado('ok')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível enviar agora.')
      setEstado('livre')
    }
  }

  if (estado === 'ok') {
    return (
      <div className="text-center py-6">
        <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" aria-hidden />
        <p className="mt-4 text-xl font-bold text-[var(--im-ink)]">Sua busca inteligente está ativa!</p>
        <p className="mt-2 text-[var(--im-txt)] max-w-sm mx-auto">
          Já estamos cruzando seu perfil com nossos imóveis. Assim que aparecer algo com a sua cara, chamamos você no WhatsApp.
        </p>
      </div>
    )
  }

  const chip = (ativo: boolean) =>
    `h-10 px-4 rounded-full text-sm font-medium border transition-colors ${
      ativo ? 'border-[var(--im-pri)] bg-[var(--im-pri-claro)] text-[var(--im-pri)]' : 'border-[var(--im-borda)] text-[var(--im-txt)] hover:border-[var(--im-muted)]'
    }`

  return (
    <form onSubmit={enviar} className="space-y-6">
      <Grupo titulo="Você quer">
        {(['Comprar', 'Alugar'] as const).map((n) => (
          <button key={n} type="button" className={chip(negocio === n)} onClick={() => { setNegocio(n); setValor(null) }}>{n}</button>
        ))}
      </Grupo>
      <Grupo titulo="Tipo de imóvel">
        {tipos.map((t) => (
          <button key={t} type="button" className={chip(tipo === t)} onClick={() => setTipo(t)}>{t}</button>
        ))}
      </Grupo>
      <div>
        <p className="text-sm font-semibold text-[var(--im-ink)] mb-2.5">Cidade</p>
        <select
          value={cidade}
          onChange={(e) => { setCidade(e.target.value); setBairros([]) }}
          className="w-full sm:w-72 h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px] bg-white"
        >
          {opcoes.cidades.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {listaBairros.length > 0 && (
        <Grupo titulo="Bairros preferidos (até 5, opcional)">
          {listaBairros.map((b) => (
            <button key={b} type="button" className={chip(bairros.includes(b))} onClick={() => alternarBairro(b)}>{b}</button>
          ))}
        </Grupo>
      )}
      {!['Terreno', 'Comercial'].includes(tipo) && (
        <Grupo titulo="Quartos">
          {[1, 2, 3, 4].map((q) => (
            <button key={q} type="button" className={chip(quartos === q)} onClick={() => setQuartos(quartos === q ? null : q)}>{q}{q === 4 ? '+' : ''}</button>
          ))}
        </Grupo>
      )}
      <Grupo titulo={negocio === 'Comprar' ? 'Até quanto pretende pagar' : 'Aluguel de até'}>
        {VALORES[negocio].map((f) => (
          <button key={f.r} type="button" className={chip(valor === f.v)} onClick={() => setValor(f.v)}>{f.r}</button>
        ))}
      </Grupo>
      <div className="grid sm:grid-cols-2 gap-3">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" autoComplete="name" className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px]" />
        <input value={whats} onChange={(e) => setWhats(e.target.value)} placeholder="WhatsApp com DDD" inputMode="tel" autoComplete="tel" className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px]" />
      </div>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div>
        <button
          type="submit"
          disabled={estado === 'enviando'}
          className="w-full sm:w-auto h-12 px-8 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white font-semibold inline-flex items-center justify-center gap-2"
        >
          <BellRing className="w-4 h-4" aria-hidden /> {estado === 'enviando' ? 'Ativando…' : 'Ativar minha busca inteligente'}
        </button>
        <p className="mt-2 text-xs text-[var(--im-muted)]">
          Ao ativar, você aceita receber pelo WhatsApp os imóveis que combinarem com seu perfil. Pode pedir para parar quando quiser.
        </p>
      </div>
    </form>
  )
}

export function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-[var(--im-ink)] mb-2.5">{titulo}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
