-- PRD 9.3 (tabela matches), PRD 7.1 (kanban 5 etapas + termo de parceria).
-- Executado no Supabase em 2026-11-30. Re-executavel.

-- 1. matches no formato do PRD 9.3
alter table public.matches add column if not exists request_corretor_id uuid references public.corretores(id);
alter table public.matches add column if not exists property_corretor_id uuid references public.corretores(id);
alter table public.matches add column if not exists is_partnership boolean not null default false;
alter table public.matches add column if not exists partnership_status text not null default 'pendente';
alter table public.matches add column if not exists kanban_stage text not null default 'match';

alter table public.matches drop constraint if exists matches_partnership_status_check;
alter table public.matches add constraint matches_partnership_status_check
  check (partnership_status in ('pendente', 'aceito', 'concluido', 'disputa'));
alter table public.matches drop constraint if exists matches_kanban_stage_check;
alter table public.matches add constraint matches_kanban_stage_check
  check (kanban_stage in ('match', 'contato', 'visita', 'proposta', 'fechamento'));

-- Corretores dos dois lados preenchidos pelo banco, sempre coerentes
create or replace function public.matches_preenche_corretores() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select corretor_id into new.property_corretor_id from imoveis where id = new.imovel_id;
  select corretor_id into new.request_corretor_id from solicitacoes where id = new.solicitacao_id;
  new.is_partnership := new.property_corretor_id is distinct from new.request_corretor_id;
  return new;
end $$;

drop trigger if exists trg_matches_corretores on public.matches;
create trigger trg_matches_corretores
  before insert or update of imovel_id, solicitacao_id on public.matches
  for each row execute function public.matches_preenche_corretores();

-- 2. Etapas antigas -> 5 etapas do PRD
update public.negociacoes set coluna = case
  when coluna in ('Parceria Ativa') then 'Match'
  when coluna in ('Visita Agendada') then 'Visita'
  when coluna in ('Proposta Enviada', 'Negociacao', 'Negociação', 'Doc & Juridico', 'Doc & Jurídico') then 'Proposta'
  when coluna in ('Concluido', 'Concluído') then 'Fechamento'
  else coluna end
where coluna not in ('Match', 'Contato', 'Visita', 'Proposta', 'Fechamento');

-- 3. Parcerias criadas pelo fluxo antigo com a negociacao de um lado so
insert into public.negociacoes (parceria_id, coluna, corretor_id)
select p.id,
       coalesce((select n2.coluna from public.negociacoes n2 where n2.parceria_id = p.id limit 1), 'Match'),
       c.cid
from public.parcerias p
cross join lateral (values (p.corretor_proponente_id), (p.corretor_receptor_id)) as c(cid)
where c.cid is not null
  and not exists (select 1 from public.negociacoes n where n.parceria_id = p.id and n.corretor_id = c.cid);

-- 4. Backfill de matches (dispara o trigger) e estado da parceria/kanban
update public.matches set imovel_id = imovel_id;
update public.matches m set
  partnership_status = case
    when exists (select 1 from public.parcerias p where p.match_id = m.id and p.status = 'concluida') then 'concluido'
    when m.status = 'aceito' then 'aceito'
    else 'pendente' end,
  kanban_stage = coalesce((
    select lower(translate(n.coluna, 'ç', 'c'))
    from public.parcerias p join public.negociacoes n on n.parceria_id = p.id
    where p.match_id = m.id limit 1), 'match');

-- 5. Termo de parceria congelado (hash em term_hash, que ja existia)
alter table public.parcerias add column if not exists termo_texto text;

-- Conferencia
select json_build_object(
  'matches', (select json_agg(json_build_object('id', id, 'status', status, 'ps', partnership_status, 'stage', kanban_stage,
               'is_partnership', is_partnership, 'tem_corretores', request_corretor_id is not null and property_corretor_id is not null)) from public.matches),
  'negociacoes', (select json_agg(json_build_object('parceria', parceria_id, 'coluna', coluna, 'corretor', corretor_id)) from public.negociacoes)
);
