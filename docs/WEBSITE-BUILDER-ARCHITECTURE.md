# BID — Sites personalizáveis para imobiliárias, corretores e filiais

> Status: **APROVADO em 11/12/2026 ("Aprovar tudo")**, incluindo D-W1 a D-W7 com as recomendações da §11.
> W0 em andamento: S-1 (0039), S-2, S-5 e opt-in feitos; S-6, S-7 pendentes. Nenhum domínio configurado.
> Data: 2026-12-11. Auditoria feita no código (`app/corretor/[slug]`, `components/site/*`, `app/api/public/lead`,
> `app/sitemap.ts`, `middleware.ts`, `vercel.json`) e no banco de produção (só leitura).
> Legenda: ✅ verificado · 🟡 confirmar · ❓ depende de terceiro/decisão.

---

## 0. Piloto: Sartori Imóveis (decisão do usuário em 11/12/2026)

O BID roda **só para a Sartori Imóveis** até estar testado com dados reais; depois abre para outras imobiliárias,
marketplace da cidade, região e Brasil. O site que o BID precisa substituir é **www.imoveisjacarezinho.com.br**.

### 0.1 Site atual (lido em 11/12, sem login)
| Item | Hoje (Superlógica / Arbo, Next.js atrás de CloudFront) |
|---|---|
| Endereço do imóvel | `/imovel/{tipo}/{negocio}/{cidade}/{uf}/{bairro}/{CODIGO}` — ex.: `/imovel/casa/venda/jacarezinho/pr/pompeia/CA0014_SSDF` |
| Indexação | sitemap com **47 imóveis**, canônica por imóvel, dados estruturados `RealEstateListing`, `Offer`, `House`, `GeoCoordinates`, `RealEstateAgent` |
| Páginas | início com busca, imóvel, `/fale-conosco`, `/cadastre-seu-imovel`, `/nossotime`, `/anunciar-imovel`, proposta de compra/locação |
| Contato | 2 WhatsApp, telefone, Instagram e Facebook `sartori.imoveiss` |
| Ligação externa | links para `imobi.superlogica.com` (sistema de gestão da Superlógica) |

### 0.2 Dados do BID para a Sartori (53 imóveis públicos)
| Lacuna | Quantidade |
|---|---|
| Sem bairro | 51 |
| Sem foto | 21 (uma com link quebrado) |
| Título de teste publicado ("TESTE") | 2 |
| Código do imóvel (CA0014_SSDF) | não existe campo no BID |

### 0.3 Conclusão de compatibilidade
- **Compatível no desenho**: o site de imobiliária (W4) cobre todas as páginas de hoje; a página do imóvel (W2)
  terá o mesmo nível de dados estruturados.
- **Não pode trocar o domínio ainda**: trocar hoje derrubaria 47 endereços indexados (erro 404) e mostraria
  imóveis sem foto/bairro.
- **Migração sem perder Google**: o site da Sartori no BID usa **o mesmo formato de endereço** do site atual
  (`/imovel/{tipo}/{negocio}/{cidade}/{uf}/{bairro}/{codigo}`) e guarda o código antigo (`imoveis.codigo`, já
  previsto na §3). Endereços antigos sem correspondente → redirecionamento 301 para a busca da cidade.
- **Ordem ajustada para o piloto**: W0 → W1 → W2 → W3 → **W4 (site da Sartori)** → **W7 (domínio próprio
  imoveisjacarezinho.com.br)**. W6 (subdomínios) só quando abrir para outras imobiliárias.
- **Antes da troca**: importar/completar código, bairro e fotos dos imóveis (confirmar se há exportação na
  Superlógica), despublicar os 2 de teste, comparar lado a lado as 47 páginas e testar com o domínio de
  homologação. A troca do DNS é ação do usuário, com autorização separada.
- ✅ Confirmado (11/12): a Sartori **usa a Superlógica para administrar aluguéis**. Consequências:
  - Durante o piloto a Superlógica continua sendo o sistema de administração (contratos, boletos, repasses);
    trocar o site não desliga nada lá. Migrar a administração para o ERP do BID é decisão separada, depois do piloto.
  - Hoje os imóveis são cadastrados na Superlógica (o site atual lê de lá). Para não cadastrar duas vezes, o BID
    deve **importar** os imóveis da Superlógica (código, bairro, fotos), de preferência pelo arquivo XML que ela gera
    para portais ou pela API dela — 🟡 confirmar qual está disponível no plano da Sartori. Importação só de leitura,
    sem escrever na Superlógica.
  - Na troca da administração (futura): importar contratos, inquilinos, proprietários e histórico, e conferir DIMOB
    do ano da troca (a Superlógica gera a do período dela).

### 0.4 Planilha exportada da Superlógica (11/12, pasta SUPERLOGICA, fora do Git — contém dados de proprietários)
| Item | Resultado |
|---|---|
| Imóveis | **84 ativos**, **47 publicados** (= os 47 do site atual), 80 em Jacarezinho |
| Colunas úteis | código (`CA0014_SSDF`), tipo, negócio, endereço, número, bairro (80/84), áreas, dormitórios, suítes, banheiros, vagas, descrição (16), vídeo (16), preço de venda/locação, condomínio, IPTU, proprietário (nome, e-mail, telefone), angariador, matrícula, nº IPTU |
| **Não tem** | **fotos** (estão no site atual, em `static.arboimoveis.com.br/{código}/…`, só dos 47 publicados) |
| Lixo de teste | 3 cadastros com endereço/preço de teste (não publicados) |
| Cruzamento com o BID (51 imóveis no site do corretor) | 28 com par único, 11 ambíguos (mesmo tipo e preço), 12 sem par; 26 publicados na Superlógica não existem no BID |

**Conclusão:** a Superlógica é a fonte verdadeira do catálogo; o BID tem uma cópia antiga e parcial. Proposta de
importação (aguarda autorização, mexe em dados de produção): migração aditiva com `codigo`, `id_externo`,
`area_util`, `suites`, `video_url`, `valor_condominio`, `valor_iptu`; atualizar os 28 pares pelo código;
resolver os 11 ambíguos com o usuário; criar os que faltam; os 12 só do BID ficam fora do site até o usuário
revisar; fotos copiadas do site atual para o armazenamento do BID (não depender do servidor da Superlógica);
dados do proprietário nos campos já existentes (`prop_*`/pessoas), nunca na vitrine. Backup antes e reversão.

---

## 1. Diagnóstico da página pública atual (`/corretor/[slug]`)

Referência analisada: `/corretor/gestor-mxiwzwgm` e `/corretor/sidinei-sartori` (abertas sem login em 11/12).

### 1.1 O que funciona e será aproveitado
| Item | Onde | Observação |
|---|---|---|
| Rota pública por slug, renderizada no servidor | `app/corretor/[slug]/page.tsx` | Busca corretor ativo com `site_ativo` |
| Formulários "quero vender" e "estou buscando" | `components/site/SiteCorretorPublico.tsx` → `POST /api/public/lead` | Criam `imoveis`/`solicitacoes` no CRM do corretor, follow-up e aviso; disparam matching (agora fora da requisição, H7) |
| Atribuição do lead ao dono do site | `api/public/lead` (cookie `ref` da slug, PRD 3.1) | Regra comercial existente — **preservar** |
| JSON-LD `RealEstateAgent` + metadata | `page.tsx` | Base para SEO |
| Sitemap e robots | `app/sitemap.ts`, `robots.txt` | Sitemap lista as páginas de corretor |
| Configuração "Meu site" (slug, modelo, texto, status) | `/site` → `SiteConfigClient.tsx` | Ponto de partida do painel |
| Privacidade de colunas | permissões por coluna em `corretores` para `anon` ✅ | Visitante só lê 20 colunas públicas (nome, CRECI, foto, bio, redes, telefone, plano…); e-mail, strikes, financeiro bloqueados |
| Cidades e bairros públicos | `cities`, `neighborhoods` (leitura aberta) | Filtros |

### 1.2 Problemas encontrados (verificados)
| # | Problema | Evidência | Gravidade |
|---|---|---|---|
| **S-1** | **Catálogo vazio para visitantes.** Não existe política RLS que permita ao visitante (`anon`) ler `imoveis`; só `imoveis_owner` (dono). A página consulta com o usuário da sessão, então **o cliente nunca vê os imóveis** — só o próprio corretor logado | `curl` anônimo de `/corretor/sidinei-sartori`: `"imoveis":[]` com **53 imóveis** públicos ativos no banco; simulação `anon`: 0 linhas | **P1 — afeta o lançamento** |
| S-2 | Modelo visual escolhido não é aplicado | `site_modelo` ('01' Noir Luxo, '02' Branco Premium, '03' Urbano Bold) é gravado em `SiteConfigClient`, mas `SiteCorretorPublico` não usa o valor | P2 |
| S-3 | Imóvel abre em janela (modal), sem URL própria | `ModalImovelDetalhe` | P2 — imóvel não indexa nem compartilha |
| S-4 | Página inteira é componente de cliente (1.686 linhas, `'use client'`) | `SiteCorretorPublico.tsx` | P2 — peso e Core Web Vitals |
| S-5 | Origem do lead pobre: só `slug`/`organico`; interesse num imóvel vira "busca genérica" sem `imovel_id` | `enviarInteresse` manda cidade/valor do imóvel, não o id | P2 — CRM não sabe qual imóvel gerou o lead |
| S-6 | Limite de envios em memória (`Map` por instância) | `api/public/lead` l.12 | P2 — não segura abuso em serverless |
| S-7 | `view_count`/`contact_count` lidos nos relatórios, nunca incrementados | busca no código | P3 |
| S-8 | Seção "solicitações" do site consulta `solicitacoes` como visitante — também bloqueado por RLS (correto por privacidade, mas a seção fica sempre vazia) | `page.tsx` | P3 |
| S-9 | Não existe site de imobiliária nem de filial; só do corretor | — | escopo novo |
| S-10 | Sem domínio próprio/subdomínio; `middleware.ts` só trata sessão | `middleware.ts`, `vercel.json` (região `cle1`) | escopo novo |

**S-1 precisa de decisão agora** (é regra de segurança): proposta em §9.2.

---

## 2. O que já existe e pode ser reutilizado

| Domínio | Tabelas/estruturas | Uso nos sites |
|---|---|---|
| Organização e equipe | `organizacoes` (tipo, nome, **slug**, documento), `membros` (papéis), `unidades` (filiais) | Dono do site da imobiliária/filial; quem pode editar |
| Corretor | `corretores` (slug, `site_*`, bio, foto, CRECI, redes, avaliações) | Site do corretor; perfil na página de equipe |
| Imóveis | `imoveis` (status, `publico_no_site`, fotos, endereço, características, `lancamento`, `authorization_status`, `org_id`) | Catálogo único — **um cadastro**, vários canais |
| Autorização do proprietário | `imoveis.autorizacao_*`, `authorization_status` | Só publica imóvel autorizado |
| Leads e CRM | `solicitacoes`, `follow_ups`, `interacoes`, `notificacoes`, `pessoas`, `matches` | Lead do site entra aqui (nada paralelo) |
| Consentimento | `pessoas.consentimento_whatsapp`, `aceites` | Opt-in do formulário |
| Eventos | `eventos_outbox` | `site.lead_recebido`, `imovel.publicado`, analytics |
| Avaliações | `avaliacoes`, `nota_media` | Depoimentos |
| Hub de publicação | `hub_canais` | Mesmo conceito de "canal" (portal, site) |
| Storage | bucket `imoveis` (fotos comprimidas desde a H7) | Galeria |
| Intelligence | textos de anúncio com IA (`modules/intelligence`) | Textos de seções e SEO |

---

## 3. Entidades a criar ou ampliar (aditivo)

| Entidade | Campos principais | Por quê |
|---|---|---|
| `sites` | id, **dono_tipo** (`organizacao`/`unidade`/`corretor`), org_id, unidade_id?, corretor_id?, slug, modelo (`contemporaneo`/`premium`/`comercial`), status (`rascunho`/`publicado`/`despublicado`), tema (jsonb validado: cores da paleta permitida, fonte de lista fechada, logo), seo (jsonb: título, descrição, imagem), contato (jsonb), publicado_em, versao_publicada_id | Um registro por site; substitui aos poucos os campos `corretores.site_*` (mantidos e sincronizados até a migração completa) |
| `site_versoes` | site_id, numero, conteudo (jsonb: páginas e seções), criada_por, publicada (bool) | Rascunho × publicado, pré-visualização e desfazer |
| `site_paginas` (dentro do jsonb da versão) | tipo (`inicio`/`sobre`/`equipe`/`servicos`/`contato`/`imoveis`/`privacidade`), seções ordenadas, visível | Páginas fixas com seções escolhidas de uma biblioteca |
| `site_imoveis_publicacao` | site_id, imovel_id, destaque (bool), ordem, autorizado_por, autorizado_em | **Autorização de publicação por canal**: o imóvel do corretor aparece no site da imobiliária, de outro corretor ou da filial só se houver linha aqui (regra §7) |
| `site_dominios` | site_id, dominio (único global, minúsculo), tipo (`subdominio_bid`/`proprio`), status (`pendente_dns`/`verificando`/`ativo`/`erro`/`removido`), token_verificacao, verificado_em, principal (bool) | Domínio → tenant; impede o mesmo domínio em dois clientes |
| `site_metricas_diarias` | site_id, dia, pagina, imovel_id?, visitas, cliques_whatsapp, leads, origem (utm agregada) | Analytics agregado, sem rastreamento individual |
| Ampliar `solicitacoes`/`imoveis` (leads) | `origem_site_id`, `origem_pagina`, `origem_imovel_id`, `utm` (jsonb), `consentimentos` (jsonb) | Origem completa do lead no CRM |
| Ampliar `imoveis` | `slug_publico` (URL amigável), `codigo` legível por organização, `video_url`, `suites`, `endereco_publico` (`exato`/`aproximado`/`so_bairro`) | Página do imóvel e privacidade do endereço |

---

## 4. Relacionamento organizações · filiais · corretores · sites

```mermaid
erDiagram
  organizacoes ||--o{ unidades : "filiais"
  organizacoes ||--o{ membros : ""
  corretores ||--o{ membros : ""
  organizacoes ||--o| sites : "site da imobiliária"
  unidades ||--o| sites : "site da filial"
  corretores ||--o| sites : "site do corretor"
  sites ||--o{ site_versoes : ""
  sites ||--o{ site_dominios : ""
  sites ||--o{ site_imoveis_publicacao : "o que pode exibir"
  imoveis ||--o{ site_imoveis_publicacao : ""
  sites ||--o{ site_metricas_diarias : ""
  sites ||--o{ solicitacoes : "origem do lead"
```

Regras de quem exibe o quê (padrão, sem configuração):
- **Site do corretor**: imóveis **do próprio corretor** (`corretor_id`), ativos, autorizados pelo proprietário e
  `publico_no_site = true`. Imóvel de colega só com linha em `site_imoveis_publicacao` aprovada pelo dono/gestor.
- **Site da imobiliária**: imóveis da organização (`org_id`) que cumprem as mesmas condições; o corretor responsável
  aparece como atendente.
- **Site da filial**: imóveis dos membros da unidade.
- Quem edita: dono e gestor editam o site da organização/filial; corretor edita só o próprio; assistente pode
  editar textos e destaques, sem publicar; financeiro não edita.

---

## 5. Arquitetura do construtor

### 5.1 Princípios
- **Mesma aplicação Next.js**, mesmas rotas e banco. Nada de app por cliente, nada de nova tecnologia.
- **Construtor por seções, não por arrastar pixel**: cada página tem uma lista de seções escolhidas de uma
  biblioteca; o usuário escolhe, ordena (subir/descer), liga/desliga e preenche campos simples.
- **Três modelos** (Contemporâneo, Premium, Comercial) = três conjuntos de estilos para **as mesmas seções**.
  Trocar de modelo nunca perde conteúdo.
- **Escolhas padronizadas** (princípio de produto): paletas prontas por modelo (+ cor principal a partir do logo),
  2–3 fontes por modelo, imagens com recorte automático, textos com sugestão por IA. Sem CSS livre.

### 5.2 Biblioteca de seções (v1)
Banner com busca · Busca de imóveis · Imóveis em destaque · Lançamentos · Sobre · Números (negócios, avaliações) ·
Equipe · Serviços · Depoimentos · Captação de proprietário · Captação de comprador · Contato com mapa ·
Chamada para WhatsApp · Rodapé legal.

### 5.3 Rotas públicas
```
/s/[site]                       início      (BID: domínio compartilhado)
/s/[site]/imoveis               catálogo com filtros na URL (?tipo=&cidade=&bairro=&preco=&quartos=…)
/s/[site]/imovel/[slug-codigo]  página do imóvel
/s/[site]/sobre | /equipe | /equipe/[corretor] | /servicos | /contato | /privacidade
/corretor/[slug]                mantida; passa a renderizar o site do corretor (redireciona/canônica)
```
Com domínio próprio, `middleware.ts` lê o `host`, resolve o site em `site_dominios` (com cache) e **reescreve**
internamente para `/s/[site]/…`; o visitante vê `www.imobiliaria.com.br/imovel/…`.

### 5.4 Renderização e dados
- Páginas públicas em **Server Components** com cache por site (revalidação por tag ao publicar ou alterar
  imóvel — `revalidateTag('site:<id>')`, `revalidateTag('imovel:<id>')`). Interatividade só em ilhas de cliente
  (filtros, galeria, formulário).
- Leitura pública **por funções de banco `security definer` dedicadas** (`publico.site_catalogo(site, filtros)`,
  `publico.site_imovel(site, slug)`) que devolvem **só colunas públicas** — nunca abrir `imoveis` inteira ao `anon`
  (ver §9).
- Painel "Meu site": rascunho grava em `site_versoes`; **Pré-visualizar** abre a versão rascunho com token;
  **Publicar** marca a versão e revalida o cache.

---

## 6. Domínios

| Opção | Como | Viabilidade |
|---|---|---|
| 1. Caminho no domínio BID (`bid.app.br/s/nome`, `/corretor/nome`) | Só rotas | ✅ imediato; depende da virada do domínio `bid.app.br` para este projeto (pendente, decisão já registrada) |
| 2. Subdomínio (`nome.bid.app.br`) | Domínio curinga `*.bid.app.br` no projeto Vercel + `middleware` por host | 🟡 curinga na Vercel exige o domínio usando os nameservers da Vercel — confirmar antes da virada |
| 3. Domínio próprio (`www.imobiliaria.com.br`) | Adicionar o domínio ao projeto pela API da Vercel; cliente cria CNAME/A; verificação (TXT) quando exigido; HTTPS automático da Vercel | 🟡 confirmar o plano Vercel do projeto (uso comercial exige plano pago; limites de domínios por projeto) ❓ |

Fluxo do domínio próprio (fase D): cliente digita o domínio → BID grava `pendente_dns`, mostra os 2 registros DNS a
criar → job verifica (API Vercel) → `ativo` → `www` canônico e redirecionamento do domínio sem `www` → se o DNS
sair, volta para `erro` e o site continua no endereço BID. Domínio é **único global** (índice único); um domínio
removido fica em quarentena antes de poder ser usado por outro cliente. Host desconhecido → página neutra
"site não configurado", sem expor dados.

Nada de domínio real será configurado sem autorização (regra do projeto); a fase D começa por um domínio de teste
do próprio usuário.

---

## 7. Imóveis e CRM

- **Um cadastro, vários canais.** O site lê `imoveis` em tempo real (cache curto + revalidação ao salvar);
  mudou o preço ou saiu de "ativo", some/atualiza em todos os canais.
- **Pode publicar** = status ativo/disponível + autorização do proprietário válida + `publico_no_site` + (para
  imóvel de outro corretor) linha em `site_imoveis_publicacao`. Imóvel "aguardando assinatura" nunca aparece.
- **Endereço**: padrão "só bairro e cidade" no site; número exato só se o corretor escolher "exato".
- **Lead do site** usa a **mesma rota e regras** (`/api/public/lead`), ampliada com `site_id`, página, imóvel e
  UTM. Interesse em um imóvel registra `origem_imovel_id` e cria a interação ligada ao imóvel.
- **Propriedade do lead** (regra existente, PRD 3.1): lead no site do corretor é do corretor; no site da
  imobiliária vai para o **corretor responsável pelo imóvel**; sem imóvel, para o responsável definido pela
  organização (escolha padronizada: "dono" ou "rodízio da equipe" — a ser aprovado; a distribuição orgânica do
  BID não é alterada).
- Consentimento: caixa de opt-in de WhatsApp no formulário (hoje não existe — por isso `whatsapp_optin` sempre
  sai falso, ver H4), gravada em `pessoas.consentimento_whatsapp`.
- Antiabuso: limite por IP e por site **no banco** (tabela de tentativas, como o login do admin da H3), campo
  armadilha (honeypot), tempo mínimo de preenchimento; CAPTCHA só se o abuso aparecer.

---

## 8. SEO, IA e desempenho

- SSR + cache; `generateMetadata` por página com título/descrição editáveis (sugestão automática).
- URL do imóvel: `/imovel/apartamento-3-quartos-centro-jacarezinho-AP0123`.
- **Dados estruturados**: `RealEstateAgent`/`Organization` (site), `Person` (corretor), `Offer` +
  `Residence`/`Apartment`/`House` (imóvel), `BreadcrumbList`. Avaliações só se forem reais.
- **Sitemap por site** (`/sitemap.xml` resolvido pelo host) com páginas e imóveis; `robots.txt` por site.
- **Conteúdo duplicado**: o mesmo imóvel em vários sites → a página **canônica** é a do site do **responsável pelo
  imóvel** (corretor ou imobiliária dona); os demais apontam `rel=canonical` para ela. Decisão a aprovar (D-W3).
- Imagens via `next/image` (AVIF/WebP, tamanhos responsivos, lazy), fotos já comprimidas no envio (H7).
- SEO local: páginas de cidade/bairro geradas a partir dos imóveis reais (só com volume mínimo, para não criar
  páginas vazias).
- AEO (buscadores de IA): textos factuais por imóvel/bairro, FAQ curta com dados reais, dados estruturados
  completos, páginas rápidas e acessíveis.
- Metas: LCP < 2,5 s no 4G, CLS < 0,1, INP < 200 ms; Lighthouse ≥ 90 em celular nos três modelos.

---

## 9. Segurança e RLS

### 9.1 Princípios
- Conteúdo público e dados privados separados: o visitante só chega aos dados por **funções públicas que
  devolvem colunas públicas** (sem CPF do proprietário, sem telefone do proprietário, sem matrícula, sem endereço
  exato quando não autorizado).
- `sites`, `site_versoes`, `site_dominios`, `site_imoveis_publicacao`: RLS por organização/papel (mesmo padrão
  das Fases 3–5). Escrita só pelo dono do site e papéis autorizados; publicação só dono/gestor/corretor dono.
- Pré-visualização por token de curta duração, não pública.
- Domínio: verificação obrigatória; índice único; host desconhecido não vaza nada.

### 9.2 Correção do S-1 (catálogo vazio) — **precisa de aprovação, mexe em regra de acesso**
Opção recomendada: **não** abrir `imoveis` ao `anon` por política (exporia colunas privadas como `prop_cpf_cnpj`,
`prop_whatsapp`, `autorizacao_*`). Em vez disso, criar a função `publico.catalogo_corretor(slug)` (`security
definer`, `search_path` fixo, só colunas da vitrine, só imóveis ativos + autorizados + `publico_no_site`) e a página
passar a usá-la. Política existente não muda; nada fica mais aberto do que a vitrine já pretendia mostrar.
Alternativa (pior): política `anon` + permissões por coluna em `imoveis` (como já existe em `corretores`).

### 9.3 Testes obrigatórios (SQL + E2E)
1. Org A não lê nem altera site, versões, domínios ou publicações da org B.
2. Corretor não publica imóvel de outro corretor sem autorização; não edita site da organização.
3. Assistente não publica; financeiro não edita.
4. Visitante recebe só colunas públicas; imóvel não autorizado/pausado não aparece; endereço respeita a escolha.
5. Domínio de um cliente não pode ser cadastrado por outro; host desconhecido → página neutra.
6. Formulário: limite por IP/site, honeypot, payload inválido recusado; lead vai para o corretor certo.

---

## 10. Roadmap

| Fase | Entrega | Depende de |
|---|---|---|
| **W0 — Correções no site atual** (pode entrar na homologação) | S-1 catálogo pela função pública; S-2 aplicar modelo; S-5 `imovel_id` no lead; S-6 limite no banco; opt-in de WhatsApp | Aprovação do S-1 (regra de acesso) |
| **W1 — Fundação** | Tabelas `sites`/`site_versoes`, migração dos campos `corretores.site_*`, rotas `/s/[site]`, cache e revalidação, origem completa do lead | Aprovação do plano |
| **W2 — Site do corretor v2** | Página do imóvel com URL, catálogo com filtros na URL, 3 modelos, biblioteca de seções, SEO completo, sitemap por site | W1 |
| **W3 — Painel "Meu site"** | Editor por seções, temas padronizados, destaques, pré-visualização, publicar/despublicar, leads do site | W1 |
| **W4 — Site da imobiliária e da filial** | Páginas institucionais, equipe, perfis, publicação de imóveis entre corretores (`site_imoveis_publicacao`), roteamento do lead | W2, W3 |
| **W5 — Analytics** | `site_metricas_diarias` (visitas, cliques no WhatsApp, leads, imóveis mais vistos, UTM) sem cookies de rastreamento; ligação com o BI (catálogo de métricas) | W2 |
| **W6 — Subdomínios** | `*.bid.app.br` | Virada do domínio + nameservers na Vercel |
| **W7 — Domínio próprio** | Cadastro, verificação, HTTPS, canônicas | Plano Vercel confirmado; domínio de teste do usuário |
| **W8 — Homologação** | Roteiro por perfil × resolução (modelo H5), testes de isolamento, Lighthouse | — |

---

## 11. Riscos, dependências e decisões

| # | Decisão para o usuário | Recomendação |
|---|---|---|
| D-W1 | Corrigir **S-1** agora (catálogo vazio em produção) com a função pública `security definer` | **Sim, na homologação em curso (H7/H8)** — é P1 para o lançamento |
| D-W2 | Rota pública dos novos sites: `/s/[site]` + manter `/corretor/[slug]` como atalho | Sim |
| D-W3 | Canônica do imóvel repetido em vários sites = site do responsável pelo imóvel | Sim |
| D-W4 | Lead sem imóvel no site da imobiliária vai para: dono / rodízio da equipe | "Dono" no início (não mexe na distribuição existente) |
| D-W5 | Quais funções dependem do plano (domínio próprio, site da imobiliária, número de modelos) | Definir com a tabela de planos — **nenhuma regra comercial criada sem aprovação** |
| D-W6 | Plano da Vercel e virada de `bid.app.br` (pré-requisito de subdomínio e domínio próprio) | Confirmar plano e limites antes da W6/W7 |
| D-W7 | Endereço do imóvel no site: padrão "só bairro" | Sim |

| Risco | Mitigação |
|---|---|
| Expor dados do proprietário ao abrir o catálogo | Só funções públicas com colunas da vitrine; teste automático de colunas |
| Domínio sequestrado/reaproveitado | Verificação, índice único, quarentena |
| Spam nos formulários | Limite no banco, honeypot, tempo mínimo; monitorar |
| SEO canibalizado entre sites | Canônica no responsável |
| Editor complexo demais | Seções fixas + escolhas padronizadas; testes com 2 corretores reais na W3 |
| Desempenho com muitos sites | Cache por site e revalidação por tag; medir a cada fase |
| Custos (Vercel, domínios) | Nenhuma contratação sem autorização separada |
