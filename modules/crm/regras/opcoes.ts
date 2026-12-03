/**
 * Escolhas padronizadas do corretor (principio do BID: o fluxo do corretor e
 * o mais simples possivel, com opcoes prontas em vez de texto livre; texto so
 * quando nao ha como padronizar, sempre opcional).
 *
 * As respostas continuam gravadas como texto nas mesmas colunas (motivo,
 * condicoes, feedback, local), entao os registros antigos de texto livre
 * seguem validos e nenhuma migracao e necessaria.
 */

export const MOTIVOS_RECUSA_PROPOSTA = [
  'Valor abaixo do esperado',
  'Condições de pagamento',
  'Prazo de entrega',
  'Aceitou outra proposta',
  'Desistiu do negócio',
] as const

export const MOTIVOS_RETIRADA_PROPOSTA = [
  'Cliente desistiu',
  'Encontrou outro imóvel',
  'Vai fazer nova proposta',
] as const

export const CONDICOES_PROPOSTA = [
  'Entrada + saldo financiado',
  'Uso de FGTS',
  'Aceita permuta',
  'Imóvel desocupado na entrega',
  'Sujeita à aprovação de crédito',
] as const

export const LOCAIS_ENCONTRO = [
  'No imóvel',
  'Na portaria / recepção',
  'No escritório',
] as const
export const LOCAL_PADRAO = LOCAIS_ENCONTRO[0]

export const COMBINADOS_VISITA = [
  'Proprietário presente',
  'Retirar as chaves antes',
  'Cliente leva acompanhante',
] as const

export const RESULTADOS_VISITA = [
  'Gostou e quer fazer proposta',
  'Gostou, vai pensar',
  'Achou caro',
  'Não gostou do imóvel',
  'Quer ver outros imóveis',
] as const

export const MOTIVOS_CANCELAMENTO_VISITA = [
  'Cliente desmarcou',
  'Proprietário desmarcou',
  'Imóvel indisponível',
  'Vai remarcar',
] as const

/** Rotulo usado quando o corretor escolhe "Outro" sem escrever o detalhe. */
export const OUTRO = 'Outro'

/**
 * Junta as opcoes marcadas (na ordem da lista) e o detalhe opcional num texto
 * so, do jeito que a coluna ja guardava. Ignora opcoes fora da lista.
 * Devolve null quando nao ha nada.
 */
export function juntarEscolhas(lista: readonly string[], marcadas: readonly string[], detalhe?: string | null, max = 500): string | null {
  const validas = lista.filter((o) => marcadas.includes(o))
  const extra = (detalhe || '').trim()
  const partes = extra ? [...validas, extra] : validas
  const txt = partes.join('; ')
  return txt ? txt.slice(0, max) : null
}

/** Motivo unico: a opcao escolhida, "Outro" ou "Outro: detalhe". */
export function motivoEscolhido(lista: readonly string[], escolha: string | null | undefined, detalhe?: string | null, max = 500): string | null {
  const extra = (detalhe || '').trim()
  if (escolha && lista.includes(escolha)) return (extra ? `${escolha}: ${extra}` : escolha).slice(0, max)
  if (escolha === OUTRO) return (extra ? `${OUTRO}: ${extra}` : OUTRO).slice(0, max)
  return null
}

/** Separa um texto gravado antes em opcoes conhecidas + resto (para reabrir a tela marcada). */
export function separarEscolhas(lista: readonly string[], texto: string | null | undefined): { marcadas: string[]; detalhe: string } {
  const partes = (texto || '').split(';').map((p) => p.trim()).filter(Boolean)
  const marcadas = partes.filter((p) => lista.includes(p))
  const resto = partes.filter((p) => !lista.includes(p))
  return { marcadas, detalhe: resto.join('; ') }
}
