-- Desfaz o bate-papo (2.80.0). As mensagens continuam em conversa; some o vínculo das fotos com as mensagens.
-- Antes, no Gestor, apague as fotos e os vídeos que não quiser guardar.
drop trigger if exists dist_casos_etapa on public.dist_casos;
create or replace function public.casos_ve(p_token text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('num',c.num,'status',c.status,'nome',c.nome,'veic',c.veic,'relato',c.relato,'preco',c.preco,'termos',c.termos,'conversa',c.conversa,'motivo',c.motivo,'rodada',c.rodada,
    'pix',case when c.status = 'aceito' then c.pix else '' end,'pix_nome',case when c.status = 'aceito' then c.pix_nome else '' end,
    'roteiro',c.roteiro,'resultados',c.resultados,'relatorio',case when c.status = 'fechado' then c.relatorio end,'tem_pdf',c.status = 'fechado' and c.pdf is not null,
    'criado_em',c.criado_em,'pago_em',c.pago_em,'fechado_em',c.fechado_em,'desistiu_em',c.desistiu_em,'devolvido_em',c.devolvido_em,'disse_pago_em',c.disse_pago_em,'vence_em',c.vence_em,'vence_agora',case when c.status = 'aceito' then public.casos_vence(coalesce(c.disse_pago_em, now()), (c.termos ->> 'prazo_h')::numeric, c.termos -> 'horario') end,'retorno',c.retorno - 'visto',
    'pode_desistir', c.status not in ('recusado','desistiu','devolvido') and c.devolvido_em is null and (c.pago_em is null and c.status <> 'fechado' or c.pago_em > now() - interval '7 days'),
    'arqs',(select coalesce(jsonb_agg(jsonb_build_object('tipo',a.tipo,'nome',a.nome,'rodada',a.rodada) order by a.criado_em),'[]') from public.dist_arquivos a where a.caso_id = c.id and a.pronto),
    'publico',g.publico)
  from public.dist_casos c join public.dist_cfg g on g.oficina_id = c.oficina_id where c.token = p_token and length(p_token) = 64 $$;
create or replace function public.casos_avisos_pega() returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; begin
  delete from public.dist_avisos where criado_em < now() - interval '30 days';
  with f as (select a.id from public.dist_avisos a where a.enviado_em is null and a.tentativas < 5 and a.criado_em > now() - interval '1 day' order by a.id limit 50 for update skip locked),
       u as (update public.dist_avisos a set tentativas = a.tentativas + 1 from f where a.id = f.id returning a.*)
  select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'oficina',u.oficina_id,'caso',c.id,
    'titulo', case u.tipo when 'novo' then 'Caso novo a distância' when 'resposta' then 'Resposta no caso ' || c.num when 'resultado' then 'Resultado no caso ' || c.num
      when 'pix' then 'Caso ' || c.num || ': o mecânico diz que pagou' when 'desistiu' then 'Caso ' || c.num || ': o mecânico desistiu'
      when 'retorno' then 'Caso ' || c.num || case when c.retorno ->> 'r' = 'sim' then ': resolveu' else ': não resolveu' end end,
    'texto', left(concat_ws(' ', c.veic ->> 'modelo', c.veic ->> 'ano') || case u.tipo when 'novo' then ': ' || (c.relato ->> 'faz') when 'resposta' then ': o mecânico respondeu sua pergunta.' when 'resultado' then ': o mecânico mandou os testes.'
      when 'pix' then ': confira no app do banco.' when 'desistiu' then case when c.pago_em is not null then ': falta devolver o dinheiro.' else ': nada foi cobrado.' end else '' end, 160)) order by u.id),'[]') into r
  from u join public.dist_casos c on c.id = u.caso_id;
  return r; end $$;

delete from public.dist_avisos where tipo = 'papo' or tipo like 'm\_%';
drop function public.casos_etapa(), public.casos_fala(text,jsonb,jsonb), public.casos_papo(text,text), public.casos_novas(text[]), public.casos_push(text,jsonb), public.casos_fala_dono(uuid,jsonb,jsonb), public.casos_papo_dono(uuid,text), public.casos_midia(text,uuid[]),
  public.casos_papo_poe(public.dist_casos,text,jsonb,jsonb), public.casos_avisa_papo(public.dist_casos,text,timestamptz), public.casos_marca(public.dist_casos,boolean), public.casos_papo_arqs(public.dist_casos,boolean), public.casos_papo_aberto(public.dist_casos);
do $m$
declare r record; f text;
begin
  for r in select * from (values
    ('public.casos_cfg_salva(text,jsonb)', $a$horario_ok, devolucao, publico, pix)$a$, $b$horario_ok, devolucao, publico)$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$public.casos_txt(p,'devolucao',400), u, jsonb_build_object('tipo',public.casos_txt(p -> 'pix','tipo',20),'chave',public.casos_txt(p -> 'pix','chave',80),'nome',public.casos_txt(p -> 'pix','nome',80)))$a$, $b$public.casos_txt(p,'devolucao',400), u)$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$publico = excluded.publico, pix = case when p ? 'pix' then excluded.pix else g.pix end;$a$, $b$publico = excluded.publico;$b$),
    ('public.casos_restaura(text,jsonb)', $a$horario, devolucao, publico, pix) select$a$, $b$horario, devolucao, publico) select$b$),
    ('public.casos_restaura(text,jsonb)', $a$p -> 'cfg' -> 'publico', coalesce(p -> 'cfg' -> 'pix','{}') on conflict$a$, $b$p -> 'cfg' -> 'publico' on conflict$b$)
  ) t(fn, a, b) loop
    f := pg_get_functiondef(r.fn::regprocedure);
    if (length(f) - length(replace(f, r.a, ''))) / length(r.a) <> 1 then raise exception '% está diferente do esperado: nada foi mudado.', r.fn; end if;
    execute replace(f, r.a, r.b);
  end loop;
end $m$;
alter table public.dist_cfg drop column pix;
drop table public.dist_push;
alter table public.dist_arquivos drop column msg, drop column de;
alter table public.dist_casos drop column visto_mec, drop column lido_dono;
