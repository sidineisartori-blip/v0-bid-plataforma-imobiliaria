# Roteiro do painel admin — homologação (D4)

> Feito para o usuário percorrer sozinho (o agente não usa a senha do admin).
> Tempo: ~15 min. Ao terminar, responda "admin ok" ou diga em qual passo algo saiu diferente
> (número do passo + o que apareceu). O agente confere o banco depois.
>
> Endereço: https://v0-bid-plataforma-imobiliaria.vercel.app/admin/login
> Use **apenas** contas e dados `[HML]` para qualquer alteração. Nos corretores reais, só olhe.

## 1. Entrada

| # | Faça | Resultado esperado |
|---|---|---|
| 1.1 | Abra `/admin/painel` sem estar logado | Volta para a tela de login |
| 1.2 | Entre com o seu e-mail e senha do admin | Abre o **Painel Master** |
| 1.3 | (Não teste senha errada 5 vezes: desde a H3, 5 erros em 15 min bloqueiam o login por 15 min) | — |

## 2. Painel Master (`/admin/painel`)

| # | Faça | Resultado esperado |
|---|---|---|
| 2.1 | Veja os números do topo e a lista de corretores | Aparecem as 3 contas `balcaoimobiliariodigital+dono/+gestor/+corretor` (nomes "[HML] Imobiliária Homologação BID", "GESTOR", "corretor da equipe") |
| 2.2 | Filtre por status e por plano | A lista muda sem erro |
| 2.3 | Abra o corretor **"corretor da equipe"** (+corretor) | Mostra e-mail (não editável), CRECI 1973, plano |
| 2.4 | Troque o plano dele para outro e salve; depois volte ao plano original | Salva e mostra o plano novo; volta sem erro |
| 2.5 | Na aba **Planos**, só olhe (não altere preço) | 5 planos com preço e cor |

## 3. Eventos (`/admin/eventos`)

| # | Faça | Resultado esperado |
|---|---|---|
| 3.1 | Abra a página | Contadores e "Últimos eventos" carregam |
| 3.2 | Em **Falhas**, procure o evento `hml-h4-fluxoE-2` (membro.entrou, 5 tentativas, erro "falha simulada da homologação") | Está lá — é o teste da H4 |
| 3.3 | Clique **Descartar** nesse evento | Sai da lista de falhas (status "descartado") |
| 3.4 | Clique **Processar fila agora** | Mensagem de quantos foram processados (pode ser 0) |

## 4. Distribuição e Score (`/admin/distribuicao`)

| # | Faça | Resultado esperado |
|---|---|---|
| 4.1 | Abra a página | "Ranking de Score" carrega |
| 4.2 | Clique **Recalcular scores** | Termina sem erro (é o mesmo cálculo do job diário) |
| 4.3 | **Não** registre strike nem redirecione lead de corretor real | — |

## 5. Relatórios (`/admin/relatorios`)

| # | Faça | Resultado esperado |
|---|---|---|
| 5.1 | Passe pelas 4 abas: Visão Geral, Financeiro, Imóveis & Demanda, Matching & Funil | Todos os gráficos e números carregam, sem "Erro" |

## 6. WhatsApp (`/admin/whatsapp`)

| # | Faça | Resultado esperado |
|---|---|---|
| 6.1 | Só abra a página | Mostra "WhatsApp oficial (Meta)". Sem credencial da Meta, **não** clique em "Enviar modelos para aprovação" nem "Enviar teste" |

## 7. Saída

| # | Faça | Resultado esperado |
|---|---|---|
| 7.1 | Clique **Sair** | Volta ao login |
| 7.2 | Tente abrir `/admin/painel` de novo | Pede login |

## No celular (opcional)

Repita 2.1, 3.1 e 5.1 no celular. Anote se algo fica cortado ou precisa rolar para o lado.
