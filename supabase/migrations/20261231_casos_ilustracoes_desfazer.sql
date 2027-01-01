-- Desfaz 20261231_casos_ilustracoes.sql: casos_muda volta a ignorar o desenho do teste.
do $m$
declare f text := pg_get_functiondef('public.casos_muda(uuid,text,jsonb)'::regprocedure);
  a text := $a$'sedif',public.casos_txt(t,'sedif',800));$a$;
  b text := $b$'sedif',public.casos_txt(t,'sedif',800),'fig',substring(public.casos_txt(t,'fig',60) from '^[a-z0-9]{2,20}(?:,[a-z0-9]{2,20})?$'));$b$;
begin
  if (length(f) - length(replace(f, b, ''))) / length(b) <> 1 then raise exception 'casos_muda está diferente do esperado: nada foi mudado.'; end if;
  execute replace(f, b, a);
end $m$;
