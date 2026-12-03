-- 0022 — Fase 2, Etapa 8: contraproposta de parceria (FASE-2-PLANO 1.8, D2)
--
-- Os termos (divisao da comissao, responsavel pelo atendimento, prazo e
-- observacoes) sao propostos por quem aceita o match primeiro e vivem no
-- proprio match ate o aceite mutuo (a parceria so nasce depois dele). Por isso
-- a negociacao fica em matches e e copiada para parcerias quando a parceria e
-- criada (ajuste ao plano, que previa so colunas em parcerias).
--
--   rodada 0: proposta inicial (quem aceitou primeiro);
--   rodada 1: contraproposta do outro lado;
--   rodada 2: contraproposta de volta. Depois dela, so aceitar ou recusar.
--
-- A divisao continua sendo um valor que os corretores combinam: nenhum calculo
-- de comissao muda. As regras de quem pode o que ficam na API (matches nao tem
-- politica de UPDATE para o usuario: so a plataforma altera); o banco guarda o
-- limite de rodadas e impede voltar a rodada.
-- So aditiva. Reversao: supabase/reversao/0022_contraproposta_parceria.sql

alter table public.matches
  add column if not exists termos_rodada smallint not null default 0
    check (termos_rodada between 0 and 2),
  add column if not exists termos_por uuid references public.corretores(id) on delete set null,
  add column if not exists termos_historico jsonb not null default '[]'::jsonb
    check (jsonb_typeof(termos_historico) = 'array');

alter table public.parcerias
  add column if not exists rodada smallint not null default 0 check (rodada between 0 and 2),
  add column if not exists termos_historico jsonb not null default '[]'::jsonb
    check (jsonb_typeof(termos_historico) = 'array');

create function privado.tg_match_termos_rodada() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.termos_rodada < old.termos_rodada or new.termos_rodada > old.termos_rodada + 1 then
    raise exception 'Rodada de termos invalida (% -> %).', old.termos_rodada, new.termos_rodada using errcode = '23514';
  end if;
  if new.termos_rodada <> old.termos_rodada and old.status <> 'pendente' then
    raise exception 'Contraproposta so em match pendente.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function privado.tg_match_termos_rodada() from public, anon, authenticated;

create trigger trg_matches_termos_rodada before update of termos_rodada on public.matches
  for each row execute function privado.tg_match_termos_rodada();
