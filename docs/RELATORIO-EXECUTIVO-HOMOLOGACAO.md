# BID — Relatório executivo da homologação

> 11/12/2026 · Etapas H1 a H9 do [HOMOLOGACAO-PLANO.md](HOMOLOGACAO-PLANO.md) · Evidências em [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) (R-40 a R-48).
> **Este relatório não lança o BID.** A virada de www.bid.app.br segue o [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md) e só acontece com a sua autorização.

## 1. Veredito

**O sistema está pronto para a sua homologação. Ainda não está pronto para o lançamento.**

O que falta para lançar **não é código**: são 2 itens de segurança que só você pode fazer (P0) e algumas decisões e configurações suas (P1). Nenhum defeito de código conhecido impede o lançamento.

## 2. O que foi verificado

| Etapa | O que | Resultado |
|---|---|---|
| H1 | Inventário consolidado de riscos | Uma lista só, com prioridade P0–P3 |
| H2 | Configuração e dependências | Matriz no checklist; pendências suas listadas |
| H3 | Segurança | Sem vazamento entre imobiliárias; login do admin com limite de tentativas |
| H4 | Fluxos de negócio de ponta a ponta | Proprietário → aviso, comprador → fechamento, locação → repasse, equipe e eventos funcionando |
| H5 | Perfis × telas × resoluções | 85 combinações sem rolagem lateral nem erro; papéis veem só o que devem |
| H6 | Desempenho | Causa da lentidão medida (lead 15,3 s) |
| H7 | Correções | 15 itens corrigidos; lead agora em **1,54 s** em produção |
| H8 | Regressão geral | Build ok; 286/286 testes de código; **19/19 testes de banco**; 32 telas sem erro; jobs sem falha |
| H9 | Documentação | Este relatório, limitações conhecidas, testes de aceitação |

### Números de qualidade (11/12)

- **Testes automáticos de código:** 286 passando, 0 falhando.
- **Testes de banco:** 19 de 19 sem falha. Cobrem isolamento entre organizações, papéis, financeiro, comissões, aceites e IA.
- **Isolamento:** nenhuma linha de uma imobiliária visível para outra. O visitante só lê dados públicos.
- **Jobs automáticos:** os 10 rodaram sem falha nas últimas 24 h.
- **Velocidade:**
  - telas internas entre 0,5 e 1,8 s;
  - lead pelo site em 1,54 s (antes 15,3 s);
  - funções da Vercel agora rodam perto do banco.

## 3. O que você precisa fazer antes do lançamento

### P0 — bloqueiam

| ID | O quê | Onde |
|---|---|---|
| N-01 | Gerar chaves novas do Resend e da Evolution (as antigas estão no histórico público do GitHub) | Resend, Evolution, Vercel |
| SEG-01 | Trocar a senha do admin e a senha do banco (foram coladas no chat) | Painel admin, Supabase |

### P1 — antes de lançar (decisão ou ação sua)

| ID | O quê | Decisão |
|---|---|---|
| N-06 | WhatsApp não sai (servidor da Evolution parado) | Religar a Evolution ou ativar a Meta oficial |
| N-02 | Fotos antigas dependem do projeto antigo | Autorizar a cópia para o Supabase |
| RSK-05 | Todo cadastro entra com e-mail confirmado | Autorizar a remoção do gatilho |
| RSK-50, N-09 | Mensalidade nunca testada; webhook sem chave | Fazer o teste e cadastrar a chave |
| CFG-06 | 2FA na Vercel | Ativar |
| RSK-133 | Termos e teto de gasto da Anthropic | Conferir e definir |
| Dados de teste | Registros `[TESTE…]` e perfis de teste no site público | Confirmar a limpeza, na tela |
| N-08 | 12 variáveis sem uso na Vercel | Apagar |

A lista completa e a ordem estão em [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md) §2.

## 4. O que você precisa testar

[USER-ACCEPTANCE-TESTS.md](USER-ACCEPTANCE-TESTS.md): 5 blocos, cerca de 1 h 30, com as contas [HML].

Nem todos os blocos já foram vistos na tela. Os que ainda não foram:
- parceria entre corretores de imobiliárias diferentes, com chat (precisa de uma conta solo);
- perder e reativar lead;
- foto em chamado e vistoria;
- captador diferente do vendedor;
- roteiro do admin;
- mensalidade.

## 5. Limitações aceitas

[KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md).

Os principais itens:
- **Fora deste lançamento:**
  - Fase 6 (portais e API) e Fase 7 (seguros, NFS-e, DIMOB, BI);
  - cobrança de quem não paga, que ainda depende de decisão.
- **Sem monitoramento e sem backup automático:** não há Sentry nem backup automático, porque o plano Pro não foi autorizado.
- **Ajustes pequenos de tela:** 3 itens com contorno (RSK-16, 32 e 43).

## 6. Decisões tomadas por você durante a homologação

| Decisão | Onde ficou |
|---|---|
| Fase 6 fora deste lançamento (D1) | KNOWN-LIMITATIONS |
| Homologar no banco atual, org [HML] (D2) | R-41 |
| Matching único para todo o BID aceito (N-14) | KNOWN-LIMITATIONS |
| Funções da Vercel perto do banco (N-26) | R-44 |
| 13 índices aplicados (migração 0038, com reversão) | R-44 |
| Match da própria carteira não é parceria (N-15) | DATA-DOMAIN-MAP §7 |
| Visão de equipe só leitura no CRM (N-20) | DATA-DOMAIN-MAP §7 |
| 1 lead de teste com e-mail real para medir (D6) | R-44 |

## 7. Próximos passos sugeridos

1. Você faz os 2 itens P0.
2. Você roda o [USER-ACCEPTANCE-TESTS.md](USER-ACCEPTANCE-TESTS.md) e manda os ⚠️/❌.
3. O agente corrige o que você encontrar, com teste, e você decide os itens P1.
4. Com tudo marcado, você autoriza a virada, que segue o checklist §3, com backup antes.
