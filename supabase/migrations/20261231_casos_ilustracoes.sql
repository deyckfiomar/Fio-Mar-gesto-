-- Fio-Mar Gestor 2.79.0: ilustração nos testes dos casos a distância.
-- casos_muda passa a guardar, em cada teste mandado, o nome do desenho escolhido (ex.: "velas,cabo"; sem desenho fica nulo).
-- Muda só esse trecho da função: lê a definição que está no banco, confere que o trecho existe uma vez e troca.
-- Nenhuma tabela, permissão ou dado muda. Para desfazer: 20261231_casos_ilustracoes_desfazer.sql
do $m$
declare f text := pg_get_functiondef('public.casos_muda(uuid,text,jsonb)'::regprocedure);
  a text := $a$'sedif',public.casos_txt(t,'sedif',800));$a$;
  b text := $b$'sedif',public.casos_txt(t,'sedif',800),'fig',substring(public.casos_txt(t,'fig',60) from '^[a-z0-9]{2,20}(?:,[a-z0-9]{2,20})?$'));$b$;
begin
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 1 then raise exception 'casos_muda está diferente do esperado: nada foi mudado.'; end if;
  execute replace(f, a, b);
end $m$;
