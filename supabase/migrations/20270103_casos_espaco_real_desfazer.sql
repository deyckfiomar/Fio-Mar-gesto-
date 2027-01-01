-- volta ao limite de espaço pelo tamanho declarado e às permissões de antes
create or replace function public.casos_reserva(c public.dist_casos, p_arqs jsonb, p_rodada integer) returns jsonb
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

create or replace function public.casos_papo_poe(c public.dist_casos, p_de text, p jsonb, p_arqs jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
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
drop function public.casos_peso(public.dist_arquivos);
grant select, insert, update, delete, truncate, references, trigger on public.ia_cfg, public.ia_consultas, public.ia_msgs, public.oficina_membros, public.oficinas, public.placa_cache, public.placa_uso,
  public.push_cfg, public.push_log, public.push_subs, public.tg_cfg, public.tg_msgs, public.tg_usuarios, public.tg_vistos to anon;
