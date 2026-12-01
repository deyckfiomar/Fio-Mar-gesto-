-- Assistente do Telegram (função assistente-telegram)
-- Tabelas só acessadas pela função (service role): RLS ligado e sem políticas.

create table if not exists public.tg_usuarios (
  chat_id bigint primary key,
  oficina_id text not null references public.oficinas(id),
  nome text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists public.tg_msgs (
  id bigint generated always as identity primary key,
  chat_id bigint not null,
  msg jsonb not null,
  criado_em timestamptz not null default now()
);
create index if not exists tg_msgs_chat on public.tg_msgs(chat_id, id desc);
create table if not exists public.tg_vistos (
  update_id bigint primary key,
  criado_em timestamptz not null default now()
);
create table if not exists public.tg_cfg (k text primary key, v text not null);
alter table public.tg_usuarios enable row level security;
alter table public.tg_msgs enable row level security;
alter table public.tg_vistos enable row level security;
alter table public.tg_cfg enable row level security;

-- codigo: código para /vincular | oficina: oficina ligada ao bot
-- resumo_segredo: protege a chamada do resumo da manhã | modelo (opcional): fixa um modelo do Gemini
insert into public.tg_cfg(k,v) values
  ('codigo', upper(substr(md5(random()::text||clock_timestamp()::text),1,8))),
  ('oficina','of_fiomar'),
  ('resumo_segredo', encode(gen_random_bytes(24),'hex'))
on conflict (k) do nothing;

-- Resumo da manhã: 10:00 UTC = 07:00 em Brasília, de segunda a sábado
select cron.unschedule(jobid) from cron.job where jobname = 'assistente-resumo-manha';
select cron.schedule('assistente-resumo-manha', '0 10 * * 1-6', $$
  select net.http_post(
    url := 'https://jnlzgximqqeknrzsqxcz.supabase.co/functions/v1/assistente-telegram?resumo=1',
    headers := jsonb_build_object('Content-Type','application/json','x-segredo',(select v from public.tg_cfg where k='resumo_segredo')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
