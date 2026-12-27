-- Desfaz a 20261226_casos_distancia.sql. ATENÇÃO: apaga todos os casos recebidos.
-- Antes, apague os arquivos dos buckets casos-fotos e casos-videos pelo painel (Storage > Empty bucket) e depois os dois buckets.
-- Para só tirar do ar, sem apagar nada: update public.dist_cfg set ativo = false;
do $$ begin
  if to_regprocedure('cron.unschedule(text)') is not null then perform cron.unschedule(jobname) from cron.job where jobname in ('casos-copia','casos-aviso'); end if;
end $$;
drop policy if exists casos_enviar on storage.objects;
drop policy if exists casos_ver on storage.objects;
drop policy if exists casos_apagar on storage.objects;
do $$ declare f record; begin
  for f in select oid::regprocedure::text s from pg_proc where pronamespace = 'public'::regnamespace and proname like 'casos\_%' loop execute 'drop function ' || f.s || ' cascade'; end loop;
end $$;
drop table if exists public.dist_avisos, public.dist_caixa, public.dist_arquivos, public.dist_casos, public.dist_cfg cascade;
