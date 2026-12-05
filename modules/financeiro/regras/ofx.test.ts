import { describe, expect, it } from 'vitest'
import {
  OfxInvalido, categoriaSugerida, dataOfx, formaDaLinha, lerOfx, resumoConciliacao, textoDoArquivo, valorOfx,
} from './ofx'

// OFX 1.x (SGML, sem fechar as tags), como exportam varios bancos brasileiros
const SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE

<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>20261205</DTSERVER><LANGUAGE>POR</SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL
<BANKACCTFROM><BANKID>0341<ACCTID>12345-6<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20261201
<DTEND>20261205
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261204120000[-3:BRT]
<TRNAMT>-150.50
<FITID>202612040001
<MEMO>DEB AUTOMATICO INTERNET
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261205
<TRNAMT>2046,67
<FITID>202612050002
<NAME>PIX RECEBIDO
<MEMO>FULANO DE TAL
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205
<TRNAMT>-42.10
<MEMO>TARIFA PACOTE SERVICOS
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205
<TRNAMT>-42.10
<MEMO>TARIFA PACOTE SERVICOS
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1.234,56<DTASOF>20261205</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<?OFX OFXHEADER="200" VERSION="220"?>
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKACCTFROM><BANKID>260</BANKID><ACCTID>99887766</ACCTID></BANKACCTFROM>
<BANKTRANLIST><DTSTART>20261101</DTSTART><DTEND>20261130</DTEND>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261110000000</DTPOSTED><TRNAMT>8000.00</TRNAMT><FITID>abc-1</FITID><MEMO>TED Comprador &amp; Cia</MEMO></STMTTRN>
<STMTTRN><TRNTYPE>OTHER</TRNTYPE><DTPOSTED>20261111</DTPOSTED><TRNAMT>0.00</TRNAMT><FITID>abc-2</FITID><MEMO>zero</MEMO></STMTTRN>
</BANKTRANLIST><LEDGERBAL><BALAMT>8000.00</BALAMT></LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`

describe('leitor OFX', () => {
  it('datas e valores dos bancos', () => {
    expect(dataOfx('20261204120000[-3:BRT]')).toBe('2026-12-04')
    expect(dataOfx('20260230')).toBeNull()
    expect(dataOfx(null)).toBeNull()
    expect(valorOfx('-150.50')).toBe(-150.5)
    expect(valorOfx('2046,67')).toBe(2046.67)
    expect(valorOfx('1.234,56')).toBe(1234.56)
    expect(valorOfx('1,234.56')).toBe(1234.56)
    expect(valorOfx('abc')).toBeNull()
  })

  it('OFX 1.x (SGML): linhas, conta, período e saldo; sem FITID ganha chave estável', () => {
    const e = lerOfx(SGML)
    expect(e.banco).toBe('0341')
    expect(e.conta).toBe('12345-6')
    expect(e.inicio).toBe('2026-12-01')
    expect(e.fim).toBe('2026-12-05')
    expect(e.saldo).toBe(1234.56)
    expect(e.linhas).toHaveLength(4)
    expect(e.linhas[0]).toEqual({ fitid: '202612040001', data: '2026-12-04', valor: -150.5, descricao: 'DEB AUTOMATICO INTERNET' })
    expect(e.linhas[1].descricao).toBe('PIX RECEBIDO - FULANO DE TAL')
    expect(e.linhas[1].valor).toBe(2046.67)
    // duas tarifas iguais no mesmo dia, sem FITID: chaves diferentes e iguais a cada leitura
    expect(e.linhas[2].fitid).toBe('2026-12-05|-42.10|TARIFA PACOTE SERVICOS')
    expect(e.linhas[3].fitid).toBe('2026-12-05|-42.10|TARIFA PACOTE SERVICOS#2')
    expect(lerOfx(SGML).linhas.map((l) => l.fitid)).toEqual(e.linhas.map((l) => l.fitid))
  })

  it('OFX 2.x (XML): entidades e linha zerada ignorada', () => {
    const e = lerOfx(XML)
    expect(e.banco).toBe('260')
    expect(e.linhas).toHaveLength(1)
    expect(e.linhas[0]).toEqual({ fitid: 'abc-1', data: '2026-11-10', valor: 8000, descricao: 'TED Comprador & Cia' })
  })

  it('arquivo que não é OFX ou sem movimento', () => {
    expect(() => lerOfx('data;valor\n01/12;10')).toThrow(OfxInvalido)
    expect(() => lerOfx('<OFX><BANKTRANLIST></BANKTRANLIST></OFX>')).toThrow(/Nenhuma movimentação/)
  })

  it('acentos do arquivo em Windows-1252', () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('CHARSET:1252\n<OFX><MEMO>PAGAMENTO '), 0xc7, 0xc3, 0x4f])
    expect(textoDoArquivo(bytes)).toContain('PAGAMENTO ÇÃO')
    expect(textoDoArquivo(new TextEncoder().encode('<OFX><MEMO>AÇÃO'))).toContain('AÇÃO')
  })

  it('forma e categoria sugeridas pela descrição', () => {
    expect(formaDaLinha('PIX RECEBIDO - FULANO')).toBe('pix')
    expect(formaDaLinha('LIQUIDACAO BOLETO')).toBe('boleto')
    expect(formaDaLinha('TED 341')).toBe('transferencia')
    expect(categoriaSugerida('saida', 'TARIFA PACOTE SERVICOS')).toBe('tarifas_bancarias')
    expect(categoriaSugerida('saida', 'PAGTO DARF SIMPLES')).toBe('impostos_taxas')
    expect(categoriaSugerida('saida', 'ZAP IMOVEIS ASSINATURA')).toBe('marketing_portais')
    expect(categoriaSugerida('saida', 'COMPRA CARTAO')).toBe('outra_despesa')
    expect(categoriaSugerida('entrada', 'TED')).toBe('outra_receita')
  })

  it('resumo da conferência', () => {
    expect(resumoConciliacao([
      { conferida: true, sugestoes: [] },
      { conferida: false, sugestoes: [1] },
      { conferida: false, sugestoes: [] },
      { conferida: false, sugestoes: [] },
    ])).toEqual({ total: 4, conferidas: 1, comSugestao: 1, semPar: 2 })
  })
})
