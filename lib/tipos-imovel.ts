/**
 * Regras de cada tipo de imovel: quais campos fazem sentido no cadastro.
 *
 * Usado no cadastro de imovel e de solicitacao. Funciona tambem com tipos
 * criados pelo corretor ("Lote", "Barracao", "Fazenda"...): a categoria e
 * deduzida pelo nome.
 */
export type CategoriaImovel = 'residencial' | 'terreno' | 'comercial' | 'rural'

export interface RegrasTipo {
  categoria: CategoriaImovel
  /** Quartos, banheiros e vagas */
  comodos: boolean
  quartos: boolean
  banheiros: boolean
  vagas: boolean
  /** Piscina, quintal, mobiliado, aceita animal */
  piscina: boolean
  quintal: boolean
  mobiliado: boolean
  animal: boolean
  rotuloArea: string
  /** Explicacao curta mostrada quando algum campo some */
  aviso?: string
}

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function categoriaDoTipo(tipo: string | null | undefined): CategoriaImovel {
  const t = sem(tipo || '')
  if (/chacara|sitio|fazenda|rancho|haras/.test(t)) return 'rural'
  if (/terreno|lote|gleba/.test(t)) return 'terreno'
  if (/rural/.test(t)) return 'rural'
  if (/sala|loja|galp|comercial|ponto|predio|escritorio|barracao|deposito|industrial|consultorio/.test(t)) return 'comercial'
  if (/\barea\b/.test(t)) return 'terreno'
  return 'residencial'
}

export function regrasDoTipo(tipo: string | null | undefined): RegrasTipo {
  const categoria = categoriaDoTipo(tipo)
  switch (categoria) {
    case 'terreno':
      return {
        categoria, comodos: false, quartos: false, banheiros: false, vagas: false,
        piscina: false, quintal: false, mobiliado: false, animal: false,
        rotuloArea: 'Área do terreno (m²)',
        aviso: 'Terreno não tem quartos, banheiros, vagas nem itens de construção.',
      }
    case 'comercial':
      return {
        categoria, comodos: true, quartos: false, banheiros: true, vagas: true,
        piscina: false, quintal: false, mobiliado: true, animal: false,
        rotuloArea: 'Área construída (m²)',
        aviso: 'Imóvel comercial não tem quartos; informe banheiros e vagas.',
      }
    case 'rural':
      return {
        categoria, comodos: true, quartos: true, banheiros: true, vagas: true,
        piscina: true, quintal: false, mobiliado: true, animal: true,
        rotuloArea: 'Área total (m²)',
      }
    default:
      return {
        categoria, comodos: true, quartos: true, banheiros: true, vagas: true,
        piscina: true, quintal: true, mobiliado: true, animal: true,
        rotuloArea: 'Área total (m²)',
      }
  }
}

/** Zera o que nao se aplica ao tipo (para nao salvar "3 quartos" num terreno). */
export function limparPorTipo<T extends Record<string, unknown>>(
  tipo: string | null | undefined,
  dados: T,
  campos: Partial<Record<'quartos' | 'banheiros' | 'vagas' | 'piscina' | 'quintal' | 'mobiliado' | 'animal', keyof T>>,
  vazio: { numero: unknown; booleano: unknown } = { numero: 0, booleano: false },
): T {
  const r = regrasDoTipo(tipo)
  const out = { ...dados }
  for (const [regra, campo] of Object.entries(campos) as [keyof RegrasTipo, keyof T][]) {
    if (!campo || r[regra]) continue
    const atual = out[campo]
    ;(out as Record<keyof T, unknown>)[campo] = typeof atual === 'boolean' ? vazio.booleano : vazio.numero
  }
  return out
}
