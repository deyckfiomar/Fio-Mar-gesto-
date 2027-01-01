-- Fio-Mar Gestor 2.79.1: a página dos mecânicos pode ficar aberta sem o WhatsApp do dono, desde que tenha o e-mail.
-- Troca só trechos de três funções, conferindo antes que cada um existe uma vez. Nenhuma tabela, permissão ou dado muda.
-- Para desfazer: 20270101_casos_sem_numero_desfazer.sql
do $m$
declare r record; f text;
begin
  for r in select * from (values
    ('public.casos_cfg_salva(text,jsonb)', $a$u ->> 'end' = '' or length(u ->> 'whats') < 10) then$a$, $b$u ->> 'end' = '' or length(u ->> 'whats') < 10 and (u ->> 'whats' <> '' or u ->> 'email' = '')) then$b$),
    ('public.casos_cfg_salva(text,jsonb)', $a$preencha nome, CPF ou CNPJ, endereço e WhatsApp.$a$, $b$preencha nome, CPF ou CNPJ, endereço e um contato: WhatsApp com DDD ou e-mail.$b$),
    ('public.casos_envia(text,jsonb,jsonb)', $a$Tente de novo mais tarde ou me chame no WhatsApp.$a$, $b$Tente de novo mais tarde.$b$),
    ('public.casos_desiste(text)', $a$Não dá mais para desistir por aqui. Me chame no WhatsApp.$a$, $b$Não dá mais para desistir por aqui. Fale comigo pelo contato no fim da página.$b$)
  ) t(fn, a, b) loop
    f := pg_get_functiondef(r.fn::regprocedure);
    if (length(f) - length(replace(f, r.a, ''))) / length(r.a) <> 1 then raise exception '% está diferente do esperado: nada foi mudado.', r.fn; end if;
    execute replace(f, r.a, r.b);
  end loop;
end $m$;
