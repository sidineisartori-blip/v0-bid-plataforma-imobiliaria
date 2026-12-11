# BID — Fiscal: Nota Fiscal de Serviço Eletrônica (NFS-e)

> Status: **PLANEJAMENTO APROVADO em 2026-12-11** (implementação a partir da Fase 7, após o lançamento). Parte de [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md).
> Legenda: ✅ confirmado em fonte oficial · 🟡 confirmar · ❓ não encontrado. Pesquisa feita em 2026-12-11.
> **Nenhum campo fiscal abaixo deve ser implementado sem conferir o Anexo I (leiaute DPS/NFS-e) da versão vigente
> e sem validação do contador.**

## 1. O que a pesquisa confirmou

- ✅ Documentação técnica oficial atualizada em 10/12/2026: Manual de Contribuintes da API ADN v1.1
  (03/11/2026), Manual do Emissor Público API v1.0, **Anexo I (DPS/NFS-e) v1.01 e v1.02**, XSD v1.01 e v1.02,
  Anexo B (NBS) e Anexo C (indicador de operação IBS/CBS).
  https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual
- ✅ **Versões 1.01 e 1.02 convivem em produção** (1.02 = NT009, com grupos IBS/CBS da reforma tributária).
- ✅ Ambientes: **Produção** e **Produção restrita (homologação)**, com APIs da SEFIN Nacional (emissão) e do ADN
  (distribuição). https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao
- ✅ "Para emissão via API (sistemas próprios), é necessário **credenciamento prévio no Painel do Contribuinte**."
  https://www.gov.br/pt-br/servicos/emitir-nota-fiscal-de-servico-eletronica
- ✅ O endereço da documentação da API em produção restrita recusa acesso sem credencial (HTTP 403 observado em
  11/12/2026) — coerente com autenticação por **certificado digital do contribuinte** 🟡 (detalhe a confirmar
  no manual: certificado ICP-Brasil A1, conexão mTLS e assinatura do XML da DPS).
- ✅ Público: MEI (obrigatório em operações com PJ), empresas de **municípios conveniados**, pessoas físicas
  conforme lei municipal. Serviço gratuito. (mesma página de serviço)
- ❓ Não confirmado: calendário de obrigatoriedade nacional, lista de municípios conveniados, nomes dos
  endpoints, campos exatos (`cTribNac`, NBS, regime especial, retenções, local de incidência).
- 🟡 Provedores com API multi-município: Focus NFe (A1 apenas; >4.000 prefeituras; R$199 para município novo),
  NFE.io (>5.000 municípios; multiempresa). PlugNotas/TecnoSpeed e eNotas não consultados.

## 2. Princípio central: só receita própria vira nota

| Dinheiro que passa pela imobiliária | É receita própria? | Gera NFS-e da imobiliária? |
|---|---|---|
| Aluguel pago pelo inquilino | **Não** — pertence ao proprietário | **Não** |
| Taxa de administração (ex.: 10% do aluguel) | Sim | Sim, conforme enquadramento 🟡 |
| Comissão de intermediação de venda/locação | Sim (da parte que cabe à organização) | Sim 🟡 |
| Repasse ao proprietário | Não | Não |
| Despesas do proprietário pagas pela imobiliária | Não (reembolso) | Não |
| Avaliação, consultoria | Sim | Sim 🟡 |
| Comissão de seguro (se houver) | Depende do contrato com o parceiro | Decisão do contador |

O razão (`lancamentos`) **já separa** `aluguel_recebido`, `taxa_administracao` e `repasse_proprietario` (Fase 4,
conferido na H4: +1.350 aluguel, +150 taxa, −1.350 repasse). A base tributável sai só das categorias marcadas
como receita própria na configuração fiscal — nunca do valor bruto do aluguel.

Comissão dividida entre corretores/organizações (`comissoes_partes`): **cada prestador emite pela sua parte**;
a BID não emite nota de uma organização sobre valor de outra.

## 3. Modelo de dados proposto

| Tabela | Campos principais |
|---|---|
| `org_perfil_fiscal` (por estabelecimento; `modules/core/fiscal-cadastro`) | org_id, unidade_id?, tipo_pessoa (PJ/PF), razao_social, nome_fantasia, documento (CNPJ/CPF), inscricao_municipal, inscricao_estadual?, endereço fiscal completo + **código IBGE** + UF + CEP + país, regime_tributario (lista fechada), simples_nacional (bool + faixa/anexo se aplicável 🟡), mei/me/epp, regime_especial (lista do leiaute), ambiente (homologacao/producao), provedor (sefin_nacional / provedor_x), status_credenciamento, certificado_segredo_id, certificado_valido_ate, municipio_aderiu_padrao_nacional (verificado em) |
| `fiscal_servicos_config` | org_id, tipo_receita (`taxa_administracao`/`intermediacao_venda`/`intermediacao_locacao`/`avaliacao`/`consultoria`/`outro`), codigo_tributacao_nacional, codigo_municipal?, nbs?, descricao_padrao, aliquota (só se o regime exigir informar), retencoes (jsonb validado), local_incidencia, emitir_automatico (bool, padrão **false**), vigencia_inicio/fim, versao_leiaute |
| `fiscal_obrigacoes` | org_id, origem (lancamento/comissao/parte), origem_id, tomador_pessoa_id, valor_servico, competencia, status (`pendente`/`dispensada`/`emitida`/`cancelada`), motivo_dispensa |
| `fiscal_documentos` (NFS-e) | org_id, obrigacao_id, ambiente, versao_leiaute, status (`rascunho`/`validada`/`enviada`/`autorizada`/`rejeitada`/`cancelada`/`substituida`), id_dps, chave_acesso, numero, codigo_verificacao, data_emissao, valores (jsonb validado pela versão do leiaute), xml_documento_id, pdf_documento_id, erros (jsonb), emitida_por, cancelada_por, motivo_cancelamento, substitui_id |
| `fiscal_eventos` | documento_id, tipo (`envio`/`consulta`/`autorizacao`/`rejeicao`/`cancelamento`/`substituicao`), protocolo, data, detalhe |

Valores e grupos tributários guardados como **JSON validado contra o esquema da versão do leiaute** (1.01, 1.02…)
para absorver IBS/CBS sem reescrever tabelas.

## 4. Fluxo

1. Organização preenche o perfil fiscal com **escolhas padronizadas** (regime, tipo de receita) e o contador
   confere; sobe o certificado A1 (valor cifrado, nunca reexibido); BID testa conexão em produção restrita.
2. Receita própria registrada (taxa recebida, comissão paga) → evento → `fiscal_obrigacoes` pendente.
3. Financeiro/dono abre "Notas a emitir": pré-visualização com tomador, serviço, valores e tributos.
4. Validação local (campos obrigatórios pela versão) → **confirmação explícita do usuário** → evento
   `nfse.emissao_solicitada` → adaptador → `nfse.autorizada` ou `nfse.rejeitada` (erro legível + reenvio).
5. XML e PDF guardados em `documentos`; nota ligada ao lançamento e ao tomador.
6. Cancelamento/substituição com motivo, dentro das regras do leiaute; tudo em `audit_log`.
7. Emissão automática só se a organização ativar `emitir_automatico` para aquele tipo de receita.

## 5. Adaptador

```ts
interface ProvedorFiscal {
  testarConexao(perfil): Promise<ResultadoTeste>
  emitir(dps: DpsNormalizada, chave: string): Promise<ResultadoEmissao>   // idempotente
  consultar(ref): Promise<StatusNota>
  cancelar(ref, motivo): Promise<ResultadoEvento>
  baixarDocumentos(ref): Promise<{ xml: Buffer; pdf?: Buffer }>
}
```
`sefin-nacional/` (direto) e `provedor-x/` (se escolhido) implementam a mesma interface. Regras fiscais
(`modules/fiscal`) nunca importam um adaptador diretamente.

## 6. Dependências

- **Cada organização emissora**: credenciamento no Painel do Contribuinte + certificado A1 próprio + município
  aderente (ou provedor). A BID não emite em nome de quem não se credenciou.
- **Contador**: códigos de serviço, NBS, retenções e regime de cada organização-piloto.
- **Decisão X2**: SEFIN direto x provedor.

## 7. Testes

- Regras: separação receita própria x terceiros; base de cálculo; dispensa; escolha da versão do leiaute por data.
- Validação do XML contra o XSD oficial da versão (arquivos baixados para `supabase/`/`fixtures`, não inventados).
- Produção restrita antes de produção; nota de teste nunca em produção.
- Isolamento: perfil fiscal, certificado e notas invisíveis a outras orgs e a corretores/assistentes.
