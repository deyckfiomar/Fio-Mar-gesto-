-- Volta casos_cfg_salva, casos_envia e casos_desiste ao que eram na 2.79.0
do $m$
declare r record; f text;
begin
  for r in select * from (values
    ('public.casos_cfg_salva(text,jsonb)', $a$u ->> 'end' = '' or length(u ->> 'whats') < 10 and (u ->> 'whats' <> '' or u ->> 'email' = '')) then$a$, $b$u ->> 'end' = '' or length(u ->> 'whats') < 10) then$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$preencha nome, CPF ou CNPJ, endereço e um contato: WhatsApp com DDD ou e-mail.$a$, $b$preencha nome, CPF ou CNPJ, endereço e WhatsApp.$b$),
    ('public.casos_envia(text,jsonb,jsonb)', $a$Recebi muitos casos agora. Tente de novo mais tarde.$a$, $b$Recebi muitos casos agora. Tente de novo mais tarde ou me chame no WhatsApp.$b$),
    ('public.casos_desiste(text)', $a$Não dá mais para desistir por aqui. Fale comigo pelo contato no fim da página.$a$, $b$Não dá mais para desistir por aqui. Me chame no WhatsApp.$b$)
  ) t(fn, a, b) loop
    f := pg_get_functiondef(r.fn::regprocedure);
    if (length(f) - length(replace(f, r.a, ''))) / length(r.a) <> 1 then raise exception '% está diferente do esperado: nada foi mudado.', r.fn; end if;
    execute replace(f, r.a, r.b);
  end loop;
end $m$;
