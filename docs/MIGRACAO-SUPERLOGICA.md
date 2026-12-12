# Migração da Superlógica para o BID

> **Restrição:** o backup completo do banco da Superlógica só pode ser baixado **uma vez por licença**. Por isso a migração é planejada para que esse download aconteça **uma única vez, no dia da virada**, com o BID já pronto para receber tudo.

## Princípios
1. **O limite é no download, não no uso.** Depois de baixado, o arquivo pode ser lido quantas vezes forem necessárias. Guardar em 3 lugares (computador, HD externo, nuvem privada), **fora do Git** (dados pessoais, LGPD).
2. **Backup baixado cedo envelhece.** Pagamentos, repasses e contratos feitos na Superlógica depois do download não estarão nele. Por isso ele fica para a virada.
3. **Ensaiar antes com o que pode ser exportado várias vezes.** Relatórios e planilhas da Superlógica (já usado no catálogo, R-46) servem para testar o mapeamento sem gastar o backup.
4. **Nada importado sobrescreve dado existente** sem conferência; tudo em transação, com cópia antes (mesma regra das migrações).

## Etapas
| # | Etapa | Quando | Gasta o backup? |
|---|---|---|---|
| 1 | Completar no BID os campos que faltam (seção 6 do `BENCHMARK-SUPERLOGICA.md`) — **feito** (R-55, 0044) | agora | não |
| 2 | (BID já recebe: documentos do contrato, R-56; falta o levantamento nas telas da Superlógica, que exige sessão aberta lá) Levantar, tela a tela, o que existe na Superlógica e pode não vir no backup: documentos e PDFs anexados, fotos de vistoria, envelopes de assinatura, histórico de mensagens | agora | não |
| 3 | Ensaio com relatórios exportáveis (contratos, pessoas, imóveis, cobranças em aberto, repasses) num ambiente de teste ([HML]) | antes da virada | não |
| 4 | Perguntar ao suporte da Superlógica **o formato e o conteúdo exato** do backup (SQL, planilhas, anexos incluídos?) | antes da virada | não |
| 5 | Escolher a data da virada: logo após o fechamento do mês (repasses pagos, poucas cobranças em trânsito) | definir | — |
| 6 | **Virada:** baixar o backup, guardar as 3 cópias, importar, conferir totais (contratos ativos, cobranças em aberto, saldo a repassar por proprietário) | dia D | **sim, única vez** |
| 7 | Operar em paralelo 1 mês só para conferência (sem lançar nada novo na Superlógica) e depois encerrar | após dia D | não |

## Conferência na virada (o que precisa bater)
- Número de contratos ativos e soma dos aluguéis.
- Cobranças em aberto e atrasadas, por contrato, com valor.
- Saldo a repassar por proprietário.
- Dados de repasse (PIX/conta) de cada proprietário.
- Datas de reajuste e de fim de cada contrato.
- Garantias e seguros com vigência.
