# Assistente do Telegram

Bot que executa tarefas do Fio-Mar Gestor por mensagem de texto ou áudio no Telegram.
A IA é o Gemini (Google); antes de gravar qualquer coisa, o bot mostra um resumo e pergunta "Confirma?".

## O que ele faz

- Consultar agenda, O.S., orçamentos e serviços
- Cadastrar cliente e veículo (avisa se já existe)
- Agendar, remarcar, confirmar e cancelar agendamentos (confere conflito de horário)
- Dar entrada de veículo (abre O.S.)
- Mudar o status da O.S. e adicionar serviços e peças
- Criar orçamento e enviar orçamento ou O.S. em PDF no chat
- Resumo do dia: comando `/resumo` e envio automático às 7h (segunda a sábado)

Ele não exclui nada e não mexe em pagamentos, finanças, estoque ou configurações.

## Comandos

- `/vincular CODIGO`: liga o Telegram da pessoa à oficina (código em `tg_cfg.codigo`)
- `/resumo`: resumo do dia
- `/novo`: começa uma conversa nova
- `/ajuda`: o que o bot sabe fazer

## Arquivos

- `supabase/functions/assistente-telegram/index.ts`: a função (Edge Function do Supabase)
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
