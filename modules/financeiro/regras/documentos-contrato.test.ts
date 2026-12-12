import { describe, expect, it } from 'vitest'
import { caminhoDocumentoContrato, caminhoEhDoContrato, ehTipoDocumentoContrato, tipoSugerido } from './documentos-contrato'

const ORG = 'f684fd00-f2ca-4967-a539-9d30bae48595'
const C = '04381676-3022-46cd-aa2c-75dec460acb2'
const U = '11111111-2222-4333-8444-555555555555'

describe('documentos do contrato', () => {
  it('aceita só o caminho gerado para este contrato', () => {
    const c = caminhoDocumentoContrato(ORG, C, U, 'pdf')
    expect(caminhoEhDoContrato(c, ORG, C)).toBe(true)
    expect(caminhoEhDoContrato(c, ORG, U)).toBe(false)
    expect(caminhoEhDoContrato(`${ORG}/${C}/${U}.pdf`, ORG, C)).toBe(false)
    expect(caminhoEhDoContrato(`${ORG}/contratos/${C}/../x.pdf`, ORG, C)).toBe(false)
    expect(caminhoEhDoContrato(c.replace('.pdf', '.exe'), ORG, C)).toBe(false)
  })
  it('tipos e sugestão', () => {
    expect(ehTipoDocumentoContrato('apolice_seguro')).toBe(true)
    expect(ehTipoDocumentoContrato('matricula_atualizada')).toBe(false)
    expect(tipoSugerido([])).toBe('contrato_assinado')
    expect(tipoSugerido(['contrato_assinado', 'docs_inquilino'])).toBe('garantia')
    expect(tipoSugerido(['contrato_assinado', 'docs_inquilino', 'garantia', 'laudo_vistoria'])).toBe('outro')
  })
})
