'use client'

/**
 * Área do cliente: os pedidos de imóvel dele, os imóveis já selecionados e as ações
 * (alterar, encerrar, voltar a procurar). Tudo com escolhas prontas, sem campo livre.
 */
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BellRing, CheckCircle2, MessageCircle, PauseCircle, Pencil, PlayCircle, Search } from 'lucide-react'
import type { ImovelCard } from '@/lib/site/vitrine'
import { CardImovel } from './CardImovel'
import { Modal } from './Modal'
import { Grupo, TIPOS_PADRAO, VALORES } from './BuscaInteligente'
import type { OpcoesBusca } from './BuscaInicio'

export interface PedidoArea {
  id: string
  tipo_negocio: 'Comprar' | 'Alugar'
  tipo_imovel: string
  cidade: string
  bairros: string[]
  quartos: number | null
  valor_max: number | null
  status: string
  criado_em: string
  imoveis: ImovelCard[]
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const data = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

const chip = (ativo: boolean) =>
  `h-10 px-4 rounded-full text-sm font-medium border transition-colors ${
    ativo ? 'border-[var(--im-pri)] bg-[var(--im-pri-claro)] text-[var(--im-pri)]' : 'border-[var(--im-borda)] text-[var(--im-txt)] hover:border-[var(--im-muted)]'
  }`

export function AreaCliente({
  slug, token, nome, pedidos, opcoes, whatsCorretor, nomeSite,
}: {
  slug: string
  token: string
  nome: string
  pedidos: PedidoArea[]
  opcoes: OpcoesBusca
  whatsCorretor: string | null
  nomeSite: string
}) {
  const router = useRouter()
  const [editando, setEditando] = useState<PedidoArea | null>(null)
  const [encerrando, setEncerrando] = useState<PedidoArea | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')

  const agir = async (corpo: object, sucesso: string) => {
    setOcupado(true)
    setAviso('')
    try {
      const res = await fetch(`/api/site/area/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || 'Não foi possível salvar agora.')
      setEditando(null)
      setEncerrando(null)
      setAviso(sucesso)
      router.refresh()
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível salvar agora.')
    } finally {
      setOcupado(false)
    }
  }

  const ativos = pedidos.filter((p) => p.status === 'ativa').length

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--im-pri)]">Minha busca</p>
      <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-[var(--im-ink)] tracking-tight">Olá{nome ? `, ${nome}` : ''}!</h1>
      <p className="mt-2 text-lg text-[var(--im-txt)] max-w-2xl">
        {ativos
          ? `Estamos procurando ${ativos > 1 ? 'os imóveis' : 'o imóvel'} que você pediu. Aqui você acompanha e pode mudar o que procura quando quiser.`
          : 'Suas buscas estão encerradas. Se quiser, é só voltar a procurar.'}
      </p>
      {whatsCorretor && (
        <a href={whatsCorretor} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#25D366] hover:brightness-95 text-white font-semibold">
          <MessageCircle className="w-4 h-4" aria-hidden /> Falar com {nomeSite}
        </a>
      )}
      {aviso && <p role="status" className="mt-5 rounded-xl bg-[var(--im-pri-claro)] text-[var(--im-ink)] px-4 py-3">{aviso}</p>}

      <div className="mt-8 space-y-6">
        {pedidos.map((p) => (
          <article key={p.id} className="rounded-3xl border border-[var(--im-borda)] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Situacao status={p.status} />
                <h2 className="mt-2 text-xl sm:text-2xl font-bold text-[var(--im-ink)]">
                  {p.tipo_imovel} para {p.tipo_negocio === 'Alugar' ? 'alugar' : 'comprar'}
                </h2>
                <p className="mt-1 text-sm text-[var(--im-muted)]">Pedido feito em {data(p.criado_em)}</p>
              </div>
              {p.status === 'ativa' && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setEditando(p)} className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white text-sm font-semibold">
                    <Pencil className="w-4 h-4" aria-hidden /> Alterar o que procuro
                  </button>
                  <button type="button" onClick={() => setEncerrando(p)} className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[var(--im-borda)] text-[var(--im-txt)] text-sm font-medium hover:bg-[var(--im-bg-2)]">
                    <PauseCircle className="w-4 h-4" aria-hidden /> Encerrar busca
                  </button>
                </div>
              )}
              {p.status === 'perdida' && (
                <button type="button" disabled={ocupado} onClick={() => agir({ acao: 'reativar', pedido_id: p.id }, 'Pronto! Voltamos a procurar para você.')} className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white text-sm font-semibold">
                  <PlayCircle className="w-4 h-4" aria-hidden /> Voltar a procurar
                </button>
              )}
            </div>

            <ul className="mt-5 flex flex-wrap gap-2 text-sm">
              <Etiqueta>{p.cidade}</Etiqueta>
              {p.bairros.length > 0 && <Etiqueta>{p.bairros.join(', ')}</Etiqueta>}
              {p.quartos ? <Etiqueta>{p.quartos}+ quartos</Etiqueta> : null}
              <Etiqueta>{p.valor_max ? `Até ${brl(p.valor_max)}` : 'Sem limite de valor'}</Etiqueta>
            </ul>

            <div className="mt-6">
              <h3 className="font-semibold text-[var(--im-ink)]">
                {p.imoveis.length ? `Imóveis selecionados para você (${p.imoveis.length})` : 'Imóveis selecionados para você'}
              </h3>
              {p.imoveis.length ? (
                <div className="mt-3 -mx-1 px-1 flex gap-4 overflow-x-auto sem-barra snap-x pb-2">
                  {p.imoveis.map((i) => (
                    <div key={i.id} className="w-[270px] sm:w-[300px] shrink-0 snap-start">
                      <CardImovel imovel={i} slug={slug} negocio={p.tipo_negocio === 'Alugar' ? 'alugar' : 'comprar'} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 flex gap-2 text-[var(--im-txt)]">
                  <Search className="w-4 h-4 mt-1 shrink-0 text-[var(--im-pri)]" aria-hidden />
                  {p.status === 'ativa'
                    ? 'Ainda não apareceu um imóvel com o seu perfil. Assim que entrar, ele aparece aqui e avisamos você no WhatsApp.'
                    : 'Nenhum imóvel selecionado nesta busca.'}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>

      <Modal aberto={!!editando} onFechar={() => setEditando(null)} titulo="Alterar o que procuro">
        {editando && (
          <FormAlterar pedido={editando} opcoes={opcoes} ocupado={ocupado} onSalvar={(dados) => agir({ acao: 'editar', pedido_id: editando.id, dados }, 'Busca atualizada! Já estamos procurando com o novo perfil.')} />
        )}
      </Modal>
      <Modal aberto={!!encerrando} onFechar={() => setEncerrando(null)} titulo="Encerrar busca">
        {encerrando && (
          <div className="space-y-3">
            <p className="text-[var(--im-txt)]">Paramos de procurar e de enviar avisos sobre esta busca. Você pode voltar a procurar quando quiser. Por quê?</p>
            <button type="button" disabled={ocupado} onClick={() => agir({ acao: 'encerrar', pedido_id: encerrando.id, motivo: 'encontrei' }, 'Busca encerrada. Que bom que encontrou!')} className="w-full h-12 rounded-2xl border border-[var(--im-borda)] text-left px-4 font-medium text-[var(--im-ink)] hover:bg-[var(--im-bg-2)] disabled:opacity-60">
              Já encontrei um imóvel
            </button>
            <button type="button" disabled={ocupado} onClick={() => agir({ acao: 'encerrar', pedido_id: encerrando.id, motivo: 'desisti' }, 'Busca encerrada. Quando quiser, é só voltar a procurar.')} className="w-full h-12 rounded-2xl border border-[var(--im-borda)] text-left px-4 font-medium text-[var(--im-ink)] hover:bg-[var(--im-bg-2)] disabled:opacity-60">
              Desisti por enquanto
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function Situacao({ status }: { status: string }) {
  if (status === 'ativa')
    return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold"><BellRing className="w-3.5 h-3.5" aria-hidden /> Procurando para você</span>
  if (status === 'concluida')
    return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--im-pri-claro)] text-[var(--im-pri)] text-xs font-semibold"><CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> Negócio concluído</span>
  return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--im-bg-2)] text-[var(--im-muted)] text-xs font-semibold"><PauseCircle className="w-3.5 h-3.5" aria-hidden /> Busca encerrada</span>
}

function Etiqueta({ children }: { children: React.ReactNode }) {
  return <li className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] text-[var(--im-txt)]">{children}</li>
}

interface Dados { tipo_negocio: 'Comprar' | 'Alugar'; tipo_imovel: string; cidade: string; bairros: string[]; quartos: number | null; valor_max: number | null }

function FormAlterar({ pedido, opcoes, ocupado, onSalvar }: { pedido: PedidoArea; opcoes: OpcoesBusca; ocupado: boolean; onSalvar: (d: Dados) => void }) {
  const [negocio, setNegocio] = useState(pedido.tipo_negocio)
  const tipos = useMemo(() => [...new Set([...TIPOS_PADRAO, ...opcoes.tipos, pedido.tipo_imovel].filter(Boolean))], [opcoes.tipos, pedido.tipo_imovel])
  const cidades = useMemo(() => [...new Set([...opcoes.cidades, pedido.cidade].filter(Boolean))], [opcoes.cidades, pedido.cidade])
  const [tipo, setTipo] = useState(pedido.tipo_imovel)
  const [cidade, setCidade] = useState(pedido.cidade)
  const [bairros, setBairros] = useState<string[]>(pedido.bairros)
  const [quartos, setQuartos] = useState<number | null>(pedido.quartos ? Math.min(pedido.quartos, 4) : null)
  const [valor, setValor] = useState<number>(pedido.valor_max ?? 0)

  const listaBairros = [...new Set([...(opcoes.bairrosPorCidade[cidade] || []), ...(cidade === pedido.cidade ? pedido.bairros : [])])]
  const faixas = VALORES[negocio]
  const valorAtualFora = negocio === pedido.tipo_negocio && pedido.valor_max && !faixas.some((f) => f.v === pedido.valor_max)
  const alternarBairro = (b: string) => setBairros((a) => (a.includes(b) ? a.filter((x) => x !== b) : a.length < 5 ? [...a, b] : a))

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSalvar({ tipo_negocio: negocio, tipo_imovel: tipo, cidade, bairros, quartos: ['Terreno', 'Comercial'].includes(tipo) ? null : quartos, valor_max: valor || null }) }} className="space-y-6">
      <Grupo titulo="Você quer">
        {(['Comprar', 'Alugar'] as const).map((n) => (
          <button key={n} type="button" className={chip(negocio === n)} onClick={() => { setNegocio(n); if (n !== negocio) setValor(0) }}>{n}</button>
        ))}
      </Grupo>
      <Grupo titulo="Tipo de imóvel">
        {tipos.map((t) => <button key={t} type="button" className={chip(tipo === t)} onClick={() => setTipo(t)}>{t}</button>)}
      </Grupo>
      <div>
        <p className="text-sm font-semibold text-[var(--im-ink)] mb-2.5">Cidade</p>
        <select value={cidade} onChange={(e) => { setCidade(e.target.value); setBairros([]) }} className="w-full sm:w-72 h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px] bg-white">
          {cidades.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {listaBairros.length > 0 && (
        <Grupo titulo="Bairros preferidos (até 5, opcional)">
          {listaBairros.map((b) => <button key={b} type="button" className={chip(bairros.includes(b))} onClick={() => alternarBairro(b)}>{b}</button>)}
        </Grupo>
      )}
      {!['Terreno', 'Comercial'].includes(tipo) && (
        <Grupo titulo="Quartos">
          {[1, 2, 3, 4].map((q) => <button key={q} type="button" className={chip(quartos === q)} onClick={() => setQuartos(quartos === q ? null : q)}>{q}{q === 4 ? '+' : ''}</button>)}
        </Grupo>
      )}
      <Grupo titulo={negocio === 'Comprar' ? 'Até quanto pretende pagar' : 'Aluguel de até'}>
        {valorAtualFora && <button type="button" className={chip(valor === pedido.valor_max)} onClick={() => setValor(pedido.valor_max!)}>Até {brl(pedido.valor_max!)} (atual)</button>}
        {faixas.map((f) => <button key={f.r} type="button" className={chip(valor === f.v)} onClick={() => setValor(f.v)}>{f.r}</button>)}
      </Grupo>
      <button type="submit" disabled={ocupado} className="w-full sm:w-auto h-12 px-8 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white font-semibold">
        {ocupado ? 'Salvando…' : 'Salvar e procurar de novo'}
      </button>
    </form>
  )
}
