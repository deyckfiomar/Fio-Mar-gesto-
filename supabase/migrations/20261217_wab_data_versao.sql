-- Fio-Mar Gestor 2.72.0: não deixar o app salvar por cima de uma alteração feita direto no banco.
--
-- Como o app já se protege: cada linha de wab_data tem updated_at (a "versão"). O app só grava
-- com "update ... where updated_at = <versão que ele carregou>" (ou pelo fm_patch, que faz a mesma
-- conferência). Se alguém salvou no meio do caminho, a gravação não acha a linha e o app junta as
-- duas versões (junta/mergeDb) antes de tentar de novo.
--
-- O buraco: uma alteração feita direto no banco (SQL, painel do Supabase, Muse, script) que muda
-- "data" mas não mexe em updated_at deixa a versão igual. Aí um app aberto passa na conferência e
-- grava por cima, desfazendo a alteração.
--
-- A correção: sempre que "data" mudar e quem gravou não trocar updated_at, o banco troca sozinho.
-- O app sempre manda um updated_at novo, então para ele nada muda (versões antigas do app
-- continuam funcionando igual).

create or replace function public.fm_versao()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if NEW.data is distinct from OLD.data and NEW.updated_at is not distinct from OLD.updated_at then
    NEW.updated_at := clock_timestamp();
  end if;
  return NEW;
end $$;

drop trigger if exists fm_versao on public.wab_data;
create trigger fm_versao
  before update on public.wab_data
  for each row execute function public.fm_versao();

-- Atualização ao vivo: o app recebe um aviso quando a linha muda e recarrega na hora,
-- em vez de esperar a checagem de 1 minuto. As regras de acesso (RLS) valem também aqui:
-- cada pessoa só recebe aviso das linhas que já pode ler.
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'wab_data') then
    alter publication supabase_realtime add table public.wab_data;
  end if;
end $$;

-- Para desfazer (volta exatamente ao que era antes):
--   drop trigger if exists fm_versao on public.wab_data;
--   drop function if exists public.fm_versao();
--   alter publication supabase_realtime drop table public.wab_data;
