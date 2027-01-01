-- Fio-Mar Gestor 2.81.0: aparelhos conectados
-- Mostra ao dono os aparelhos que entraram na conta dele e avisa quando um novo entra.
-- Só LÊ as tabelas de login do Supabase (auth.sessions e auth.users): não cria gatilho nelas, não muda login, senha nem desconecta ninguém.
-- Tirar os outros aparelhos é feito pelo próprio login do Supabase (signOut 'others'), pedido pelo app.
-- Endereço de internet (IP) não é guardado nem mostrado.

create table public.apar_sessoes(
  sessao uuid primary key,
  usuario uuid not null,
  entrou timestamptz not null,
  agente text,
  nome text,                              -- modelo, dito pelo próprio aparelho
  abriu timestamptz,                      -- última vez que abriu o Gestor
  uso timestamptz,                        -- último sinal de uso visto
  rapido boolean not null default false,  -- entrou e saiu antes de dar tempo de ver a sessão
  confirmado timestamptz,                 -- "fui eu"
  saiu timestamptz,
  avisado timestamptz,
  tentativas int not null default 0);
create index apar_sessoes_usuario on public.apar_sessoes(usuario, entrou desc);
alter table public.apar_sessoes enable row level security;
revoke all on public.apar_sessoes from public, anon, authenticated;

-- donos de oficina ativa
create function public.apar_donos() returns table(usuario uuid, email text, oficina text) language sql stable security definer set search_path to '' as $$
  select u.id, lower(u.email::text), m.oficina_id from auth.users u
  join public.oficina_membros m on lower(m.email) = lower(u.email::text) and m.papel = 'dono'
  join public.oficinas o on o.id = m.oficina_id and o.status = 'ativa' $$;

-- logins que quem pede pode ver: o próprio e os outros donos da mesma oficina. Quem não é dono não vê nada.
create function public.apar_meus() returns table(usuario uuid, email text, meu boolean) language sql stable security definer set search_path to '' as $$
  select distinct d.usuario, d.email, d.usuario = auth.uid() from public.apar_donos() d
  where d.oficina in (select e.oficina from public.apar_donos() e where e.usuario = auth.uid()) $$;

create function public.apar_tipo(a text) returns text language sql immutable set search_path to '' as $$
  select case
      when a ~* 'iPad' then 'iPad' when a ~* 'iPhone|iPod' then 'iPhone'
      when a ~* 'Android' and a ~* 'Mobile' then 'Celular Android' when a ~* 'Android' then 'Tablet Android'
      when a ~* 'CrOS' then 'Chromebook' when a ~* 'Windows' then 'Computador Windows' when a ~* 'Macintosh' then 'Mac'
      when a ~* 'Linux|X11' then 'Computador Linux' else 'Aparelho não identificado' end
    || coalesce(', ' || case
      when a ~* 'Edg' then 'Edge' when a ~* 'SamsungBrowser' then 'navegador da Samsung' when a ~* 'OPR/|Opera' then 'Opera'
      when a ~* 'Firefox|FxiOS' then 'Firefox' when a ~* 'Chrome|CriOS' then 'Chrome' when a ~* 'Safari' then 'Safari' end, '') $$;

-- anota as entradas novas, o último uso e quem saiu. Devolve quantas entradas esperam aviso.
create function public.apar_confere() returns int language plpgsql security definer set search_path to '' as $$
declare n int;
begin
  insert into public.apar_sessoes(sessao, usuario, entrou, agente, uso)
    select s.id, s.user_id, s.created_at, left(s.user_agent, 300), greatest(s.created_at, s.refreshed_at at time zone 'utc')
    from auth.sessions s where s.user_id in (select d.usuario from public.apar_donos() d)
    on conflict (sessao) do nothing;
  -- entrou e saiu em menos de um minuto: a sessão já sumiu, mas a hora da entrada ficou no login
  insert into public.apar_sessoes(sessao, usuario, entrou, rapido, saiu)
    select gen_random_uuid(), u.id, u.last_sign_in_at, true, now() from auth.users u
    where u.id in (select d.usuario from public.apar_donos() d)
      and u.last_sign_in_at between now() - interval '1 day' and now() - interval '1 minute'
      and not exists (select 1 from public.apar_sessoes a where a.usuario = u.id and a.entrou between u.last_sign_in_at - interval '10 seconds' and u.last_sign_in_at + interval '10 seconds');
  update public.apar_sessoes a set uso = greatest(a.uso, s.refreshed_at at time zone 'utc'), agente = left(s.user_agent, 300)
    from auth.sessions s where s.id = a.sessao and (s.refreshed_at at time zone 'utc' > a.uso or left(s.user_agent, 300) is distinct from a.agente);
  update public.apar_sessoes a set saiu = now() where a.saiu is null and not exists (select 1 from auth.sessions s where s.id = a.sessao);
  delete from public.apar_sessoes where saiu < now() - interval '180 days';
  select count(*) into n from public.apar_sessoes where avisado is null and tentativas < 5 and entrou > now() - interval '1 day';
  return n;
end $$;

-- o app diz "estou aberto neste aparelho" e recebe as entradas de outros aparelhos que ninguém confirmou
create function public.apar_oi(p_nome text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid; uid uuid := auth.uid(); s auth.sessions; nm text := nullif(trim(left(regexp_replace(coalesce(p_nome, ''), '[^[:alnum:] ._()+/-]', '', 'g'), 40)), '');
begin
  if uid is null or sid is null or not exists (select 1 from public.apar_meus()) then return jsonb_build_object('dono', false); end if;
  select * into s from auth.sessions x where x.id = sid and x.user_id = uid;
  if s.id is null then return jsonb_build_object('dono', true, 'fora', true); end if;
  insert into public.apar_sessoes(sessao, usuario, entrou, agente, nome, abriu, uso)
    values (sid, uid, s.created_at, left(s.user_agent, 300), nm, now(), now())
    on conflict (sessao) do update set nome = coalesce(nm, public.apar_sessoes.nome), abriu = now(), uso = now();
  return jsonb_build_object('dono', true, 'pend', (select coalesce(jsonb_agg(jsonb_build_object('id', a.sessao, 'tipo', public.apar_tipo(a.agente), 'nome', a.nome, 'entrou', a.entrou, 'saiu', a.saiu, 'rapido', a.rapido,
      'login', m.email, 'meu', m.meu) order by a.entrou desc), '[]'::jsonb)
    from public.apar_sessoes a join public.apar_meus() m on m.usuario = a.usuario
    where a.confirmado is null and a.sessao <> sid and a.entrou > now() - interval '30 days'));
end $$;

create function public.apar_lista() returns jsonb language plpgsql security definer set search_path to '' as $$
declare sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if not exists (select 1 from public.apar_meus()) then raise exception 'Só o dono vê os aparelhos' using errcode = '42501'; end if;
  return (with l as (
      select coalesce(a.sessao, s.id) id, coalesce(a.usuario, s.user_id) usuario, coalesce(a.entrou, s.created_at) entrou, coalesce(s.user_agent, a.agente) agente, a.nome, a.confirmado,
        coalesce(a.rapido, false) rapido, greatest(a.uso, a.abriu, s.created_at, s.refreshed_at at time zone 'utc') uso, s.id is not null ativo, a.saiu
      from public.apar_sessoes a full join (select * from auth.sessions x where x.user_id in (select usuario from public.apar_meus())) s on s.id = a.sessao
      where coalesce(a.usuario, s.user_id) in (select usuario from public.apar_meus())),
    j as (select l.*, jsonb_build_object('id', id, 'tipo', public.apar_tipo(agente), 'nome', nome, 'entrou', entrou, 'uso', uso, 'conf', confirmado is not null, 'este', id = sid, 'saiu', saiu, 'rapido', rapido) o from l)
    select jsonb_build_object(
      'logins', (select jsonb_agg(jsonb_build_object('email', m.email, 'meu', m.meu,
          'ativos', (select coalesce(jsonb_agg(j.o order by j.id = sid desc, j.uso desc), '[]'::jsonb) from j where j.usuario = m.usuario and j.ativo),
          'sairam', (select coalesce(jsonb_agg(k.o order by k.entrou desc), '[]'::jsonb) from (select * from j where j.usuario = m.usuario and not j.ativo order by j.entrou desc limit 20) k))
        order by m.meu desc, m.email) from public.apar_meus() m)));
end $$;

-- "fui eu": não vale para o próprio aparelho, que não pode aprovar a si mesmo
create function public.apar_confirma(p_ids uuid[]) returns int language plpgsql security definer set search_path to '' as $$
declare n int;
begin
  update public.apar_sessoes set confirmado = now() where sessao = any(p_ids[1:100]) and confirmado is null
    and sessao is distinct from nullif(auth.jwt() ->> 'session_id', '')::uuid
    and usuario in (select m.usuario from public.apar_meus() m)
    and exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = auth.uid());
  get diagnostics n = row_count; return n;
end $$;

-- fila dos avisos, só para a função aparelhos-aviso
create function public.apar_avisos_pega() returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb;
begin
  with p as (update public.apar_sessoes set tentativas = tentativas + 1 where sessao in (select sessao from public.apar_sessoes where avisado is null and tentativas < 5 and entrou > now() - interval '1 day' order by entrou limit 20 for update skip locked) returning *)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.sessao,
      'titulo', case when p.rapido then 'Alguém entrou e já saiu da sua conta' else 'Aparelho novo na sua conta do Gestor' end,
      'texto', case when p.rapido then '' else public.apar_tipo(p.agente) || coalesce(' (' || p.nome || ')', '') || '. ' end
        || 'Entrou em ' || to_char(p.entrou at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || ' com o login ' || split_part(d.email, '@', 1) || '. Foi você? Se não foi, abra Aparelhos conectados no Gestor.',
      'subs', (select coalesce(jsonb_agg(distinct jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb) from public.push_subs s join public.apar_donos() x on x.oficina = s.oficina_id and x.email = lower(s.email) where s.oficina_id = any(d.ofs)),
      'chats', (select coalesce(jsonb_agg(distinct t.chat_id::text), '[]'::jsonb) from public.tg_usuarios t where t.ativo and t.oficina_id = any(d.ofs)))), '[]'::jsonb) into r
  from p join (select usuario, email, array_agg(oficina) ofs from public.apar_donos() group by 1, 2) d on d.usuario = p.usuario;
  return r;
end $$;
create function public.apar_avisos_ok(p_ids uuid[]) returns void language sql security definer set search_path to '' as $$
  update public.apar_sessoes set avisado = now() where sessao = any(p_ids) $$;

revoke execute on function public.apar_donos(), public.apar_meus(), public.apar_tipo(text), public.apar_confere(), public.apar_oi(text), public.apar_lista(), public.apar_confirma(uuid[]), public.apar_avisos_pega(), public.apar_avisos_ok(uuid[]) from public, anon, authenticated;
grant execute on function public.apar_oi(text), public.apar_lista(), public.apar_confirma(uuid[]) to authenticated;
grant execute on function public.apar_avisos_pega(), public.apar_avisos_ok(uuid[]) to service_role;

-- quem já estava conectado antes desta versão não vira aviso
select public.apar_confere();
update public.apar_sessoes set confirmado = now(), avisado = now();

select cron.schedule('aparelhos-confere', '* * * * *', $c$select net.http_post(url:='https://jnlzgximqqeknrzsqxcz.supabase.co/functions/v1/aparelhos-aviso', headers:=jsonb_build_object('Content-Type','application/json','x-segredo',(select v from public.push_cfg where k='segredo')), body:='{}'::jsonb, timeout_milliseconds:=20000) where public.apar_confere() > 0$c$);
