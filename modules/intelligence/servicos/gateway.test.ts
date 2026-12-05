import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { gerarComIA, iaAtiva, type ClienteIA, type PedidoIA, type RespostaCliente } from './gateway'

const ENV_LIGADA = { ANTHROPIC_API_KEY: 'chave-falsa' }

function sbFalso(uso: { usados: number; limite: number } | null) {
  const registros: Record<string, unknown>[] = []
  const rpc = vi.fn(async (nome: string, args?: Record<string, unknown>) => {
    if (nome === 'ia_uso_mes') return uso ? { data: [{ ...uso, meus: 0 }], error: null } : { data: null, error: { message: 'sem org' } }
    if (nome === 'ia_registrar') { registros.push(args!); return { data: 'id', error: null } }
    return { data: null, error: { message: 'rpc?' } }
  })
  return { sb: { rpc } as unknown as SupabaseClient, registros }
}

function clienteFalso(resp: Partial<RespostaCliente> | Error) {
  const gerar = vi.fn(async () => {
    if (resp instanceof Error) throw resp
    return { texto: null, motivoParada: 'end_turn', modelo: 'claude-opus-5-5', uso: { input_tokens: 1500, output_tokens: 2500 }, ...resp }
  })
  return { cliente: { gerar } as ClienteIA, gerar }
}

const pedido: PedidoIA<{ texto: string }> = {
  caso: 'teste',
  sistema: 'Escreva um anuncio.',
  mensagem: 'Maria Souza, fone (47) 99999-8888, quer casa de 3 quartos.',
  nomes: ['Maria Souza'],
  formato: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'], additionalProperties: false },
  validar: z.object({ texto: z.string() }),
}

describe('iaAtiva', () => {
  it('liga so com chave e sem IA_ATIVA=nao', () => {
    expect(iaAtiva({})).toBe(false)
    expect(iaAtiva(ENV_LIGADA)).toBe(true)
    expect(iaAtiva({ ...ENV_LIGADA, IA_ATIVA: 'nao' })).toBe(false)
  })
})

describe('gerarComIA', () => {
  it('sem chave: desligada, sem chamar nada', async () => {
    const { sb } = sbFalso({ usados: 0, limite: 100 })
    const { cliente, gerar } = clienteFalso({ texto: '{"texto":"x"}' })
    const r = await gerarComIA(sb, pedido, { cliente, env: {} })
    expect(r.situacao).toBe('desligada')
    expect(gerar).not.toHaveBeenCalled()
    expect(sb.rpc).not.toHaveBeenCalled()
  })
  it('limite atingido: registra limite e nao chama', async () => {
    const { sb, registros } = sbFalso({ usados: 100, limite: 100 })
    const { cliente, gerar } = clienteFalso({ texto: '{"texto":"x"}' })
    const r = await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })
    expect(r.situacao).toBe('limite')
    expect(gerar).not.toHaveBeenCalled()
    expect(registros).toMatchObject([{ p_situacao: 'limite', p_custo_usd: 0 }])
  })
  it('sem imobiliaria: erro, sem chamar', async () => {
    const { sb } = sbFalso(null)
    const { cliente, gerar } = clienteFalso({ texto: '{"texto":"x"}' })
    expect((await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })).situacao).toBe('erro')
    expect(gerar).not.toHaveBeenCalled()
  })
  it('ok: manda texto sem dados pessoais, valida e registra custo', async () => {
    const { sb, registros } = sbFalso({ usados: 3, limite: 100 })
    const { cliente, gerar } = clienteFalso({ texto: '{"texto":"Casa linda"}' })
    const r = await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })
    expect(r).toEqual({ situacao: 'ok', dados: { texto: 'Casa linda' } })
    const enviado = (gerar.mock.calls as unknown[][])[0][0] as { mensagem: string; modelo: string }
    expect(enviado.mensagem).toBe('o cliente, fone [telefone], quer casa de 3 quartos.')
    expect(enviado.mensagem).not.toMatch(/Maria|Souza|99999/)
    expect(enviado.modelo).toBe('claude-opus-5-5')
    expect(registros).toEqual([
      { p_caso: 'teste', p_modelo: 'claude-opus-5-5', p_tokens_entrada: 1500, p_tokens_saida: 2500, p_custo_usd: 0.056, p_situacao: 'ok' },
    ])
  })
  it('recusa: registra recusado com custo', async () => {
    const { sb, registros } = sbFalso({ usados: 0, limite: 100 })
    const { cliente } = clienteFalso({ texto: null, motivoParada: 'refusal' })
    expect((await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })).situacao).toBe('recusado')
    expect(registros).toMatchObject([{ p_situacao: 'recusado', p_custo_usd: 0.056 }])
  })
  it('JSON invalido, fora do formato ou cortado: erro registrado', async () => {
    for (const resp of [
      { texto: 'nao e json' },
      { texto: '{"outro":1}' },
      { texto: '{"texto":"x"}', motivoParada: 'max_tokens' },
    ]) {
      const { sb, registros } = sbFalso({ usados: 0, limite: 100 })
      const { cliente } = clienteFalso(resp)
      expect((await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })).situacao).toBe('erro')
      expect(registros).toMatchObject([{ p_situacao: 'erro' }])
    }
  })
  it('falha na chamada: erro registrado sem custo', async () => {
    const { sb, registros } = sbFalso({ usados: 0, limite: 100 })
    const { cliente } = clienteFalso(new Error('timeout'))
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await gerarComIA(sb, pedido, { cliente, env: ENV_LIGADA })).situacao).toBe('erro')
    expect(registros).toMatchObject([{ p_situacao: 'erro', p_custo_usd: 0 }])
    erro.mockRestore()
  })
  it('falha ao registrar nao derruba a resposta', async () => {
    const rpc = vi.fn(async (nome: string) =>
      nome === 'ia_uso_mes' ? { data: [{ usados: 0, limite: 100, meus: 0 }], error: null } : { data: null, error: { message: 'x' } })
    const { cliente } = clienteFalso({ texto: '{"texto":"ok"}' })
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await gerarComIA({ rpc } as unknown as SupabaseClient, pedido, { cliente, env: ENV_LIGADA })
    expect(r.situacao).toBe('ok')
    erro.mockRestore()
  })
})
