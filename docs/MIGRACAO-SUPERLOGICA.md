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
| 2 | Levantar, tela a tela, o que existe na Superlógica e pode não vir no backup — **feito em 12/12** (ver "Levantamento das telas" abaixo). BID já recebe documentos do contrato (R-56) | agora | não |
| 3 | Ensaio com relatórios exportáveis (contratos, pessoas, imóveis, cobranças em aberto, repasses) num ambiente de teste ([HML]) | antes da virada | não |
| 4 | Perguntar ao suporte da Superlógica **o formato e o conteúdo exato** do backup — perguntas prontas na seção "Perguntas para o suporte" abaixo | antes da virada | não |
| 5 | Escolher a data da virada: logo após o fechamento do mês (repasses pagos, poucas cobranças em trânsito) | definir | — |
| 6 | **Virada:** baixar o backup e os 50 PDFs anexados, guardar as 3 cópias, importar, conferir totais (contratos ativos, cobranças em aberto, saldo a repassar por proprietário) | dia D | **sim, única vez** |
| 7 | Operar em paralelo 1 mês só para conferência (sem lançar nada novo na Superlógica) e depois encerrar | após dia D | não |

## Conferência na virada (o que precisa bater)
- Número de contratos ativos e soma dos aluguéis.
- Cobranças em aberto e atrasadas, por contrato, com valor.
- Saldo a repassar por proprietário.
- Dados de repasse (PIX/conta) de cada proprietário.
- Datas de reajuste e de fim de cada contrato.
- Garantias e seguros com vigência.

## Levantamento das telas (12/12/2026)
Feito só olhando, na sessão do dono, numa aba própria: um contrato, o imóvel e uma pessoa ligados a ele, a lista geral de documentos, o histórico, a fila de e-mails, a loja de apps e os relatórios. Nada foi salvo, enviado ou baixado, e nenhum dado de cliente foi copiado; abaixo há só contagens e nomes de telas.

| O que existe na Superlógica | Onde fica | Volume hoje | Risco de não vir no backup | Destino no BID |
|---|---|---|---|---|
| **PDFs anexados** ("Publicação de documentos") | Ficha do imóvel → Documentos; lista geral em Contratos → Documentos | **50 PDFs, ~14 MB** (2023: 16, 2024: 31, 2025: 3): 47 "Contrato digital N", 2 "Contrato prestação…", 1 "Termo de…" | **Alto** — anexos costumam ficar fora do banco | Documentos do contrato (R-56), tipo "Contrato assinado". O número no nome do arquivo deve casar com o contrato. Os anexos ficam ligados ao **imóvel** lá, não ao contrato |
| **Histórico do contrato** | Contrato → Ações → Histórico | Registros automáticos (novo contrato, aditivo, item de checklist), com data, hora e usuário; só texto, sem anexo | Médio | **Decidido em 12/12: importar.** O BID já tem o histórico do contrato (R-58, 0046). Na virada, cada registro entra com a data e o nome do usuário originais, marcado "Importado da Superlógica" |
| **Checklist de entrada** | Contrato → Checklists | Modelo de 14 itens, cada um com responsável (locatário, proprietário ou imobiliária) | Baixo (modelo), médio (o que foi marcado) | O checklist do BID já cobre 10 dos 14. Faltam: "contrato digitalizado" (pode ser marcado sozinho ao subir o contrato assinado), "contrato visualizado pelo proprietário", "taxa de locação lançada", "comissão lançada" |
| **Envelopes eletrônicos** (assinatura) | Contrato e imóvel → Envelopes eletrônicos | Nenhum no contrato visto; **nenhum app de assinatura instalado** | Baixo | — |
| **Vistorias** (entrada/saída) | **Fora da Superlógica:** pasta `Documentos/SARTORI IMOVEIS/PROPRIETARIOS` deste notebook (informado pelo dono em 12/12) | 17 pastas "VISTORIA" com 215 arquivos (**~13 GB**, há vídeos), mais 30 arquivos soltos com "vistoria" no nome. A pasta inteira tem 139 proprietários, ~6,9 mil arquivos e 62 GB | Não está no backup | Documentos do contrato, tipo "Laudo de vistoria". **Limite:** o BID aceita até 15 MB por arquivo, então os vídeos não cabem. Subir ~13 GB ao armazenamento pode passar do plano atual do Supabase (custo: decidir antes). Fazer depois da virada, contrato por contrato, só com autorização |
| **Fila de e-mails e SMS enviados** | Menu do usuário → Histórico de e-mails/SMS | Por mês: destinatário, mensagem, status | Médio, mas pouco valor depois da virada | Não importar. Se precisar, exportar print/PDF do mês da virada |
| **Ficha do imóvel** | Imóvel | Blocos: cartório, angariador, garagens, hobby box, observações, prestação de serviços, encargos, manutenções, seguro incêndio, histórico de proprietários | Baixo (são dados do banco) | Conferir no ensaio (etapa 3) se cada bloco tem campo no BID |
| **Ficha da pessoa** | Pessoa | Contatos, representantes, lista de e-mails, outras formas de pagamento | Baixo | Conferir no ensaio |

### Exportações que podem ser repetidas (para o ensaio, etapa 3)
- Os relatórios têm **Exportar CSV** e **Exportar Excel**. O de contratos (0026012A) aceita colunas extras: início, término, último reajuste, tipo, garantia (meses, tipo, seguradora), status jurídico e dados do locatário e do proprietário principal.
- Os relatórios úteis para o ensaio são Contratos (0026012A), Garantias dos contratos (0026033A), Imóveis (0026007A), Encargos dos imóveis (0026007D), Inadimplência com composição (0026035C), Demonstrativo dos repasses (0026014E) e Despesas de contratos (0026009A).
- Os 50 PDFs podem ser baixados um a um pela lista de documentos, sem gastar o backup (~14 MB). **Decidido pelo dono em 12/12/2026: baixar perto da virada**, junto com o backup, e anexar cada um ao contrato no BID (tipo "Contrato assinado"). Guardar como o backup: 3 cópias, fora do Git.

### Perguntas para o suporte (etapa 4)
1. O backup vem em qual formato (SQL, CSV, planilhas)? Traz todas as tabelas, inclusive histórico do contrato, checklists, fila de e-mails e repasses?
2. Os **arquivos anexados** ("Publicação de documentos") vêm no backup? Se não, existe exportação em lote?
3. Vêm as cobranças liquidadas e invalidadas, com data de pagamento e valor pago, e as remessas e retornos bancários?
4. Os dados de repasse (PIX e conta) de proprietários vêm completos?
5. Depois de baixar, por quanto tempo a conta continua acessível só para consulta?
