-- Fio-Mar Gestor 2.80.0: bate-papo dentro do caso, com foto e vídeo dos dois lados, sem WhatsApp.
--
-- As mensagens ficam em dist_casos.conversa, que já existia, e os arquivos em dist_arquivos (msg = mensagem dona do arquivo).
-- O mecânico continua sem login: só fala e só lê com o código secreto do próprio caso.
-- Ele não lê o Storage. As fotos e os vídeos do bate-papo chegam por links de 15 minutos da função casos-midia do Supabase,
-- que pergunta a casos_midia (só chave de serviço) se aquele arquivo é mesmo daquele caso.
-- Para desfazer: 20270102_casos_bate_papo_desfazer.sql

alter table public.dist_casos add column visto_mec timestamptz, add column lido_dono timestamptz; -- última vez que cada lado abriu o bate-papo
alter table public.dist_arquivos add column msg text, add column de text not null default 'mec' check (de in ('mec','voce'));

/* chave Pix só dos casos: {tipo, chave, nome}. Fica fora de publico, então nunca sai nas funções da página; o mecânico só vê o código Pix do caso aceito.
   A chave da oficina (O.S. e orçamentos) não é usada nos casos */
alter table public.dist_cfg add column pix jsonb not null default '{}'::jsonb;

/* celulares de mecânicos que pediram aviso de resposta. Ninguém lê daqui: só as funções */
create table public.dist_push (
  caso_id uuid not null references public.dist_casos(id) on delete cascade, endpoint text not null check (length(endpoint) < 700),
  p256dh text not null, auth text not null, criado_em timestamptz not null default now(),
  primary key (caso_id, endpoint)
);
create index dist_push_endpoint on public.dist_push (endpoint);
alter table public.dist_push enable row level security;
revoke all on public.dist_push from anon, authenticated;
grant select, delete on public.dist_push to service_role;

/* aberto durante o caso e, depois de fechado, até as fotos serem apagadas */
create function public.casos_papo_aberto(c public.dist_casos) returns boolean language sql stable security definer set search_path to ''
as $$ select c.status <> 'recusado' and (c.fim_em is null or c.fim_em > now() - make_interval(days => (select dias_midia from public.dist_cfg where oficina_id = c.oficina_id))) $$;

create function public.casos_papo_arqs(c public.dist_casos, p_dono boolean) returns jsonb language sql stable security definer set search_path to ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'msg',a.msg,'tipo',a.tipo,'bytes',a.bytes,'pronto',a.pronto,'apagado',a.apagado) || case when p_dono then jsonb_build_object('bucket',a.bucket,'path',a.path) else '{}' end order by a.criado_em),'[]')
      from public.dist_arquivos a where a.caso_id = c.id and a.msg is not null $$;

/* muda quando há algo novo para mostrar; se for igual à que a tela já tem, a resposta é curta */
create function public.casos_marca(c public.dist_casos, p_dono boolean) returns text language sql stable security definer set search_path to ''
as $$ select md5(concat_ws('|', c.status, jsonb_array_length(c.conversa), c.rodada, c.roteiro ->> 'em', c.pago_em, c.disse_pago_em, c.devolvido_em, c.retorno ->> 'r', case when p_dono then date_trunc('minute', c.visto_mec) end,
      (select count(*) filter (where pronto) * 1000 + count(*) filter (where apagado) from public.dist_arquivos where caso_id = c.id and msg is not null))) $$;

/* uma notificação por vez: outra só depois que a pessoa abriu o bate-papo, ou 20 minutos depois */
create function public.casos_avisa_papo(c public.dist_casos, p_tipo text, p_lido timestamptz) returns void language sql security definer set search_path to ''
as $$ insert into public.dist_avisos (oficina_id, caso_id, tipo) select c.oficina_id, c.id, p_tipo
      where not exists (select 1 from public.dist_avisos where caso_id = c.id and tipo = p_tipo and (enviado_em is null and tentativas < 5 and criado_em > now() - interval '1 day' or criado_em > greatest(coalesce(p_lido,'-infinity'), now() - interval '20 minutes'))) $$;

create function public.casos_papo_poe(c public.dist_casos, p_de text, p jsonb, p_arqs jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare t text; A jsonb; r jsonb := '[]'; ids jsonb; mid text := left(replace(gen_random_uuid()::text,'-',''),12); pede bigint; usado bigint; era text := c.status;
begin
  if jsonb_typeof(p) is distinct from 'object' or length(p::text) > 12000 or length(coalesce(p_arqs,'[]')::text) > 4000 then return jsonb_build_object('erro','dados','msg','Mensagem grande demais.'); end if;
  if not public.casos_papo_aberto(c) then return jsonb_build_object('erro','fechado','msg','O bate-papo deste caso já fechou.'); end if;
  t := public.casos_txt(p,'texto',1500);
  A := case when jsonb_typeof(p_arqs) = 'array' then (select coalesce(jsonb_agg(x order by o),'[]') from jsonb_array_elements(p_arqs) with ordinality z(x,o) where o <= 6) else '[]' end;
  if t = '' and jsonb_array_length(A) = 0 then return jsonb_build_object('erro','dados','msg','Escreva a mensagem ou escolha uma foto.'); end if;
  if jsonb_array_length(c.conversa) >= 600 then return jsonb_build_object('erro','limite','msg','Este caso já tem mensagens demais.'); end if;
  if p_de = 'mec' then
    if (select count(*) from jsonb_array_elements(c.conversa) m where m ->> 'de' = 'mec' and (m ->> 'em')::timestamptz > now() - interval '1 hour') >= 30
       or (select count(*) from jsonb_array_elements(c.conversa) m where m ->> 'de' = 'mec') >= 300 then
      return jsonb_build_object('erro','limite','msg','Muitas mensagens em pouco tempo. Espere um pouco e mande de novo.'); end if;
    -- um caso sozinho não pode encher o espaço dos outros
    select coalesce(sum(bytes),0) into usado from public.dist_arquivos where caso_id = c.id and de = 'mec' and not apagado and (pronto or criado_em > now() - interval '2 hours');
    select coalesce(sum(case when (x ->> 'bytes') ~ '^\d{1,10}$' then (x ->> 'bytes')::bigint else 0 end),0) into pede from jsonb_array_elements(A) x;
    if pede > 0 and usado + pede > 157286400 then return jsonb_build_object('erro','espaco','msg','Este caso já tem muitas fotos e vídeos. Mande só texto ou um vídeo mais curto.'); end if;
  end if;
  if jsonb_array_length(A) > 0 then r := public.casos_reserva(c, A, c.rodada); end if;
  select coalesce(jsonb_agg(x -> 'id'),'[]') into ids from jsonb_array_elements(r) x where jsonb_typeof(x) = 'object';
  if t = '' and jsonb_array_length(ids) = 0 then return jsonb_build_object('erro','espaco','msg','Não há espaço para este arquivo agora. Mande um menor ou escreva.'); end if;
  update public.dist_arquivos set msg = mid, de = p_de where caso_id = c.id and id in (select (x #>> '{}')::uuid from jsonb_array_elements(ids) x);
  -- pedi uma informação e ele respondeu pelo bate-papo: o caso volta para mim
  update public.dist_casos set conversa = conversa || jsonb_build_object('id',mid,'de',p_de,'texto',t,'em',now(),'arqs',ids), atualizado_em = now(),
    status = case when p_de = 'mec' and status = 'falta' then 'novo' else status end,
    visto_mec = case when p_de = 'mec' then now() else visto_mec end, lido_dono = case when p_de = 'voce' then now() else lido_dono end
   where id = c.id returning * into c;
  if p_de = 'mec' then
    if era = 'falta' then perform public.casos_avisa(c, 'resposta'); else perform public.casos_avisa_papo(c, 'papo', c.lido_dono); end if;
  elsif exists (select 1 from public.dist_push where caso_id = c.id) then perform public.casos_avisa_papo(c, 'm_papo', c.visto_mec); end if;
  return jsonb_build_object('ok',true,'id',mid,'arqs',r);
end $$;

/* ---------- mecânico (com o código do caso) ---------- */
create function public.casos_fala(p_token text, p jsonb, p_arqs jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; begin
  select * into c from public.dist_casos where token = p_token and length(p_token) = 64 for update;
  if not found then return jsonb_build_object('erro','link','msg','Este link não vale mais.'); end if;
  return public.casos_papo_poe(c, 'mec', p, p_arqs); end $$;

create function public.casos_papo(p_token text, p_marca text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; m text; begin
  select * into c from public.dist_casos where token = p_token and length(p_token) = 64;
  if not found then return null; end if;
  if c.visto_mec is null or c.visto_mec < now() - interval '1 minute' or exists (select 1 from jsonb_array_elements(c.conversa) x where x ->> 'de' = 'voce' and (x ->> 'em')::timestamptz > c.visto_mec) then
    update public.dist_casos set visto_mec = now() where id = c.id; end if;
  m := public.casos_marca(c, false);
  if m = p_marca then return jsonb_build_object('marca',m); end if;
  return jsonb_build_object('marca',m,'status',c.status,'rodada',c.rodada,'aberto',public.casos_papo_aberto(c),'conversa',c.conversa,'arqs',public.casos_papo_arqs(c, false)); end $$;

/* os casos guardados neste celular: em que ponto estão e se há mensagem nova */
create function public.casos_novas(p_tokens text[]) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('t',c.token,'status',c.status,'novas',(select count(*) from jsonb_array_elements(c.conversa) m where m ->> 'de' = 'voce' and (c.visto_mec is null or (m ->> 'em')::timestamptz > c.visto_mec)))),'[]')
  from public.dist_casos c where c.token = any(p_tokens[1:5]) and length(c.token) = 64 $$;

/* aviso no celular do mecânico: guarda o endereço que o navegador dele deu. Só serviços de aviso conhecidos, no máximo 3 por caso */
create function public.casos_push(p_token text, p jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k uuid; e text := p ->> 'endpoint'; begin
  select id into k from public.dist_casos where token = p_token and length(p_token) = 64 for update;
  if k is null then return jsonb_build_object('erro','link','msg','Este link não vale mais.'); end if;
  if p -> 'tira' = 'true'::jsonb then delete from public.dist_push where caso_id = k and endpoint = e; return jsonb_build_object('ok',true); end if;
  if coalesce(e,'') !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[!-~]+$' or length(e) >= 700
     or coalesce(p ->> 'p256dh','') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p ->> 'auth','') !~ '^[A-Za-z0-9_-]{16,40}$' then return jsonb_build_object('erro','dados','msg','Este celular não aceita avisos.'); end if;
  insert into public.dist_push (endpoint, caso_id, p256dh, auth) values (e, k, p ->> 'p256dh', p ->> 'auth') on conflict (caso_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
  delete from public.dist_push where caso_id = k and endpoint not in (select endpoint from public.dist_push where caso_id = k order by criado_em desc, endpoint limit 3);
  return jsonb_build_object('ok',true); end $$;

/* ---------- dono ---------- */
create function public.casos_fala_dono(p_id uuid, p jsonb, p_arqs jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; begin
  select * into c from public.dist_casos where id = p_id for update;
  if not found or not public.fm_dono(c.oficina_id) then raise exception 'Caso não encontrado.' using errcode = '42501'; end if;
  return public.casos_papo_poe(c, 'voce', p, p_arqs); end $$;

create function public.casos_papo_dono(p_id uuid, p_marca text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.dist_casos; m text; begin
  select * into c from public.dist_casos where id = p_id;
  if not found or not public.fm_dono(c.oficina_id) then raise exception 'Caso não encontrado.' using errcode = '42501'; end if;
  if exists (select 1 from jsonb_array_elements(c.conversa) x where x ->> 'de' = 'mec' and x ? 'id' and (c.lido_dono is null or (x ->> 'em')::timestamptz > c.lido_dono)) then
    update public.dist_casos set lido_dono = now() where id = c.id returning * into c; end if;
  m := public.casos_marca(c, true);
  if m = p_marca then return jsonb_build_object('marca',m); end if;
  return jsonb_build_object('marca',m,'status',c.status,'rodada',c.rodada,'aberto',public.casos_papo_aberto(c),'conversa',c.conversa,'arqs',public.casos_papo_arqs(c, true),'visto',c.visto_mec,'lido',c.lido_dono,
    'push',exists (select 1 from public.dist_push where caso_id = c.id)); end $$;

/* ---------- função casos-midia (só a chave de serviço): arquivo do bate-papo, pronto, e do caso daquele código ---------- */
create function public.casos_midia(p_token text, p_ids uuid[]) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'bucket',a.bucket,'path',a.path)),'[]') from public.dist_arquivos a join public.dist_casos c on c.id = a.caso_id
  where c.token = p_token and length(p_token) = 64 and a.id = any(p_ids[1:20]) and a.msg is not null and a.pronto and not a.apagado $$;

/* ---------- o que já existia e ganhou o bate-papo ---------- */
create or replace function public.casos_ve(p_token text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('num',c.num,'status',c.status,'nome',c.nome,'veic',c.veic,'relato',c.relato,'preco',c.preco,'termos',c.termos,'conversa',c.conversa,'motivo',c.motivo,'rodada',c.rodada,
    'pix',case when c.status = 'aceito' then c.pix else '' end,'pix_nome',case when c.status = 'aceito' then c.pix_nome else '' end,
    'roteiro',c.roteiro,'resultados',c.resultados,'relatorio',case when c.status = 'fechado' then c.relatorio end,'tem_pdf',c.status = 'fechado' and c.pdf is not null,
    'criado_em',c.criado_em,'pago_em',c.pago_em,'fechado_em',c.fechado_em,'desistiu_em',c.desistiu_em,'devolvido_em',c.devolvido_em,'disse_pago_em',c.disse_pago_em,'vence_em',c.vence_em,'vence_agora',case when c.status = 'aceito' then public.casos_vence(coalesce(c.disse_pago_em, now()), (c.termos ->> 'prazo_h')::numeric, c.termos -> 'horario') end,'retorno',c.retorno - 'visto',
    'pode_desistir', c.status not in ('recusado','desistiu','devolvido') and c.devolvido_em is null and (c.pago_em is null and c.status <> 'fechado' or c.pago_em > now() - interval '7 days'),
    'arqs',(select coalesce(jsonb_agg(jsonb_build_object('tipo',a.tipo,'nome',a.nome,'rodada',a.rodada) order by a.criado_em),'[]') from public.dist_arquivos a where a.caso_id = c.id and a.pronto and a.msg is null),
    'papo',jsonb_build_object('marca',public.casos_marca(c,false),'aberto',public.casos_papo_aberto(c),'arqs',public.casos_papo_arqs(c,false),'visto',c.visto_mec),
    'publico',g.publico)
  from public.dist_casos c join public.dist_cfg g on g.oficina_id = c.oficina_id where c.token = p_token and length(p_token) = 64 $$;

/* o dono mudou o caso de etapa: avisa o celular do mecânico, se ele pediu */
create function public.casos_etapa() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from public.dist_push where caso_id = new.id) then
    insert into public.dist_avisos (oficina_id, caso_id, tipo) values (new.oficina_id, new.id, 'm_' || case when new.devolvido_em is distinct from old.devolvido_em then 'devolvido' else new.status end); end if;
  return null; end $$;
create trigger dist_casos_etapa after update on public.dist_casos for each row
  when (new.devolvido_em is not null and old.devolvido_em is null or new.status in ('falta','aceito','pago','roteiro','fechado','recusado','devolvido') and (new.status is distinct from old.status and not (old.status = 'pago' and new.status = 'aceito') or new.roteiro ->> 'em' is distinct from old.roteiro ->> 'em'))
  execute function public.casos_etapa();

create or replace function public.casos_avisos_pega() returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  delete from public.dist_avisos where criado_em < now() - interval '30 days';
  with f as (select a.id from public.dist_avisos a where a.enviado_em is null and a.tentativas < 5 and a.criado_em > now() - interval '1 day' order by a.id limit 50 for update skip locked),
       u as (update public.dist_avisos a set tentativas = a.tentativas + 1 from f where a.id = f.id returning a.*)
  select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'oficina',u.oficina_id,'caso',c.id,
    'titulo', case when u.tipo like 'm\_%' then 'Caso ' || c.num || ': ' || case u.tipo when 'm_papo' then 'mensagem nova' when 'm_falta' then 'preciso de uma informação' when 'm_aceito' then 'dá para ajudar' when 'm_pago' then 'Pix recebido'
        when 'm_roteiro' then 'seus testes estão prontos' when 'm_fechado' then 'relatório pronto' when 'm_recusado' then 'não dá para atender de longe' when 'm_devolvido' then 'dinheiro devolvido' else 'novidade' end
      else case u.tipo when 'novo' then 'Caso novo a distância' when 'resposta' then 'Resposta no caso ' || c.num when 'resultado' then 'Resultado no caso ' || c.num when 'papo' then 'Mensagem no caso ' || c.num
      when 'pix' then 'Caso ' || c.num || ': o mecânico diz que pagou' when 'desistiu' then 'Caso ' || c.num || ': o mecânico desistiu'
      when 'retorno' then 'Caso ' || c.num || case when c.retorno ->> 'r' = 'sim' then ': resolveu' else ': não resolveu' end end end,
    'texto', left(concat_ws(' ', c.veic ->> 'modelo', c.veic ->> 'ano') || case u.tipo when 'novo' then ': ' || (c.relato ->> 'faz') when 'resposta' then ': o mecânico respondeu sua pergunta.' when 'resultado' then ': o mecânico mandou os testes.'
      when 'papo' then ': ' || z.t when 'm_papo' then ': ' || z.t when 'm_aceito' then '. O Pix está na página do caso.' when 'm_pago' then '. Estou montando os testes.'
      when 'pix' then ': confira no app do banco.' when 'desistiu' then case when c.pago_em is not null then ': falta devolver o dinheiro.' else ': nada foi cobrado.' end else '' end, 160))
    || case when u.tipo like 'm\_%' then jsonb_build_object('para','mec','token',c.token,'subs',(select coalesce(jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]') from public.dist_push s where s.caso_id = c.id)) else '{}' end order by u.id),'[]') into r
  from u join public.dist_casos c on c.id = u.caso_id
    left join lateral (select coalesce(nullif(m ->> 'texto',''),'mandou foto ou vídeo.') t from jsonb_array_elements(c.conversa) with ordinality q(m,o) where m ->> 'de' = case when u.tipo = 'papo' then 'mec' else 'voce' end order by o desc limit 1) z on true;
  return r; end $$;

/* Ajustes e restauração passam a guardar a chave Pix dos casos. Troca só os trechos, conferindo que cada um existe uma vez */
do $m$
declare r record; f text;
begin
  for r in select * from (values
    ('public.casos_cfg_salva(text,jsonb)', $a$horario_ok, devolucao, publico)$a$, $b$horario_ok, devolucao, publico, pix)$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$public.casos_txt(p,'devolucao',400), u)$a$, $b$public.casos_txt(p,'devolucao',400), u, jsonb_build_object('tipo',public.casos_txt(p -> 'pix','tipo',20),'chave',public.casos_txt(p -> 'pix','chave',80),'nome',public.casos_txt(p -> 'pix','nome',80)))$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$publico = excluded.publico;$a$, $b$publico = excluded.publico, pix = case when p ? 'pix' then excluded.pix else g.pix end;$b$),
    ('public.casos_restaura(text,jsonb)', $a$horario, devolucao, publico) select$a$, $b$horario, devolucao, publico, pix) select$b$),
    ('public.casos_restaura(text,jsonb)', $a$p -> 'cfg' -> 'publico' on conflict$a$, $b$p -> 'cfg' -> 'publico', coalesce(p -> 'cfg' -> 'pix','{}') on conflict$b$)
  ) t(fn, a, b) loop
    f := pg_get_functiondef(r.fn::regprocedure);
    if (length(f) - length(replace(f, r.a, ''))) / length(r.a) <> 1 then raise exception '% está diferente do esperado: nada foi mudado.', r.fn; end if;
    execute replace(f, r.a, r.b);
  end loop;
end $m$;

/* ---------- quem pode chamar o quê ---------- */
do $$ declare f record; begin
  for f in select oid::regprocedure::text s, proname n from pg_proc where pronamespace = 'public'::regnamespace and proname in
    ('casos_papo_aberto','casos_papo_arqs','casos_marca','casos_avisa_papo','casos_papo_poe','casos_fala','casos_papo','casos_novas','casos_push','casos_fala_dono','casos_papo_dono','casos_midia','casos_etapa') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.s);
    if f.n in ('casos_fala','casos_papo','casos_novas','casos_push') then execute format('grant execute on function %s to anon, authenticated', f.s);
    elsif f.n in ('casos_fala_dono','casos_papo_dono') then execute format('grant execute on function %s to authenticated', f.s);
    elsif f.n = 'casos_midia' then execute format('grant execute on function %s to service_role', f.s); end if;
  end loop;
end $$;
