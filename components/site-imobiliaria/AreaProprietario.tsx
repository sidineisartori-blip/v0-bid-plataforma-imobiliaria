'use client'

/**
 * Relatório do proprietário: como o imóvel está indo (site, clientes compatíveis no BID,
 * visitas e propostas) e pedidos rápidos ao corretor, com escolhas prontas.
 */
import { useState } from 'react'
import { CalendarCheck, Eye, FileText, MessageCircle, Star, Users } from 'lucide-react'
import { Modal } from './Modal'

export interface ImovelRelatorio {
  id: string
  titulo: string
  codigo: string | null
  local: string
  preco: string
  foto: string | null
  situacao: { rotulo: string; tom: 'ok' | 'alerta' | 'neutro' }
  link: string | null
  anunciadoEm: string
  visualizacoes: number
  visualizacoes30: number
  contatos: number
  contatos30: number
  compativeis: number
  visitas: { data: string; status: string; interesse: number | null; feedback: string | null }[]
  propostas: { data: string; valor: number; forma: string | null; status: string; autor: string }[]
  semanas: { inicio: string; visualizacoes: number; contatos: number }[]
}

const STATUS_VISITA: Record<string, string> = { agendada: 'Agendada', realizada: 'Realizada', cancelada: 'Cancelada', nao_compareceu: 'Visitante não compareceu' }
const STATUS_PROPOSTA: Record<string, string> = { enviada: 'Em análise', contraproposta: 'Contraproposta', aceita: 'Aceita', recusada: 'Recusada', expirada: 'Expirada', retirada: 'Retirada' }
const FORMA: Record<string, string> = { a_vista: 'À vista', financiamento: 'Financiamento', fgts: 'FGTS', permuta: 'Permuta', consorcio: 'Consórcio', misto: 'Misto', outro: 'Outra forma' }
const PEDIDOS = [
  { k: 'preco', r: 'Quero conversar sobre o preço' },
  { k: 'fotos', r: 'Quero atualizar fotos ou informações' },
  { k: 'pausar', r: 'Quero pausar o anúncio' },
  { k: 'negociado', r: 'Já vendi ou aluguei o imóvel' },
]

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const dataCurta = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const num = (n: number) => n.toLocaleString('pt-BR')

export function AreaProprietario({ token, nome, imoveis, whatsCorretor, nomeSite }: { token: string; nome: string; imoveis: ImovelRelatorio[]; whatsCorretor: string | null; nomeSite: string }) {
  const [pedindo, setPedindo] = useState<ImovelRelatorio | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')

  const pedir = async (pedido: string) => {
    if (!pedindo) return
    setOcupado(true)
    try {
      const res = await fetch(`/api/site/proprietario/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ imovel_id: pedindo.id, pedido }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || 'Não foi possível enviar agora.')
      setAviso(`Pedido enviado para ${nomeSite}. Vamos falar com você pelo WhatsApp.`)
      setPedindo(null)
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível enviar agora.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--im-pri)]">Meu imóvel</p>
      <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-[var(--im-ink)] tracking-tight">Olá{nome ? `, ${nome}` : ''}!</h1>
      <p className="mt-2 text-lg text-[var(--im-txt)] max-w-2xl">Aqui você acompanha como {imoveis.length > 1 ? 'os seus imóveis estão' : 'o seu imóvel está'} indo: quem viu, quem chamou, visitas e propostas.</p>
      {whatsCorretor && (
        <a href={whatsCorretor} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#25D366] hover:brightness-95 text-white font-semibold">
          <MessageCircle className="w-4 h-4" aria-hidden /> Falar com {nomeSite}
        </a>
      )}
      {aviso && <p role="status" className="mt-5 rounded-xl bg-[var(--im-pri-claro)] text-[var(--im-ink)] px-4 py-3">{aviso}</p>}

      <div className="mt-8 space-y-8">
        {imoveis.map((im) => (
          <article key={im.id} className="rounded-3xl border border-[var(--im-borda)] bg-white overflow-hidden">
            <div className="flex flex-col sm:flex-row">
              <div className="sm:w-64 shrink-0 aspect-[4/3] sm:aspect-auto bg-[var(--im-bg-2)]">
                {im.foto && <img src={im.foto} alt="" className="w-full h-full object-cover" />}
              </div>
              <div className="p-5 sm:p-6 flex-1 min-w-0">
                <Situacao {...im.situacao} />
                <h2 className="mt-2 text-xl sm:text-2xl font-bold text-[var(--im-ink)]">{im.titulo}</h2>
                <p className="text-[var(--im-txt)]">{im.local}{im.codigo ? ` · Cód. ${im.codigo}` : ''}</p>
                <p className="mt-2 text-lg font-bold text-[var(--im-ink)]">{im.preco}</p>
                <p className="text-sm text-[var(--im-muted)]">Cadastrado em {dataCurta(im.anunciadoEm)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {im.link && <a href={im.link} className="inline-flex items-center h-10 px-4 rounded-full border border-[var(--im-borda)] text-sm font-medium text-[var(--im-ink)] hover:bg-[var(--im-bg-2)]">Ver anúncio no site</a>}
                  <button type="button" onClick={() => setPedindo(im)} className="inline-flex items-center h-10 px-4 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white text-sm font-semibold">Pedir algo ao corretor</button>
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--im-borda)] p-5 sm:p-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Numero icone={Eye} valor={im.visualizacoes} rotulo="Visualizações no site" detalhe={`${num(im.visualizacoes30)} nos últimos 30 dias`} />
                <Numero icone={MessageCircle} valor={im.contatos} rotulo="Contatos pelo anúncio" detalhe={`${num(im.contatos30)} nos últimos 30 dias`} />
                <Numero icone={Users} valor={im.compativeis} rotulo="Clientes procurando parecido" detalhe="Pedidos ativos no BID compatíveis" />
                <Numero icone={CalendarCheck} valor={im.visitas.filter((v) => v.status === 'realizada').length} rotulo="Visitas realizadas" detalhe={`${im.visitas.filter((v) => v.status === 'agendada').length} agendada(s)`} />
              </div>
              <Grafico semanas={im.semanas} />

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <section>
                  <h3 className="font-semibold text-[var(--im-ink)]">Visitas</h3>
                  {im.visitas.length ? (
                    <ul className="mt-2 divide-y divide-[var(--im-borda)]">
                      {im.visitas.slice(0, 10).map((v, k) => (
                        <li key={k} className="py-2.5">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="text-[var(--im-ink)] font-medium">{dataCurta(v.data)}</span>
                            <span className="text-[var(--im-muted)]">{STATUS_VISITA[v.status] || v.status}</span>
                          </div>
                          {v.interesse ? <Estrelas n={v.interesse} /> : null}
                          {v.feedback && <p className="mt-1 text-sm text-[var(--im-txt)]">“{v.feedback}”</p>}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-[var(--im-txt)]">Nenhuma visita registrada ainda.</p>}
                </section>
                <section>
                  <h3 className="font-semibold text-[var(--im-ink)]">Propostas</h3>
                  {im.propostas.length ? (
                    <ul className="mt-2 divide-y divide-[var(--im-borda)]">
                      {im.propostas.slice(0, 10).map((p, k) => (
                        <li key={k} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                          <span>
                            <span className="block font-semibold text-[var(--im-ink)]">{brl(p.valor)}{p.autor === 'proprietario' ? ' (sua contraproposta)' : ''}</span>
                            <span className="text-[var(--im-muted)]">{dataCurta(p.data)}{p.forma ? ` · ${FORMA[p.forma] || p.forma}` : ''}</span>
                          </span>
                          <span className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--im-bg-2)] text-[var(--im-txt)] text-xs font-semibold">{STATUS_PROPOSTA[p.status] || p.status}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-[var(--im-txt)]">Nenhuma proposta ainda. Quando chegar uma, ela aparece aqui.</p>}
                </section>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal aberto={!!pedindo} onFechar={() => setPedindo(null)} titulo="Pedir algo ao corretor">
        <div className="space-y-3">
          <p className="text-[var(--im-txt)]">Escolha o que você precisa. {nomeSite} recebe o pedido e fala com você pelo WhatsApp.</p>
          {PEDIDOS.map((p) => (
            <button key={p.k} type="button" disabled={ocupado} onClick={() => pedir(p.k)} className="w-full h-12 rounded-2xl border border-[var(--im-borda)] text-left px-4 font-medium text-[var(--im-ink)] hover:bg-[var(--im-bg-2)] disabled:opacity-60">{p.r}</button>
          ))}
        </div>
      </Modal>
    </div>
  )
}

function Situacao({ rotulo, tom }: { rotulo: string; tom: 'ok' | 'alerta' | 'neutro' }) {
  const cor = tom === 'ok' ? 'bg-emerald-50 text-emerald-700' : tom === 'alerta' ? 'bg-amber-50 text-amber-700' : 'bg-[var(--im-bg-2)] text-[var(--im-muted)]'
  return <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${cor}`}>{rotulo}</span>
}

function Numero({ icone: I, valor, rotulo, detalhe }: { icone: typeof Eye; valor: number; rotulo: string; detalhe: string }) {
  return (
    <div className="rounded-2xl bg-[var(--im-bg-2)] p-4">
      <I className="w-5 h-5 text-[var(--im-pri)]" aria-hidden />
      <p className="mt-2 text-2xl font-bold text-[var(--im-ink)]">{num(valor)}</p>
      <p className="text-sm font-medium text-[var(--im-ink)] leading-tight">{rotulo}</p>
      <p className="mt-0.5 text-xs text-[var(--im-muted)]">{detalhe}</p>
    </div>
  )
}

function Estrelas({ n }: { n: number }) {
  return (
    <span className="mt-1 flex items-center gap-0.5" aria-label={`Interesse do visitante: ${n} de 5`}>
      {[1, 2, 3, 4, 5].map((k) => <Star key={k} className={`w-3.5 h-3.5 ${k <= n ? 'fill-amber-400 text-amber-400' : 'text-[var(--im-borda)]'}`} aria-hidden />)}
    </span>
  )
}

function Grafico({ semanas }: { semanas: ImovelRelatorio['semanas'] }) {
  const max = Math.max(1, ...semanas.map((s) => s.visualizacoes))
  const total = semanas.reduce((a, s) => a + s.visualizacoes, 0)
  return (
    <div className="mt-5">
      <p className="text-sm font-semibold text-[var(--im-ink)] flex items-center gap-2"><FileText className="w-4 h-4 text-[var(--im-pri)]" aria-hidden /> Visualizações por semana (últimas 8)</p>
      {total === 0 ? (
        <p className="mt-2 text-sm text-[var(--im-txt)]">A contagem começou agora. Os números aparecem aqui conforme as pessoas abrirem o anúncio.</p>
      ) : (
        <div className="mt-3 flex items-end gap-2 h-28" role="img" aria-label={`Visualizações por semana: ${semanas.map((s) => s.visualizacoes).join(', ')}`}>
          {semanas.map((s) => (
            <div key={s.inicio} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[11px] text-[var(--im-muted)]">{s.visualizacoes || ''}</span>
              <div className="w-full rounded-t-md bg-[var(--im-pri)]" style={{ height: `${Math.max(3, (s.visualizacoes / max) * 80)}%` }} />
              <span className="text-[10px] text-[var(--im-muted)]">{new Date(s.inicio + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
