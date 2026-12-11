import { describe, expect, it } from 'vitest'
import { modeloSugerido, montarItensVistoria, resumoModelo } from './vistoria-modelos'

const ambientes = (xs: { ambiente: string }[]) => [...new Set(xs.map((x) => x.ambiente))]

describe('modelos de vistoria', () => {
  it('sugere o modelo pelo tipo do imóvel', () => {
    expect(modeloSugerido('Casa')).toBe('casa')
    expect(modeloSugerido('Apartamento')).toBe('apartamento')
    expect(modeloSugerido('Comercial')).toBe('comercial')
    expect(modeloSugerido('Terreno')).toBe('terreno')
    expect(modeloSugerido(null)).toBe('casa')
  })

  it('casa com 3 quartos (1 suíte), 2 banheiros, piscina', () => {
    const a = ambientes(montarItensVistoria('casa', { quartos: 3, suites: 1, banheiros: 2, vagas: 2, piscina: true }))
    expect(a).toEqual(['Sala', 'Cozinha', 'Suíte', 'Banheiro da suíte', 'Quarto 1', 'Quarto 2', 'Banheiro', 'Área de serviço', 'Garagem', 'Área externa', 'Piscina', 'Geral'])
  })

  it('apartamento tem sacada, interfone e garagem; sem quintal', () => {
    const itens = montarItensVistoria('apartamento', { quartos: 2, banheiros: 1, vagas: 1 })
    const a = ambientes(itens)
    expect(a).toContain('Sacada')
    expect(a).not.toContain('Área externa')
    expect(itens.some((i) => i.item === 'Interfone')).toBe(true)
  })

  it('terreno e comercial têm ambientes próprios', () => {
    expect(ambientes(montarItensVistoria('terreno'))).toEqual(['Terreno', 'Ligações', 'Entrega'])
    expect(ambientes(montarItensVistoria('comercial', { banheiros: 2 }))).toEqual(['Fachada', 'Salão', 'Banheiro 1', 'Banheiro 2', 'Copa', 'Geral'])
  })

  it('mobiliado acrescenta móveis; quantidades absurdas são limitadas', () => {
    expect(montarItensVistoria('casa', { mobiliado: true }).filter((i) => i.item === 'Móveis e eletrodomésticos').length).toBeGreaterThan(2)
    expect(ambientes(montarItensVistoria('casa', { quartos: 500 })).filter((x) => x.startsWith('Quarto')).length).toBe(8)
  })

  it('resumo conta ambientes e itens', () => {
    expect(resumoModelo([{ ambiente: 'A', item: '1' }, { ambiente: 'A', item: '2' }, { ambiente: 'B', item: '1' }])).toBe('2 ambientes · 3 itens')
  })
})
