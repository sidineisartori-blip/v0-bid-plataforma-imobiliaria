/**
 * Modelos de vistoria por tipo de imóvel (benchmark P3 item 10). O corretor escolhe
 * Casa, Apartamento, Comercial ou Terreno (vem marcado pelo tipo do imóvel) e o BID
 * monta os ambientes com a quantidade de quartos, banheiros e vagas do cadastro.
 * Sem campo para digitar: depois é só marcar o estado de cada item.
 */

export type ModeloVistoria = 'casa' | 'apartamento' | 'comercial' | 'terreno'

export const MODELOS_VISTORIA: { valor: ModeloVistoria; rotulo: string }[] = [
  { valor: 'casa', rotulo: 'Casa' },
  { valor: 'apartamento', rotulo: 'Apartamento' },
  { valor: 'comercial', rotulo: 'Comercial' },
  { valor: 'terreno', rotulo: 'Terreno' },
]

export const ehModeloVistoria = (v: unknown): v is ModeloVistoria => MODELOS_VISTORIA.some((m) => m.valor === v)

export interface DadosImovelVistoria {
  tipo_imovel?: string | null
  quartos?: number | null
  suites?: number | null
  banheiros?: number | null
  vagas?: number | null
  piscina?: boolean | null
  mobiliado?: boolean | null
}

/** Modelo sugerido pelo tipo do cadastro do imóvel. */
export function modeloSugerido(tipo: string | null | undefined): ModeloVistoria {
  const t = (tipo || '').toLowerCase()
  if (t.includes('apart') || t.includes('kitnet') || t.includes('studio') || t.includes('flat') || t.includes('cobertura')) return 'apartamento'
  if (t.includes('comerc') || t.includes('sala') || t.includes('loja') || t.includes('galp') || t.includes('barrac') || t.includes('escrit')) return 'comercial'
  if (t.includes('terreno') || t.includes('lote') || t.includes('chácara') || t.includes('chacara') || t.includes('área') || t.includes('area')) return 'terreno'
  return 'casa'
}

const PADRAO = ['Paredes e pintura', 'Piso', 'Teto', 'Portas e fechaduras', 'Janelas e vidros', 'Tomadas e iluminação']
const limitar = (n: number | null | undefined, padrao: number, max: number) =>
  Math.min(Math.max(Number.isFinite(Number(n)) && Number(n) > 0 ? Math.floor(Number(n)) : padrao, 0), max)

export interface ItemModelo { ambiente: string; item: string }

/** Ambientes e itens da vistoria. Quantidades vêm do cadastro (com limites para não explodir). */
export function montarItensVistoria(modelo: ModeloVistoria, im: DadosImovelVistoria = {}): ItemModelo[] {
  const out: ItemModelo[] = []
  const add = (ambiente: string, itens: string[]) => itens.forEach((item) => out.push({ ambiente, item }))
  const moveis = im.mobiliado ? ['Móveis e eletrodomésticos'] : []

  if (modelo === 'terreno') {
    add('Terreno', ['Muros e divisas', 'Portão', 'Limpeza e vegetação', 'Calçada', 'Marcos e limites'])
    add('Ligações', ['Entrada de água', 'Entrada de energia', 'Esgoto'])
    add('Entrega', ['Chaves e controles'])
    return out
  }

  if (modelo === 'comercial') {
    add('Fachada', ['Fachada e letreiro', 'Porta de entrada / vitrine', 'Calçada'])
    add('Salão', [...PADRAO, 'Ar-condicionado', ...moveis])
    const banheiros = limitar(im.banheiros, 1, 6)
    for (let i = 1; i <= banheiros; i++) add(banheiros > 1 ? `Banheiro ${i}` : 'Banheiro', ['Paredes e azulejos', 'Piso', 'Vaso e pia', 'Torneiras e registros', 'Portas'])
    add('Copa', ['Pia e torneira', 'Armários', 'Piso', 'Paredes'])
    if (limitar(im.vagas, 0, 20) > 0) add('Estacionamento', ['Piso', 'Portão', 'Demarcação das vagas'])
    add('Geral', ['Quadro de energia', 'Instalações hidráulicas', 'Medidores de água e luz (leitura)', 'Sistema de segurança / alarme', 'Chaves e controles'])
    return out
  }

  // Casa e apartamento
  add('Sala', [...PADRAO, ...moveis])
  add('Cozinha', ['Paredes e azulejos', 'Piso', 'Teto', 'Pia, bancada e torneira', 'Armários', 'Tomadas e iluminação', ...moveis])
  const quartos = limitar(im.quartos, 2, 8)
  const suites = Math.min(limitar(im.suites, 0, 8), quartos)
  for (let i = 1; i <= quartos; i++) {
    const suite = i <= suites
    add(suite ? (suites > 1 ? `Suíte ${i}` : 'Suíte') : `Quarto ${i - suites}`, [...PADRAO, 'Armário embutido', ...moveis])
    if (suite) add(suites > 1 ? `Banheiro da suíte ${i}` : 'Banheiro da suíte', ['Paredes e azulejos', 'Piso', 'Box e chuveiro', 'Vaso e pia', 'Torneiras e registros'])
  }
  const sociais = Math.max(limitar(im.banheiros, 1, 8) - suites, 1)
  for (let i = 1; i <= sociais; i++) add(sociais > 1 ? `Banheiro ${i}` : 'Banheiro', ['Paredes e azulejos', 'Piso', 'Box e chuveiro', 'Vaso e pia', 'Torneiras e registros', 'Portas'])
  add('Área de serviço', ['Paredes', 'Piso', 'Tanque e torneira', 'Ponto da máquina de lavar'])

  if (modelo === 'apartamento') {
    add('Sacada', ['Piso', 'Guarda-corpo', 'Portas e vidros'])
    if (limitar(im.vagas, 1, 6) > 0) add('Garagem', [`Vaga${limitar(im.vagas, 1, 6) > 1 ? 's' : ''} (${limitar(im.vagas, 1, 6)})`, 'Controle do portão'])
    add('Geral', ['Interfone', 'Quadro de energia', 'Instalações hidráulicas', 'Medidores de água, luz e gás (leitura)', 'Chaves, tags e controles'])
  } else {
    const vagas = limitar(im.vagas, 1, 10)
    if (vagas > 0) add('Garagem', ['Piso', 'Portão e motor', `Vagas cobertas/descobertas (${vagas})`])
    add('Área externa', ['Quintal e piso externo', 'Muros e grades', 'Calhas e telhado', 'Jardim'])
    if (im.piscina) add('Piscina', ['Revestimento', 'Bomba e filtro', 'Água'])
    add('Geral', ['Quadro de energia', 'Instalações hidráulicas', 'Caixa d’água', 'Medidores de água e luz (leitura)', 'Chaves e controles'])
  }
  return out
}

export function resumoModelo(itens: ItemModelo[]): string {
  const ambientes = new Set(itens.map((i) => i.ambiente)).size
  return `${ambientes} ambientes · ${itens.length} itens`
}
