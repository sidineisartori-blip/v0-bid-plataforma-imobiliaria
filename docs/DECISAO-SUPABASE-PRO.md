# Decisão: contratar o Supabase Pro?

> Status: **NÃO AUTORIZADO**. Este documento só apresenta custos e impactos.
> Os preços de referência são da documentação do Supabase, consultada em 2026-12-02. Confirme na página de preços antes de contratar.
> Sua organização no Supabase é **gerenciada pela Vercel Marketplace**: a cobrança viria na fatura da Vercel.

## Situação atual (plano gratuito)

| Item | Hoje |
|---|---|
| Projetos | 2 ativos: o BID novo e o site antigo. O limite gratuito é 2 |
| Backup | **Nenhum automático** |
| Pausa por inatividade | Projeto gratuito pausa após ~7 dias sem uso. Risco baixo, porque há tráfego e crons diários |
| Banco / Storage | 500 MB (usando ~41 MB) / 1 GB |
| Homologação | Não há espaço para um 3º projeto gratuito nesta organização |

Para a Fase 1 foi decidido usar o banco atual, com testes prévios em PGlite e backup lógico manual antes de cada migração. **A Fase 1 não depende do Pro.**

## O que o Pro custa

| Item | Valor de referência | Observação |
|---|---|---|
| Plano Pro (por organização) | **US$ 25/mês** | Inclui US$ 10/mês de crédito de compute, que cobre 1 projeto Micro (o BID) |
| Backup diário, 7 dias de retenção | incluído | Restaura o banco a um dia inteiro |
| PITR (restaurar a qualquer minuto), 7 dias | ~US$ 100/mês | Opcional; **não** recomendado agora |
| Branch de homologação (Micro) | ~US$ 0,0134/h (~US$ 10/mês ligado 24h; centavos se ligado só nos testes) | O crédito de compute não cobre branches, e o spend cap também não |
| Site antigo no mesmo plano | +~US$ 10/mês de compute | Ou mantê-lo pausado ou desligado após a virada |
| Limites | 8 GB de banco, 100 GB de storage, 250 GB de egress | Muito acima do uso atual |

**Estimativa realista:** US$ 25/mês (só o Pro com backup diário). Com branches usados só em testes, ~US$ 26–30/mês. Com o site antigo ativo no plano, +US$ 10/mês até ele ser desligado.

## O que muda se contratar

| Benefício | Importância para o BID |
|---|---|
| Backup diário automático | **Alta**: hoje uma exclusão errada ou um bug de migração não tem volta |
| Sem pausa por inatividade | Média |
| Branches (homologação real com o app inteiro) | Média: os testes em PGlite cobrem o banco; o branch cobre telas, Auth e Storage juntos |
| Suporte por e-mail | Baixa |

## Riscos de não contratar

- Perda de dados sem recuperação além dos backups lógicos manuais.
- Homologação só do banco (PGlite), sem testar Auth, Storage e telas contra um banco separado.

## Recomendação

**Contratar o Pro antes da virada do domínio**, sem PITR, pela proteção do backup diário. Enquanto isso não acontece, sigo com o backup lógico manual antes de cada migração.

**Ação necessária do usuário:** autorizar explicitamente. A contratação é feita por você no painel da Vercel/Supabase, porque envolve pagamento.
