'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Escolhas } from '@/components/ui/Escolhas'
import {
  PAPEIS, PAPEL_CONVITE_PADRAO, papeisQuePodeDar, podeGerirEquipe, rotuloPapel,
} from '@/modules/core/equipe/regras/equipe'

export interface Membro {
  membro_id: string
  usuario_id: string
  nome: string
  email: string | null
  papel: string
  status: string
  desde: string
  eu: boolean
}

export interface ConvitePendente {
  id: string
  email: string
  papel: string
  created_at: string
  expira_em: string
}

const botao = 'min-h-[44px] rounded-md px-4 text-[14px] font-semibold disabled:opacity-50'
const data = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Sao_Paulo' })
const idDoRotulo = (r: string) => PAPEIS.find((p) => p.rotulo === r)?.id

/** Equipe: quem faz parte, convites por link (WhatsApp) e papeis por escolha. */
export default function EquipeClient({ orgNome, meuPapel, orgPropria, membros, convites }: {
  orgNome: string
  meuPapel: string | null
  orgPropria: boolean
  membros: Membro[]
  convites: ConvitePendente[]
}) {
  const router = useRouter()
  const gere = podeGerirEquipe(meuPapel)
  const [msg, setMsg] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  // Convite
  const [convidando, setConvidando] = useState(false)
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<string>(PAPEL_CONVITE_PADRAO)
  const [gerado, setGerado] = useState<{ link: string; whatsappUrl: string } | null>(null)
  const [copiado, setCopiado] = useState(false)

  // Edicao de membro
  const [editando, setEditando] = useState<string | null>(null)
  const [confirmarSair, setConfirmarSair] = useState(false)
  const [renomeando, setRenomeando] = useState(false)
  const [nome, setNome] = useState(orgNome)

  async function chamar(url: string, init: RequestInit, ok: string) {
    setOcupado(true)
    setMsg(null)
    try {
      const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Não foi possível concluir.')
      const contagem = typeof j.total === 'number'
        ? ` ${j.total} registro(s) passado(s)${j.ficaram ? `; ${j.ficaram} ficaram por estar em parceria` : ''}.`
        : ''
      setMsg({ tom: 'ok', texto: ok + contagem })
      router.refresh()
      return j
    } catch (e: unknown) {
      setMsg({ tom: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível concluir.' })
      return null
    } finally {
      setOcupado(false)
    }
  }

  async function convidar() {
    const j = await chamar('/api/equipe/convites', { method: 'POST', body: JSON.stringify({ email, papel }) }, 'Convite criado. Envie o link pelo WhatsApp.')
    if (j?.link) setGerado({ link: j.link, whatsappUrl: j.whatsappUrl })
  }

  async function copiar() {
    if (!gerado) return
    await navigator.clipboard.writeText(gerado.link).catch(() => {})
    setCopiado(true)
  }

  function fecharConvite() {
    setConvidando(false); setGerado(null); setEmail(''); setPapel(PAPEL_CONVITE_PADRAO); setCopiado(false)
  }

  const ativos = membros.filter((m) => m.status === 'ativo')
  const suspensos = membros.filter((m) => m.status !== 'ativo')
  const opcoesConvite = papeisQuePodeDar(meuPapel, true).map(rotuloPapel)
  const opcoesPapel = papeisQuePodeDar(meuPapel).map(rotuloPapel)

  return (
    <div className="bid-pagina mx-auto flex w-full max-w-[820px] flex-col gap-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold text-[var(--bid-text)]" style={{ fontFamily: 'var(--font-display)' }}>Equipe</h1>
          {!renomeando ? (
            <p className="text-[14px] text-[var(--bid-muted)]">
              {orgNome} · você é <strong>{rotuloPapel(meuPapel)}</strong>
              {meuPapel === 'dono' && (
                <button type="button" onClick={() => setRenomeando(true)} className="ml-2 text-[13px] font-medium text-[var(--bid-primary)] hover:underline">Mudar nome</button>
              )}
            </p>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <input value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} aria-label="Nome da equipe"
                className="min-h-[40px] rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 text-[14px]" />
              <button type="button" disabled={ocupado || nome.trim().length < 2}
                onClick={async () => { if (await chamar('/api/equipe/nome', { method: 'POST', body: JSON.stringify({ nome }) }, 'Nome da equipe atualizado.')) setRenomeando(false) }}
                className="min-h-[40px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-semibold text-white disabled:opacity-50">Salvar</button>
              <button type="button" onClick={() => { setRenomeando(false); setNome(orgNome) }} className="min-h-[40px] px-2 text-[13px] text-[var(--bid-muted)]">Cancelar</button>
            </div>
          )}
        </div>
        {gere && !convidando && (
          <button type="button" onClick={() => setConvidando(true)} className={`${botao} bg-[var(--bid-primary)] text-white`}>
            + Convidar pessoa
          </button>
        )}
      </header>

      {msg && (
        <p role={msg.tom === 'erro' ? 'alert' : 'status'}
          className={`rounded-md px-4 py-3 text-[14px] ${msg.tom === 'erro' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
          {msg.texto}
        </p>
      )}

      {convidando && (
        <section className="flex flex-col gap-4 rounded-lg border border-[var(--bid-primary)] bg-[var(--bid-surface)] p-5" aria-label="Convidar pessoa">
          {!gerado ? (
            <>
              <label className="flex flex-col gap-1 text-[13px] font-medium text-[var(--bid-text)]">
                E-mail da pessoa (o mesmo que ela usa para entrar no BID)
                <input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)}
                  className="min-h-[44px] rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 text-[14px]"
                  placeholder="nome@exemplo.com" />
              </label>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-[var(--bid-text)]">Papel na equipe</span>
                <Escolhas rotulo="Papel na equipe" opcoes={opcoesConvite} marcadas={[rotuloPapel(papel)]}
                  onChange={(m) => setPapel(idDoRotulo(m[0]) || PAPEL_CONVITE_PADRAO)} />
                <p className="text-[12px] text-[var(--bid-muted)]">{PAPEIS.find((p) => p.id === papel)?.descricao}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={convidar} disabled={ocupado || !email.trim()} className={`${botao} bg-[var(--bid-primary)] text-white`}>
                  {ocupado ? 'Criando…' : 'Criar convite'}
                </button>
                <button type="button" onClick={fecharConvite} className={`${botao} border border-[var(--bid-border)] text-[var(--bid-text)]`}>Cancelar</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[14px] text-[var(--bid-text)]">
                Convite para <strong>{email.trim().toLowerCase()}</strong> como <strong>{rotuloPapel(papel)}</strong>. O link vale 7 dias e só funciona com esse e-mail.
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={gerado.whatsappUrl} target="_blank" rel="noopener noreferrer" className={`${botao} inline-flex items-center bg-green-700 text-white`}>
                  Enviar pelo WhatsApp
                </a>
                <button type="button" onClick={copiar} className={`${botao} border border-[var(--bid-border)] text-[var(--bid-text)]`}>
                  {copiado ? 'Link copiado' : 'Copiar link'}
                </button>
                <button type="button" onClick={fecharConvite} className={`${botao} text-[var(--bid-muted)]`}>Concluir</button>
              </div>
            </>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2" aria-label="Pessoas na equipe">
        <h2 className="text-[15px] font-semibold text-[var(--bid-text)]">Pessoas ({ativos.length})</h2>
        <ul className="flex flex-col divide-y divide-[var(--bid-border)] rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
          {ativos.map((m) => (
            <li key={m.membro_id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-semibold text-[var(--bid-text)]">{m.nome}{m.eu ? ' (você)' : ''}</p>
                  <p className="text-[12px] text-[var(--bid-muted)]">{rotuloPapel(m.papel)}{m.email ? ` · ${m.email}` : ''} · desde {data(m.desde)}</p>
                </div>
                {gere && !m.eu && !(meuPapel === 'gestor' && m.papel === 'dono') && editando !== m.membro_id && (
                  <button type="button" onClick={() => setEditando(m.membro_id)} className="min-h-[36px] text-[13px] font-medium text-[var(--bid-primary)] hover:underline">
                    Alterar
                  </button>
                )}
              </div>
              {editando === m.membro_id && (
                <div className="flex flex-col gap-3 rounded-md border border-[var(--bid-border)] p-3">
                  <Escolhas rotulo={`Papel de ${m.nome}`} opcoes={opcoesPapel} marcadas={[rotuloPapel(m.papel)]}
                    onChange={async (sel) => {
                      const novo = idDoRotulo(sel[0])
                      if (novo && novo !== m.papel) {
                        await chamar(`/api/equipe/membros/${m.membro_id}`, { method: 'POST', body: JSON.stringify({ papel: novo }) }, `${m.nome} agora é ${sel[0]}.`)
                      }
                    }} />
                  <PassarCarteira de={m} ativos={ativos} ocupado={ocupado} chamar={chamar} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={ocupado}
                      onClick={async () => {
                        const ok = await chamar(`/api/equipe/membros/${m.membro_id}`, { method: 'POST', body: JSON.stringify({ status: 'suspenso' }) },
                          `${m.nome} saiu da equipe. Os registros dele(a) ficam com a equipe.`)
                        if (ok) setEditando(null)
                      }}
                      className={`${botao} border border-red-300 text-red-700`}>
                      Tirar da equipe
                    </button>
                    <button type="button" onClick={() => setEditando(null)} className={`${botao} text-[var(--bid-muted)]`}>Fechar</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {gere && convites.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Convites em aberto">
          <h2 className="text-[15px] font-semibold text-[var(--bid-text)]">Convites em aberto ({convites.length})</h2>
          <ul className="flex flex-col divide-y divide-[var(--bid-border)] rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
            {convites.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="text-[14px] text-[var(--bid-text)]">{c.email}</p>
                  <p className="text-[12px] text-[var(--bid-muted)]">{rotuloPapel(c.papel)} · vence em {data(c.expira_em)}</p>
                </div>
                <button type="button" disabled={ocupado}
                  onClick={async () => {
                    const j = await chamar(`/api/equipe/convites/${c.id}`, { method: 'DELETE' }, 'Convite cancelado.')
                    // O link mostrado acima deixa de valer: some junto
                    if (j && gerado && c.email.toLowerCase() === email.trim().toLowerCase()) fecharConvite()
                  }}
                  className="min-h-[36px] text-[13px] font-medium text-red-700 hover:underline">
                  Cancelar convite
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {gere && suspensos.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Saíram da equipe">
          <h2 className="text-[15px] font-semibold text-[var(--bid-muted)]">Saíram da equipe ({suspensos.length})</h2>
          <ul className="flex flex-col divide-y divide-[var(--bid-border)] rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
            {suspensos.map((m) => (
              <li key={m.membro_id} className="flex flex-col gap-2 p-4">
                <p className="text-[13px] text-[var(--bid-muted)]">{m.nome} · {rotuloPapel(m.papel)}</p>
                {!(meuPapel === 'gestor' && m.papel === 'dono') && (
                  <PassarCarteira de={m} ativos={ativos} ocupado={ocupado} chamar={chamar} />
                )}
              </li>
            ))}
          </ul>
          <p className="text-[12px] text-[var(--bid-muted)]">
            Os clientes e imóveis de quem saiu continuam com a equipe. Passe a carteira para alguém atender. Para a pessoa voltar, envie um novo convite.
          </p>
        </section>
      )}

      {!orgPropria && (
        <section className="flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-5">
          {!confirmarSair ? (
            <button type="button" onClick={() => setConfirmarSair(true)} className="self-start text-[13px] font-medium text-red-700 hover:underline">
              Sair desta equipe
            </button>
          ) : (
            <>
              <p className="text-[14px] text-[var(--bid-text)]">
                Sair de {orgNome}? Os clientes e imóveis cadastrados aqui ficam com a equipe. Você volta para a sua conta individual.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={ocupado} className={`${botao} bg-red-700 text-white`}
                  onClick={async () => { if (await chamar('/api/equipe/sair', { method: 'POST' }, 'Você saiu da equipe.')) setConfirmarSair(false) }}>
                  Sim, sair
                </button>
                <button type="button" onClick={() => setConfirmarSair(false)} className={`${botao} border border-[var(--bid-border)] text-[var(--bid-text)]`}>Ficar</button>
              </div>
            </>
          )}
        </section>
      )}

      {gere && ativos.length <= 1 && !convidando && (
        <p className="text-[13px] text-[var(--bid-muted)]">
          Trabalha com outros corretores? Convide para a sua equipe: cada um entra com a própria conta e você acompanha tudo num lugar só.
        </p>
      )}
    </div>
  )
}

type Chamar = (url: string, init: RequestInit, ok: string) => Promise<{ total?: number; ficaram?: number } | null>

/** Passar a carteira (imoveis, pedidos, negociacoes...) de um membro para outro ativo (0025b). */
function PassarCarteira({ de, ativos, ocupado, chamar }: { de: Membro; ativos: Membro[]; ocupado: boolean; chamar: Chamar }) {
  const [aberto, setAberto] = useState(false)
  const [para, setPara] = useState<Membro | null>(null)
  const destinos = ativos.filter((a) => a.usuario_id !== de.usuario_id)
  if (!destinos.length) return null

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="self-start text-[13px] font-medium text-[var(--bid-primary)] hover:underline">
        Passar carteira de {de.nome}
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded-md bg-[var(--bid-surface-3)] p-3">
      <span className="text-[13px] font-medium text-[var(--bid-text)]">Passar os clientes e imóveis de {de.nome} para:</span>
      <Escolhas rotulo={`Quem recebe a carteira de ${de.nome}`} opcoes={destinos.map((d) => d.nome)}
        marcadas={para ? [para.nome] : []} onChange={(m) => setPara(destinos.find((d) => d.nome === m[0]) || null)} />
      <p className="text-[12px] text-[var(--bid-muted)]">O que estiver numa parceria em andamento fica com quem fechou a parceria.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado || !para}
          onClick={async () => {
            if (!para) return
            const r = await chamar('/api/equipe/carteira', { method: 'POST', body: JSON.stringify({ de: de.usuario_id, para: para.usuario_id }) },
              `Carteira de ${de.nome} passada para ${para.nome}.`)
            if (r) { setAberto(false); setPara(null) }
          }}
          className="min-h-[40px] rounded-md bg-[var(--bid-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          {para ? `Passar para ${para.nome}` : 'Escolha quem recebe'}
        </button>
        <button type="button" onClick={() => { setAberto(false); setPara(null) }} className="min-h-[40px] px-3 text-[13px] text-[var(--bid-muted)]">Cancelar</button>
      </div>
    </div>
  )
}
