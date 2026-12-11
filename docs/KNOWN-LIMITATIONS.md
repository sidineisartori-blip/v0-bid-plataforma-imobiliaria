# BID — Limitações conhecidas

> Homologação, etapa H9 (11/12/2026). O que o BID **não faz** ou faz com ressalva neste lançamento, com o motivo e o que fazer.
> Fonte: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) §0. Um item sai daqui só com evidência registrada lá.

## 1. Fora do escopo deste lançamento (decisão do usuário)

| Item | Motivo | Quando |
|---|---|---|
| **Fase 6: portais e API pública** (D1) | Dependem de contratos com terceiros e não impedem a operação de uma imobiliária | Depois do lançamento |
| **Ecossistema: seguros, NFS-e, DIMOB e BI** | Planejamento aprovado em 11/12 ([ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md)) | Fase 7, depois do lançamento |
| **Cobrança de quem não paga** (RSK-51) | Hoje quem não paga continua usando tudo; precisa de decisão de produto (bloquear o quê, depois de quantos dias) | Decisão do usuário |
| **Matching único para todo o BID** (N-14) | O dado de homologação cruza com pedidos e imóveis reais da mesma cidade. Aceito formalmente pelo usuário em 11/12 | Separar só se houver ambiente próprio |

## 2. Funcionam com ressalva

| Item | O que acontece | Contorno |
|---|---|---|
| **WhatsApp** (N-06) | O servidor da Evolution não responde; nenhum WhatsApp automático sai | E-mail e avisos no app funcionam. Decidir: religar a Evolution ou ativar a Meta oficial |
| **Fotos no Vercel Blob antigo** (N-02, N-31) | 154 fotos de imóveis antigos e 18 do piloto apontam para o projeto antigo; 28 do piloto, para a Superlógica | Aparecem enquanto as origens estiverem no ar. Copiar para o Supabase com autorização |
| **Confirmação de e-mail** (RSK-05) | Todo cadastro entra confirmado (gatilho de teste) | Remover no lançamento, com autorização |
| **Mensalidade** (RSK-50, N-09) | O checkout de R$ 487,00 nunca foi testado; o webhook aceita aviso sem assinatura | Teste do usuário e cadastro da chave do webhook |
| **Botão de Matches** (RSK-32) | Depois de "Enviar proposta" o card continua com o botão até recarregar | Recarregar a página; a proposta já foi gravada |
| **"Enviei ao cliente"** (RSK-16) | A rota soma 1 a cada clique repetido | A tela esconde o botão depois do envio |
| **Nome no card de Matches** (RSK-43) | Quando o banco esconde o imóvel do parceiro, aparece "Corretor parceiro" | O nome certo aparece no modal e nos termos |
| **Ex-membro** (RSK-54) | Continua lendo imóveis e pedidos no nome dele até a carteira ser passada | Passar a carteira ao desligar (Equipe → Passar carteira) |
| **Termos e privacidade** (N-24) | Texto de janeiro de 2025, sem equipe, portais e IA | Revisão do texto pelo usuário |
| **Sugestão por proximidade** (N-05) | Corretor sem bairros de atuação cai para a cidade inteira | Preencher bairros no perfil |
| **Medição da autorização** (N-19) | O lead foi medido em produção (1,54 s); a autorização usa a mesma correção, mas não foi medida | Medir no primeiro uso real |

## 3. Técnicas (não aparecem para o usuário)

| Item | Situação |
|---|---|
| Monitoramento de erros (RSK-03) | Só os logs da Vercel; sem Sentry |
| Backup automático | Plano gratuito do Supabase não tem; plano Pro não autorizado ([DECISAO-SUPABASE-PRO.md](DECISAO-SUPABASE-PRO.md)) |
| Tipos do banco (RSK-116) | Não regenerados; nenhum código importa o arquivo |
| E-mail nas URLs de consulta (N-27) | Aparece só nos logs internos do Supabase; corrigir mexe no login do admin |
| Pastas do bucket `imoveis` (N-11) | O visitante lista os nomes das pastas (id do corretor); as fotos já são públicas |
| Políticas antigas (RSK-02, RSK-41) | Convivem com as novas; testado sem vazamento (R-40, R-47). Remover exige autorização |
| Contrato gravado direto da tela (RSK-91) | A RLS protege; não há função única |
| `ia_registrar` chamável direto (RSK-118) | Gasta a cota de IA da própria org, não dinheiro |
| Índice antigo e coluna calculada (RSK-85, RSK-95) | Removê-los é destrutivo; bloqueado |
| OFX de cada banco (NAV-47) | Testado com arquivo de exemplo; falta arquivo real de cada banco |
| Proteção de senha vazada (CFG-07) | Recurso do plano Pro do Supabase |
| Lint antigo e `pnpm-lock.yaml` (RSK-12, RSK-120) | 0 erros; só avisos e arquivo sobrando |
