-- desfaz 20270104_aparelhos_conectados.sql (não mexe em login nenhum)
select cron.unschedule('aparelhos-confere');
drop function public.apar_avisos_ok(uuid[]), public.apar_avisos_pega(), public.apar_confirma(uuid[]), public.apar_lista(), public.apar_oi(text), public.apar_confere(), public.apar_tipo(text), public.apar_meus(), public.apar_donos();
drop table public.apar_sessoes;
