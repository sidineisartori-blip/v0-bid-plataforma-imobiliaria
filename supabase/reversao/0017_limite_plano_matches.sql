-- Reversao da 0017 (limite do plano nos matches). Nao apaga dados de matches.
drop trigger if exists trg_matches_limite_plano on public.matches;
drop function if exists privado.tg_limite_plano_aceite();
drop function if exists public.lead_bloqueado_plano(public.matches);
drop function if exists public.tentativas_esgotadas_plano(public.matches);
drop function if exists privado.tentativas_esgotadas_plano(uuid);
drop function if exists privado.tentativas_parceria_lead(uuid, uuid);
drop function if exists privado.lead_bloqueado_plano(uuid);
drop function if exists privado.limite_plano(uuid, text);
drop function if exists privado.inicio_limite_plano();
alter table public.planos drop column if exists limite_parcerias_por_lead;
alter table public.planos drop column if exists limite_leads_por_imovel;
