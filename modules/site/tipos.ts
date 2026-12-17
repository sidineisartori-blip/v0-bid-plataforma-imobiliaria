/**
 * Tipos da arte do post (feed e story) montada sozinha a partir do cadastro do imóvel.
 * Só entra o que pode ser divulgado: nada do proprietário e, do endereço, só bairro e cidade.
 */
export type FormatoArte = 'feed' | 'story'

export interface DadosArteImovel {
  id: string
  codigo: string | null
  tipo_imovel: string
  tipo_negocio: string
  bairro: string | null
  cidade: string
  estado: string | null
  valor: number | null
  valor_aluguel: number | null
  quartos: number | null
  suites: number | null
  banheiros: number | null
  vagas: number | null
  area_total: number | null
  area_util: number | null
  image_urls: string[]
  piscina: boolean
  mobiliado: boolean
  tem_quintal: boolean
  aceita_animal: boolean
  formas_pagamento: string[]
  lancamento: boolean
  status: string
  /** Imóvel novo que ainda espera a autorização do proprietário (PRD 3.2) */
  aguardando_autorizacao: boolean
  /** Página do imóvel no site do corretor, se está publicado */
  link: string | null
}

/** Marca de quem vai postar: cada corretor recebe a arte com os próprios dados. */
export interface MarcaArte {
  /** Nome da imobiliária, ou do corretor autônomo */
  nome: string
  corretor: string
  /** Já formatado: "Creci 25226/PR" */
  creci: string | null
  /** Só dígitos, com DDD */
  telefone: string | null
  /** Logo para fundo claro */
  logo: string | null
  /** Foto do corretor (perfil) */
  foto: string | null
  /** Endereço do site sem https e sem www */
  site: string | null
}

export interface RespostaArte {
  dados: DadosArteImovel
  marca: MarcaArte
}
