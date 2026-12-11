# BID — Seguros imobiliários e integrações com parceiros

> Status: **PLANEJAMENTO APROVADO em 2026-12-11** (implementação a partir da Fase 7, após o lançamento). Parte de [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md).
> Legenda: ✅ confirmado em fonte oficial · 🟡 confirmar · ❓ não encontrado. Pesquisa feita em 2026-12-11.

## 1. O que a pesquisa confirmou

### Loft — Fiança Locatícia (tem API)
- ✅ Portal de desenvolvedores com três fluxos: **Leads** (envio de oportunidades à Loft), **Proposta**
  (simulação, envio para análise, acompanhamento até a contratação) e **Recuperação** (dívidas, acordos, Pix,
  boleto, link de pagamento). https://developers.loft.com.br/docs/fianca-locaticia/overview
- ✅ A **API de Proposta v1 está depreciada**; integrações novas devem usar a **v2** (página da proposta).
  https://developers.loft.com.br/docs/fianca-locaticia/proposta/proposal
- ✅ Proposta = dados do imóvel (qual, onde, por quanto) + locatário(s) + imobiliária intermediadora → análise de
  risco → o inquilino recebe comunicação da Loft, faz **validação biométrica, assina o termo e paga** → fiança
  contratada, imobiliária entrega as chaves. (mesma página)
- ✅ Autenticação **OAuth 2.0**: Client Credentials (servidor a servidor) e Authorization Code (com usuário).
  `client_id`/`client_secret` **emitidos pela equipe técnica da Loft** em conjunto com o projeto — não há
  autocadastro. https://developers.loft.com.br/docs/autenticacao/overview
- ✅ **Plataformas que atendem várias imobiliárias** (caso da BID): cada empresa autoriza a plataforma por um
  fluxo de consentimento e a Loft devolve um **`grant_id`** estável, ligado a um CNPJ **ou CPF (corretor
  autônomo)**, com escopos concedidos (`granted_scopes`). O token "em nome da empresa" leva o `grant_id`.
  Revogação → `invalid_grant`/`grant_revoked`; escopo faltando → `scope_consent_required`. A lista de escopos
  guardada é "retrato", não fonte de verdade.
  https://developers.loft.com.br/docs/autenticacao/autenticacao-client-credentials/em-nome-de-empresa/
- ❓ Não li ainda: endpoints e campos da Proposta v2, webhooks/eventos de status, ambiente de sandbox, limites.
  Ficam para a E6, junto com a equipe da Loft.

### Seguro imóvel (incêndio) e residencial (sem API pública encontrada)
- ✅ Apólice **emitida pela 180 Seguros**, parceira da Loft; a Loft "atua como facilitadora da venda"; a 180
  cobra, atende e gere sinistros. https://loft.com.br/para-imobiliarias/seguro-imovel/
- ✅ Seguro imóvel cobre residencial e comercial; residencial só residencial. Renovação automática; cancelamento
  com restituição pró-rata (integral em 7 dias sem sinistro). (mesmas páginas)
- 🟡 Comissão para a imobiliária "de até 30%" no residencial; no seguro imóvel "pode ajustar o comissionamento".
  https://loft.com.br/para-imobiliarias/seguro-residencial/
- ❓ Nenhuma API, webhook ou documentação técnica encontrada para esses seguros. Contratação descrita como
  "diretamente na plataforma Loft". **Conclusão: começar por registro manual da apólice na BID.**

### Outros parceiros
- ❓ Não pesquisados nesta etapa (seguradoras e plataformas com API). A arquitetura não depende da Loft; a
  pesquisa de 2–3 alternativas entra na E5.

## 2. Conceitos — não são o mesmo produto

| Produto | Natureza | Quem é parte | Liga-se a | Observação |
|---|---|---|---|---|
| Fiança locatícia (Loft) | **Garantia locatícia** prestada por empresa (produto financeiro) | Locatário contrata; locador é beneficiário | Contrato de locação (campo `garantia` já existe) | Substitui caução/fiador; tem fluxo de dívida (Recuperação) |
| Seguro fiança | **Seguro** (garantia por apólice) | Seguradora, locatário, locador | Contrato de locação | Diferente da fiança da Loft; só se houver parceiro |
| Seguro incêndio | **Seguro** do imóvel | Seguradora, segurado (locatário ou proprietário) | Imóvel (+ contrato) | Citado pela Loft como exigido na Lei do Inquilinato 🟡 (confirmar com jurídico) |
| Residencial / comercial | **Seguro** do imóvel e conteúdo | Seguradora, segurado | Imóvel | Coberturas adicionais e assistências |
| Assistência (chaveiro, encanador) | **Serviço**, normalmente acessório a apólice | Prestador | Apólice | Não é seguro; registrar como cobertura/serviço da apólice |

## 3. Modelo de dados proposto

| Tabela | Campos principais | Observações |
|---|---|---|
| `seguro_produtos` (global) | id, parceiro_id, categoria (`garantia_locaticia`/`seguro_fianca`/`incendio`/`residencial`/`comercial`/`assistencia`), nome, codigo_externo, exige_api (bool), ativo | Mapeamento produto BID ↔ produto do parceiro |
| `seguro_cotacoes` | id, org_id, corretor_id, contrato_id?, imovel_id?, pessoa_id (interessado), produto_categoria, status (`rascunho`/`enviada`/`respondida`/`expirada`/`erro`), dados_enviados_hash, consentimento_aceite_id, evento_id | Guarda **hash** do que foi enviado, não o pacote com renda/documentos |
| `seguro_propostas` | id, cotacao_id, parceiro_id, codigo_externo, premio, forma_pagamento_resumo, coberturas (jsonb validado), validade, status (`ofertada`/`escolhida`/`em_analise`/`aprovada`/`recusada`/`cancelada`) | Várias por cotação (vários parceiros) |
| `seguro_contratacoes` (apólice) | id, org_id, proposta_id?, produto_categoria, parceiro_id, numero_apolice, segurado_pessoa_id, beneficiario_pessoa_id?, contrato_id?, imovel_id, inicio_vigencia, fim_vigencia, premio_total, status (`ativa`/`a_renovar`/`renovada`/`cancelada`/`encerrada`), origem (`api`/`manual`), documento_id (apólice/certificado) | `origem = manual` permite usar já, sem API |
| `seguro_eventos` | contratacao_id, tipo (`emitida`/`endosso`/`renovacao`/`cancelamento`/`sinistro_aberto`…), data, detalhe, registrado_por | Histórico completo |
| `seguro_comissoes` | contratacao_id, org_id, beneficiario (org/corretor), percentual, valor_previsto, valor_recebido, competencia, lancamento_id | Alimenta `lancamentos` (categoria nova `comissao_seguro`) e o BI |

Nada de dados de cartão. Renda, documentos e biometria do locatário ficam **no parceiro**; a BID guarda só o
necessário para acompanhar (status, número da apólice, vigência, valores).

## 4. Fluxo (com escolhas padronizadas para o corretor)

1. No contrato de locação (ou imóvel), o card "Proteção" mostra os produtos aplicáveis (botões, não campos).
2. "Cotar" → a BID monta o pacote a partir de pessoas/imóvel/contrato já cadastrados; mostra o que vai ser enviado.
3. O cliente (ou corretor, conforme o produto) dá o **aceite de envio** (registrado em `aceites`).
4. Evento `seguro.cotacao_solicitada` → adaptador do parceiro → propostas recebidas (`seguro.cotacao_recebida`).
5. Corretor apresenta as opções (comparativo), registra a escolha.
6. Status acompanhados por webhook ou consulta periódica (análise, aprovação, biometria, assinatura, pagamento).
7. Contratada → apólice/certificado em `documentos`, vigência, comissão prevista no financeiro.
8. 30/15/5 dias antes do fim da vigência: alerta de renovação (E9). Cancelamento/alteração viram `seguro_eventos`.
9. Sem API: o mesmo fluxo a partir do passo 7, com "Registrar apólice emitida fora" (upload + 4 campos).

## 5. Adaptador (contrato da interface)

```ts
interface ProvedorSeguro {
  produtos(): ProdutoParceiro[]
  conectar(org): UrlConsentimento            // Loft: fluxo de consentimento → grant_id
  cotar(pedido: PedidoCotacao): Promise<ResultadoCotacao>   // idempotente por chave
  consultar(codigoExterno: string): Promise<StatusProposta>
  cancelar(codigoExterno: string, motivo: string): Promise<void>
  validarWebhook(req): WebhookNormalizado | null
}
```
Cada parceiro em `modules/integrations/insurance/<parceiro>/`; mapeia campos e status do parceiro para os da
BID. Status desconhecido → registra e alerta, nunca quebra.

## 6. Dependências e decisões

- Contrato comercial e credenciais com a Loft (usuário inicia o contato) — **sem isso a E6 não começa**.
- Jurídico: papel da BID (plataforma, não corretora de seguros — registro SUSEP necessário para corretagem 🟡);
  quem recebe a comissão de seguro (imobiliária/corretor) e como entra no fiscal.
- LGPD: texto do aceite de envio por finalidade; prazo de guarda dos dados da cotação.

## 7. Testes

- Regras: vigência, renovação, status, cálculo de comissão de seguro.
- Adaptador com respostas gravadas da documentação (contrato de teste), nunca chamadas reais em CI.
- Isolamento: apólice da org A invisível para a org B; corretor só vê as dos seus contratos.
- Idempotência: duas cotações com a mesma chave → uma chamada.
