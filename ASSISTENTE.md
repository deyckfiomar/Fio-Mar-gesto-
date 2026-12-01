# Assistente do Telegram

Bot que executa tarefas do Fio-Mar Gestor por mensagem de texto ou áudio no Telegram.
A IA é o Gemini (Google); antes de gravar qualquer coisa, o bot mostra um resumo e pergunta "Confirma?".

## O que ele faz

- Consultar agenda, O.S., orçamentos e serviços
- Cadastrar cliente e veículo (avisa se já existe)
- Agendar, remarcar, confirmar e cancelar agendamentos (confere conflito de horário)
- Dar entrada de veículo (abre O.S.)
- Mudar o status da O.S. e adicionar serviços e peças
- Criar orçamento
- Enviar no chat os PDFs do próprio app: orçamento, O.S., recibo, laudo, checklist, diagnóstico e pedido de peças
- Resumo do dia: comando `/resumo` e envio automático às 7h (segunda a sábado)

Ele não exclui nada e não mexe em pagamentos, finanças, estoque ou configurações.

## Comandos

- `/vincular CODIGO`: liga o Telegram da pessoa à oficina (código em `tg_cfg.codigo`)
- `/resumo`: resumo do dia
- `/novo`: começa uma conversa nova
- `/ajuda`: o que o bot sabe fazer

## Arquivos

- `supabase/functions/assistente-telegram/index.ts`: a função (Edge Function do Supabase)
- `supabase/functions/assistente-telegram/motor.ts`: roda o código do app num ambiente isolado para gerar os PDFs
- `supabase/migrations/20261201_assistente_telegram.sql`: tabelas `tg_*` e o agendamento do resumo

## Configuração no Supabase

Segredos da função (Edge Functions → Secrets):

- `TELEGRAM_BOT_TOKEN`: token do bot (criado no @BotFather)
- `GEMINI_API_KEY`: chave do Google AI Studio

Depois de publicar a função, abrir uma vez
`https://<projeto>.supabase.co/functions/v1/assistente-telegram?setup=1`
para ligar o webhook do Telegram e testar o Gemini.

O modelo do Gemini é escolhido sozinho (os "flash" e "flash-lite" mais novos, trocando de modelo quando um estiver ocupado).
Para fixar um modelo: `insert into tg_cfg(k,v) values ('modelo','nome-do-modelo')`.

## PDFs iguais aos do app

O bot não tem um modelo de PDF próprio: ele baixa o app deste repositório (ramo `main`, pelo raw.githubusercontent.com),
roda o código num ambiente isolado (sem rede e sem tela) e captura o PDF pelo mesmo mecanismo que o app usa para
mandar PDF no WhatsApp (`CAP`). Por isso o PDF sai igual ao do celular e acompanha qualquer mudança no app
(o código é recarregado a cada 10 minutos). Fotos e logo são baixadas do bucket `fotos` antes de gerar.
