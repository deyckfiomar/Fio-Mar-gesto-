-- Fio-Mar Gestor 2.77.0: casos a distância (diagnóstico vendido a outros mecânicos).
--
-- Quem envia o caso NÃO tem login. A página pública (caso.html) só fala com as funções
-- casos_pagina, casos_envia, casos_arq_ok, casos_ve, casos_pdf, casos_responde e casos_desiste.
-- Nenhuma tabela pode ser lida ou gravada direto por quem não tem login: cada caso só abre
-- com o código secreto dele (token de 244 bits, no link do mecânico).
-- O dono lê e muda os casos pelas funções casos_lista, casos_muda e casos_cfg_salva.
-- Nada aqui mexe em wab_data nem nas outras tabelas. Para desfazer: 20261226_casos_distancia_desfazer.sql

create table public.dist_cfg (
  oficina_id text primary key references public.oficinas(id) on delete cascade,
  codigo     text not null unique check (codigo ~ '^[a-z0-9-]{3,40}$'),
  ativo      boolean not null default false,
  preco      numeric(10,2) not null default 80 check (preco > 0 and preco < 100000),
  prazo      text not null default 'até 1 dia útil' check (length(prazo) <= 60),
  devolucao  text not null default 'Devolvo 100% se eu não te der um caminho claro de teste, ou se você desistir em até 7 dias depois de pagar.' check (length(devolucao) <= 400),
  publico    jsonb not null default '{}'::jsonb,        -- nome, doc, end, email, whats: aparecem na página
  max_dia    integer not null default 15 check (max_dia between 1 and 200),
  dias_midia integer not null default 30 check (dias_midia between 1 and 365),
  max_mb     integer not null default 600 check (max_mb between 10 and 100000),
  ia_mes     integer not null default 60 check (ia_mes between 0 and 5000),
  sal        text not null default replace(gen_random_uuid()::text, '-', '')
);

create table public.dist_casos (
  id           uuid primary key default gen_random_uuid(),
  oficina_id   text not null references public.oficinas(id) on delete cascade,
  num          integer not null,
  token        text not null unique,
  status       text not null default 'novo' check (status in ('novo','falta','aceito','pago','roteiro','resultado','fechado','recusado','desistiu')),
  nome         text not null, oficina_mec text not null default '', tel text not null, cidade text not null default '',
  veic         jsonb not null, relato jsonb not null,
  preco        numeric(10,2) not null, pix text not null default '', pix_nome text not null default '',
  termos       jsonb not null,                          -- o que estava escrito na página quando ele aceitou
  conversa     jsonb not null default '[]'::jsonb,      -- pedidos de informação e respostas
  motivo       text not null default '',
  rascunho     jsonb,                                   -- testes ainda não conferidos: nunca vai para o mecânico
  roteiro      jsonb, rodada integer not null default 0,
  resultados   jsonb not null default '[]'::jsonb,
  relatorio    jsonb, pdf text check (length(pdf) < 3000000),
  nota         text not null default '',
  ip           text not null default '',
  pago_em timestamptz, fechado_em timestamptz, desistiu_em timestamptz, devolvido_em timestamptz, fim_em timestamptz,
  criado_em    timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique (oficina_id, num), unique (id, oficina_id)
);
create index dist_casos_ip on public.dist_casos (ip, criado_em);
create index dist_casos_of on public.dist_casos (oficina_id, criado_em);

create table public.dist_arquivos (
  id         uuid primary key default gen_random_uuid(),
  oficina_id text not null, caso_id uuid not null,
  tipo       text not null check (tipo in ('foto','video')),
  bucket     text not null check (bucket in ('casos-fotos','casos-videos')),
  path       text not null, nome text not null default '', rodada integer not null default 0,
  bytes      bigint not null default 0, pronto boolean not null default false, apagado boolean not null default false,
  criado_em  timestamptz not null default now(),
  unique (bucket, path),
  foreign key (caso_id, oficina_id) references public.dist_casos (id, oficina_id) on delete cascade
);
create index dist_arquivos_caso on public.dist_arquivos (caso_id);

create table public.dist_ia (
  id bigint generated always as identity primary key,
  oficina_id text not null references public.oficinas(id) on delete cascade,
  caso_id uuid references public.dist_casos(id) on delete set null,
  modelo text not null default '', tokens_in integer not null default 0, tokens_out integer not null default 0,
  criado_em timestamptz not null default now()
);

alter table public.dist_cfg      enable row level security;
alter table public.dist_casos    enable row level security;
alter table public.dist_arquivos enable row level security;
alter table public.dist_ia       enable row level security;
revoke all on public.dist_cfg, public.dist_casos, public.dist_arquivos, public.dist_ia from anon, authenticated;
grant select on public.dist_cfg, public.dist_casos, public.dist_arquivos, public.dist_ia to authenticated;
create policy dist_cfg_ler      on public.dist_cfg      for select to authenticated using (public.fm_dono(oficina_id));
create policy dist_casos_ler    on public.dist_casos    for select to authenticated using (public.fm_dono(oficina_id));
create policy dist_arquivos_ler on public.dist_arquivos for select to authenticated using (public.fm_dono(oficina_id));
create policy dist_ia_ler       on public.dist_ia       for select to authenticated using (public.fm_dono(oficina_id));

/* ---------- apoio (uso interno) ---------- */
create function public.casos_txt(j jsonb, k text, m integer) returns text language sql immutable set search_path to ''
as $$ select left(btrim(regexp_replace(coalesce(case when jsonb_typeof(j -> k) in ('string','number') then j ->> k end, ''), '[\x01-\x08\x0b\x0c\x0e-\x1f]', '', 'g')), m) $$;

create function public.casos_ip() returns text language plpgsql stable set search_path to ''
as $$ declare h jsonb; begin
  h := nullif(current_setting('request.headers', true), '')::jsonb;
  return coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), 'sem-ip');
exception when others then return 'sem-ip'; end $$;

/* reserva o lugar de cada arquivo; devolve onde a página deve enviar */
create function public.casos_reserva(c public.dist_casos, p_arqs jsonb, p_rodada integer) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare a jsonb; r jsonb := '[]'; nf integer := 0; nv integer := 0; mime text; ext text; tb text; cam text; nid uuid; usado bigint; lim bigint; b bigint;
begin
  if jsonb_typeof(p_arqs) is distinct from 'array' then return r; end if;
  select coalesce(sum(bytes),0) into usado from public.dist_arquivos where oficina_id = c.oficina_id and not apagado and (pronto or criado_em > now() - interval '2 hours');
  select max_mb::bigint * 1048576 into lim from public.dist_cfg where oficina_id = c.oficina_id;
  for a in select x from jsonb_array_elements(p_arqs) with ordinality t(x, o) where o <= 12 loop
    mime := split_part(lower(coalesce(a ->> 'mime','')), ';', 1); b := case when (a ->> 'bytes') ~ '^\d{1,10}$' then (a ->> 'bytes')::bigint else 0 end;
    ext := case mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' when 'video/quicktime' then 'mov' end;
    nid := null;
    if ext is not null and b > 0 and usado + b <= lim then
      if mime like 'image/%' and nf < 8 and b <= 5242880 then nf := nf + 1; tb := 'casos-fotos';
      elsif mime like 'video/%' and nv < 2 and b <= 47185920 then nv := nv + 1; tb := 'casos-videos';
      else tb := null; end if;
      if tb is not null then
        usado := usado + b; nid := gen_random_uuid(); cam := c.oficina_id || '/' || c.id || '/' || nid || '.' || ext;
        insert into public.dist_arquivos (id, oficina_id, caso_id, tipo, bucket, path, nome, rodada, bytes)
        values (nid, c.oficina_id, c.id, case tb when 'casos-fotos' then 'foto' else 'video' end, tb, cam, public.casos_txt(a, 'nome', 80), p_rodada, b);
      end if;
    end if;
    r := r || case when nid is null then 'null'::jsonb else jsonb_build_object('id', nid, 'bucket', tb, 'path', cam) end;
  end loop;
  return r;
end $$;

/* ---------- página do mecânico (sem login) ---------- */
create function public.casos_pagina(p_cod text) returns jsonb language sql stable security definer set search_path to ''
as $$ select jsonb_build_object('preco', c.preco, 'prazo', c.prazo, 'devolucao', c.devolucao, 'dias_midia', c.dias_midia, 'publico', c.publico)
      from public.dist_cfg c join public.oficinas o on o.id = c.oficina_id where c.codigo = p_cod and c.ativo and o.status = 'ativa' $$;

create function public.casos_envia(p_cod text, p_dados jsonb, p_arqs jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare g public.dist_cfg; c public.dist_casos; h text; v jsonb; r jsonb; t text;
begin
  select x.* into g from public.dist_cfg x join public.oficinas o on o.id = x.oficina_id where x.codigo = p_cod and x.ativo and o.status = 'ativa';
  if not found then return jsonb_build_object('erro','fechado','msg','No momento não estou recebendo casos novos.'); end if;
  if jsonb_typeof(p_dados) is distinct from 'object' or length(p_dados::text) > 30000 or length(coalesce(p_arqs,'[]')::text) > 8000 then return jsonb_build_object('erro','dados','msg','Dados inválidos.'); end if;
  if coalesce(p_dados ->> 'site','') <> '' then return jsonb_build_object('erro','dados','msg','Dados inválidos.'); end if; -- campo escondido: só robô preenche
  if jsonb_typeof(p_dados -> 'risco') = 'array' and jsonb_array_length(p_dados -> 'risco') > 0 then
    return jsonb_build_object('erro','risco','msg','Este caso não dá para atender de longe. Pare o carro e examine no local.'); end if;
  if p_dados -> 'sem_risco' is distinct from 'true'::jsonb or p_dados -> 'aceito' is distinct from 'true'::jsonb then return jsonb_build_object('erro','aceite','msg','Confirme os itens de segurança e as condições.'); end if;
  t := regexp_replace(public.casos_txt(p_dados,'tel',30), '\D', '', 'g');
  v := jsonb_build_object('marca',public.casos_txt(p_dados,'marca',40),'modelo',public.casos_txt(p_dados,'modelo',60),'ano',public.casos_txt(p_dados,'ano',9),'motor',public.casos_txt(p_dados,'motor',60),
        'comb',public.casos_txt(p_dados,'comb',30),'km',public.casos_txt(p_dados,'km',12));
  r := jsonb_build_object('faz',public.casos_txt(p_dados,'faz',2000),'quando',public.casos_txt(p_dados,'quando',800),'desde',public.casos_txt(p_dados,'desde',200),'codigos',public.casos_txt(p_dados,'codigos',800),
        'trocas',public.casos_txt(p_dados,'trocas',1500),'testes',public.casos_txt(p_dados,'testes',2000),'medidas',public.casos_txt(p_dados,'medidas',1500),'equip',public.casos_txt(p_dados,'equip',300));
  if length(public.casos_txt(p_dados,'nome',80)) < 2 or length(t) not between 10 and 13 or v ->> 'modelo' = '' or v ->> 'ano' = '' or v ->> 'motor' = '' or length(r ->> 'faz') < 10 then
    return jsonb_build_object('erro','dados','msg','Falta preencher: seu nome, WhatsApp com DDD, modelo, ano, motor ou o que o carro faz.'); end if;

  perform pg_advisory_xact_lock(hashtext('dist:' || g.oficina_id));
  h := encode(sha256(convert_to(g.sal || public.casos_ip(), 'utf8')), 'hex');
  if (select count(*) from public.dist_casos where ip = h and criado_em > now() - interval '1 hour') >= 3
     or (select count(*) from public.dist_casos where oficina_id = g.oficina_id and tel = t and criado_em > now() - interval '1 day') >= 5
     or (select count(*) from public.dist_casos where oficina_id = g.oficina_id and criado_em > now() - interval '1 day') >= g.max_dia then
    return jsonb_build_object('erro','limite','msg','Recebi muitos casos agora. Tente de novo mais tarde ou me chame no WhatsApp.'); end if;

  insert into public.dist_casos (oficina_id, num, token, nome, oficina_mec, tel, cidade, veic, relato, preco, termos, ip)
  values (g.oficina_id, (select coalesce(max(num),0)+1 from public.dist_casos where oficina_id = g.oficina_id),
    replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), public.casos_txt(p_dados,'nome',80), public.casos_txt(p_dados,'oficina',80), t, public.casos_txt(p_dados,'cidade',80), v, r, g.preco,
    jsonb_build_object('preco',g.preco,'prazo',g.prazo,'devolucao',g.devolucao,'dias_midia',g.dias_midia,'em',now()), h)
  returning * into c;
  return jsonb_build_object('token', c.token, 'num', c.num, 'arqs', public.casos_reserva(c, p_arqs, 0));
end $$;

/* a regra do Storage chama isto: só deixa subir no lugar reservado, uma vez, por até 2 horas */
create function public.casos_pode_subir(p_bucket text, p_path text) returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from public.dist_arquivos where bucket = p_bucket and path = p_path and not pronto and not apagado and criado_em > now() - interval '2 hours') $$;

create function public.casos_arq_ok(p_token text) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer; begin
  update public.dist_arquivos a set pronto = true, bytes = coalesce(nullif(o.metadata ->> 'size','')::bigint, a.bytes)
  from storage.objects o, public.dist_casos c
  where c.token = p_token and a.caso_id = c.id and not a.pronto and not a.apagado and o.bucket_id = a.bucket and o.name = a.path;
  get diagnostics n = row_count;
  if n > 0 then update public.dist_casos set atualizado_em = now() where token = p_token; end if;
  return n; end $$;

create function public.casos_ve(p_token text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('num',c.num,'status',c.status,'nome',c.nome,'veic',c.veic,'relato',c.relato,'preco',c.preco,'termos',c.termos,'conversa',c.conversa,'motivo',c.motivo,'rodada',c.rodada,
    'pix',case when c.status = 'aceito' then c.pix else '' end,'pix_nome',case when c.status = 'aceito' then c.pix_nome else '' end,
    'roteiro',c.roteiro,'resultados',c.resultados,'relatorio',case when c.status = 'fechado' then c.relatorio end,'tem_pdf',c.status = 'fechado' and c.pdf is not null,
    'criado_em',c.criado_em,'pago_em',c.pago_em,'fechado_em',c.fechado_em,'desistiu_em',c.desistiu_em,'devolvido_em',c.devolvido_em,
    'pode_desistir', c.status not in ('recusado','desistiu') and (c.pago_em is null and c.status <> 'fechado' or c.pago_em > now() - interval '7 days'),
    'arqs',(select coalesce(jsonb_agg(jsonb_build_object('tipo',a.tipo,'nome',a.nome,'rodada',a.rodada) order by a.criado_em),'[]') from public.dist_arquivos a where a.caso_id = c.id and a.pronto),
    'publico',g.publico)
  from public.dist_casos c join public.dist_cfg g on g.oficina_id = c.oficina_id where c.token = p_token and length(p_token) = 64 $$;

create function public.casos_pdf(p_token text) returns text language sql stable security definer set search_path to ''
as $$ select pdf from public.dist_casos where token = p_token and length(p_token) = 64 and status = 'fechado' $$;

create function public.casos_responde(p_token text, p jsonb, p_arqs jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; x jsonb; L jsonb := '[]'; i integer; nt integer; k text;
begin
  select * into c from public.dist_casos where token = p_token and length(p_token) = 64 for update;
  if not found then return jsonb_build_object('erro','link','msg','Este link não vale mais.'); end if;
  if jsonb_typeof(p) is distinct from 'object' or length(p::text) > 30000 or length(coalesce(p_arqs,'[]')::text) > 8000 then return jsonb_build_object('erro','dados','msg','Dados inválidos.'); end if;
  if c.status = 'falta' then
    if length(public.casos_txt(p,'texto',2000)) < 2 then return jsonb_build_object('erro','dados','msg','Escreva a resposta.'); end if;
    update public.dist_casos set status = 'novo', conversa = conversa || jsonb_build_object('de','mec','texto',public.casos_txt(p,'texto',2000),'em',now()), atualizado_em = now() where id = c.id returning * into c;
  elsif c.status = 'roteiro' then
    nt := jsonb_array_length(c.roteiro -> 'testes');
    if jsonb_typeof(p -> 'testes') = 'array' then
      for x in select y from jsonb_array_elements(p -> 'testes') y limit 30 loop
        i := case when (x ->> 'i') ~ '^\d{1,2}$' then (x ->> 'i')::integer end; k := x ->> 'r';
        if i is not null and i < nt and k in ('ok','fora','nao') and not exists (select 1 from jsonb_array_elements(L) z where (z ->> 'i')::integer = i) then
          L := L || jsonb_build_object('i',i,'r',k,'v',public.casos_txt(x,'v',200),'o',public.casos_txt(x,'o',600)); end if;
      end loop;
    end if;
    if not exists (select 1 from jsonb_array_elements(L) z where z ->> 'r' <> 'nao') and length(public.casos_txt(p,'texto',2000)) < 2 then
      return jsonb_build_object('erro','dados','msg','Marque o resultado de pelo menos um teste ou escreva o que aconteceu.'); end if;
    update public.dist_casos set status = 'resultado', atualizado_em = now(),
      resultados = resultados || jsonb_build_object('rodada',c.rodada,'testes',L,'texto',public.casos_txt(p,'texto',2000),'em',now(),'roteiro',c.roteiro) where id = c.id returning * into c;
  else return jsonb_build_object('erro','etapa','msg','Este caso já andou. Atualize a página.'); end if;
  return jsonb_build_object('ok',true,'arqs',public.casos_reserva(c, p_arqs, c.rodada));
end $$;

create function public.casos_desiste(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  update public.dist_casos set status = 'desistiu', desistiu_em = now(), fim_em = now(), atualizado_em = now()
   where token = p_token and length(p_token) = 64 and status not in ('recusado','desistiu') and (pago_em is null and status <> 'fechado' or pago_em > now() - interval '7 days');
  if not found then return jsonb_build_object('erro','etapa','msg','Não dá mais para desistir por aqui. Me chame no WhatsApp.'); end if;
  return jsonb_build_object('ok',true);
end $$;

/* ---------- Gestor (só o dono) ---------- */
create function public.casos_lista(p_of text) returns jsonb language plpgsql stable security invoker set search_path to '' as $$
begin
  if not public.fm_dono(p_of) then raise exception 'Só o dono da oficina vê os casos.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'cfg', (select to_jsonb(g) - 'sal' from public.dist_cfg g where g.oficina_id = p_of),
    'mb', (select coalesce(round(sum(bytes)/1048576.0,1),0) from public.dist_arquivos where oficina_id = p_of and pronto and not apagado),
    'ia_mes', (select count(*) from public.dist_ia where oficina_id = p_of and criado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
    'casos', (select coalesce(jsonb_agg(to_jsonb(c) - 'pdf' - 'ip' || jsonb_build_object('tem_pdf', c.pdf is not null, 'arqs',
        (select coalesce(jsonb_agg(to_jsonb(a) order by a.criado_em),'[]') from public.dist_arquivos a where a.caso_id = c.id and a.pronto and not a.apagado)) order by c.criado_em desc),'[]')
      from (select * from public.dist_casos where oficina_id = p_of order by criado_em desc limit 300) c));
end $$;

create function public.casos_cfg_salva(p_of text, p jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare u jsonb := coalesce(p -> 'publico','{}');
begin
  if not public.fm_dono(p_of) then raise exception 'Só o dono da oficina muda isto.' using errcode = '42501'; end if;
  u := jsonb_build_object('nome',public.casos_txt(u,'nome',80),'doc',public.casos_txt(u,'doc',40),'end',public.casos_txt(u,'end',200),'email',public.casos_txt(u,'email',80),'whats',regexp_replace(public.casos_txt(u,'whats',30),'\D','','g'));
  if coalesce((p ->> 'ativo')::boolean,false) and (u ->> 'nome' = '' or u ->> 'doc' = '' or u ->> 'end' = '' or length(u ->> 'whats') < 10) then
    raise exception 'Para abrir a página, preencha nome, CPF ou CNPJ, endereço e WhatsApp.' using errcode = '22023'; end if;
  insert into public.dist_cfg as g (oficina_id, codigo, ativo, preco, prazo, devolucao, publico)
  values (p_of, lower(p ->> 'codigo'), coalesce((p ->> 'ativo')::boolean,false), (p ->> 'preco')::numeric, public.casos_txt(p,'prazo',60), public.casos_txt(p,'devolucao',400), u)
  on conflict (oficina_id) do update set ativo = excluded.ativo, preco = excluded.preco, prazo = excluded.prazo, devolucao = excluded.devolucao, publico = excluded.publico;
end $$;

create function public.casos_muda(p_id uuid, p_acao text, p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; t jsonb; L jsonb := '[]'; rl jsonb; s text; n integer;
begin
  select * into c from public.dist_casos where id = p_id for update;
  if not found or not public.fm_dono(c.oficina_id) then raise exception 'Caso não encontrado.' using errcode = '42501'; end if;
  s := c.status; p := coalesce(p,'{}');
  if p_acao = 'pedir' and s = 'novo' and length(public.casos_txt(p,'texto',2000)) > 1 then
    c.status := 'falta'; c.conversa := c.conversa || jsonb_build_object('de','voce','texto',public.casos_txt(p,'texto',2000),'em',now());
  elsif p_acao = 'aceitar' and s in ('novo','falta') then
    c.status := 'aceito'; c.preco := (p ->> 'preco')::numeric; c.pix := public.casos_txt(p,'pix',600); c.pix_nome := public.casos_txt(p,'pix_nome',80); c.motivo := public.casos_txt(p,'texto',1000);
    if c.preco is null or c.preco <= 0 then raise exception 'Valor inválido.' using errcode = '22023'; end if;
  elsif p_acao = 'recusar' and s in ('novo','falta','aceito') and length(public.casos_txt(p,'texto',1000)) > 1 then
    c.status := 'recusado'; c.motivo := public.casos_txt(p,'texto',1000); c.fim_em := now();
  elsif p_acao = 'pago' and s = 'aceito' then c.status := 'pago'; c.pago_em := now();
  elsif p_acao = 'rascunho' and s in ('pago','roteiro','resultado') then c.rascunho := p -> 'rascunho';
    if length(c.rascunho::text) > 60000 then raise exception 'Texto grande demais.' using errcode = '22023'; end if;
  elsif p_acao = 'roteiro' and s in ('pago','resultado','roteiro') then
    -- nada sugerido pela IA vai para o mecânico sem o "conferi" do dono: a regra vale aqui, e não só na tela
    if jsonb_typeof(p -> 'roteiro' -> 'testes') is distinct from 'array' then raise exception 'Coloque pelo menos um teste.' using errcode = '22023'; end if;
    for t in select x from jsonb_array_elements(p -> 'roteiro' -> 'testes') x limit 30 loop
      if t -> 'ok' is distinct from 'true'::jsonb then raise exception 'Há teste sem conferir.' using errcode = '22023'; end if;
      if public.casos_txt(t,'nome',200) = '' then raise exception 'Há teste sem nome.' using errcode = '22023'; end if;
      L := L || jsonb_build_object('nome',public.casos_txt(t,'nome',200),'como',public.casos_txt(t,'como',1500),'esperado',public.casos_txt(t,'esperado',500),'sedif',public.casos_txt(t,'sedif',800));
    end loop;
    if jsonb_array_length(L) = 0 then raise exception 'Coloque pelo menos um teste.' using errcode = '22023'; end if;
    if p -> 'roteiro' -> 'ok' is distinct from 'true'::jsonb then raise exception 'Confira o resumo antes de mandar.' using errcode = '22023'; end if;
    c.roteiro := jsonb_build_object('provas',public.casos_txt(p -> 'roteiro','provas',2000),'suspeitas',public.casos_txt(p -> 'roteiro','suspeitas',2000),'limites',public.casos_txt(p -> 'roteiro','limites',1500),'testes',L,'em',now());
    if s <> 'roteiro' then c.rodada := c.rodada + 1; end if;
    c.status := 'roteiro'; c.rascunho := null;
  elsif p_acao = 'fechar' and s in ('pago','roteiro','resultado') then
    rl := p -> 'relatorio';
    if coalesce((rl ->> 'confirmada')::boolean,false) and (public.casos_txt(rl,'causa',500) = '' or public.casos_txt(rl,'prova',500) = '') then
      raise exception 'Causa confirmada precisa dizer qual teste confirmou.' using errcode = '22023'; end if;
    if public.casos_txt(rl,'fazer',2000) = '' then raise exception 'Escreva o que o mecânico deve fazer agora.' using errcode = '22023'; end if;
    c.relatorio := jsonb_build_object('mostra',public.casos_txt(rl,'mostra',2500),'causa',public.casos_txt(rl,'causa',500),'confirmada',coalesce((rl ->> 'confirmada')::boolean,false),'prova',public.casos_txt(rl,'prova',500),
      'suspeita',public.casos_txt(rl,'suspeita',1500),'faltou',public.casos_txt(rl,'faltou',1500),'fazer',public.casos_txt(rl,'fazer',2000),'em',now());
    c.pdf := nullif(p ->> 'pdf',''); c.status := 'fechado'; c.fechado_em := now(); c.fim_em := now();
  elsif p_acao = 'reabrir' and s = 'fechado' then c.status := 'resultado'; c.fechado_em := null; c.fim_em := null; c.pdf := null;
  elsif p_acao = 'devolvido' and c.pago_em is not null and c.devolvido_em is null then c.devolvido_em := now();
  elsif p_acao = 'nota' then c.nota := public.casos_txt(p,'texto',2000);
  elsif p_acao = 'apagar' and s in ('recusado','desistiu','fechado') then
    if exists (select 1 from public.dist_arquivos where caso_id = c.id and not apagado) then raise exception 'Apague antes as fotos e os vídeos.' using errcode = '22023'; end if;
    delete from public.dist_casos where id = c.id; return jsonb_build_object('apagado',true);
  else raise exception 'Este passo não vale na situação atual do caso.' using errcode = '22023'; end if;
  c.atualizado_em := now();
  update public.dist_casos set status=c.status, preco=c.preco, pix=c.pix, pix_nome=c.pix_nome, conversa=c.conversa, motivo=c.motivo, rascunho=c.rascunho, roteiro=c.roteiro, rodada=c.rodada, relatorio=c.relatorio, pdf=c.pdf, nota=c.nota,
    pago_em=c.pago_em, fechado_em=c.fechado_em, devolvido_em=c.devolvido_em, fim_em=c.fim_em, atualizado_em=c.atualizado_em where id = c.id;
  return jsonb_build_object('status',c.status);
end $$;

/* fotos e vídeos que já podem sair: caso encerrado há mais de dias_midia, envio que não terminou, ou o caso pedido */
create function public.casos_midia_velha(p_of text, p_caso uuid) returns jsonb language plpgsql stable security invoker set search_path to '' as $$
begin
  if not public.fm_dono(p_of) then raise exception 'Só o dono.' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'bucket',a.bucket,'path',a.path)),'[]') from public.dist_arquivos a join public.dist_casos c on c.id = a.caso_id join public.dist_cfg g on g.oficina_id = a.oficina_id
    where a.oficina_id = p_of and not a.apagado and (case when p_caso is not null then a.caso_id = p_caso else c.fim_em < now() - make_interval(days => g.dias_midia) or (not a.pronto and a.criado_em < now() - interval '1 day') end));
end $$;
create function public.casos_midia_apagada(p_of text, p_ids uuid[]) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer; begin
  if not public.fm_dono(p_of) then raise exception 'Só o dono.' using errcode = '42501'; end if;
  update public.dist_arquivos a set apagado = true where a.oficina_id = p_of and a.id = any(p_ids) and not exists (select 1 from storage.objects o where o.bucket_id = a.bucket and o.name = a.path);
  get diagnostics n = row_count; return n; end $$;

/* IA dentro do Gestor (só se houver chave): confere o dono e o limite do mês, e anota o uso */
create function public.casos_ia_abre(p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; g public.dist_cfg; n bigint; begin
  select * into c from public.dist_casos where id = p_id;
  if not found or not public.fm_dono(c.oficina_id) then raise exception 'Caso não encontrado.' using errcode = '42501'; end if;
  select * into g from public.dist_cfg where oficina_id = c.oficina_id for update;
  if (select count(*) from public.dist_ia where oficina_id = c.oficina_id and criado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') >= g.ia_mes then
    return jsonb_build_object('erro','limite','msg','O limite de consultas da IA deste mês acabou.'); end if;
  insert into public.dist_ia (oficina_id, caso_id) values (c.oficina_id, c.id) returning id into n;
  return jsonb_build_object('uso', n);
end $$;
create function public.casos_ia_fecha(p_uso bigint, p_modelo text, p_in integer, p_out integer) returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_modelo is null then delete from public.dist_ia where id = p_uso and tokens_in = 0 and criado_em > now() - interval '15 minutes' and public.fm_dono(oficina_id); -- falhou: não gasta
  else update public.dist_ia set modelo = left(p_modelo,60), tokens_in = p_in, tokens_out = p_out where id = p_uso and tokens_in = 0 and public.fm_dono(oficina_id); end if;
end $$;

/* ---------- quem pode chamar o quê ---------- */
do $$ declare f record; begin
  for f in select oid::regprocedure::text s, proname n from pg_proc where pronamespace = 'public'::regnamespace and proname like 'casos\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n in ('casos_pagina','casos_envia','casos_pode_subir','casos_arq_ok','casos_ve','casos_pdf','casos_responde','casos_desiste') then execute format('grant execute on function %s to anon, authenticated', f.s);
    elsif f.n in ('casos_lista','casos_cfg_salva','casos_muda','casos_midia_velha','casos_midia_apagada','casos_ia_abre','casos_ia_fecha') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;

/* ---------- fotos e vídeos (fechados: ninguém lê sem login de dono) ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('casos-fotos','casos-fotos',false,5242880,array['image/jpeg','image/png','image/webp']),
  ('casos-videos','casos-videos',false,47185920,array['video/mp4','video/webm','video/quicktime'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy casos_enviar on storage.objects for insert to anon, authenticated with check (bucket_id in ('casos-fotos','casos-videos') and public.casos_pode_subir(bucket_id, name));
create policy casos_ver    on storage.objects for select to authenticated using (bucket_id in ('casos-fotos','casos-videos') and public.fm_dono((storage.foldername(name))[1]));
create policy casos_apagar on storage.objects for delete to authenticated using (bucket_id in ('casos-fotos','casos-videos') and public.fm_dono((storage.foldername(name))[1]));
