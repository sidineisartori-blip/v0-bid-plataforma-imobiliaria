'use client'

import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'

const TIPOS = ['Casa', 'Apartamento', 'Terreno', 'Chácara', 'Comercial', 'Outro']
const FAIXAS_VENDA = [
  { valor: 200000, rotulo: 'Até R$ 200 mil' },
  { valor: 400000, rotulo: 'R$ 200 a 400 mil' },
  { valor: 700000, rotulo: 'R$ 400 a 700 mil' },
  { valor: 1000000, rotulo: 'R$ 700 mil a 1 milhão' },
  { valor: 1500000, rotulo: 'Acima de R$ 1 milhão' },
  { valor: 1, rotulo: 'Não sei, quero avaliação' },
]
const FAIXAS_ALUGUEL = [
  { valor: 1000, rotulo: 'Até R$ 1.000' },
  { valor: 1800, rotulo: 'R$ 1.000 a 1.800' },
  { valor: 3000, rotulo: 'R$ 1.800 a 3.000' },
  { valor: 4500, rotulo: 'Acima de R$ 3.000' },
  { valor: 1, rotulo: 'Não sei, quero avaliação' },
]

export interface PedidoOferta {
  id: string
  resumo: string
  negocio: 'Venda' | 'Locação'
  tipo: string
  cidade: string
}

export function FormAnunciar({
  corretorId,
  cidadePadrao,
  cidades,
  pedido,
}: {
  corretorId: string
  cidadePadrao: string
  cidades: string[]
  pedido?: PedidoOferta
}) {
  const [negocio, setNegocio] = useState<'Venda' | 'Locação'>(pedido?.negocio ?? 'Venda')
  const [tipo, setTipo] = useState(pedido?.tipo || 'Casa')
  const tipos = TIPOS.includes(tipo) ? TIPOS : [tipo, ...TIPOS]
  const [faixa, setFaixa] = useState<number | null>(null)
  const [cidade, setCidade] = useState(pedido?.cidade || cidadePadrao)
  const [bairro, setBairro] = useState('')
  const [nome, setNome] = useState('')
  const [whats, setWhats] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'ok'>('livre')
  const [erro, setErro] = useState('')
  const faixas = negocio === 'Venda' ? FAIXAS_VENDA : FAIXAS_ALUGUEL

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const digitos = whats.replace(/\D/g, '')
    if (!faixa) return setErro('Escolha uma faixa de valor.')
    if (nome.trim().length < 3) return setErro('Digite seu nome.')
    if (digitos.length < 10 || digitos.length > 11) return setErro('Digite o WhatsApp com DDD.')
    setErro('')
    setEstado('enviando')
    const rotulo = faixas.find((f) => f.valor === faixa)?.rotulo
    try {
      const res = await fetch('/api/public/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'imovel',
          corretorId,
          dados: {
            nome: nome.trim(),
            whatsapp: digitos,
            tipo_negocio: negocio,
            tipo_imovel: tipo,
            cidade,
            bairro: bairro || undefined,
            valor: faixa,
            pedido_id: pedido?.id,
            observacoes: `Anúncio pelo site — faixa informada: ${rotulo}`,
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
      <div className="rounded-3xl bg-emerald-50 p-8 text-emerald-900 flex gap-4">
        <CheckCircle2 className="w-7 h-7 shrink-0" aria-hidden />
        <div>
          <p className="text-lg font-semibold">Recebemos seu imóvel!</p>
          <p className="mt-1">Vamos chamar você no WhatsApp para combinar a avaliação e as fotos.</p>
        </div>
      </div>
    )
  }

  const botao = (ativo: boolean) =>
    `h-10 px-4 rounded-full text-sm font-medium border ${
      ativo ? 'border-[var(--im-pri)] bg-[var(--im-pri-claro)] text-[var(--im-pri)]' : 'border-[var(--im-borda)] text-[var(--im-txt)] hover:border-[var(--im-muted)]'
    }`

  return (
    <form onSubmit={enviar} className={`space-y-6 ${pedido ? '' : 'rounded-3xl border border-[var(--im-borda)] bg-white p-6 sm:p-8'}`}>
      {pedido && (
        <div className="rounded-2xl bg-[var(--im-pri-claro)] p-4 text-sm text-[var(--im-ink)]">
          Você está oferecendo seu imóvel para <strong>{pedido.resumo}</strong>. Vamos avaliar e apresentar a essa pessoa.
        </div>
      )}
      <Grupo titulo="O que você quer fazer?">
        {(['Venda', 'Locação'] as const).map((n) => (
          <button key={n} type="button" className={botao(negocio === n)} onClick={() => { setNegocio(n); setFaixa(null) }}>
            {n === 'Venda' ? 'Vender' : 'Alugar'}
          </button>
        ))}
      </Grupo>
      <Grupo titulo="Tipo do imóvel">
        {tipos.map((t) => (
          <button key={t} type="button" className={botao(tipo === t)} onClick={() => setTipo(t)}>{t}</button>
        ))}
      </Grupo>
      <Grupo titulo={negocio === 'Venda' ? 'Quanto acha que vale?' : 'Aluguel esperado'}>
        {faixas.map((f) => (
          <button key={f.rotulo} type="button" className={botao(faixa === f.valor)} onClick={() => setFaixa(f.valor)}>{f.rotulo}</button>
        ))}
      </Grupo>
      <div className="grid sm:grid-cols-2 gap-3">
        <select value={cidade} onChange={(e) => setCidade(e.target.value)} className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px] bg-white">
          {[...new Set([cidade, cidadePadrao, ...cidades])].filter(Boolean).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro (opcional)" className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px]" />
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" autoComplete="name" className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px]" />
        <input value={whats} onChange={(e) => setWhats(e.target.value)} placeholder="WhatsApp com DDD" inputMode="tel" autoComplete="tel" className="h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px]" />
      </div>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button type="submit" disabled={estado === 'enviando'} className="w-full sm:w-auto h-12 px-8 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white font-semibold">
        {estado === 'enviando' ? 'Enviando…' : 'Quero anunciar'}
      </button>
    </form>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-[var(--im-ink)] mb-2.5">{titulo}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
