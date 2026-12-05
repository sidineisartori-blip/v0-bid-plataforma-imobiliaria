-- Reversao da 0036 (uso de IA). Tira as funcoes; apaga ia_uso so se estiver vazia (e registro de
-- custo: exportar antes, se houver linhas); tira a coluna de limite das organizacoes.
drop function if exists public.ia_registrar(text, text, integer, integer, numeric, text);
drop function if exists public.ia_uso_mes();
do $$
begin
  if exists (select 1 from public.ia_uso) then
    raise exception 'ia_uso tem registros: exporte antes de reverter (a tabela fica).';
  end if;
  drop table public.ia_uso;
end $$;
alter table public.organizacoes drop column if exists ia_limite_mes;
