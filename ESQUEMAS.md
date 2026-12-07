# Módulo Esquemas Elétricos (Fio-Mar Gestor 2.54.0)

Esquemas elétricos dentro do próprio app da oficina: busca por carro, visualizador de PDF/imagem, pinagem de conectores, fusíveis e relés, legenda de cores dos fios, favoritos, anotações e uso sem internet.

Os esquemas são enviados pela própria oficina, para uso interno. **Nenhum esquema de fabricante vem no código.**

## Arquivos
| Arquivo | O que faz |
|---|---|
| `esq.js` | Entrada (sempre carregado, pequeno). Põe o item no menu, o ícone e o endereço `#esquemas`, e os botões "Ver esquemas" no veículo e na O.S. Carrega o resto só ao abrir o módulo. |
| `esquemas.js` | Telas `esq` (busca, cascata e lista) e `esqv` (visualizador), conectores e pinos, fusíveis e relés, cores, favoritos, anotações e offline. |
| `esquemas-adm.js` | Tela `esqadm` (cadastro, só o dono): carros, esquemas com arquivo, conectores, pinos, fusíveis, relés e sistemas. |
| `lib/pdfjs-4.10.38/` | pdf.js da Mozilla (Apache 2.0), guardado no app, sem CDN. Abre com `isEvalSupported: false`. |

## Banco (Supabase, migration `esquemas_eletricos`)
Só criações; nenhuma tabela existente foi alterada. O SQL fica no kit de testes (`sql/esquemas_eletricos.sql`).

- **Tabelas (todas com `oficina_id`):**
  - `esq_marcas`, `esq_modelos`, `esq_veiculos`;
  - `esq_sistemas` (`oficina_id` nulo = sistema padrão);
  - `esq_esquemas` (com `busca tsvector`), `esq_conectores`, `esq_pinos`, `esq_fusiveis`;
  - `esq_favoritos`, `esq_anotacoes`.
- **Chaves compostas `(id, oficina_id)`:** um filho nunca aponta para o pai de outra oficina. Apagar o pai apaga os filhos (`on delete cascade`).
- **Busca:** função `esq_buscar(of, q, lim)`.
  - Usa `unaccent` + `pg_trgm`, e é `security invoker` (o RLS vale).
  - Procura em marca, modelo, anos, motor, versão, sistema, título, descrição, etiquetas, conectores, pinos (função e cor) e fusíveis/relés.
  - Cada palavra precisa aparecer ou ser parecida (erro de digitação).
- **RLS:**
  - Catálogo: ler = membro da oficina (`fm_membro`); gravar = dono (`fm_dono`).
  - Sistemas padrão: só o admin da plataforma (`fm_admin`) muda.
  - Favoritos e anotações: só do próprio usuário (`user_id = auth.uid()`), e só dentro da oficina dele.
  - Anônimo: sem acesso.
- **Storage:** bucket privado `esquemas`.
  - Limite de 25 MB; só PDF, PNG, JPG e SVG.
  - Caminho `<oficina_id>/<id>-<marca>.<ext>`, mais a miniatura `...-min.jpg`.
  - Ver = membro (link assinado); enviar, trocar e apagar = dono.

## Como funciona no app
- **Tela inicial (2.57; navegação na 2.59):**
  - busca e, para o dono, um botão só: **Gerenciar** (+ Adicionar esquema, Importar pacote, Cadastro);
  - **navegar por Fabricantes → Modelos → Ano e versão**, com o caminho em cima ("Fabricantes › Volkswagen › Gol › 2009–2014") para voltar a qualquer passo;
  - se só há uma opção (um modelo, uma versão, um carro no ano), ela entra sozinha; voltar pelo caminho não pula de novo;
  - anos em botões ("Todos os anos", 2020, 2019…) quando o modelo tem mais de um ano;
  - fabricantes, modelos e versões sem esquema vão para o fim, mais apagados; sigla da marca só em letras;
  - Recentes (neste aparelho), Favoritos e Baixados ficam logo abaixo dos fabricantes;
  - a busca livre usa o servidor; sem internet, procura na cópia do aparelho.
- **Visualizador em modo foco (2.57):**
  - ocupa a tela toda: somem o topo e a barra de baixo do app;
  - barra fina em cima (voltar, título, favorito, ⋯) e embaixo (páginas, noite, tela cheia, **Pinos**). Um toque no desenho esconde as barras;
  - pinça, arrastar, toque duplo (aproxima no ponto), roda do mouse; zoom até 10×. Com zoom, só o pedaço que aparece é redesenhado nítido;
  - a próxima página do PDF já fica desenhada;
  - ⋯: brilho, zoom pelos botões, tela cheia, marcar ponto, anotação, baixar, anexar à O.S., editar (dono);
  - **gaveta** (embaixo em pé; do lado deitado) com Conectores, Anotações e Sobre. A alça aumenta ou diminui;
  - **pinos em tabela** (Pino | Cor | Função, com o valor embaixo; em tela larga, Valor numa coluna), com filtro quando há mais de 5 pinos ("12", "pino 12", "VD", "verde", "sonda");
  - aberto pela busca, a gaveta abre com os pinos que combinam destacados.
- **CSP do app:** imagens só de `blob:`/`data:`. Por isso o arquivo vem pelo link assinado (`connect-src *.supabase.co`) e é mostrado como `blob:`. SVG é mostrado sempre por `<img>`, para nenhum script de dentro do arquivo rodar.
- **Offline:**
  - "Baixar" guarda no IndexedDB o arquivo, a miniatura, os conectores, os pinos, os fusíveis do carro e as suas anotações;
  - o catálogo fica sempre guardado e aparece na hora (a internet atualiza logo depois);
  - os 3 últimos arquivos abertos ficam no aparelho (abrem na hora, até sem internet);
  - PDF sem miniatura: a da página 1 fica guardada no aparelho quando é aberto;
  - o service worker guarda o pdf.js num cache fixo (a versão está no nome da pasta).
- **Integração com a gestão:**
  - **Veículo do cliente:** botão "Ver esquemas". O carro do cliente fica ligado a um carro dos esquemas pelo campo `esqv`, no JSON. Quando ainda não está ligado, o app sugere os parecidos.
  - **O.S.:** "Ver esquemas elétricos" no ⋯. O esquema pode ser anexado à O.S. (`o.esqs`), e aparece no Resumo.
- **Apagar:** acontece na hora, com Desfazer (regra da 2.53). O arquivo só sai do servidor depois do tempo do Desfazer.

## Exportar para o Fima (2.69)
- **Onde:** Gerenciar → **Exportar para o Fima** (só o dono). "Exportar N esquemas novos" ou "Exportar todos".
- **O que gera:** `fima-esquemas-AAAA-MM-DD.zip` em Downloads, sem compressão, com uma pasta por carro:
  - os PDFs (da cópia do aparelho quando baixados; senão pelo link assinado);
  - o texto das folhas SVG (`<titulo>.txt`);
  - `Conectores, pinos, fusíveis e componentes.txt`;
  - `fima-esquemas.json` na raiz (o Fima usa para separar por carro e trocar a cópia antiga).
- Fotos (PNG/JPG) ficam de fora. Nenhum dado de cliente vai junto.
- Os "novos" ficam guardados no aparelho (`localStorage['fima_esq']`: id → caminho do arquivo, título e sistema).
- O código fica no `fima.js` (Ponte C). O contrato está no projeto do Fima, `docs/INTEGRACAO-GESTOR.md`.

## Oscilogramas (2.67)
- **Pacote:** um .zip com as folhas em SVG (e a PNG de mesmo nome, para a miniatura). Outros arquivos (ex.: o script do gerador) são ignorados. Não precisa de LEIA-ME.
- **O app reconhece** a folha pela faixa `OSCILOGRAMA` e lê do cabeçalho: `MODELO DO VEÍCULO` (ex.: "GM – 1.0 / 1.4 / 1.8 / 2.4 8V"), o detalhe do comando, `SISTEMA ELETRÔNICO` (sensores), `PÁGINA n/N`, os títulos dos painéis e os sinais ("Sinal do sensor de fase ▾").
- **No catálogo:** marca do cabeçalho (GM = Chevrolet), modelo **Oscilogramas**, motor "1.0 / 1.4 / 1.8 / 2.4 8V"; cada folha vira um esquema SVG "Oscilograma 1/2 · Fase e rotação (sincronismo)" no sistema **Oscilogramas** (padrão do banco desde a 2.67; se faltar, o importador cria na oficina).
- **Nos carros:** a página do carro mostra "Oscilogramas deste motor" quando a marca é a mesma, a cilindrada do carro está na lista do oscilograma e as válvulas batem (Celta 1.0 8V sim; Onix 1.0 turbo e Gol 1.0 8V não).
- **Etiquetas:** oscilograma, sinais (rotacao, fase, compressao…), tipo do sensor (hall), sincronismo e "4 dentes", para a busca.
- **Reimportar** o mesmo pacote atualiza as mesmas folhas (chave `osc-<modelo e detalhe>`).

## Dados técnicos dos componentes (2.58)
- Tabela `esq_componentes` (migration `esquemas_componentes`, só cria): um componente por linha, ligado ao carro.
  - Campos: `nome`, `sigla`, `tabelas` (jsonb: `[{titulo, colunas, linhas}]`), `notas`, `folha` e `pacote`.
  - RLS igual ao dos fusíveis: a oficina lê e só o dono grava. Apagar o carro leva junto (cascade).
- **De onde vêm, ao importar o pacote:**
  1. `"componentes"` no dados.json, no fiomar.json ou num `componentes.json`:
     `[{"nome":"Sensor de pressão absoluta — MAP","sigla":"MAP","folha":13,"tabelas":[{"titulo":"","colunas":["Item","Valor"],"linhas":[["Pino 62","Sinal"]]}],"notas":["…"]}]`
  2. Sem isso, das folhas cujo título tem "Dados técnicos" ou "Componentes" (SVG):
     - título vermelho em negrito = componente;
     - textos brancos em negrito = colunas;
     - textos da mesma altura = uma linha;
     - itálico = observação;
     - o carimbo de baixo fica de fora.
     - "MAP — pressão × tensão" logo depois do "… — MAP" vira outra tabela do mesmo componente, até na folha seguinte.
  - A revisão nova troca só os componentes daquele pacote.
- **No app:**
  - aba **Componentes** no carro: cada componente fechado, com a sigla, e filtro;
  - no visualizador, a gaveta mostra **"Nesta folha"** (pela sigla no título da folha ou por palavra do nome) e **"Outros do carro"**;
  - folha sem pinos e com componentes: o botão vira **Dados** e a gaveta abre nos componentes;
  - a busca acha os componentes (ex.: "MAP marcha lenta") e abre o carro com o componente aberto e a linha destacada;
  - ficam no catálogo, então funcionam sem internet.

## Novidades da 2.62: teste do circuito no Diagnóstico
- **Teste do circuito, passo a passo:** os pinos do teste aparecem em ordem (Referência 5 V / Alimentação → Massa → Sinal → Comando), com etiqueta, cor do fio, valor e como medir.
  - Sem valor no esquema, o app usa um valor **genérico** e escreve "genérico" ao lado: 5 V de referência 4,5 a 5,5 V; alimentação 11 a 14,5 V; queda na massa até 0,2 V; sinal do MAP, TPS, ECT/IAT e sonda; CKP indutivo de 2 fios 200 a 1.500 Ω.
  - A conclusão aparece conforme se mede:
    - sem alimentação → "não troque o sensor";
    - massa ruim;
    - sinal fora com alimentação e massa boas → "o suspeito é o sensor";
    - circuito bom.
- **Referência compartilhada:**
  - o pino de 5 V ou de massa que outro sensor também usa mostra "Também alimenta: …";
  - quando dois testes dão Fora e dividem o mesmo pino, o topo avisa para conferir essa linha primeiro.
- **Fusíveis e relés primeiro:** com sintoma de "não pega", "não gira" ou "morre", o topo mostra a lista dos fusíveis e relés da injeção, bomba, ignição e partida, com "Bom / Ruim". Ruim → "Resolva antes dos outros testes".
- **Fio de ponta a ponta:** quando a função do pino diz para onde o fio vai ("Sinal MAP → MAP B"), aparece a medida do fio inteiro (menos de 1 Ω, conectores soltos). Abre sozinho quando algo dá fora.
- **Scanner × multímetro:** no sinal em volts, campo "Scanner mostra". Se a diferença passa de 0,3 V (ou 10%), o app avisa que o sinal se perde no fio ou na UCE.
- **O valor certo neste modelo:** as medidas que deram OK em outras O.S. do mesmo carro do esquema aparecem como "Neste modelo: 1,2 V (2 medidas, 1,1 a 1,2)".
- **Laudo:** a conclusão de cada circuito, o scanner e os fusíveis conferidos.
- O banco não mudou. Para o pacote: escrever o destino na função do pino ("… → MAP B") liga o fio de ponta a ponta.

## Novidades da 2.61: Esquemas dentro do Diagnóstico
- **Topo do Diagnóstico:** mostra o esquema ligado ao carro e confere pelo **chassi**:
  - a montadora sai dos 3 primeiros caracteres, e o ano-modelo do 10º;
  - avisa se a marca, o ano ou a cilindrada (motor do cadastro) não batem com o esquema;
  - sem ligação, sugere "Ligar ao esquema?" com os carros parecidos (✓ quando o chassi confere).
  - O chassi não traz o código do motor de forma padronizada. Para separar motores do mesmo ano, vale o motor do cadastro.
- **Bloco "No esquema deste carro"** em cada teste de sensor ou atuador (MAP, MAF, ECT/IAT, TPS, sonda, bicos, bobina, CKP/CMP, detonação, bomba, canister, ventoinha, marcha lenta, módulo, carga):
  - fechado, mostra só um resumo de uma linha;
  - aberto, mostra os pinos (conector, número, cor do fio, função e valor), os valores medíveis dos componentes e o fusível do circuito.
- **Medir e salvar:** tocar na linha abre o multímetro.
  - Primeiro, "Fio confere?". Se o fio não confere, a medida fica **inconclusiva**, com o aviso para conferir o esquema antes de condenar a peça.
  - "Salvar no teste" grava a medida e marca o teste: Fora se alguma está fora, OK se todas estão dentro.
  - A medida mostra a última vez que o mesmo ponto foi medido neste carro.
  - Vai para o laudo: "Medido no esquema do carro: … — esperado … — dentro/acima/abaixo".
- **Código de falha → esquema:** P0105 mostra o chip "MAP · F12 10 A" e abre o componente. Um código com pino abre a folha já procurando o sensor.
- **Fusível do circuito** no cartão do componente: "Protegido por fusível F12 (10 A) · Caixa do motor".
- **Modo bancada** (⋯ do visualizador): gaveta alta, com os pinos e os valores em letra grande. Fica lembrado no aparelho.
- O banco não mudou.

## Novidades da 2.60
- **Multímetro:** a linha de componente ou de pino com valor elétrico (V, mV, Ω, kΩ, MΩ, A, mA, Hz, %, ms) tem o ícone do multímetro. Tocar na linha abre **Comparar medida**: digita o que mediu e o app diz se está dentro, no limite ou fora, e quanto passou.
  - lê "4,5 a 5,5 V", "0,5–4,5 V", "< 1 Ω", "menos de 0,2 Ω", "acima de 10 MΩ", "2,5 kΩ ± 10%", "600 a 1.200 Ω";
  - valor sozinho ("12 V", "2,5 kΩ a 20 °C") aceita 10% para mais ou para menos;
  - "2,4k" e "480 mV" são convertidos. Se a pessoa digitar 2400 numa tabela em kΩ, o app avisa que em Ω estaria dentro.
- **Componentes no Cadastro:** "+ Componente" e "Editar" na aba Componentes do carro e na página do carro no Cadastro. Os valores são texto, um por linha:
  - `item | valor`;
  - `## Título` começa outra tabela;
  - `Colunas: A | B | C` para tabela com mais colunas.
  - Apagar sai na hora, com Desfazer. Componente que veio de pacote é trocado quando o pacote ganha revisão nova.
- **Juntar duplicados** (Cadastro → Carros):
  - marcas: a que sai passa os modelos para a que fica, e modelos com o mesmo nome viram um só;
  - carros: esquemas, fusíveis e componentes passam para o que fica, e os carros dos clientes ligados ao que saiu também;
  - o app avisa sozinho "GM e Chevrolet parecem a mesma marca" e "… está cadastrado 2 vezes";
  - tudo com Desfazer.
- **Esquemas no Diagnóstico:** botão "Esquemas" no topo do diagnóstico do carro, que abre o módulo já com o carro e a O.S.
- **Vários pacotes de uma vez:** em "Importar pacote" dá para escolher vários .zip.
  - O app lê todos e mostra a lista, com "Novo" ou "Atualiza".
  - O mesmo pacote escolhido 2 vezes entra só uma, o último.
  - "Revisar" abre um pacote na tela de sempre. "Importar os N" grava um depois do outro, e o que der erro pode ser revisado e tentado de novo sem duplicar.

## Permissões (conferidas no banco e na tela)
| Ação | Dono | Mecânico | Outra oficina |
|---|---|---|---|
| Ver e buscar esquemas, pinos e fusíveis | ✔ | ✔ | ✘ |
| Favoritos e anotações (só os próprios) | ✔ | ✔ | ✘ |
| Cadastrar, mudar ou apagar catálogo e arquivos | ✔ | ✘ | ✘ |

## Testes
- `e2e-esq262.js` (kit): teste do circuito, referência compartilhada, fusíveis primeiro, fio de ponta a ponta, scanner e valor do modelo (2.62).
- `e2e-esq261.js` (kit): Diagnóstico com o esquema, chassi, medida no laudo, código → esquema e modo bancada (2.61).
- `e2e-esq260.js` (kit): multímetro, componentes no Cadastro, juntar, Diagnóstico e vários pacotes (2.60).
- `e2e-nav259.js` (kit): navegar por fabricante, modelo e ano (2.59).
- `e2e-comp258.js` (kit): dados dos componentes, com pacotes fictícios (2.58).
- `e2e-esq257.js` (kit): modo foco, pinos em tabela, tela inicial e velocidade (2.57).
- `e2e-esq254.js` (kit): o módulo inteiro, com dados **fictícios** (`esq-seed.js` e `esq-teste/`, gerados por `gera_esq_teste.py`). Esses dados vão só para o Supabase falso dos testes, nunca para o banco real.
- `sql/teste_esquemas_rls.sql` e `sql/teste_componentes_rls.sql`: regras do banco com usuários de teste. Rodam e desfazem tudo no fim (o dos componentes passou 7 de 7 em 28/11).
