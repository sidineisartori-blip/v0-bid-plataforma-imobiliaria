'use client'

import { agruparFollowUps, linkWhatsApp, type FollowUpAgenda } from '@/modules/crm/regras/agenda'

function hora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/**
 * Follow-ups automaticos pendentes (hoje e proximos 7 dias) na Agenda.
 * So leitura: o envio e do cron; aqui o corretor ve o que vai sair e pode
 * antecipar o contato pelo WhatsApp.
 */
export default function FollowUpsAgenda({ followUps }: { followUps: FollowUpAgenda[] }) {
  const g = agruparFollowUps(followUps)
  const grupos = [
    ['Atrasados', 'O horário passou e o envio automático ainda não aconteceu.', g.atrasados],
    ['Hoje', undefined, g.hoje],
    ['Próximos 7 dias', undefined, g.semana],
  ] as const
  if (!g.atrasados.length && !g.hoje.length && !g.semana.length) return null

  return (
    <section>
      <h2 className="text-[16px] font-semibold text-[var(--bid-text)]">Follow-ups programados</h2>
      <p className="mt-0.5 text-[13px] text-[var(--bid-muted)]">Mensagens automáticas para os seus leads. Param sozinhas se o lead for marcado como perdido.</p>
      <div className="mt-3 flex flex-col gap-4">
        {grupos.filter(([, , l]) => l.length).map(([titulo, dica, lista]) => (
          <div key={titulo}>
            <h3 className="text-[13px] font-semibold text-[var(--bid-text)]">{titulo} ({lista.length})</h3>
            {dica && <p className="text-[12px] text-amber-800">{dica}</p>}
            <ul className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lista.map((f) => {
                const wa = linkWhatsApp(f.cliente_phone, f.cliente_nome ? `Olá ${f.cliente_nome.split(' ')[0]}!` : undefined)
                return (
                  <li key={f.id} className="flex flex-col gap-1 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4">
                    <p className="text-[14px] font-semibold text-[var(--bid-text)]">{f.cliente_nome || 'Cliente'}</p>
                    <p className="text-[13px] text-[var(--bid-muted)]">
                      {hora(f.agendado_para)} · {f.contador ? `${f.contador}º follow-up` : 'follow-up'}
                    </p>
                    {(f.tipo_negocio || f.cidade) && (
                      <p className="text-[13px] text-[var(--bid-muted)]">{[f.tipo_negocio, f.cidade].filter(Boolean).join(' · ')}</p>
                    )}
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-[36px] items-center self-start rounded-md border border-green-300 bg-green-50 px-3 text-[13px] font-semibold text-green-800">
                        Falar agora no WhatsApp
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
