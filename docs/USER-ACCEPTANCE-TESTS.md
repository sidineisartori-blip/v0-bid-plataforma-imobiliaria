# BID — Testes de aceitação do proprietário do produto

> Homologação, etapa H9 (11/12/2026). Sequência para você conferir o BID antes de autorizar o lançamento.
> O agente já testou o que está em [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) (R-40 a R-47). Aqui ficam o que só você pode julgar (o fluxo faz sentido para o corretor?) e o que ainda não foi visto na tela.
> Use as 3 contas da org **[HML] Imobiliária Homologação BID** (dono, gestor e corretor, aliases do Gmail). Dados fictícios. **Não use dados de clientes reais.** Envio real de e-mail/WhatsApp só para o seu próprio número/e-mail.
> Marque cada linha com ✅ (ok), ⚠️ (funciona, mas estranho) ou ❌ (errado) e anote o que viu. Leva cerca de 1 h 30.

## Bloco 1 — O dia do corretor (conta +corretor) · 20 min

| # | Faça | Deve acontecer | ✅/⚠️/❌ |
|---|---|---|---|
| 1.1 | Entre e abra o Painel | Cards "O que fazer hoje" com o que é seu; sem números de outros corretores | |
| 1.2 | Cadastre um imóvel com 3 fotos tiradas do celular | Fotos sobem rápido (são reduzidas antes do envio); imóvel fica "aguardando assinatura" | |
| 1.3 | Abra o link de autorização numa aba anônima, use o nome do proprietário fictício | Imóvel fica ativo e entra no matching | |
| 1.4 | Pelo seu site de corretor (aba anônima), faça um pedido de compra **numa cidade de teste** | Resposta em 1–2 s; o lead aparece no CRM | |
| 1.5 | Se aparecer match da sua própria carteira, aceite | Vai direto para a negociação, **sem** termo de parceria e sem divisão de comissão (N-15) | |
| 1.6 | No CRM: agende visita, registre proposta, aceite, mova para Fechamento | Tudo por botões; comissão aparece em "Comissão" | |
| 1.7 | Marque um lead como perdido e depois reative (ainda não visto na tela) | Some da lista e volta com o histórico | |
| 1.8 | Abra "Contatos para revisar" no CRM (ainda não visto na tela) | Lista clara do que precisa de atenção | |

## Bloco 2 — Parceria entre corretores de imobiliárias diferentes · 20 min

> Precisa de uma conta **solo** (corretor autônomo) aberta em outro navegador. Ainda não visto na tela.

| # | Faça | Deve acontecer | ✅/⚠️/❌ |
|---|---|---|---|
| 2.1 | Conta solo cadastra um pedido que combine com um imóvel do +corretor | Match aparece para os dois | |
| 2.2 | Proponha parceria, contraproponha, aceite | No máximo 2 rodadas; dados do cliente só liberam no aceite mútuo | |
| 2.3 | Converse pelo chat da negociação | Mensagens chegam dos dois lados; se a parceria for encerrada, aparece aviso de "não enviada" | |
| 2.4 | Aceite o termo de parceria pelo link | Termo com os dois aceites; parceiro recebe o link | |

## Bloco 3 — Gestão da equipe (conta +dono e +gestor) · 15 min

| # | Faça | Deve acontecer | ✅/⚠️/❌ |
|---|---|---|---|
| 3.1 | CRM → "Da equipe" | Negociações de todos, agrupadas por corretor, só leitura (N-20) | |
| 3.2 | Imóveis e Solicitações → "Da equipe" | Carteira de todos, só leitura | |
| 3.3 | Equipe → convide alguém (só gera link) e abra o link com outra conta | Recusa a conta errada; convite inválido mostra "Convite não encontrado" | |
| 3.4 | Relatórios e painel do gestor | Números batem com o que você fez nos blocos 1 e 2 | |

## Bloco 4 — Financeiro (conta +dono) · 20 min

| # | Faça | Deve acontecer | ✅/⚠️/❌ |
|---|---|---|---|
| 4.1 | ERP → topo | "Entradas do mês" e "Comissão em aberto" batem com o Extrato e as Comissões (N-18) | |
| 4.2 | Receba uma cobrança de aluguel | Mensagem diz o valor, o repasse e o mês da aba Repasses (N-17) | |
| 4.3 | Comissões: confira e pague uma comissão; teste captador diferente do vendedor (ainda não visto) | Divisão segue a regra; pagamento entra no Extrato | |
| 4.4 | Abra um chamado e uma vistoria com foto (ainda não visto) | Foto abre no portal do inquilino | |
| 4.5 | Feche o mês e importe um OFX real do seu banco | Conciliação casa os lançamentos | |
| 4.6 | Portal do inquilino e extrato do proprietário (links) | Valores iguais aos do ERP | |

## Bloco 5 — Só você pode fazer · 15 min

| # | Faça | Referência | ✅/⚠️/❌ |
|---|---|---|---|
| 5.1 | Roteiro do painel admin | [ROTEIRO-ADMIN-HML.md](ROTEIRO-ADMIN-HML.md) (D4) | |
| 5.2 | Assinar a mensalidade (R$ 487,00), ver "Assinatura ativa", cancelar | RSK-50 — dinheiro real ou credencial de teste sua | |
| 5.3 | Confirmar se os e-mails de teste chegaram ao alias +corretor | H4 e H7 | |
| 5.4 | Ler Termos de Uso e Política de Privacidade | N-24 | |
| 5.5 | Itens de segurança e configuração antes da virada | [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md) §2 | |

## Depois

Mande os ⚠️ e ❌ para o agente: cada um vira item no inventário, com correção e teste. O lançamento (virada do domínio) segue a §3 do [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md) e só acontece com a sua autorização.
