import Link from 'next/link'

export interface LinhaCarteira {
  id: string
  titulo: string
  detalhe: string
  situacao: string
  responsavel: string
}

/** Troca entre "Minha carteira" e "Da equipe" (escolha em botoes, sem campo livre). */
export function SeletorCarteira({ base, atual, pessoas }: { base: string; atual: 'minha' | 'equipe'; pessoas: number }) {
  const pill = (on: boolean) => `inline-flex min-h-[36px] items-center rounded-full border px-3 text-[13px] font-medium ${on
    ? 'border-[var(--bid-primary)] bg-[var(--bid-primary)] text-white'
    : 'border-[var(--bid-border)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:border-[var(--bid-primary)]'}`
  return (
    <nav aria-label="Ver carteira" className="flex flex-wrap gap-2 px-6 pt-6 md:px-8">
      <Link href={base} aria-current={atual === 'minha' ? 'page' : undefined} className={pill(atual === 'minha')}>Minha carteira</Link>
      <Link href={`${base}?ver=equipe`} aria-current={atual === 'equipe' ? 'page' : undefined} className={pill(atual === 'equipe')}>
        Da equipe ({pessoas} pessoas)
      </Link>
    </nav>
  )
}

/** Carteira da equipe, so leitura, agrupada por responsavel (Fase 3, Etapa 2). */
export function CarteiraEquipe({ titulo, linhas, vazio, nota = 'Para mudar o responsável, use Equipe → Passar carteira.' }: { titulo: string; linhas: LinhaCarteira[]; vazio: string; nota?: string }) {
  const grupos = new Map<string, LinhaCarteira[]>()
  for (const l of linhas) grupos.set(l.responsavel, [...(grupos.get(l.responsavel) || []), l])
  const ordem = [...grupos.entries()].sort((a, b) => b[1].length - a[1].length)

  return (
    <div className="bid-pagina mx-auto flex w-full max-w-[960px] flex-col gap-5 p-6 md:p-8">
      <header>
        <h1 className="text-[26px] font-bold text-[var(--bid-text)]" style={{ fontFamily: 'var(--font-display)' }}>{titulo} da equipe</h1>
        <p className="text-[14px] text-[var(--bid-muted)]">
          {linhas.length} no total. {nota}
        </p>
      </header>
      {!linhas.length && <p className="text-[14px] text-[var(--bid-muted)]">{vazio}</p>}
      {ordem.map(([resp, itens]) => (
        <section key={resp} className="flex flex-col gap-2" aria-label={`Carteira de ${resp}`}>
          <h2 className="text-[15px] font-semibold text-[var(--bid-text)]">{resp} ({itens.length})</h2>
          <ul className="flex flex-col divide-y divide-[var(--bid-border)] rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)]">
            {itens.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className="text-[14px] font-medium text-[var(--bid-text)]">{l.titulo}</p>
                  <p className="text-[12px] text-[var(--bid-muted)]">{l.detalhe}</p>
                </div>
                <span className="rounded-full bg-[var(--bid-surface-3)] px-2.5 py-0.5 text-[12px] text-[var(--bid-muted)]">{l.situacao}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
