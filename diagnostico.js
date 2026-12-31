/* Fio-Mar Gestor — Diagnóstico (motores gasolina, etanol e flex)
   Aba "Diagnóstico" na O.S. e item "Diagnóstico" no menu.
   Informe códigos de falha e sintomas; a ferramenta mostra o caminho rápido dos casos
   já resolvidos na oficina, as causas prováveis e os testes com os equipamentos da oficina.
   O defeito encontrado vira um caso no histórico e preenche o laudo técnico da O.S.
   Funciona sem internet de IA: tudo é calculado aqui no aparelho. */
(function (G) {
'use strict';
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

/* ================= EQUIPAMENTOS ================= */
const EQ={scan:'Scanner',osc:'Osciloscópio',amp:'Alicate amperímetro',mcomb:'Manômetro de combustível',mcomp:'Manômetro de compressão',mult:'Multímetro',vis:'Inspeção / manual',caneta:'Caneta de polaridade',vac:'Vacuômetro',fum:'Máquina de fumaça',leak:'Teste de vazamento de cilindro',co2:'Teste de CO₂ (junta)',arref:'Bomba de teste do arrefecimento',ir:'Termômetro infravermelho',moleo:'Manômetro de óleo',est:'Estetoscópio',banc:'Bancada de bicos'};
const EQ_DEFAULT=['scan','osc','mcomb','mcomp','mult','vis'];

/* ================= BIBLIOTECA DE TESTES ================= */
const T={
codes:['Ler códigos e freeze frame',['scan'],'Ler todos os módulos. Anotar códigos ativos e memorizados e o freeze frame (rotação, temperatura, carga, correções).','Sem códigos, ou códigos que expliquem o sintoma.'],
ft:['Correções de combustível (STFT + LTFT)',['scan'],'Motor quente. Anotar STFT e LTFT em marcha lenta e a 2.500 rpm estável. Use a calculadora de correção.','Soma entre −10% e +10%. Positivo = mistura pobre; negativo = rica.'],
misf:['Contador de falhas por cilindro',['scan'],'Ver o contador de falhas por cilindro em marcha lenta e rodando com carga.','Zero ou quase zero em todos os cilindros.'],
ect:['Temperatura do motor no scanner',['scan'],'Comparar a leitura do sensor de temperatura com a temperatura real, com motor frio e quente.','Frio: igual à temperatura ambiente. Quente: 85–105 °C.'],
rpmcrank:['RPM durante a partida',['scan'],'Ver a rotação no scanner enquanto dá partida.','Acima de ~150 rpm. Zero = sem sinal do sensor de rotação.'],
map:['Sensor MAP',['scan'],'Ler o MAP com chave ligada e motor desligado, depois em marcha lenta quente.','Desligado ≈ 100 kPa ao nível do mar (cai com a altitude). Marcha lenta 25–40 kPa.'],
maf:['Sensor MAF (g/s)',['scan'],'Ler g/s em marcha lenta quente e numa acelerada rápida.','Marcha lenta ≈ 1,5–2,5 g/s por litro de cilindrada; sobe junto com a rotação.'],
tps:['Varredura do TPS / pedal',['osc'],'Osciloscópio no sinal do TPS. Borboleta a cabo com TPS separado: 1 sinal. Corpo de borboleta eletrônico: os 2 sinais do sensor de dentro do corpo (TPS1 e TPS2). Pedal eletrônico: as 2 pistas do pedal (APP1 e APP2). Abrir e fechar devagar.','Sinal liso, sem degraus nem quedas a zero. Fechado ≈ 0,5 V (0,3–0,9); aberto ≈ 4,5 V (4,0–4,8). Sinais duplos mudam juntos: um pode subir e o outro descer (espelhado) ou ser a metade do outro, conforme a montadora.'],
o2:['Sonda lambda pré-catalisador',['osc','scan'],'Motor quente a 2.500 rpm. Osciloscópio (ou gráfico do scanner) no sinal da sonda.','Oscila entre 0,1 e 0,9 V várias vezes por segundo, com subidas e descidas rápidas.'],
o2post:['Sonda pós-catalisador',['scan','osc'],'Comparar a sonda pré e a pós com motor quente.','Pós-cat estável entre 0,45 e 0,7 V enquanto a pré oscila.'],
idle:['Marcha lenta desejada x real',['scan'],'Comparar RPM desejada e real e a abertura do atuador de marcha lenta, ligando AC, faróis e esterçando.','Real acompanha a desejada; abertura do atuador dentro do normal.'],
vvt:['Comando variável desejado x real',['scan'],'Ler o ângulo desejado e o real do comando acelerando.','Real acompanha o desejado em poucos graus.'],
fan:['Acionar ventoinha',['scan'],'Acionar as velocidades pelo scanner e anotar a temperatura em que liga sozinha.','Liga pelo scanner e sozinha perto de 95–105 °C (varia).'],
pumpact:['Acionar bomba de combustível',['scan'],'Acionar pelo scanner ou ouvir ao ligar a chave (2–3 s).','Bomba funciona e desliga.'],
imob:['Imobilizador',['scan'],'Ver o status do imobilizador e os códigos de chave.','Chave reconhecida, sem bloqueio.'],
relearn:['Reaprendizado da borboleta',['scan'],'Depois de limpar, fazer o procedimento de reaprendizado da montadora.','Marcha lenta estável depois do procedimento.'],
coldstart:['Partida a frio (flex)',['scan'],'Ver no scanner o percentual de etanol aprendido e a temperatura. Testar a bomba e a válvula do tanquinho ou o aquecimento dos injetores.','Percentual coerente com o combustível do tanque. Sistema de partida a frio atuando abaixo de ~15–20 °C.'],
boost:['Pressão do turbo desejada x real',['scan'],'Ler a pressão de turbo desejada e a real em aceleração forte.','Real acompanha a desejada.'],
ckpcmp:['Sincronismo CKP x CMP',['osc'],'Dois canais: rotação (CKP) e fase (CMP) na partida ou marcha lenta. Comparar a falha da roda fônica com o pulso de fase.','Mesma relação do padrão do motor. Deslocado = ponto fora ou distribuição esticada.'],
relcomp:['Compressão relativa (corrente de partida)',['osc+amp'],'Alicate no cabo da bateria. Desabilitar a injeção e dar partida. Comparar a altura dos picos de corrente.','Picos com a mesma altura (variação até ~10%). Pico mais baixo = cilindro com menos compressão.'],
ign:['Forma de onda da ignição',['osc'],'Ponta no primário (ou captador no secundário) de cada bobina, em marcha lenta e acelerando.','Tempo de queima de ~1–2 ms, linha de queima estável e parecida entre os cilindros.'],
injwave:['Forma de onda do injetor',['osc'],'Ponta no fio de comando do injetor em marcha lenta. Comparar todos.','Pulso limpo e pico de desligamento parecido entre os injetores. Pico baixo ou ausente = bobina do injetor ruim.'],
pumpcur:['Corrente da bomba de combustível',['osc+amp'],'Alicate no fio da bomba com motor funcionando.','Ondulação regular. Corrente típica 4–8 A. Alta = bomba forçando; irregular = coletor da bomba gasto.'],
knock:['Sinal do sensor de detonação',['osc'],'Osciloscópio no sinal. Bater de leve no bloco perto do sensor.','Sinal aparece a cada batida. Torque de fixação correto.'],
ripple:['Ondulação do alternador',['osc'],'Osciloscópio em AC na bateria, motor a 2.000 rpm com carga ligada.','Ondulação uniforme e baixa (até ~0,5 V pico a pico). Irregular = diodo com defeito.'],
can:['Rede CAN',['osc','mult'],'Bateria desligada: resistência entre os pinos 6 e 14 do conector OBD. Chave ligada: CAN-H e CAN-L.','≈ 60 Ω. CAN-H 2,5–3,5 V e CAN-L 1,5–2,5 V, espelhados.'],
fpress:['Pressão de combustível',['mcomb'],'Manômetro na linha ou na válvula do rail. Medir com chave ligada e em marcha lenta.','Com regulador no retorno: 2,5–3,0 bar em marcha lenta. Sem retorno: 3,5–4,0 bar. Conferir especificação.'],
fhold:['Retenção de pressão',['mcomb'],'Desligar o motor e acompanhar o manômetro por 5 a 10 minutos.','Pressão se mantém, com queda lenta. Queda rápida = injetor pingando, regulador ou válvula de retenção da bomba.'],
faccel:['Pressão em aceleração',['mcomb'],'Manômetro visível; acelerar forte, ou rodar com o manômetro preso no para-brisa.','Pressão se mantém. Queda = bomba fraca ou filtro entupido.'],
fflow:['Vazão da bomba',['mcomb'],'Desviar a saída para uma proveta e acionar a bomba por tempo marcado.','Conferir a especificação. Referência comum: acima de ~1 L/min.'],
freg:['Regulador de pressão',['mcomb'],'Em sistemas com regulador ligado ao coletor: tirar a mangueira de vácuo do regulador em marcha lenta.','Pressão sobe cerca de 0,5 bar. Combustível na mangueira = diafragma furado.'],
compdry:['Compressão a seco',['mcomp'],'Motor quente, todas as velas fora, borboleta toda aberta, injeção desligada. 4 a 6 compressões por cilindro.','8,5–14 bar (120–200 psi), conforme o motor. Diferença máxima entre cilindros: 10%.'],
swapcoil:['Trocar a bobina de cilindro',['scan'],'Troque a bobina do cilindro com falha pela de outro cilindro. Apague os códigos e rode o carro de novo, olhando o contador de falhas.','A falha mudou de cilindro junto com a bobina = bobina com defeito (marque Fora). A falha ficou no mesmo cilindro = bobina boa (marque OK).'],
swapplug:['Trocar a vela de cilindro',['scan'],'Troque a vela do cilindro com falha pela de outro cilindro. Apague os códigos e rode o carro de novo, olhando o contador de falhas.','A falha mudou de cilindro junto com a vela = vela com defeito (marque Fora). A falha ficou no mesmo cilindro = vela boa (marque OK).'],
swapinj:['Trocar o injetor de cilindro',['scan'],'Troque o injetor do cilindro com falha pelo de outro cilindro. Apague os códigos e rode o carro de novo, olhando o contador de falhas.','A falha mudou de cilindro junto com o injetor = injetor com defeito (marque Fora). A falha ficou no mesmo cilindro = injetor bom (marque OK).'],
injbal:['Balanceamento dos bicos (queda de pressão)',['mcomb+scan','mcomb'],'Manômetro instalado, motor desligado. Ligue a ignição para pressurizar. Acione um bico de cada vez pelo mesmo tempo (scanner ou aparelho de pulso) e anote quanto a pressão caiu em cada um.','Quedas parecidas entre os bicos: diferença de até ~10%. Cai menos = bico entupido; cai mais = bico vazando ou abrindo demais.'],
pwrbal:['Balanço de potência (cortar cilindro)',['scan','vis'],'Motor quente em marcha lenta estável (ou a 1.500 rpm). Corte um cilindro de cada vez (pelo scanner ou tirando o conector do bico) e anote quanto a rotação caiu.','Todos derrubam a rotação parecido. Cilindro que quase não derruba (menos de ~70% da maior queda) = cilindro fraco: compressão, faísca ou bico.'],
injbench:['Bicos na bancada (vazão e leque)',['banc'],'Na bancada de limpeza: estanqueidade (1 minuto com pressão, sem pulsar), leque e vazão de todos juntos pelo mesmo tempo.','Vazão igual entre os bicos (diferença de até ~5%), leque cônico e bem pulverizado, sem pingar em 1 minuto. Fora disso: limpar e testar de novo; se continuar, trocar o bico.'],
injcur:['Corrente do bico (rampa)',['osc+amp'],'Alicate de baixa corrente no fio do bico ligado ao osciloscópio, motor em marcha lenta. Comparar todos os bicos.','A corrente sobe em rampa (≈ 1 A no bico de alta impedância) e mostra um pequeno “dente” quando a agulha abre. Sem o dente = agulha presa; corrente alta demais = bobina do bico em curto.'],
o2resp:['Resposta da sonda lambda',['osc','scan'],'Motor quente a 2.500 rpm. Acelere rápido (mistura fica rica) e depois puxe uma mangueira de vácuo (fica pobre), olhando o sinal da sonda.','Rica: sobe acima de 0,8 V. Pobre: cai abaixo de 0,2 V. A troca leva menos de ~100–300 ms. Sonda lenta ou que não chega aos extremos = sonda gasta ou contaminada.'],
o2heat:['Aquecedor da sonda lambda',['mult','scan'],'Conector da sonda solto: medir a resistência do aquecedor (em geral os 2 fios da mesma cor). Com a ignição ligada, conferir 12 V no conector do chicote.','Resistência baixa e sem interrupção (em geral de 2 a 15 Ω; veja o manual) e 12 V no chicote. Aquecedor aberto = sonda demora a funcionar e acende a luz (P0135, P0141).'],
wbo2:['Sonda banda larga (5 fios)',['scan'],'Scanner com motor quente: ver o lambda (ou a relação ar/combustível) da sonda em marcha lenta, acelerando forte e soltando o acelerador.','Marcha lenta ≈ lambda 1,00 (0,98–1,02). Acelerando forte fica abaixo de 1 (rica); soltando (corte de combustível) vai bem acima de 1 (pobre).'],
evap:['Válvula do canister (purga)',['vac','scan','vis'],'Com a válvula desligada, aplique vácuo (bomba manual ou mangueira ligada na admissão): não pode passar. Depois acione a válvula (scanner ou 12 V): tem que dar clique e abrir.','Desligada: fechada, segura o vácuo. Acionada: abre. Travada aberta = mistura rica e lenta ruim depois de abastecer, partida difícil com motor quente.'],
iatect:['Temperatura do ar × do motor (motor frio)',['scan'],'Depois de horas parado (de manhã, motor frio), ligue só a ignição e veja no scanner a temperatura do ar (IAT) e a do motor (ECT).','As duas perto da temperatura ambiente, com diferença de até 3–5 °C. Diferença maior = sensor com defeito ou fiação com mau contato.'],
advload:['Avanço de ignição e carga no scanner',['scan'],'Motor quente em marcha lenta, sem ar e sem faróis. Ver o avanço de ignição (°) e a carga calculada (%).','Avanço estável, na faixa do carro (em geral 5–20° na lenta), e carga calculada baixa (em geral 15–35%). Avanço baixo ou pulando = detonação ou sinal de rotação ruim. Carga alta = entrada de ar, motor fraco ou ponto atrasado.'],
iacpos:['Posição da marcha lenta (passos / %)',['scan'],'Motor quente em marcha lenta, sem consumidores. Ver os passos do motor de passo (ou o % de abertura da borboleta eletrônica). Ligar o ar e ver se corrige.','Dentro da faixa do carro e estável; sobe um pouco com o ar ligado. Muito alto = borboleta suja ou passagem de ar restrita. Muito baixo = entrada falsa de ar.'],
flexad:['Adaptação flex (% de etanol)',['scan'],'Ver no scanner o % de etanol aprendido (ou a adaptação de combustível) e comparar com o que está no tanque.','% coerente com o tanque (gasolina comum ≈ 30% de etanol; só etanol ≈ 100%). Diferente = adaptação errada: rodar para reaprender (ou resetar pelo scanner) e conferir sonda e combustível.'],
ecugnd:['Alimentação e massas da ECU',['mult'],'Motor ligado com consumidores (faróis, ventoinha): medir a queda de tensão entre cada massa da ECU e o negativo da bateria. Na partida: medir a tensão nos pinos de alimentação da ECU.','Massas: até 0,1 V. Alimentação: 12 V com a ignição ligada; na partida não cai abaixo de ~9,6 V. Massa ruim = falhas “fantasmas” em vários sensores ao mesmo tempo.'],
gdirail:['Pressão do rail (injeção direta)',['scan'],'Scanner: comparar a pressão desejada e a real do rail em marcha lenta, a 3.000 rpm e numa acelerada forte.','A real acompanha a desejada, com diferença pequena. Real abaixo = bomba de alta (ou o came que a aciona), válvula reguladora ou bomba de baixa fraca. Real alta e parada = sensor do rail ou válvula reguladora.'],
compwet:['Compressão molhada',['mcomp'],'No cilindro baixo, colocar uma colher de óleo e medir de novo.','Sobe bastante = anéis. Não muda = válvula ou junta.'],
leak:['Vazamento de cilindro',['leak'],'Cilindro no PMS de compressão, ar comprimido pelo furo da vela.','Até 10–15%. Ar no escape = válvula de escape; na admissão = válvula de admissão; no cárter = anéis; bolhas no radiador = junta ou cabeçote.'],
vacidle:['Vácuo em marcha lenta',['vac'],'Vacuômetro direto no coletor, motor quente.','17–21 inHg estável. Baixo e estável = ponto atrasado ou entrada de ar; ponteiro batendo = válvula.'],
vac2500:['Vácuo a 2.500 rpm (escape entupido)',['vac'],'Manter 2.500 rpm por um minuto.','Vácuo igual ou acima da marcha lenta. Caindo aos poucos = catalisador ou escapamento entupido.'],
smoke:['Teste de fumaça na admissão',['fum'],'Injetar fumaça no coletor com motor desligado.','Nenhuma saída de fumaça. Procurar em mangueiras, juntas, PCV e servo-freio.'],
co2:['Teste de CO₂ no arrefecimento',['co2'],'Reagente no gargalo do reservatório com motor quente.','Reagente não muda de cor. Mudou = gás de combustão no arrefecimento (junta ou cabeçote).'],
coolpress:['Teste de pressão do arrefecimento',['arref'],'Pressurizar o sistema na pressão da tampa (≈ 1,0–1,4 bar) e testar a tampa.','Pressão se mantém por 15 min. Tampa abre na pressão marcada.'],
irtemp:['Temperaturas com termômetro IR',['ir'],'Medir mangueira superior, inferior e várias partes do radiador enquanto o motor aquece.','Mangueira superior esquenta quando o termostato abre; radiador com temperatura uniforme.'],
oilpress:['Pressão de óleo',['moleo'],'Manômetro no lugar do interruptor de óleo. Medir quente em marcha lenta e a 3.000 rpm.','Marcha lenta quente ≥ 1 bar; 3.000 rpm 3–5 bar.'],
stetho:['Localizar ruído',['est','vis'],'Estetoscópio (ou chave de fenda longa) no cabeçote, bloco, alternador, bomba d’água e tensores, variando a rotação.','Origem isolada. Ruído que some ao retirar a correia = acessório.'],
bat:['Bateria: repouso, partida e carga',['mult'],'Medir em repouso (parado > 1 h), durante a partida e com motor ligado.','12,6 V em repouso; ≥ 9,6 V na partida; 13,8–14,7 V ligado.'],
drop:['Queda de tensão',['mult'],'Multímetro nas duas pontas do mesmo cabo, com o circuito funcionando.','Positivo da partida ≤ 0,5 V; massas ≤ 0,3 V; massa de sensor ≤ 0,1 V.'],
draw:['Corrente de fuga',['mult'],'Amperímetro em série no negativo, portas fechadas; esperar os módulos dormirem (5–30 min).','Abaixo de 50 mA. Acima: medir a queda de tensão sobre cada fusível para achar o circuito.'],
refgnd:['Referência 5 V e massa dos sensores',['mult'],'Medir a referência no conector com chave ligada e a massa contra o negativo da bateria.','Referência 4,9–5,1 V. Massa ≤ 0,1 V.'],
res:['Resistência do componente',['mult'],'Medir o componente desconectado e comparar com a especificação.','Ver aba Valores (injetor 12–16 Ω, bobina primário 0,4–2 Ω, sensor de temperatura etc.).'],
noid:['Pulso dos injetores na partida',['caneta','osc'],'Caneta de polaridade ou osciloscópio no conector do injetor durante a partida.','Pulso em todos os injetores.'],
spark:['Teste de faísca',['vis'],'Centelhador em cada bobina durante a partida. Nunca deixar a bobina disparar sem carga.','Faísca forte e azulada em todos os cilindros.'],
oilvis:['Inspeção do óleo',['vis'],'Nível, aparência e cheiro na vareta e na tampa de óleo.','Nível certo, sem borra, sem emulsão (“maionese”), sem cheiro forte de combustível, sem limalha.'],
coolvis:['Inspeção do arrefecimento',['vis'],'Nível no reservatório com motor frio e aparência do líquido.','Nível certo, sem óleo, sem bolhas com o motor funcionando.'],
belt:['Correias, tensores e polias',['vis'],'Ver desgaste, trincas e tensão; girar as polias à mão sem a correia.','Correia sem trincas, tensor firme, polias sem folga ou ruído.'],
plugs:['Inspeção das velas',['vis'],'Retirar e comparar cor e folga de todas.','Marrom-clara, folga certa. Preta = rico; oleada = óleo na câmara; branca = pobre ou superaquecida.'],
leaksvis:['Procurar vazamentos',['vis'],'Motor limpo; procurar óleo, água e combustível na tampa de válvulas, retentores, cárter, mangueiras e bomba d’água.','Sem vazamentos.'],
mounts:['Coxins do motor e do câmbio',['vis'],'Observar o motor acelerando em vazio e engatando.','Movimento pequeno, sem batida. Borracha sem trincas.'],
exhvis:['Escapamento',['vis'],'Procurar vazamentos (marcas pretas, ruído) e observar a cor da fumaça.','Sem vazamento antes das sondas. Sem fumaça com motor quente.'],
tbvis:['Corpo de borboleta',['vis'],'Retirar a mangueira e olhar a borboleta e o canal de marcha lenta.','Limpo. Carvão na borda da borboleta altera a marcha lenta.'],
airfilter:['Filtro de ar e dutos',['vis'],'Conferir o filtro e os dutos depois do MAF.','Filtro limpo; dutos sem trincas e bem presos.'],
blowby:['Blow-by e PCV',['vis'],'Motor quente em marcha lenta: soltar a tampa de óleo e observar. Conferir a válvula PCV.','Pouco vapor e leve vácuo. Muita fumaça pulsando = anéis ou pistão gastos.'],
timingmk:['Conferir ponto da distribuição',['vis'],'Girar o motor pela polia e conferir as marcas (ou ferramenta de travamento).','Marcas alinhadas. Correia ou corrente sem folga excessiva.'],
turnhand:['Girar o motor pela polia',['vis'],'Chave desligada; girar o virabrequim com catraca.','Gira livre, com resistência só da compressão. Travado = motor calçado ou com água no cilindro.'],
oilcons:['Controle de consumo de óleo',['vis'],'Completar o nível, marcar e medir de novo depois de 1.000 km.','Consumo dentro do que o manual aceita.'],
/* 2.62.1: freios e ABS (códigos C) */
wsslive:['Velocidade das 4 rodas no scanner',['scan'],'No módulo do ABS, ver a velocidade de cada roda andando devagar e em reta (ou girando a roda no elevador).','As 4 rodas mostram quase a mesma velocidade. Uma em zero ou pulando = sensor, anel ou chicote daquela roda.'],
wssres:['Sensor de roda: resistência ou alimentação',['mult'],'Soltar o conector do sensor da roda indicada. Passivo (2 fios, sem alimentação): medir a resistência. Ativo: chave ligada, medir a alimentação no conector do chicote.','Passivo: em geral 800 a 2.500 Ω e igual às outras rodas. Ativo: 8 a 12 V na alimentação. Aberto ou muito diferente = sensor ou fio.'],
wssvis:['Sensor de roda e anel de leitura',['vis'],'Tirar a roda indicada. Ver o sensor (limalha, trinca, fixação), o anel ou ímã do rolamento (dentes quebrados, ferrugem, sujeira) e a folga do rolamento.','Sensor limpo e bem preso, anel inteiro e limpo, rolamento sem folga.'],
absfus:['Fusíveis, relé e massa do ABS',['mult'],'Conferir os fusíveis da bomba e das válvulas do ABS (costumam ser de 25 a 60 A). Medir 12 V nos pinos de alimentação do módulo e a queda na massa.','Fusíveis bons, 12 V na alimentação e menos de 0,1 V de queda na massa do módulo.'],
absact:['Teste de atuação do ABS no scanner',['scan'],'No módulo do ABS, acionar a bomba e as válvulas de cada roda (carro no elevador, alguém girando a roda).','Bomba funciona e cada válvula age na roda certa. Sem atuação = alimentação ou unidade hidráulica.'],
brkfl:['Fluido de freio, pastilhas e interruptor',['vis'],'Ver o nível do fluido, o sensor de nível, as pastilhas e o interruptor do pedal de freio.','Nível certo, pastilhas com espessura, luz do freio acende e apaga com o pedal.'],
fuelq:['Qualidade do combustível',['vis'],'Coletar amostra. Teste de proveta para o teor de etanol na gasolina; ver água e sujeira.','Teor de etanol dentro do permitido pela ANP; sem água nem sedimentos.']
};
const TESTS={};Object.keys(T).forEach(k=>{const v=T[k];TESTS[k]={id:k,n:v[0],eq:v[1],como:v[2],esp:v[3]};});

/* ================= CÓDIGOS ================= */
const DCODES=[
['P0010','Solenoide do comando variável (VVT) — circuito, banco 1',2,'Falha elétrica no circuito da válvula solenoide do VVT.',['Solenoide VVT aberta ou em curto','Chicote ou conector','Driver da ECU'],['res','vvt','refgnd']],
['P0011','Comando de admissão avançado demais, banco 1',2,'O ângulo real do comando não acompanha o pedido pela ECU.',['Óleo sujo, baixo ou de viscosidade errada','Solenoide VVT travada ou tela filtrante entupida','Variador de fase com defeito','Distribuição esticada ou fora de ponto'],['oilvis','vvt','ckpcmp','timingmk']],
['P0016','Correlação virabrequim x comando, banco 1',3,'Sinais de rotação e fase fora da relação esperada. O ponto pode estar errado.',['Corrente esticada ou tensor gasto','Correia dentada pulou dente','Variador VVT travado','Roda fônica ou sensor danificados'],['ckpcmp','timingmk','vvt','oilvis']],
['P0087','Pressão do rail de combustível baixa',3,'A pressão no rail ficou abaixo da pedida.',['Filtro de combustível entupido','Bomba de combustível fraca','Bomba de alta pressão gasta (injeção direta)','Sensor de pressão do rail'],['fpress','faccel','fflow','pumpcur']],
['P0100','Sensor MAF — circuito',2,'Falha elétrica no circuito do medidor de massa de ar.',['Conector solto ou oxidado','Falta de alimentação ou massa','Sensor MAF queimado'],['refgnd','maf','airfilter']],
['P0101','Sensor MAF — faixa/desempenho',2,'A leitura do MAF não bate com o calculado por rotação, borboleta e MAP.',['MAF sujo','Entrada falsa de ar','Filtro de ar obstruído','Sensor MAF degradado'],['maf','airfilter','smoke','ft']],
['P0102','Sensor MAF — sinal baixo',2,'Sinal do MAF abaixo do mínimo.',['Falta de alimentação ou massa','Fio de sinal aberto','Sensor MAF queimado'],['refgnd','maf']],
['P0106','Sensor MAP — faixa/desempenho',2,'A pressão do coletor lida não condiz com a carga do motor.',['Mangueira do MAP rachada ou solta','Entrada falsa de ar','Ponto da distribuição fora','Sensor MAP descalibrado'],['map','vacidle','smoke','timingmk']],
['P0107','Sensor MAP — sinal baixo',2,'Sinal do MAP abaixo do limite.',['Falta da referência de 5 V','Sinal em curto com massa','Sensor MAP com defeito'],['refgnd','map']],
['P0108','Sensor MAP — sinal alto',2,'Sinal do MAP acima do limite.',['Massa do sensor aberta','Sinal em curto com 5 V','Mangueira do MAP rachada ou solta'],['refgnd','map']],
['P0113','Sensor de temperatura do ar — sinal alto',1,'Circuito aberto: o scanner mostra cerca de −40 °C.',['Conector solto','Fio aberto','Sensor de temperatura do ar aberto'],['res','refgnd']],
['P0117','Sensor de temperatura do motor — sinal baixo',2,'Sinal em curto com massa: o scanner mostra temperatura muito alta.',['Sensor de temperatura em curto','Fio de sinal encostando na massa','Água no conector'],['ect','res']],
['P0118','Sensor de temperatura do motor — sinal alto',2,'Circuito aberto: scanner mostra cerca de −40 °C. Ventoinha pode ficar ligada direto e a partida fica difícil.',['Conector solto ou oxidado','Fio aberto','Sensor de temperatura aberto'],['ect','res','refgnd']],
['P0121','Sensor TPS — faixa/desempenho',2,'O TPS não acompanha a rotação ou o MAP.',['Pista do TPS gasta','Corpo de borboleta sujo','Mau contato no conector'],['tps','tbvis','relearn']],
['P0122','Sensor TPS — sinal baixo',2,'Sinal do TPS abaixo do limite.',['Falta da referência de 5 V','Sinal em curto com massa','Sensor TPS aberto'],['refgnd','tps']],
['P0123','Sensor TPS — sinal alto',2,'Sinal do TPS acima do limite.',['Massa do sensor aberta','Sinal em curto com 5 V','Sensor TPS com defeito'],['refgnd','tps']],
['P0128','Temperatura do motor abaixo da regulagem',1,'O motor demora demais para chegar à temperatura de trabalho.',['Termostato travado aberto','Sensor de temperatura lendo errado','Ventoinha ligada direto'],['ect','irtemp','fan']],
['P0130','Sonda lambda B1S1 — circuito',2,'Falha no circuito da sonda antes do catalisador.',['Sonda lambda com defeito','Chicote derretido no escapamento','Conector oxidado'],['o2','exhvis','refgnd']],
['P0133','Sonda lambda B1S1 — resposta lenta',2,'A sonda demora para alternar entre rico e pobre.',['Sonda lambda envelhecida ou contaminada','Vazamento no escapamento','Mistura desequilibrada'],['o2','exhvis','ft']],
['P0134','Sonda lambda B1S1 — sem atividade',2,'Sinal parado em torno de 0,45 V.',['Sonda lambda com defeito','Aquecedor da sonda queimado','Fio de sinal aberto'],['o2','res']],
['P0135','Aquecedor da sonda B1S1 — circuito',1,'Falha no resistor de aquecimento da sonda dianteira.',['Aquecedor da sonda queimado','Fusível ou relé','Chicote aberto'],['res','refgnd']],
['P0136','Sonda pós-catalisador B1S2 — circuito',1,'Falha no circuito da sonda depois do catalisador.',['Sonda pós-catalisador com defeito','Chicote danificado','Conector oxidado'],['o2post','exhvis']],
['P0141','Aquecedor da sonda B1S2 — circuito',1,'Falha no aquecimento da sonda pós-catalisador.',['Aquecedor da sonda queimado','Fusível ou relé','Chicote aberto'],['res']],
['P0171','Mistura pobre, banco 1',2,'A ECU está adicionando combustível demais para compensar (correção total acima de ~+25%).',['Entrada falsa de ar','MAF sujo','Pressão de combustível baixa','Injetor entupido','Vazamento no escapamento'],['ft','fpress','faccel','fflow','injwave','maf','smoke','vacidle','exhvis']],
['P0172','Mistura rica, banco 1',2,'A ECU está tirando combustível para compensar (correção total abaixo de ~−25%).',['Pressão de combustível alta','Injetor pingando','Sensor de temperatura lendo frio','Filtro de ar obstruído','Purga do canister presa aberta'],['ft','fpress','fhold','freg','ect','o2','airfilter']],
['P0174','Mistura pobre, banco 2',2,'Igual ao P0171, no banco 2. P0171 + P0174 juntos indicam causa comum aos dois bancos.',['Entrada falsa de ar','MAF sujo','Pressão de combustível baixa','Injetor entupido'],['ft','fpress','maf','smoke']],
['P0175','Mistura rica, banco 2',2,'Igual ao P0172, no banco 2.',['Pressão de combustível alta','Injetor pingando','Sensor de temperatura lendo frio'],['ft','fpress','fhold','ect']],
['P0217','Superaquecimento do motor',3,'Temperatura acima do limite. Desligar o motor para não empenar o cabeçote.',['Nível baixo ou vazamento','Ventoinha não liga','Termostato travado fechado','Bomba d’água','Junta do cabeçote queimada'],['coolvis','leaksvis','fan','irtemp','coolpress','co2','oilvis']],
['P0230','Bomba de combustível — circuito primário',3,'Falha no circuito de comando do relé ou módulo da bomba.',['Relé da bomba','Fusível','Chicote aberto','Interruptor inercial acionado'],['pumpact','drop','fpress']],
['P0234','Sobrepressão do turbo',3,'Pressão de turbo acima do limite.',['Wastegate presa fechada','Atuador ou solenoide do turbo','Mangueira de controle invertida ou entupida'],['boost']],
['P0299','Turbo abaixo da pressão',2,'Pressão de turbo abaixo do pedido.',['Vazamento em mangueira ou intercooler','Wastegate presa aberta','Turbina gasta','Válvula de alívio vazando'],['boost','smoke']],
['P0300','Falha de combustão em vários cilindros',3,'Falhas em mais de um cilindro. Luz de injeção piscando = catalisador sendo danificado.',['Entrada falsa de ar','Pressão de combustível baixa','Velas e cabos gastos','Combustível adulterado','Compressão baixa','Ponto da distribuição fora'],['misf','ft','fpress','fuelq','plugs','ign','relcomp','compdry','smoke','timingmk']],
['P0320','Sinal de rotação do motor (ignição) — circuito',3,'A ECU não recebe o sinal de rotação/referência de ignição. O motor pode não pegar ou desligar rodando.',['Sensor de rotação com defeito','Roda fônica danificada','Chicote aberto ou em curto','Folga ou limalha no sensor'],['rpmcrank','res','ckpcmp','refgnd']],
['P0321','Sinal de rotação do motor (ignição) — faixa/desempenho',2,'O sinal de rotação/referência de ignição está irregular: pulsos faltando, extras ou com ruído. Pode causar falhas, trancos e o motor apagar.',['Sensor de rotação com defeito','Roda fônica danificada ou suja','Interferência no chicote (cabos de vela, massa ruim)','Folga ou limalha no sensor','Conector com mau contato'],['ckpcmp','rpmcrank','res','drop','ign']],
['P0322','Sinal de rotação do motor (ignição) — sem sinal',3,'Nenhum pulso de rotação/ignição chega à ECU. O motor gira e não pega.',['Sensor de rotação com defeito','Chicote aberto','Falta de alimentação do sensor','Roda fônica danificada'],['rpmcrank','refgnd','res','ckpcmp']],
['P0341','Sensor de fase (CMP) — faixa/desempenho',2,'Sinal de fase irregular ou fora de posição em relação à rotação.',['Ponto da distribuição fora','Sensor de fase com defeito','Roda de fase danificada','Interferência no chicote'],['ckpcmp','timingmk','refgnd']],
['P0115','Sensor de temperatura do motor — circuito',2,'Falha elétrica no circuito do sensor de temperatura do motor.',['Sensor de temperatura com defeito','Conector oxidado','Chicote aberto ou em curto'],['ect','res','refgnd']],
['P0116','Sensor de temperatura do motor — faixa/desempenho',2,'A temperatura lida não condiz com o tempo de funcionamento do motor.',['Sensor de temperatura lendo errado','Termostato travado aberto','Nível baixo de líquido de arrefecimento'],['ect','irtemp','coolvis']],
['P0125','Temperatura insuficiente para malha fechada',1,'O motor demora para chegar à temperatura de trabalho da sonda lambda.',['Termostato travado aberto','Sensor de temperatura lendo errado'],['ect','irtemp']],
['P0401','EGR — fluxo insuficiente',2,'A ECU não viu o efeito esperado ao abrir a válvula EGR.',['Válvula EGR carbonizada','Dutos da EGR entupidos','Solenoide de controle da EGR'],['map','vacidle','res']],
['P0500','Sensor de velocidade do veículo',2,'Sem sinal de velocidade ou sinal incoerente.',['Sensor de velocidade com defeito','Chicote','Módulo ABS (quando o sinal vem dele)'],['codes','refgnd','res']],
['P0700','Sistema da transmissão automática — falha registrada',2,'A ECU do motor avisa que o módulo do câmbio tem código registrado.',['Falha registrada no módulo do câmbio'],['codes']],
['P0325','Sensor de detonação — circuito',1,'Falha no circuito do sensor de detonação.',['Sensor de detonação solto','Chicote danificado','Sensor de detonação com defeito'],['knock','res']],
['P0327','Sensor de detonação — sinal baixo',1,'Sinal do sensor de detonação abaixo do esperado.',['Sensor de detonação solto','Fio em curto com massa','Sensor de detonação com defeito'],['knock']],
['P0335','Sensor de rotação (CKP) — circuito',3,'Sem sinal de rotação: o motor gira e não pega, ou apaga rodando.',['Sensor de rotação com defeito','Folga ou limalha no sensor','Roda fônica danificada','Chicote aberto'],['rpmcrank','res','ckpcmp']],
['P0336','Sensor de rotação (CKP) — faixa/desempenho',2,'Sinal de rotação com falhas ou ruído.',['Roda fônica danificada','Folga ou limalha no sensor','Interferência no chicote'],['ckpcmp']],
['P0340','Sensor de fase (CMP) — circuito',2,'Sem sinal de fase. O motor pode demorar para pegar.',['Sensor de fase com defeito','Falta de alimentação','Chicote aberto','Ponto da distribuição fora'],['refgnd','ckpcmp','timingmk']],
['P0420','Eficiência do catalisador baixa, banco 1',1,'A sonda pós-cat copia a dianteira: o catalisador não armazena oxigênio.',['Catalisador gasto','Vazamento no escapamento','Sonda pós-catalisador com defeito','Falhas de combustão anteriores'],['o2','o2post','exhvis','misf','vac2500']],
['P0430','Eficiência do catalisador baixa, banco 2',1,'Igual ao P0420, no banco 2.',['Catalisador gasto','Vazamento no escapamento','Sonda pós-catalisador com defeito'],['o2','o2post','exhvis']],
['P0442','EVAP — vazamento pequeno',1,'Vazamento pequeno no sistema de vapores de combustível.',['Tampa do tanque','Mangueira do canister trincada','Válvula de purga vazando'],['leaksvis','smoke']],
['P0443','Válvula de purga do canister — circuito',1,'Falha elétrica na válvula de purga.',['Válvula de purga com defeito','Chicote','Conector'],['res']],
['P0455','EVAP — vazamento grande',1,'Vazamento grande ou tampa ausente.',['Tampa do tanque','Mangueira desconectada','Canister trincado'],['leaksvis','smoke']],
['P0480','Relé da ventoinha — circuito',2,'Falha no circuito de comando do relé da ventoinha.',['Relé da ventoinha','Fusível','Chicote aberto'],['fan','drop']],
['P0505','Controle de marcha lenta — sistema',2,'A ECU não consegue controlar a marcha lenta.',['Corpo de borboleta sujo','Atuador de marcha lenta','Entrada falsa de ar'],['tbvis','idle','relearn','smoke']],
['P0506','Marcha lenta abaixo do esperado',1,'Rotação real abaixo da desejada.',['Corpo de borboleta sujo','Atuador de marcha lenta','Carga extra (alternador, AC)'],['idle','tbvis','relearn']],
['P0507','Marcha lenta acima do esperado',1,'Rotação real acima da desejada.',['Entrada falsa de ar','Borboleta sem reaprendizado'],['idle','smoke','relearn']],
['P0520','Pressão de óleo — circuito do sensor',2,'Falha no circuito de pressão de óleo. Confirme a pressão real antes de tudo.',['Interruptor de óleo com defeito','Chicote','Pressão de óleo realmente baixa'],['oilvis','oilpress','refgnd']],
['P0562','Tensão do sistema baixa',2,'Tensão de alimentação da ECU abaixo do mínimo.',['Alternador não carregando','Bateria no fim da vida','Terminal oxidado','Massa da ECU'],['bat','drop','ripple']],
['P0563','Tensão do sistema alta',2,'Tensão acima do máximo.',['Regulador do alternador','Massa do regulador'],['bat','drop']],
['P0606','Processador da ECU',3,'Falha interna detectada pela ECU.',['ECU com defeito','Alimentação ou massa instáveis','Software'],['bat','drop','refgnd']],
['P0641','Referência de 5 V "A" — circuito',3,'Referência de 5 V fora da faixa. Costuma gerar vários códigos de sensor juntos.',['Sensor em curto puxando a referência','Chicote em curto','ECU'],['refgnd']],
['P2096','Correção pós-catalisador — pobre, banco 1',2,'A sonda traseira indica mistura pobre persistente.',['Vazamento no escapamento','Sonda lambda descalibrada','Entrada falsa de ar'],['exhvis','o2','o2post','ft']],
['P2097','Correção pós-catalisador — rico, banco 1',2,'A sonda traseira indica mistura rica persistente.',['Sonda lambda descalibrada','Injetor pingando','Catalisador gasto'],['o2','o2post','fhold']],
['P2101','Motor da borboleta eletrônica — desempenho',3,'A borboleta não chega à posição pedida. Pode entrar em modo de emergência.',['Corpo de borboleta sujo','Motor da borboleta gasto','Chicote ou conector'],['tbvis','tps','relearn']],
['P2135','Sensores da borboleta A/B — correlação',3,'Os dois sinais de posição da borboleta não concordam.',['Pista do sensor gasta','Conector','Chicote'],['tps','refgnd']],
['P2138','Sensores do pedal D/E — correlação',3,'Os dois sinais do pedal não concordam.',['Pedal com pista gasta','Conector','Chicote'],['tps','refgnd']],
['P2187','Sistema pobre em marcha lenta, banco 1',2,'Pobre só em marcha lenta: típico de entrada falsa de ar.',['Mangueira de vácuo rachada','PCV / respiro do cárter','Junta do coletor de admissão','Servo-freio vazando'],['ft','smoke','vacidle','blowby']],
['P2188','Sistema rico em marcha lenta, banco 1',2,'Mistura rica em marcha lenta.',['Injetor pingando','Purga do canister presa aberta','Pressão de combustível alta'],['ft','fhold','fpress','freg']],
['U0100','Perda de comunicação com a ECU do motor',3,'Um módulo não recebe mensagens da ECU do motor na rede CAN.',['ECU sem alimentação ou massa','Rede CAN aberta ou em curto','Conector da ECU oxidado'],['can','bat','drop']],
['U0101','Perda de comunicação com o módulo do câmbio',2,'Sem mensagens do módulo do câmbio automático.',['Alimentação do módulo','Rede CAN','Conector'],['can','drop']],
['U0121','Perda de comunicação com o ABS',2,'Sem mensagens do ABS na rede.',['Fusível do ABS','Conector do módulo','Rede CAN'],['can','drop']],
['U0140','Perda de comunicação com o módulo da carroceria',2,'Sem mensagens do BCM na rede.',['Alimentação do BCM','Rede CAN','Umidade no módulo'],['can','drop']]
];
const DB={};DCODES.forEach(r=>DB[r[0]]={c:r[0],t:r[1],s:r[2],m:r[3],ca:r[4],tests:r[5]});
function pattern(c){
  if(/^P02(0[1-9]|1[0-2])$/.test(c)){const n=parseInt(c.slice(3),10);return {c,t:`Injetor do cilindro ${n} — circuito`,s:2,m:`Falha elétrica no circuito do injetor do cilindro ${n}.`,ca:[`Injetor do cilindro ${n} com defeito`,'Chicote ou conector','Driver da ECU'],tests:['res','injwave','noid']};}
  let m=/^P03(0[1-9]|1[0-2])$/.exec(c);
  if(m){const n=parseInt(m[1],10);return {c,t:`Falha de combustão no cilindro ${n}`,s:3,m:`Falhas no cilindro ${n}. Troque bobina e vela de posição com outro cilindro: se a falha muda de cilindro, a peça é a culpada.`,ca:[`Vela do cilindro ${n}`,`Bobina do cilindro ${n}`,`Injetor do cilindro ${n}`,`Compressão baixa no cilindro ${n}`],tests:['misf','plugs','ign','injwave','relcomp','compdry','compwet','leak']};}
  m=/^P03(5[1-9]|6[0-2])$/.exec(c);
  if(m){const n=parseInt(c.slice(3),10)-50;const L='ABCDEFGHIJKL'[n-1];return {c,t:`Bobina de ignição ${L} — circuito`,s:2,m:`Falha no circuito da bobina ${L} (cilindro ${n} na maioria dos motores).`,ca:[`Bobina do cilindro ${n}`,'Chicote ou conector','Driver da ECU'],tests:['ign','res','drop','misf']};}
  return null;
}
const lookupBase=c=>DB[c]||pattern(c)||autoCode(c);

const SUB={'0':'Combustível, ar e emissões','1':'Medição de ar e combustível','2':'Injetores','3':'Ignição e falhas de combustão','4':'Emissões auxiliares','5':'Velocidade e marcha lenta','6':'ECU e saídas','7':'Transmissão','8':'Transmissão','9':'Transmissão'};
const SYS={P:'Motor e transmissão',B:'Carroceria',C:'Chassi',U:'Rede de comunicação'};
const ctype=c=>{const d=c[1];if(c[0]==='P')return d==='1'||d==='3'?'Específico do fabricante':'Genérico (SAE)';return d==='0'?'Genérico (SAE)':'Específico do fabricante';};
const SEV={1:'Baixa',2:'Média',3:'Alta'};
/* aceita "po171", "0171", "p 0171" */
function parseCode(raw){
  let s=String(raw||'').toUpperCase().replace(/[\s.\-]/g,'');
  if(!s)return {ok:false,empty:true};
  if(/^[0-9O]{4}$/.test(s))s='P'+s;
  if(/^[PBCU][0-9A-FO]{4}$/.test(s))s=s[0]+s.slice(1).replace(/O/g,'0');
  if(/^[PBCU][0-3][0-9A-F]{3}$/.test(s))return {ok:true,code:s};
  return {ok:false,raw:s};
}


/* ================= BASE AMPLIADA (pesquisa automática, sem internet de IA) =================
   codigos-extra.json: ~5.900 códigos genéricos SAE (P0, P2, P3 e U0), título em português e original em inglês.
   Fonte dos títulos: OBDex (CC0, github.com/foerbsnavi/OBDex), traduzidos por regras.
   As causas e os testes são montados pelo componente e pelo tipo de falha. */
let XB=null,XBload=null;
function carregaXB(){if(XB||XBload)return XBload;XBload=fetch('codigos-extra.json').then(r=>r.ok?r.json():null).then(j=>{XB=j||{};if(typeof render=='function'&&S&&['order','diag'].includes(S.v)&&!document.querySelector('#modal .ov'))(typeof renderBg=='function'?renderBg():render(1))}).catch(()=>{XBload=null});return XBload}
setTimeout(carregaXB,1500);
const CK_EL=['Chicote ou conector (fio rompido, em curto ou com mau contato)'],CK_ECU='Estágio de saída (driver) da ECU';
/* componente: [nome, causas de falha elétrica, testes elétricos, causas de funcionamento, testes de funcionamento] */
const XC={
o2:['sonda lambda',['Sonda lambda com defeito','Chicote ou conector da sonda (encostando no escape)','Referência ou massa da sonda'],['o2','res','refgnd','drop'],['Sonda lambda envelhecida ou contaminada (óleo, silicone, aditivo)','Entrada de ar falsa ou furo no escape antes da sonda','Mistura fora do normal (injetor, pressão de combustível, MAF/MAP)','Falha de combustão'],['o2','ft','exhvis','smoke','fpress']],
o2aq:['aquecimento da sonda lambda',['Resistência de aquecimento da sonda queimada','Fusível ou relé da alimentação da sonda','Chicote ou conector da sonda',CK_ECU],['res','drop','o2'],['Aquecimento da sonda fraco','Sonda lambda com defeito'],['res','o2']],
cat:['catalisador',['Sensor de temperatura do catalisador','Chicote ou conector'],['res','refgnd'],['Catalisador gasto ou contaminado','Sonda pós-catalisador com defeito','Furo no escape perto das sondas','Falha de combustão ou motor queimando óleo, que estragam o catalisador'],['o2post','o2','exhvis','misf','vac2500']],
misf:['combustão',[],[],['Vela de ignição gasta ou com folga errada','Bobina ou cabo de vela com defeito','Injetor entupido ou com defeito','Entrada de ar falsa','Compressão baixa (válvula, anel, junta)','Combustível de má qualidade'],['misf','plugs','ign','spark','injwave','smoke','relcomp','compdry','fuelq']],
trim:['mistura ar/combustível',[],[],['Entrada de ar falsa (mangueiras, junta do coletor, servo-freio)','Pressão de combustível baixa (bomba, filtro, regulador)','Injetor entupido ou vazando','Sensor MAF/MAP lendo errado','Sonda lambda com defeito','Combustível adulterado ou % de etanol mal aprendido'],['ft','smoke','fpress','maf','map','o2','injwave','fuelq']],
maf:['sensor de fluxo de ar (MAF)',['Sensor MAF com defeito','Chicote ou conector do MAF','Alimentação 12 V ou massa do MAF'],['maf','refgnd','drop'],['MAF sujo ou contaminado','Entrada de ar falsa depois do MAF','Filtro de ar entupido ou duto rasgado'],['maf','airfilter','smoke','ft']],
map:['sensor de pressão do coletor (MAP)',['Sensor MAP com defeito','Chicote ou conector do MAP','Referência 5 V ou massa'],['map','refgnd'],['Mangueira do MAP solta, furada ou entupida','Entrada de ar falsa','Sensor MAP descalibrado','Vácuo baixo por problema mecânico (ponto, válvula)'],['map','vacidle','smoke','timingmk']],
baro:['sensor de pressão barométrica',['Sensor com defeito','Chicote ou conector','Referência 5 V ou massa'],['refgnd','map'],['Sensor descalibrado','Sensor MAP (quando o barométrico é o próprio MAP)'],['map']],
iat:['sensor de temperatura do ar de admissão',['Sensor de temperatura do ar com defeito','Chicote ou conector','Referência 5 V ou massa'],['res','refgnd'],['Sensor descalibrado','Sensor fora do lugar ou com sujeira'],['res']],
ect:['sensor de temperatura do motor',['Sensor de temperatura com defeito','Chicote ou conector','Referência 5 V ou massa'],['ect','res','refgnd'],['Sensor descalibrado','Válvula termostática travada aberta','Nível baixo de líquido / ar no sistema'],['ect','irtemp','coolvis']],
arref:['sistema de arrefecimento',['Sensor ou atuador do arrefecimento','Chicote ou conector',CK_ECU],['res','drop'],['Válvula termostática travada (aberta ou fechada)','Nível baixo, vazamento ou ar no sistema','Bomba d\'água com defeito','Radiador entupido','Junta do cabeçote (gases no arrefecimento)'],['coolvis','ect','irtemp','fan','coolpress','co2']],
fan:['ventoinha do radiador',['Motor da ventoinha','Relé ou fusível da ventoinha','Chicote ou conector',CK_ECU],['fan','res','drop'],['Motor da ventoinha travando ou fraco','Relé com defeito'],['fan','drop']],
flex:['sistema flex / combustível alternativo',['Sensor com defeito','Chicote ou conector'],['res','refgnd'],['Percentual de etanol mal aprendido (abastecimento recente)','Sistema de partida a frio','Combustível adulterado'],['coldstart','fuelq','ft']],
pcomb:['pressão de combustível',['Sensor de pressão de combustível','Válvula/regulador de volume (injeção direta)','Chicote ou conector','Referência 5 V ou massa'],['refgnd','res','fpress'],['Bomba de combustível fraca','Filtro de combustível entupido','Regulador de pressão com defeito','Bomba de alta pressão (injeção direta) gasta','Vazamento na linha'],['fpress','fhold','faccel','fflow','freg','pumpcur']],
bomba:['bomba de combustível',['Relé ou fusível da bomba','Chicote ou conector da bomba','Bomba com defeito'],['pumpact','drop','pumpcur'],['Bomba fraca ou com coletor gasto','Filtro entupido'],['fpress','fflow','pumpcur']],
inj:['injetor',['Injetor com bobina aberta ou em curto','Chicote ou conector do injetor',CK_ECU],['res','injwave','noid'],['Injetor entupido ou gotejando','Pressão de combustível fora','Combustível sujo'],['injwave','misf','ft','fpress']],
nivel:['nível de combustível',['Boia do tanque com defeito','Chicote ou conector'],['res'],['Boia travando'],['res']],
tcomb:['sensor de temperatura do combustível',['Sensor com defeito','Chicote ou conector'],['res','refgnd'],['Sensor descalibrado'],['res']],
tac:['corpo de borboleta eletrônico',['Motor do corpo de borboleta','Chicote ou conector','Relé/alimentação do corpo de borboleta',CK_ECU],['tps','res','drop','refgnd'],['Corpo de borboleta sujo (carbonizado)','Mola ou engrenagem do corpo de borboleta gasta','Aprendizado da borboleta não feito'],['tbvis','tps','relearn']],
tps:['sensor de posição da borboleta / pedal',['Sensor de posição com pista gasta','Chicote ou conector','Referência 5 V ou massa'],['tps','refgnd'],['Sinais duplos do pedal/borboleta não batem','Corpo de borboleta sujo','Aprendizado não feito'],['tps','tbvis','relearn']],
idle:['marcha lenta',['Atuador de marcha lenta','Chicote ou conector',CK_ECU],['res','idle'],['Corpo de borboleta sujo','Entrada de ar falsa','Atuador de marcha lenta travando','Aprendizado da borboleta não feito','Carga elétrica ou do ar-condicionado'],['idle','tbvis','smoke','relearn']],
ckp:['sensor de rotação (CKP)',['Sensor de rotação com defeito','Chicote ou conector','Folga ou sujeira no sensor'],['rpmcrank','res','ckpcmp'],['Roda fônica danificada ou solta','Sensor com folga','Interferência elétrica'],['rpmcrank','ckpcmp','res']],
cmp:['sensor de fase (CMP)',['Sensor de fase com defeito','Chicote ou conector','Referência ou massa'],['ckpcmp','res','refgnd'],['Ponto da distribuição fora','Roda de fase danificada'],['ckpcmp','timingmk']],
sinc:['sincronismo rotação x fase',[],[],['Correia ou corrente esticada / pulou dente','Variador de fase travado','Roda fônica ou de fase deslocada','Sensor CKP ou CMP com defeito'],['ckpcmp','timingmk','vvt']],
vvt:['comando variável (VVT)',['Solenoide do VVT aberta ou em curto','Chicote ou conector',CK_ECU],['res','vvt','drop'],['Óleo sujo, baixo ou de viscosidade errada','Solenoide VVT travada ou tela filtrante entupida','Variador de fase gasto','Distribuição esticada ou fora de ponto'],['oilvis','vvt','ckpcmp','timingmk']],
knock:['sensor de detonação',['Sensor de detonação com defeito','Chicote ou conector'],['knock','res'],['Torque de fixação errado','Combustível ruim (detonação real)','Ruído mecânico do motor'],['knock','fuelq','stetho']],
ign:['ignição',['Bobina de ignição com defeito','Chicote ou conector da bobina',CK_ECU],['ign','res','drop','spark'],['Vela gasta ou com folga errada','Bobina fraca','Cabo de vela'],['ign','plugs','spark','misf']],
evap:['sistema de canister (EVAP)',['Válvula de purga ou de respiro com defeito','Chicote ou conector',CK_ECU],['res','drop'],['Tampa do tanque mal fechada ou com vedação ruim','Mangueira do canister furada ou solta','Válvula de purga travada aberta ou fechada','Canister saturado'],['smoke','res','leaksvis']],
egr:['válvula EGR',['Válvula EGR com defeito','Chicote ou conector','Referência ou massa do sensor da EGR'],['res','refgnd'],['EGR carbonizada (travada aberta ou fechada)','Dutos da EGR entupidos','Mangueira de vácuo da EGR'],['vacidle','smoke','res']],
sai:['ar secundário',['Bomba ou válvula do ar secundário','Relé ou fusível','Chicote ou conector'],['res','drop'],['Válvula de retenção com defeito','Mangueira solta ou furada'],['smoke','o2']],
pcv:['ventilação do cárter (PCV)',['Aquecedor da PCV','Chicote ou conector'],['res'],['Válvula PCV travada','Mangueira do respiro rachada ou solta','Blow-by alto (desgaste do motor)'],['blowby','smoke']],
turbo:['turbo',['Válvula de controle do turbo','Sensor de pressão do turbo','Chicote ou conector'],['boost','res','refgnd'],['Vazamento de pressão (mangueira, intercooler)','Wastegate travada','Turbo gasto','Válvula de alívio com defeito'],['boost','smoke','leaksvis']],
coletor:['coletor de admissão variável',['Atuador ou solenoide do coletor','Chicote ou conector'],['res','drop'],['Borboletas internas do coletor travadas ou quebradas','Vácuo do atuador'],['smoke','vacidle']],
poleo:['pressão do óleo',['Sensor/interruptor de pressão do óleo','Chicote ou conector'],['res','oilpress'],['Nível de óleo baixo','Bomba de óleo gasta ou pescador entupido','Desgaste de bronzinas','Óleo errado ou diluído'],['oilpress','oilvis']],
toleo:['temperatura do óleo',['Sensor de temperatura do óleo','Chicote ou conector'],['res','refgnd'],['Sensor descalibrado','Superaquecimento do motor'],['res','irtemp']],
nvoleo:['nível do óleo',['Sensor de nível do óleo','Chicote ou conector'],['res'],['Nível de óleo baixo','Consumo de óleo'],['oilvis','oilcons']],
carga:['sistema de carga',['Alternador / regulador de tensão','Cabo de carga ou massa','Fusível'],['bat','ripple','drop'],['Bateria fraca','Correia patinando','Alternador fraco'],['bat','ripple','belt','drop']],
partida:['partida',['Relé ou motor de partida','Chicote ou massa','Interruptor da embreagem / posição P-N'],['bat','drop'],['Bateria fraca','Motor de partida gasto'],['bat','drop']],
ecu:['módulo de controle (ECU)',['Alimentação ou massa da ECU','Referência 5 V em curto por algum sensor','Relé principal'],['drop','refgnd','bat'],['ECU com defeito interno','Programação/calibração corrompida','Tensão da bateria instável'],['bat','drop','can']],
rede:['rede de comunicação',['Fusível ou alimentação do módulo','Massa do módulo','Rede CAN (fio rompido, em curto, umidade)','Conector do módulo'],['can','drop','bat'],['Módulo com defeito','Bateria fraca na partida'],['can','bat']],
vss:['sensor de velocidade',['Sensor de velocidade com defeito','Chicote ou conector'],['res','refgnd'],['Sensor sujo ou com folga','Anel de leitura danificado'],['res']],
freio:['interruptor do freio',['Interruptor do pedal de freio','Chicote ou conector'],['res','drop'],['Interruptor desregulado'],['res']],
embr:['interruptor da embreagem',['Interruptor do pedal da embreagem','Chicote ou conector'],['res'],['Interruptor desregulado'],['res']],
ac:['ar-condicionado',['Sensor ou embreagem do compressor','Relé ou fusível','Chicote ou conector'],['res','drop'],['Carga de gás baixa ou alta','Compressor com defeito'],['res']],
cambio:['câmbio',['Solenoide ou sensor do câmbio','Chicote ou conector do câmbio','Módulo do câmbio'],['res','drop','can'],['Nível ou fluido do câmbio','Desgaste interno','Aprendizado do câmbio'],['codes']],
mec:['parte mecânica do motor',[],[],['Compressão baixa (válvula, anel, junta)','Injetor desequilibrado','Falha de ignição'],['relcomp','compdry','compwet','leak','misf']],
imob:['imobilizador',['Antena do imobilizador','Chicote ou conector'],['imob','drop'],['Chave não codificada','Transponder da chave'],['imob']],
emiss:['controle de emissões',CK_EL.concat(['Componente do sistema',CK_ECU]),['res','drop'],['Componente do sistema de emissões'],['codes','smoke']],
abs:['ABS / controle de tração',['Sensor de velocidade da roda com defeito','Chicote ou conector do sensor da roda','Fusível, relé ou massa do módulo do ABS','Módulo do ABS (unidade hidráulica)'],['wsslive','wssres','wssvis','absfus','can'],['Sensor de velocidade da roda com defeito','Anel de leitura da roda sujo, quebrado ou rolamento com folga','Chicote ou conector do sensor da roda','Fusível, relé ou massa do módulo do ABS','Bateria fraca ou tensão baixa','Módulo do ABS (unidade hidráulica)','Rede CAN com o módulo do motor'],['wsslive','wssvis','wssres','absfus','bat','absact','can']],
geral:['componente indicado',CK_EL.concat(['Componente com defeito',CK_ECU]),['res','drop','refgnd'],['Componente com defeito','Problema mecânico ligado ao componente'],['codes']],
};
const XFAB={'0':'combustível, ar e emissões','1':'medição de ar e combustível','2':'injeção','3':'ignição e falhas de combustão','4':'emissões auxiliares','5':'velocidade e marcha lenta','6':'ECU e saídas','7':'câmbio','8':'câmbio','9':'câmbio'};
const XFC={'0':'geral','1':'trim','2':'inj','3':'ign','4':'emiss','5':'idle','6':'ecu','7':'cambio','8':'cambio','9':'cambio'};
function montaX(c,t,en,comp,f,s,fab){const k=XC[comp]||XC.geral,el=f=='el',com=f=='com';
 let ca=com?XC.rede[1]:el?k[1]:k[3],tests=com?XC.rede[2]:el?k[2]:k[4];if(!ca.length){ca=k[3];tests=k[4]}
 if(el&&!ca.some(x=>/chicote/i.test(x)))ca=ca.concat(CK_EL);
 const m=com?'A ECU deixou de receber (ou recebe errado) as mensagens desse módulo pela rede. Comece pela alimentação, massa e conector do módulo.':
  el?`Problema elétrico no circuito (${k[0]}): sinal fora dos limites, circuito aberto ou em curto. Meça o chicote antes de trocar a peça.`:
  `Funcionamento fora do esperado (${k[0]}): a ECU comparou o que pediu com o que mediu e não bateu. Confira no scanner e faça os testes na ordem.`;
 return{c,t,s,m:(fab?'Código específico do fabricante: a descrição varia por montadora. Confirme no manual ou num scanner da marca. ':'')+m,ca:[...new Set(ca)],tests:[...new Set(['codes',...tests])],auto:fab?'fab':'base',en:en||''}}
function autoCode(c){if(!c||DB[c])return null;
 const x=XB&&XB[c];if(x)return montaX(c,x[0],x[1],x[2],x[3],x[4]);
 if(!/^[PBCU][0-3][0-9A-F]{3}$/.test(c))return null;
 const d=c[2],fab=ctype(c)!='Genérico (SAE)';
 if(c[0]=='P'){const comp=XFC[d]||'geral';return montaX(c,(fab?'Código do fabricante':'Código genérico')+' — '+(XFAB[d]||'motor'),'',comp,'func',2,fab)}
 if(c[0]=='U')return montaX(c,(fab?'Código do fabricante':'Código genérico')+' — rede de comunicação entre módulos','','rede','com',2,fab);
 return montaX(c,(fab?'Código do fabricante':'Código genérico')+' — '+(c[0]=='C'?'chassi (ABS, freios, tração)':SYS[c[0]].toLowerCase()),'',c[0]=='C'?'abs':'geral','func',2,fab)}


/* ================= FOTO DO SCANNER (leitura de texto no próprio celular) =================
   Usa Tesseract.js (grátis, roda no aparelho). Na primeira vez baixa o leitor (~10 MB) e depois fica guardado. */
const OCR_JS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let ocrW=null,ocrP=null;
function ocrScript(){return window.Tesseract?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=OCR_JS;s.onload=ok;s.onerror=()=>no(new Error('sem internet para baixar o leitor'));document.head.appendChild(s)})}
function ocrWorker(log){if(ocrW)return Promise.resolve(ocrW);if(ocrP)return ocrP;
 ocrP=ocrScript().then(()=>Tesseract.createWorker(['por','eng'],1,{logger:m=>log&&log(m)})).then(w=>{ocrW=w;return w}).catch(e=>{ocrP=null;throw e});return ocrP}
/* prepara a foto: reduz, cinza, inverte tela escura e estica o contraste */
function ocrPrep(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const k=Math.min(1,2000/Math.max(im.width,im.height)),w=Math.round(im.width*k),h=Math.round(im.height*k),cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const x=cv.getContext('2d');x.drawImage(im,0,0,w,h);URL.revokeObjectURL(u);const d=x.getImageData(0,0,w,h),p=d.data;let sum=0;const g=new Uint8ClampedArray(w*h);
  for(let i=0,j=0;i<p.length;i+=4,j++){const v=(p[i]*299+p[i+1]*587+p[i+2]*114)/1000;g[j]=v;sum+=v}
  const inv=sum/(w*h)<110,hs=new Array(256).fill(0);for(let j=0;j<g.length;j++){if(inv)g[j]=255-g[j];hs[g[j]]++}
  let lo=0,hi=255,acc=0;const cut=g.length*.02;while(lo<255&&(acc+=hs[lo])<cut)lo++;acc=0;while(hi>0&&(acc+=hs[hi])<cut)hi--;const sc=hi>lo?255/(hi-lo):1;
  for(let i=0,j=0;i<p.length;i+=4,j++){const v=Math.max(0,Math.min(255,(g[j]-lo)*sc));p[i]=p[i+1]=p[i+2]=v}x.putImageData(d,0,0);ok(cv)};
 im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('não consegui abrir a imagem'))};im.src=u})}
/* acha códigos e descrições no texto lido */
const OCR_ST=/\b(ativo|ativa|ativos|pendente|permanente|hist[oó]rico|memorizad[oa]|intermitente|confirmad[oa]|armazenad[oa]|presente|passado|current|stored|pending|permanent|history|historic|confirmed|active|status|estado|mil\s*on|mil\s*off)\b[:\s]*/gi;
const OCR_RX=/(^|[^A-Za-z0-9])([PBCUpbcu])\s?([0-3OoIl|])\s?([0-9A-Fa-fOoIl|Ss])\s?([0-9A-Fa-fOoIl|Ss])\s?([0-9A-Fa-fOoIl|Ss])(?![A-Za-z0-9])/g;
const ocrFix=(ch,pos)=>{ch=ch.toUpperCase();if(ch=='O')return'0';if(ch=='I'||ch=='L'||ch=='|')return'1';if(ch=='S')return'5';return ch};
function lerScanner(txt){const L=String(txt||'').replace(/\r/g,'').split('\n').map(x=>x.replace(/[ \t]+/g,' ').trim());const out=[],seen=new Set();
 const limpa=s=>String(s||'').replace(OCR_ST,' ').replace(/^[\s\-–—:;.,|>»*•·]+|[\s\-–—:;,|<«*•·]+$/g,'').replace(/\s{2,}/g,' ').trim();
 L.forEach((ln,i)=>{const hits=[...ln.matchAll(OCR_RX)];hits.forEach((m,k)=>{const code=m[2].toUpperCase()+[m[3],m[4],m[5],m[6]].map((c,j)=>ocrFix(c,j+1)).join('');
   const raw=m[3]+m[4]+m[5]+m[6],dig=(raw.match(/[0-9]/g)||[]).length,conv=(raw.match(/[OoIl|Ss]/g)||[]).length;
   if(!(dig>=2||(dig>=1&&!conv)))return;
   if(!/^[PBCU][0-3][0-9A-F]{3}$/.test(code)||seen.has(code))return;seen.add(code);
   const ini=m.index+m[0].length,fim=k+1<hits.length?hits[k+1].index:ln.length;let desc=limpa(ln.slice(ini,fim));
   if(desc.replace(/[^A-Za-zÀ-ú]/g,'').length<6){const nx=[];for(let j=i+1;j<L.length&&j<=i+2;j++){if(!L[j]||OCR_RX.test(L[j])){OCR_RX.lastIndex=0;break}OCR_RX.lastIndex=0;nx.push(L[j])}desc=limpa((desc+' '+nx.join(' ')).trim())}
   out.push({code,desc:desc.replace(/[^A-Za-zÀ-ú0-9()]+$/,'').slice(0,160)})})});
 /* 2.66.3: códigos de 5 dígitos da VW (scanners nacionais, Marelli/Bosch na VW): 16384 + número do código P.
    Ex.: 16706 → P0322, 16500 → P0116, 17088 → P0704. A linha começa com o número; a descrição vem nas linhas de baixo. */
 const VW=/^[^0-9A-Za-zÀ-ú]*([0-9OoIlSs|]{5})(?![0-9A-Za-z.,])\s*(.*)$/,STV=/\b(presente|passado|ativo|ativa|intermitente|memorizad[oa]|hist[oó]rico|permanente)\b/i;
 L.forEach((ln,i)=>{const m=ln.match(VW);if(!m)return;const n=+m[1].split('').map(c=>ocrFix(c)).join('');if(!(n>=16384&&n<=20383))return;
  const code='P'+String(n-16384).padStart(4,'0');if(!/^P[0-3][0-9]{3}$/.test(code)||seen.has(code))return;
  const ds=[m[2]];let st='';for(let j=i+1;j<L.length&&j<=i+5;j++){const x=L[j];if(!x)continue;const mm=x.match(VW);if(mm&&+mm[1].split('').map(c=>ocrFix(c)).join('')>=16384)break;
   const t=x.match(STV);if(t&&x.replace(STV,'').replace(/[^A-Za-zÀ-ú]/g,'').length<3){st=t[1].toLowerCase();break}ds.push(x)}
  const t0=(m[2]||'').match(STV);if(!st&&t0)st=t0[1].toLowerCase();
  const desc=limpa(ds.join(' '));if(desc.replace(/[^A-Za-zÀ-ú]/g,'').length<6)return;/* sem descrição: pode ser só um número na tela */
  seen.add(code);out.push({code,desc:desc.replace(/[^A-Za-zÀ-ú0-9()]+$/,'').slice(0,160),vw:String(n),st:/presente|ativ|intermit/.test(st)?'presente':st?'passado':''})});
 /* falha presente primeiro */
 return out.sort((a,b)=>(b.st=='presente')-(a.st=='presente'))}
/* as duas descrições falam da mesma coisa? */
const OCR_SW=new Set('de do da dos das o a os as e em no na nos nas com para por um uma ou the of and to in on with for at circuito circuit sistema system sinal signal'.split(' '));
function ocrToks(s){return new Set(norm(String(s||'')).replace(/[^a-z0-9 ]/g,' ').split(' ').filter(w=>w.length>2&&!OCR_SW.has(w)))}
function parecido(a,b){const A=ocrToks(a),B=ocrToks(b);if(!A.size||!B.size)return false;let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.min(A.size,B.size)>=.5}

/* ================= SINTOMAS ================= */
const SG=[['Partida',['gira-nao-pega','partida-frio','partida-quente','nao-gira']],['Funcionamento',['marcha-lenta','morre','falha-aceleracao','perda-potencia','vibracao','detonacao','consumo']],['Temperatura e óleo',['superaquecimento','agua-oleo','consumo-oleo','pressao-oleo','vazamento-oleo']],['Ruído e fumaça',['ruido-motor','fumaca-preta','fumaca-branca']],['Elétrica',['bateria','luz-injecao']],['Freios e ABS',['luz-abs']]];
const SY=[
['gira-nao-pega','Gira mas não pega',['nao pega','nao liga','nao funciona','nao da partida','gira mas','nao pegou'],['codes','rpmcrank','imob','pumpact','fpress','noid','spark','ckpcmp','timingmk','relcomp','compdry','ect','fuelq'],['Sensor de rotação com defeito','Imobilizador bloqueando','Bomba de combustível ou relé','Sem pulso nos injetores','Sem faísca','Correia dentada rompida ou pulada','Sensor de temperatura lendo errado','Combustível adulterado']],
['partida-frio','Partida difícil a frio (flex)',['frio','manha','etanol','alcool','tanquinho','partida dificil','demora pra pegar','demora para pegar','demora pegar'],['codes','coldstart','ect','fhold','bat','plugs','spark','fuelq'],['Sistema de partida a frio','Sensor de temperatura lendo errado','Retenção de pressão baixa','Bateria no fim da vida','Velas e cabos gastos','Adaptação de etanol errada']],
['partida-quente','Partida difícil a quente',['quente','depois de rodar','motor quente'],['codes','fhold','freg','ect','rpmcrank','ckpcmp'],['Retenção de pressão baixa','Injetor pingando','Sensor de temperatura lendo errado','Sensor de rotação com defeito']],
['nao-gira','Motor de partida não gira',['nao gira','clique','motor de arranque','arranque','tec tec','nao da sinal'],['bat','drop','turnhand'],['Bateria descarregada','Terminal oxidado','Motor de partida com defeito','Relé ou comutador de ignição','Inibidor de partida','Motor travado']],
['marcha-lenta','Marcha lenta irregular',['marcha lenta','oscila','oscilando','tremendo','irregular','lenta','sobe e desce'],['codes','misf','ft','tbvis','idle','relearn','smoke','vacidle','plugs','ign','relcomp','mounts'],['Corpo de borboleta sujo','Entrada falsa de ar','Velas e cabos gastos','Atuador de marcha lenta','Compressão desigual','Coxim quebrado']],
['morre','Motor morre em marcha lenta',['morre','apaga','desliga sozinho','cai a rotacao','morrendo'],['codes','tbvis','idle','relearn','ft','smoke','fhold','ckpcmp'],['Corpo de borboleta sujo','Entrada falsa de ar','Sensor de rotação com defeito','Retenção de pressão baixa','Atuador de marcha lenta']],
['falha-aceleracao','Falha ao acelerar',['falha','falhando','engasga','engasgo','tranco','buraco','pipoca','acelerar'],['codes','misf','plugs','ign','faccel','fpress','tps','maf','o2','fuelq','injwave'],['Bobina de ignição','Velas e cabos gastos','Bomba de combustível fraca','Filtro de combustível entupido','Pista do TPS gasta','MAF sujo','Injetor entupido','Combustível adulterado']],
['perda-potencia','Perda de potência',['fraco','sem forca','potencia','nao desenvolve','pesado','nao sobe giro','nao passa'],['codes','ft','faccel','fflow','airfilter','maf','tps','vvt','timingmk','ckpcmp','vac2500','exhvis','relcomp','compdry'],['Filtro de ar obstruído','Bomba de combustível fraca','Catalisador entupido','Ponto da distribuição fora','Compressão baixa','Comando variável travado']],
['consumo','Consumo alto de combustível',['consumo','gastando','gasta muito','beberrao','media baixa'],['codes','ft','ect','o2','fhold','freg','plugs','fuelq'],['Sensor de temperatura lendo frio','Termostato travado aberto','Sonda lambda lenta','Injetor pingando','Pressão de combustível alta']],
['detonacao','Batida de pino',['batida de pino','detonacao','pino','grilando'],['codes','fuelq','ect','ft','plugs','knock','compdry'],['Combustível adulterado','Entrada falsa de ar','Superaquecimento','Carvão na câmara de combustão','Sensor de detonação solto','Velas de grau térmico errado']],
['superaquecimento','Superaquecendo',['esquenta','esquentando','superaquec','ferve','fervendo','temperatura alta','ventoinha','aquecendo'],['coolvis','leaksvis','fan','ect','irtemp','coolpress','co2','oilvis'],['Nível baixo ou vazamento','Ventoinha não liga','Termostato travado fechado','Bomba d’água','Radiador obstruído','Junta do cabeçote queimada']],
['agua-oleo','Perde água / água no óleo',['agua no oleo','oleo na agua','maionese','perde agua','some agua','junta','cabecote','baixa agua'],['coolvis','oilvis','leaksvis','coolpress','co2','plugs','leak','compdry','exhvis'],['Junta do cabeçote queimada','Cabeçote trincado ou empenado','Trocador de calor do óleo','Bomba d’água']],
['consumo-oleo','Consumo de óleo / fumaça azul',['consumo de oleo','queima oleo','queimando oleo','fumaca azul','baixa oleo','gasta oleo'],['oilcons','leaksvis','blowby','plugs','compdry','compwet','leak'],['Retentores de válvula','Anéis gastos','PCV / respiro do cárter','Vazamento externo de óleo']],
['pressao-oleo','Luz de óleo acende',['luz do oleo','luz de oleo','pressao de oleo','oleo acende','sem pressao'],['oilvis','oilpress','refgnd','stetho'],['Nível de óleo baixo','Óleo de viscosidade errada','Interruptor de óleo com defeito','Bomba de óleo gasta','Pescador entupido','Bronzinas gastas']],
['ruido-motor','Ruído ou batida no motor',['barulho','ruido','batida','estalo','tucho','biela','chiado','assobio','grilo','bate'],['oilvis','stetho','belt','oilpress','timingmk','mounts','relcomp','compdry'],['Tucho hidráulico','Corrente ou tensor da distribuição','Bronzinas gastas','Rolamento de acessório','Correia patinando','Vazamento no escapamento']],
['vibracao','Vibração',['vibra','vibracao','treme','trepida'],['misf','mounts','relcomp','plugs','ign','compdry'],['Falha de combustão','Coxim quebrado','Compressão desigual','Polia do virabrequim danificada']],
['fumaca-preta','Fumaça preta',['fumaca preta','preta','cheiro de combustivel','cheiro de gasolina','afogado'],['ft','fpress','fhold','freg','airfilter','ect','o2'],['Pressão de combustível alta','Injetor pingando','Filtro de ar obstruído','Sensor de temperatura lendo frio','Sonda lambda com defeito']],
['fumaca-branca','Fumaça branca densa',['fumaca branca','branca','vapor'],['coolvis','co2','coolpress','leak','compdry'],['Junta do cabeçote queimada','Cabeçote trincado ou empenado']],
['vazamento-oleo','Vazamento de óleo',['vazamento','vazando','vaza oleo','pingando','pinga'],['leaksvis','blowby','oilvis'],['Junta da tampa de válvulas','Retentor do virabrequim ou comando','Junta do cárter','PCV / respiro do cárter']],
['bateria','Bateria descarregando',['bateria','descarrega','arriando','arria','sem carga','alternador'],['bat','ripple','draw','drop'],['Bateria no fim da vida','Alternador não carregando','Consumo com o carro parado','Terminal oxidado']],
['luz-abs','Luz do ABS ou da tração acesa',['luz do abs','abs aceso','abs acesa','luz abs','do abs','controle de tracao','luz da tracao','luz de tracao','luz do esp'],['codes','bat','wsslive','wssvis','wssres','absfus','brkfl'],['Sensor de velocidade da roda com defeito','Anel de leitura da roda sujo, quebrado ou rolamento com folga','Chicote ou conector do sensor da roda','Fusível, relé ou massa do módulo do ABS','Bateria fraca ou tensão baixa','Fluido de freio baixo','Módulo do ABS (unidade hidráulica)']],
['luz-injecao','Luz de injeção acesa',['luz de injecao','luz acesa','injecao acesa','check','luz do motor','luz da injecao'],['codes','ft','misf'],[]]
];
const SYM={};SY.forEach(s=>SYM[s[0]]={id:s[0],t:s[1],k:s[2],tests:s[3],ca:s[4]});
function matchSym(text){
  const n=norm(text).trim();if(n.length<3)return [];
  const words=n.split(/\s+/).filter(w=>w.length>3);
  return SY.map(s=>{let sc=0;const tt=norm(s[1]);
    if(tt.includes(n))sc+=5;
    s[2].forEach(k=>{if(n.includes(k))sc+=4+k.length/10;});
    words.forEach(w=>{if(tt.includes(w))sc+=1;s[2].forEach(k=>{if(k.includes(w))sc+=.5;});});
    return [sc,s[0]];}).filter(x=>x[0]>=1).sort((a,b)=>b[0]-a[0]).slice(0,4).map(x=>SYM[x[1]]);
}
const SISTEMAS=['Admissão e vácuo','Combustível','Ignição','Sensores e chicote','Mecânica do motor','Distribuição','Arrefecimento','Lubrificação','Elétrica e carga','Escapamento e emissões','Outro'];


const VALS=[
['Bateria e carga',[['Bateria em repouso — 100%','Parado > 1 h','12,6–12,7 V'],['Bateria em repouso — 50%','Parado > 1 h','≈ 12,2 V'],['Bateria descarregada','Parado > 1 h','≤ 11,9 V'],['Tensão na partida','Medida na bateria','≥ 9,6 V'],['Tensão de carga','Motor ligado, sem carga','13,8–14,7 V'],['Alternador inteligente','Controlado pela ECU','12,5–15,0 V'],['Corrente de fuga','Módulos dormindo','< 50 mA'],['Queda de tensão — positivo da partida','Na partida','≤ 0,5 V'],['Queda de tensão — massa','Na partida','≤ 0,3 V'],['Referência de sensores','Chave ligada','4,9–5,1 V'],['Massa de sensor x negativo da bateria','Motor ligado','≤ 0,1 V']]],
['Sensores',[['MAP','Desligado, nível do mar','≈ 100 kPa / ≈ 4,5 V'],['MAP','Marcha lenta, quente','25–40 kPa / 1,0–1,5 V'],['TPS','Borboleta fechada','0,3–0,9 V'],['TPS','Aberta total','4,0–4,8 V'],['MAF','Marcha lenta, quente','≈ 1,5–2,5 g/s por litro'],['Sonda lambda pré-cat','2.500 rpm, quente','oscila 0,1–0,9 V'],['Sonda pós-cat','Catalisador bom','estável 0,45–0,7 V'],['Sensor de temperatura (NTC)','20 °C','≈ 2–3 kΩ'],['Sensor de temperatura (NTC)','90 °C','≈ 200–300 Ω'],['CKP indutivo','Resistência','≈ 200–1.500 Ω'],['CKP / CMP Hall','Sinal','quadrado 0–5 V ou 0–12 V'],['Rede CAN','Pinos 6–14, bateria desligada','≈ 60 Ω']]],
['Ignição e injeção',[['Injetor alta impedância','Resistência','12–16 Ω'],['Injetor baixa impedância','Resistência','2–5 Ω'],['Bobina — primário','Resistência','0,4–2 Ω'],['Bobina — secundário','Resistência','5–15 kΩ'],['Tempo de queima da faísca','Marcha lenta','≈ 1–2 ms'],['Aquecedor da sonda lambda','Resistência','2–15 Ω'],['Solenoide VVT','Resistência','6–12 Ω'],['Válvula de purga do canister','Resistência','20–40 Ω'],['Corrente da bomba de combustível','Motor ligado','≈ 4–8 A']]],
['Combustível',[['Pressão — com regulador no retorno','Marcha lenta','2,5–3,0 bar'],['Pressão — sem retorno','Marcha lenta','3,5–4,0 bar'],['Pressão — injeção direta (alta)','Marcha lenta / carga','50–200 bar (até 350)'],['Regulador com vácuo','Tirar a mangueira','sobe ≈ 0,5 bar'],['Retenção de pressão','5–10 min desligado','queda lenta'],['Correção total (STFT + LTFT)','Motor quente','±10%']]],
['Mecânica do motor',[['Compressão','Quente, borboleta aberta','8,5–14 bar (120–200 psi)'],['Diferença de compressão entre cilindros','Máximo','≤ 10%'],['Vazamento de cilindro','PMS de compressão','≤ 10–15%'],['Vácuo do coletor','Marcha lenta, quente','17–21 inHg'],['Pressão de óleo','Marcha lenta, quente','≥ 1 bar'],['Pressão de óleo','3.000 rpm, quente','3–5 bar'],['Abertura do termostato','Início','≈ 82–92 °C'],['Temperatura de trabalho','Motor aquecido','85–105 °C'],['Pressão da tampa do radiador','Abertura','≈ 1,0–1,4 bar']]],
['Ar-condicionado (R134a / R1234yf)',[['Pressão de baixa','≈ 27 °C ambiente, 1.500 rpm','25–45 psi'],['Pressão de alta','≈ 27 °C ambiente, 1.500 rpm','150–250 psi'],['Saída central','Recirculação, máximo','4–8 °C']]]
];


/* ================= ESTADO E DADOS DO GESTOR =================
   Tudo fica no registro da equipe (wab_data), junto com clientes e O.S.:
   - o.dg            diagnóstico de cada O.S. (códigos, sintomas, testes, defeito)
   - db.dcasos       casos resolvidos (o "caminho rápido" dos próximos carros)
   - db.dcodes       descrições de códigos cadastradas pela oficina
   - db.dgcfg.eq     equipamentos que a oficina tem */
const dkey=s=>norm(s).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const esc=x=>e(x);
const UI={step:{},code:'',sym:'',tf:'todos',cq:'',casoQ:'',vq:''};
function dgOf(o){const d=o.dg=o.dg&&typeof o.dg=='object'?o.dg:{};['cod','sin','ext'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});if(!d.t||typeof d.t!='object'||Array.isArray(d.t))d.t={};return d}
const casos=()=>Array.isArray(db.dcasos)?db.dcasos:(db.dcasos=[]);
const codes=()=>Array.isArray(db.dcodes)?db.dcodes:(db.dcodes=[]);
const eqSet=()=>new Set(db.dgcfg&&Array.isArray(db.dgcfg.eq)?db.dgcfg.eq:EQ_DEFAULT);
const vOf=o=>{const v=vh(o.veh)||{};return{modelo:v.modelo||'',motor:v.motor||'',ano:v.ano||'',placa:v.placa||'',km:v.km||''}};
const res=(d,t)=>d.t[t]&&d.t[t].r||'';
const started=o=>{const d=o.dg;return !!(d&&((d.cod||[]).length||(d.sin||[]).length||Object.values(d.t||{}).some(x=>x&&x.r)))};
const hasEq=(t,av)=>t.eq.some(alt=>alt.split('+').every(x=>av.has(x)));
const eqLabel=(t,av)=>t.eq.map(alt=>`<span class="dg-eq${alt.split('+').every(x=>av.has(x))?'':' miss'}">${alt.split('+').map(x=>EQ[x]).join(' + ')}</span>`).join('');

/* descrições da oficina: do mesmo modelo > gerais > base */
function customFor(c,v){const mk=v&&v.modelo?dkey(v.modelo):'';let gen=null,mod=null,any=null;
 codes().forEach(x=>{if(x.code!==c)return;any=any||x;if(x.modelo){if(mk&&dkey(x.modelo)===mk)mod=x}else gen=x});return mod||gen||(v===undefined?any:null)}
function lookupV(c,v){const x=customFor(c,v),b=lookupBase(c);
 if(x){const cp=x.fonte=='scanner'&&b;return{c,t:x.t||(b?b.t:''),s:x.s||(b?b.s:2),m:cp?b.m:(x.m||''),ca:!cp&&x.ca&&x.ca.length?x.ca:(b?b.ca:[]),tests:!cp&&x.tests&&x.tests.length?x.tests:(b?b.tests:['codes']),custom:x}}return b}

/* casos parecidos, causas e testes */
function matchCases(o){const d=dgOf(o),v=vOf(o);if(!d.cod.length&&!d.sin.length)return[];const G=new Map();
 casos().forEach(c=>{if(c.os&&c.os===o.id||c.conf=='falhou')return;const sc=(c.cod||[]).filter(x=>d.cod.includes(x)),ss=(c.sin||[]).filter(x=>d.sin.includes(x));if(!sc.length&&!ss.length)return;
  let sco=sc.length*3+ss.length*2+(c.conf=='ok'?2:0);const mc=mesmoCarro(v,c.veh||{});sco+=mc==2?5:mc==1?2:0;if(c.semProva)sco*=.5;
  const k=dkey(c.def);if(!k)return;const g=G.get(k)||{def:c.def,sis:c.sis,casos:[],score:0,codes:new Set(),syms:new Set(),testes:new Map(),sols:new Set()};
  g.casos.push(c);g.score+=sco;if(c.conf=='ok')g.ok=(g.ok||0)+1;sc.forEach(x=>g.codes.add(x));ss.forEach(x=>g.syms.add(x));if(c.tc)g.testes.set(c.tc,(g.testes.get(c.tc)||0)+1);if(c.sol)g.sols.add(c.sol);G.set(k,g)});
 return[...G.values()].sort((a,b)=>b.score-a.score||b.casos.length-a.casos.length)}
/* ================= 2.52.0: mais acerto no guiado (motores ciclo Otto: gasolina e flex) ================= */
/* 10) grupos fixos de causa: o texto da causa (de códigos, sintomas e casos) cai em um ou mais grupos */
const CGRX={ar:/entrada de ar|falsa de ar|vacuo|vazamento de ar|mangueira|junta do coletor|coletor de admiss|\bpcv\b|respiro|servo|duto de ar/,
 combb:/bomba (de |eletrica de )?(combust|gasolina)|bomba eletrica|bomba fraca|filtro de combust|pressao de combust|pescador|regulador de pressao|linha de combust|baixa pressao de combust|vazao de combust/,
 inj:/\bbico|injetor/,maf:/\bmaf\b|fluxo de ar|massa de ar/,map:/\bmap\b|pressao absoluta|pressao do coletor/,o2:/sonda|lambda|sensor de oxigenio|\bo2\b/,
 ign:/ignic|centelha|faisca/,vela:/\bvela|cabo de vela|cabos de vela|cabos de ignic/,bob:/bobina|modulo de ignic/,
 mec:/compress|\banel\b|aneis|valvulas? (de admissao|de escape|queimad|empenad|presa)|junta do cabecote|cabecote|pistao|desgaste do motor|folga de valvula/,
 dist:/correia dentada|correia da distribui|corrente de comando|corrente da distribui|ponto da distribui|ponto atrasado|ponto adiantado|sincron|comando de valvula|\bvvt\b|variador|defasad/,
 ect:/sensor de temperatura|termostat|\bect\b|temperatura do motor|arrefecimento/,
 tps:/borboleta|\btps\b|marcha lenta|atuador de lenta|motor de passo|\biac\b|pedal do acelerador|\bapp\b/,
 esc:/escap|catalis|silencios/,elet:/mau contato|mal contato|bateria|alternador|\bmassa\b(?! de ar)|aterramento|chicote|conector|\brele\b|fusivel|queda de tensao|alimentacao (da|do) (ecu|modulo|central)|regulador de tensao/,
 ecu:/\becu\b|modulo de inje|central eletr|\bpcm\b/,evap:/canister|purga|\bevap\b/,
 combq:/adulter|qualidade do combust|agua no combust|combustivel ruim|combustivel contamin|combustivel velho/,
 flex:/\bflex\b|etanol|partida a frio|tanquinho|adaptac/,ckp:/sensor de rotacao|\bckp\b|\bcmp\b|sensor de fase|roda fonica/,knock:/detona|batida de pino|pre ignic/,
 roda:/sensor (de |da )?(velocidade (da |de )?)?roda|sensor do abs|anel de leitura|anel do abs|rolamento/,absm:/modulo do abs|unidade hidraulica|bomba do abs|valvulas? do abs/,freio:/fluido de freio|pastilha|interruptor do (pedal de )?freio/};
const GNOME={ar:'Entrada de ar falsa',combb:'Alimentação de combustível',inj:'Bicos injetores',maf:'Sensor MAF',map:'Sensor MAP',o2:'Sonda lambda',ign:'Ignição',vela:'Velas e cabos',bob:'Bobina',mec:'Mecânica (compressão)',dist:'Distribuição / ponto',ect:'Temperatura do motor',tps:'Borboleta / marcha lenta',esc:'Escapamento / catalisador',elet:'Elétrica (bateria, massa, chicote)',ecu:'Módulo de injeção',evap:'Canister',combq:'Qualidade do combustível',flex:'Adaptação flex / partida a frio',ckp:'Sensor de rotação / fase',knock:'Detonação',roda:'Sensor da roda / anel',absm:'Módulo do ABS',freio:'Freio e fluido'};
const grp=t=>{const c=nC(t);return Object.keys(CGRX).filter(g=>CGRX[g].test(c))};
/* tabela teste × grupo: [o quanto "Fora" multiplica, o quanto "OK" multiplica] */
const MAT={ft:{ar:[2.2,.5],combb:[1.8,.6],inj:[1.6,.65],maf:[1.7,.6],map:[1.4,.7],o2:[1.4,.75],evap:[1.3,.85],combq:[1.3,.85],flex:[1.3,.85]},
 misf:{ign:[2,.5],vela:[2,.5],bob:[2,.5],inj:[1.6,.6],mec:[1.6,.6],ar:[1.2,.85],ckp:[1.2,.9]},
 vacidle:{ar:[2,.5],dist:[1.8,.55],mec:[1.5,.7],esc:[1.2,.9]},vac2500:{esc:[3,.3]},smoke:{ar:[3,.3],evap:[1.5,.75]},
 compdry:{mec:[3,.25],dist:[1.6,.6]},compwet:{mec:[2.5,.5]},leak:{mec:[3,.25]},relcomp:{mec:[2.5,.4]},
 swapcoil:{bob:[3.5,.3],vela:[.8,1.3],inj:[.8,1.5],mec:[.8,1.4]},swapplug:{vela:[3,.4],bob:[.8,1.3],inj:[.8,1.4],mec:[.8,1.4]},swapinj:{inj:[3.5,.3],bob:[.8,1.4],vela:[.8,1.4],mec:[.8,1.4]},
 spark:{bob:[2.5,.4],vela:[1.5,.7],ign:[2,.5],ckp:[1.8,.7],elet:[1.4,.85]},plugs:{vela:[2.2,.5],mec:[1.4,.85],inj:[1.3,.85]},ign:{bob:[2.2,.5],vela:[2,.5],ign:[2.5,.4]},
 fpress:{combb:[3,.3],combq:[1.2,.9]},fhold:{combb:[2,.6],inj:[1.6,.7]},freg:{combb:[2.5,.5]},fflow:{combb:[3,.35]},
 injbal:{inj:[2.8,.35]},injbench:{inj:[3.5,.25]},pwrbal:{inj:[1.5,.7],ign:[1.5,.7],vela:[1.4,.75],bob:[1.4,.75],mec:[1.5,.7]},
 o2:{o2:[2.5,.4]},o2resp:{o2:[2.5,.4],esc:[1.2,.9]},map:{map:[3,.3],ar:[1.3,.9]},maf:{maf:[3,.3],ar:[1.2,.9]},
 ect:{ect:[3,.3]},iatect:{ect:[2,.5]},tps:{tps:[3,.3]},idle:{tps:[2,.5],ar:[1.4,.8]},
 bat:{elet:[2.5,.5]},drop:{elet:[2.8,.4]},refgnd:{elet:[2.2,.5],map:[1.2,.9],tps:[1.2,.9]},ecugnd:{elet:[2.5,.5],ecu:[1.5,.8]},
 flexad:{flex:[2.8,.4],o2:[1.2,.9]},coldstart:{flex:[2.8,.4],inj:[1.2,.9]},fuelq:{combq:[3.5,.3]},evap:{evap:[3,.35]},
 ckpcmp:{ckp:[3,.3],dist:[2,.5]},timingmk:{dist:[3,.3]},knock:{knock:[2.5,.4],dist:[1.3,.9]},vvt:{dist:[2.5,.4]},exhvis:{esc:[2.5,.5]},
 wsslive:{roda:[2.5,.4],elet:[1.4,.85]},wssres:{roda:[2.2,.5],elet:[2,.6]},wssvis:{roda:[3,.4]},absfus:{elet:[2.8,.4],absm:[1.2,.9]},absact:{absm:[3,.35]},brkfl:{freio:[3,.3]}};
/* testes de sensor: com bateria ou massa ruim, o resultado deles vale menos */
const SENS=new Set(['map','maf','ect','iatect','tps','o2','o2resp','idle','refgnd','ckpcmp']);
/* 8) tempo de cada teste (minutos) */
const TMIN0={codes:2,ft:3,misf:2,ect:2,map:3,maf:3,idle:2,flexad:2,o2:5,o2resp:8,bat:3,drop:6,refgnd:8,ecugnd:10,vacidle:5,vac2500:5,smoke:15,fpress:10,fhold:15,freg:10,fflow:15,
 compdry:30,compwet:35,leak:40,relcomp:15,swapcoil:10,swapplug:15,swapinj:30,injbal:25,injbench:60,pwrbal:10,spark:5,plugs:15,ign:15,tps:8,coldstart:5,fuelq:5,evap:10,ckpcmp:15,timingmk:30,knock:10,vvt:10,exhvis:5,wsslive:5,wssres:8,wssvis:15,absfus:8,absact:6,brkfl:3};
const tmin=t=>TMIN0[t]||((TESTS[t]&&TESTS[t].eq.some(a=>/vis/.test(a)))?8:12);
/* 9) teste direto de cada grupo (contra-prova antes de trocar a peça) */
const CONF={ar:['smoke','vacidle'],combb:['fpress','fflow','fhold'],inj:['injbal','swapinj','injbench'],maf:['maf'],map:['map'],o2:['o2resp','o2'],ign:['spark','ign'],bob:['swapcoil','spark','ign'],vela:['swapplug','plugs'],
 mec:['compdry','leak','compwet'],dist:['timingmk','ckpcmp'],ect:['ect','iatect'],tps:['tps','idle'],esc:['vac2500','exhvis'],elet:['drop','bat','refgnd'],ecu:['ecugnd'],evap:['evap'],
 combq:['fuelq'],flex:['flexad','coldstart'],ckp:['ckpcmp'],knock:['knock'],roda:['wssvis','wssres','wsslive'],absm:['absact','absfus'],freio:['brkfl']};
const BASE=['bat','ft'];
/* 1) condições da falha e 3) combustível */
const CONDS=[['frio','A frio'],['quente','Motor quente'],['lenta','Marcha lenta'],['acel','Acelerando'],['carga','Com carga / subida'],['chuva','Com chuva ou lavagem'],['abast','Depois de abastecer'],['interm','Vai e volta']];
const CONDM={frio:[['ect',1.6],['inj',1.3],['flex',1.6],['ckp',.9]],quente:[['bob',1.4],['ign',1.3],['ckp',1.5],['combb',1.2],['ect',.8]],lenta:[['ar',1.5],['tps',1.5],['inj',1.2]],
 acel:[['tps',1.3],['combb',1.3],['ign',1.2],['bob',1.2],['maf',1.3]],carga:[['ign',1.4],['bob',1.4],['vela',1.3],['combb',1.5],['esc',1.4],['knock',1.2]],chuva:[['vela',1.8],['bob',1.6],['ign',1.5],['elet',1.3]],
 abast:[['combq',2.2],['evap',1.5],['flex',1.5]],interm:[['elet',1.4],['ckp',1.3]]};
const CONDNEW={chuva:['Cabo de vela ou bobina com fuga (umidade)',1.5],abast:['Combustível adulterado ou com água',1.5]};
function ctxAjuste(o,m){const d=dgOf(o),cn=d.cond||[],cb=d.comb||{},vv=d.vivo||{};let n=0;
 const novo=(t,w,why)=>{const k=dkey(t);if(!m.has(k))m.set(k,{t,w,src:[why],hist:0})};
 const mulG=(g,k,why)=>m.forEach(x=>{if(grp(x.t).includes(g)){x.w*=k;if(k>1&&why&&!x.src.includes(why))x.src.push(why)}});
 cn.forEach(c=>{const L=CONDM[c];if(!L)return;const lb=(CONDS.find(x=>x[0]==c)||[])[1]||c;if(CONDNEW[c])novo(CONDNEW[c][0],CONDNEW[c][1],'falha: '+lb.toLowerCase());L.forEach(([g,k])=>mulG(g,k,'falha: '+lb.toLowerCase()));n++});
 const tq=cb.tq,ab=cb.ab,pct=parseFloat(String(cb.pct||'').replace(',','.'));
 if(tq=='eta'&&cn.includes('frio')){novo('Sistema de partida a frio (flex)',1.2,'etanol e a frio');mulG('flex',1.6,'etanol e a frio');n++}
 if(ab=='hoje'||ab=='semana'){mulG('combq',1.4,'abasteceu há pouco');mulG('flex',1.3,'abasteceu há pouco');n++}
 if(isFinite(pct)&&tq&&((tq=='gas'&&pct>60)||(tq=='eta'&&pct<50))){novo('Adaptação flex não concluída',1.5,'% de etanol não bate com o tanque');mulG('flex',1.8,'% de etanol não bate com o tanque');n++}
 const av=parseFloat(String(vv.av||'').replace(',','.')),ti=parseFloat(String(vv.ti||'').replace(',','.'));
 if(isFinite(av)&&(av<3||av>25)){mulG('dist',1.4,'avanço fora na lenta');mulG('knock',1.2);n++}
 if(isFinite(ti)&&ti>5){mulG('combb',1.2,'tempo de injeção alto');mulG('ar',1.15);n++}
 return n}
/* 4) padrões de leitura em dois pontos */
const PATS={pobre_lenta:{t:'Pobre só na lenta',r:'falha',m:[[/entrada de ar|falsa de ar|vacuo|vazamento de ar|mangueira|junta do coletor|pcv|respiro|servo/,2.2],[/bomba|filtro de combust|pressao de combust|regulador/,.7],[/\bmaf\b/,.8]],dica:'Entrada de ar falsa: faça o teste de fumaça ou borrife na admissão.'},
 pobre_tudo:{t:'Pobre na lenta e a 2.500 rpm',r:'falha',m:[[/bomba|filtro de combust|pressao de combust|regulador|pescador|vazao/,1.8],[/\bbico|injetor/,1.4],[/\bmaf\b|massa de ar/,1.6],[/entrada de ar|falsa de ar|vacuo/,.7]],dica:'Falta combustível ou o MAF lê pouco ar: meça a pressão e a vazão.'},
 rica:{t:'Mistura rica',r:'falha',m:[[/\bbico|injetor/,1.6],[/canister|purga/,1.5],[/regulador|pressao de combust/,1.3],[/\bmaf\b|\bmap\b/,1.3],[/sonda|lambda/,1.2],[/entrada de ar|falsa de ar|vacuo/,.5]],dica:'Rica: bico pingando, pressão alta, canister aberto ou sensor lendo errado.'},
 normal_ft:{t:'Correção normal',r:'ok',m:[[/entrada de ar|falsa de ar|vacuo|vazamento de ar/,.5],[/bomba|pressao de combust|regulador/,.6],[/\bmaf\b/,.6]]},
 vac_ok:{t:'Estável 17–21 inHg',r:'ok',m:[[/entrada de ar|falsa de ar|vacuo|vazamento de ar/,.5],[/correia|ponto|sincron|distribui/,.6],[/escap|catalis|entupi/,.7]]},
 vac_baixo:{t:'Estável, mas baixo',r:'falha',m:[[/entrada de ar|falsa de ar|vacuo|vazamento de ar|junta do coletor/,1.5],[/correia|ponto|sincron|distribui|defasad/,1.8],[/compress|anel|aneis/,1.2]],dica:'Vácuo baixo e estável: ponto atrasado (distribuição) ou entrada de ar.'},
 vac_reg:{t:'Cai regular a cada volta',r:'falha',m:[[/valvula|cabecote|compress/,2],[/vela|bobina|ignic/,1.2]],dica:'Queda regular: válvula queimada ou presa. Confirme com compressão.'},
 vac_irreg:{t:'Oscila irregular',r:'falha',m:[[/vela|bobina|cabo de vela|ignic/,1.6],[/\bbico|injetor/,1.4],[/entrada de ar|falsa de ar|vacuo/,1.3]],dica:'Oscilação irregular: falha de ignição ou de mistura.'},
 vac_cai:{t:'Cai devagar a 2.500 rpm',r:'falha',m:[[/escap|catalis|silencios|entupi/,2.5]],dica:'Escape ou catalisador entupido: confira a contrapressão.'},
 aneis:{t:'Molhada subiu: anéis',r:'falha',m:[[/\banel\b|aneis|pistao|desgaste do motor/,2.2],[/valvula|junta do cabecote/,.6]]},
 valvulas:{t:'Molhada não subiu: válvulas',r:'falha',m:[[/valvula|cabecote/,1.8],[/\banel\b|aneis/,.6]]},
 junta:{t:'Dois cilindros vizinhos baixos: junta',r:'falha',m:[[/junta do cabecote/,2.5],[/\banel\b|aneis/,.7]]}};
const VACP=['vac_ok','vac_baixo','vac_reg','vac_irreg','vac_cai'];
function ftPat(r){const l=parseFloat(String(r.l||'').replace(',','.')),a=parseFloat(String(r.a||'').replace(',','.'));if(!isFinite(l)&&!isFinite(a))return'';
 if(!isFinite(l)||!isFinite(a))return(isFinite(l)?l:a)<-10?'rica':'';const L=l,A=a;if(L<-10||A<-10)return'rica';if(L>10&&A>10)return'pobre_tudo';if(L>10&&A<=L-5)return'pobre_lenta';if(L>10)return'pobre_tudo';return'normal_ft'}
function compPat(o){const d=dgOf(o),D=nums((d.t.compdry||{}).v),W=nums((d.t.compwet||{}).v);if(D.length<2||W.length<2)return'';const mx=Math.max(...D),low=D.map((x,i)=>x<mx*.9?i:-1).filter(i=>i>=0);if(!low.length)return'';
 if(low.length==2&&low[1]-low[0]==1&&!low.some(i=>W[i]!=null&&W[i]>D[i]*1.1))return'junta';const sobe=low.some(i=>W[i]!=null&&W[i]>D[i]*1.1);return sobe?'aneis':'valvulas'}
/* 2) falha presente agora? Se não, "OK" descarta menos (defeito intermitente) */
function fatorAgora(o,r,f){return dgOf(o).agora=='nao'&&r=='ok'&&f<1?1-(1-f)*.35:f}
/* probabilidade de o teste dar "Fora" se a causa for esta (para escolher o próximo teste) */
function pFora(t,causa){const M=MAT[t];if(M){let best=null;grp(causa).forEach(g=>{if(M[g]){const[a,b]=M[g],s=Math.max(0,Math.min(1,(Math.log(a)-Math.log(b))/(Math.log(3.5)-Math.log(.25))));if(best==null||s>best)best=s}});return best==null?.15:.15+.7*best}
 return lk(t,causa)?.75:.15}
const ent=P=>-P.reduce((s,p)=>s+(p>0?p*Math.log2(p):0),0);
/* 9) contra-prova da causa mais provável */
function contraProva(o,pc,av){if(!pc||!pc.length||pc[0].p<55)return null;const d=dgOf(o),G=grp(pc[0].t);if(!G.length)return null;
 const L=[...new Set(G.flatMap(g=>CONF[g]||[]))].filter(t=>TESTS[t]);if(!L.length)return null;
 const fz=L.find(t=>res(d,t)=='falha');if(fz)return{ok:fz};const okd=L.find(t=>res(d,t)=='ok');
 const falta=L.find(t=>!res(d,t)&&(!av||hasEq(TESTS[t],av)));return{falta,okd}}

function causesFor(o,M){const d=dgOf(o),v=vOf(o),m=new Map();const add=(t,w,src)=>{const k=dkey(t);if(!k)return;const x=m.get(k)||{t,w:0,src:[],hist:0};x.w+=w;if(src&&!x.src.includes(src))x.src.push(src);m.set(k,x)};
 d.cod.forEach(c=>{const r=lookupV(c,v);if(r)r.ca.forEach((x,i)=>add(x,3-i*.3,c))});d.sin.forEach(s=>{const y=SYM[s];if(y)y.ca.forEach((x,i)=>add(x,2-i*.2,y.t))});
 M.forEach(g=>{const k=dkey(g.def);const x=m.get(k)||{t:g.def,w:0,src:[],hist:0};x.w+=4+g.casos.length*3;x.hist=g.casos.length;m.set(k,x)});
 /* 2.42.0: teste "Fora" reforça e "OK" enfraquece as causas que ele confere (tabela TC), misturado com o que os casos da oficina ensinaram */
 const cx=ctxAjuste(o,m);
 const S=aprMapa();let ap=0;const base=['bat','drop','refgnd','ecugnd'].some(t=>res(d,t)=='falha');
 Object.entries(d.t||{}).forEach(([t,r])=>{if(!r||!TESTS[t]||(r.r!='falha'&&r.r!='ok'))return;const P=r.pat&&PATS[r.pat]&&PATS[r.pat].r==r.r?PATS[r.pat]:null;
  m.forEach(x=>{let f=1,a=0;if(P){const c=nC(x.t);P.m.forEach(([rx,k])=>{if(rx.test(c))f*=k});if(f>1&&!x.src.includes(P.t))x.src.push(P.t)}else[f,a]=fatorTeste(t,r.r,x.t,S);
   f=fatorAgora(o,r.r,f);if(base&&SENS.has(t))f=Math.pow(f,.5);x.w*=f;if(a)ap=1})});
 const ff=ffAjuste(o,m);
 /* reparo que não resolveu neste modelo perde peso */
 casos().forEach(c=>{if(c.conf!='falhou'||c.os===o.id||!mesmoCarro(v,c.veh||{}))return;const x=m.get(dkey(c.def));if(x){x.w*=.6;const w='não resolveu neste modelo';if(!x.src.includes(w))x.src.push(w)}});
 casos().forEach(c=>{if(c.conf!='falhou'||c.os===o.id||mesmoCarro(v,c.veh||{})||!(c.cod||[]).some(x=>d.cod.includes(x)))return;const x=m.get(dkey(c.def));if(x){x.w*=.8;const w='não resolveu em carro parecido';if(!x.src.includes(w))x.src.push(w)}});
 const L=[...m.values()].sort((a,b)=>b.w-a.w);L.apr=ap;L.ff=ff;L.cx=cx;L.base=base;return L}
/* ---- testes criados pela oficina (db.dtests) entram na mesma lista dos testes de fábrica ---- */
const meus=()=>Array.isArray(db.dtests)?db.dtests:(db.dtests=[]);
function syncT(){meus().forEach(t=>{if(t&&t.id)TESTS[t.id]={id:t.id,n:t.n,eq:['vis'],como:t.como||'',esp:t.esp||'',meu:1}})}
/* ---- aprendizado: testes que você acrescentou à mão em outros carros com código, sintoma ou relato parecido ---- */
const STOPW=new Set('carro quando esta está estao muito depois para com nao não liga ligar fica ficando cliente disse relata relatou veiculo veículo problema defeito anda andar hora horas vezes pouco ainda tambem também sobre entre desde mesmo outro outra sendo fazer fazendo motor'.split(' '));
const pal=t=>new Set(norm(t).replace(/[^a-z0-9 ]/g,' ').split(' ').filter(w=>w.length>=4&&!STOPW.has(w)));
function aprendidos(o){const d=dgOf(o),P=pal(o.problema),m=new Map();
 db.orders.forEach(x=>{if(x.id==o.id||!x.dg||typeof x.dg!='object')return;const e=x.dg,T=e.t||{};
  const ts=[...new Set([...(e.ext||[]),...Object.keys(T).filter(k=>TESTS[k]&&TESTS[k].meu)])].filter(k=>TESTS[k]&&T[k]&&T[k].r);if(!ts.length)return;
  const sc=(e.cod||[]).filter(c=>d.cod.includes(c)),ss=(e.sin||[]).filter(c=>d.sin.includes(c)),sp=[...pal(x.problema)].filter(w=>P.has(w));
  if(!sc.length&&!ss.length&&!sp.length)return;const why=sc[0]||(ss[0]&&SYM[ss[0]]?SYM[ss[0]].t:'')||('relato com “'+sp[0]+'”');
  ts.forEach(k=>{const a=m.get(k)||{n:0,why:new Set(),fora:0};a.n++;a.why.add(why);if(T[k].r=='falha')a.fora++;m.set(k,a)})});
 return m}
function meusHTML(){syncT();const L=meus();return`<div class="card"><b>Testes da oficina</b><p class="muted" style="margin:4px 0 10px">Testes que você criou em "Fazer outro teste". Aparecem na busca e como sugestão em carros com defeito parecido.</p>${L.length?L.map(t=>{const n=db.orders.filter(o=>o.dg&&o.dg.t&&o.dg.t[t.id]&&o.dg.t[t.id].r).length;return`<div class="dg-meu"><div><b>${esc(t.n)}</b><small>${n?'usado em '+plural(n,'carro','carros'):'ainda não usado'}${t.esp?' · esperado: '+esc(t.esp):''}</small></div><button type="button" class="sm" onclick="DG.editTeste('${t.id}')">Editar</button><button type="button" class="sm dg" onclick="DG.delTeste('${t.id}')">Excluir</button></div>`}).join(''):'<p class="muted">Nenhum teste criado ainda.</p>'}</div>`}
const INJT=[[/^P03\d\d$/,/falha|trepid|engasg/,['pwrbal','injbal','advload']],[/^P017[1-5]$/,/consumo|fuma.a preta|cheiro de combust/,['injbal','wbo2','evap','flexad']],
 [/^P01(3[0-9]|4[0-9]|5[0-9]|6[0-7])$/,null,['o2resp','o2heat','wbo2']],[/^P0(03[0-9]|04[0-9]|05[0-9]|06[0-4]|13[5]|14[1]|15[5]|16[1])$/,null,['o2heat']],
 [/^P04[4-5]\d$/,/cheiro de combust|abastec/,['evap']],[/^P011[0-4]$/,null,['iatect']],[/^P01(1[5-9]|2[5-8])$/,/partida a frio|frio/,['iatect']],
 [/^P050[5-7]$/,/lenta/,['iacpos','advload']],[/^P03(2[5-9]|3[0-4])$/,/batida|detona/,['advload']],[/^P00(8[7-9])$|^P019[0-3]$/,null,['gdirail']],
 [/^P02(0\d|6\d|7[0-2])$/,null,['injcur','injbal','injbench']],[/^U0\d\d\d$|^P056[0-3]$|^P06\d\d$/,/varios sensores|luzes|apaga/,['ecugnd']],
 [/^P0(17[0-5]|30\d)$/,/partida|flex|etanol/,['flexad']],[/^P01(7[1-5])$|^P030\d$/,null,['injbench']]];
/* 2.62.1: defeito só de chassi (códigos C, luz do ABS): testes de motor vindos de casos antigos ou do aprendizado não entram */
const CHOK=new Set(['codes','bat','drop','draw','ripple','can','refgnd','ecugnd','res','wsslive','wssres','wssvis','absfus','absact','brkfl']);
function soChassi(o){const d=dgOf(o);if(d.cod.some(c=>/^[PB]/.test(c))||d.sin.some(s=>s!='luz-abs'&&s!='bateria'))return false;return d.cod.some(c=>/^C/.test(c))||d.sin.includes('luz-abs')}
function suggestions(o,M){syncT();const d=dgOf(o),v=vOf(o),m=new Map();const add=(t,f)=>{if(!TESTS[t])return;if(!m.has(t))m.set(t,{from:[],hist:0,ord:m.size});const x=m.get(t);if(f&&!x.from.includes(f))x.from.push(f)};
 (M||[]).forEach(g=>g.testes.forEach((n,t)=>{add(t,null);if(m.get(t))m.get(t).hist+=n}));
 d.cod.forEach(c=>{const r=lookupV(c,v);(r?r.tests:['codes']).forEach(t=>add(t,c))});d.sin.forEach(s=>{const y=SYM[s];if(y)y.tests.forEach(t=>add(t,y.t))});
 aprendidos(o).forEach((a,t)=>{add(t,'Aprendido: você usou em '+plural(a.n,'carro parecido','carros parecidos')+' ('+[...a.why].slice(0,2).join(', ')+')');const x=m.get(t);if(x)x.apr=a.n+a.fora});
 if(d.cod.some(c=>/^P030[1-8]$/.test(c)))['swapcoil','swapplug','swapinj'].forEach(t=>add(t,'Separa vela, bobina e injetor do cilindro'));
 /* 2.43.0: testes de injeção ligados aos códigos e aos sintomas */
 INJT.forEach(([rc,rs,L])=>{const c=d.cod.find(x=>rc.test(x)),y=rs&&d.sin.map(x=>SYM[x]).find(x=>x&&rs.test(norm(x.t)));if(c||y)L.forEach(t=>add(t,c||y.t))});
 if(d.cod.some(c=>/^P[0-3]/.test(c))||d.sin.length)BASE.forEach(t=>add(t,'Básico: confere antes dos sensores'));if(soChassi(o))[...m.keys()].forEach(t=>{if(!CHOK.has(t)&&!(TESTS[t]&&TESTS[t].meu))m.delete(t)});
 d.ext.forEach(t=>add(t,'Adicionado por você'));Object.entries(d.t).forEach(([t,r])=>{if(r&&(r.r||r.v||r.o))add(t,null)});return m}

/* ================= MENSAGENS ================= */
function msg({title,intro,items,okLabel,focus,alt,altLabel,warn}){
 DG._alt=alt||null;DG._focus=focus||'';
 $('#modal').innerHTML=`<div class="ov"><div class="md dg-msg${warn?' warn':''}" role="dialog" aria-modal="true"><h2 style="margin-top:0">${esc(title)}</h2>${intro?`<p>${esc(intro)}</p>`:''}${items&&items.length?`<ul>${items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`:''}<div class="bar" style="margin:12px 0 0"><span class="sp"></span>${alt?`<button type="button" onclick="DG.msgAlt()">${esc(altLabel||'Continuar mesmo assim')}</button>`:''}<button type="button" class="pr" onclick="DG.msgOk()">${esc(okLabel||'Entendi')}</button></div></div></div>`;
 setTimeout(()=>{const b=$('#modal .pr');if(b)b.focus()},20)}

/* ================= ABA "DIAGNÓSTICO" DA O.S. ================= */
const STEPS=[['sin','Sintomas e códigos'],['diag','Testes e causas'],['def','Defeito encontrado']];
const curStep=o=>{const d=dgOf(o);return UI.step[o.id]||(d.fim?'def':(d.cod.length||d.sin.length)?'diag':'sin')};
function DGtab(o){const d=dgOf(o),st=UI.step[o.id]=curStep(o),done={sin:!!(d.cod.length||d.sin.length),diag:Object.values(d.t).some(x=>x&&x.r),def:!!d.fim};
 const nav=`<div class="dg-steps" role="tablist" aria-label="Etapas do diagnóstico">${STEPS.map(([k,l],i)=>`<button type="button" role="tab" aria-selected="${st==k}" class="dg-stp${st==k?' on':done[k]?' ok':''}" onclick="DG.step('${k}')" aria-label="${l}"><b>${done[k]&&st!=k?'✓':i+1}</b><span>${{sin:'Códigos',diag:'Testes',def:'Defeito'}[k]}</span></button>`).join('')}</div>`;
 return nav+(typeof G.iaBar=='function'?G.iaBar(o):'')+(st=='diag'?stepDiag(o):st=='def'?stepDef(o):stepSin(o))+(st!='sin'&&typeof G.iaAjuda=='function'?G.iaAjuda(o,st):'')}
function codePrev(o){const p=parseCode(UI.code);
 if(p.empty)return'';
 if(!p.ok)return p.raw.length<5?`<span class="muted">Continue digitando… (${esc(p.raw)})</span>`:`<span class="dg-err">“${esc(p.raw)}” não é um código válido. Exemplo: P0171</span>`;
 const r=lookupV(p.code,o?vOf(o):undefined);return`<b>${p.code}</b> <span>${r?esc(r.t):'Ainda sem descrição. Ao adicionar, você poderá cadastrar a descrição.'}</span> <span class="muted">· toque em Adicionar</span>`}
function symSug(o){const q=UI.sym;if(!q||norm(q).trim().length<3)return'';const d=dgOf(o);const m=matchSym(q).filter(s=>!d.sin.includes(s.id));
 if(!m.length)return`<p class="muted" style="margin:6px 0">Nenhum sintoma parecido. Tente outras palavras ou escolha na lista abaixo.</p>`;
 return m.map(s=>`<button type="button" class="dg-sug" onclick="DG.addSym('${s.id}')"><b>+ ${esc(s.t)}</b><small>Toque para adicionar · ${s.tests.length} testes</small></button>`).join('')}
/* 2.65.0: códigos e sintomas que mais aparecem na oficina (2 vezes ou mais) viram botões */
function maisUsados(){const c=new Map(),s=new Map(),ad=(m,k)=>m.set(k,(m.get(k)||0)+1);
 db.orders.forEach(x=>{const d=x.dg;if(!d)return;(d.cod||[]).forEach(k=>ad(c,k));(d.sin||[]).forEach(k=>ad(s,k))});
 casos().forEach(x=>{const oo=x.os&&od(x.os);if(oo&&oo.id)return;(x.cod||[]).forEach(k=>ad(c,k));(x.sin||[]).forEach(k=>ad(s,k))});
 const top=m=>[...m.entries()].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]))).map(x=>x[0]);return{c:top(c),s:top(s).filter(k=>SYM[k])}}
function stepSin(o){const d=dgOf(o),v=vOf(o),L=lOf(o),MU=maisUsados();
 const fromQ=o.problema?matchSym(o.problema).filter(s=>!d.sin.includes(s.id)).slice(0,3):[];
 const lc=lCods(L.cod).map(x=>parseCode(x)).filter(p=>p.ok&&!d.cod.includes(p.code)).map(p=>p.code);
 return`${o.problema?`<div class="fbar">${svgi('osres')}<span><b>Relato:</b> ${esc(o.problema)}</span></div>`:''}
 <div class="card"><div class="dg-h"><b>Códigos de falha</b><small class="muted">lidos no scanner</small></div>
  ${lc.length?`<div class="dg-sugrow">Códigos no laudo: ${lc.map(c=>`<button type="button" class="sm" onclick="DG.addCode('${c}')">+ ${c}</button>`).join('')}</div>`:''}
  ${(m=>m.length?`<div class="dg-sugrow dg-mu">Mais comuns aqui: ${m.map(c=>`<button type="button" class="sm" onclick="DG.addCode('${c}')">+ ${c}</button>`).join('')}</div>`:'')(MU.c.filter(c=>!d.cod.includes(c)&&!lc.includes(c)).slice(0,6))}
  <div class="dg-row"><input id="dgcode" class="dg-code" placeholder="P0171" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Código de falha" value="${esc(UI.code)}" oninput="DG.cin(this.value)" onkeydown="if(event.key=='Enter'){event.preventDefault();DG.addCode()}"><button type="button" class="pr" onclick="DG.addCode()">Adicionar</button></div>
  <div class="dg-prev" id="dgprev">${codePrev(o)}</div>
  ${fotoBtns()}
  ${d.cod.map(c=>codeCard(o,c)).join('')}
 </div>
 ${ffHTML(o)}
 <div class="card"><div class="dg-h"><b>Sintomas</b><small class="muted">o que o carro apresenta</small></div>
  ${fromQ.length?`<small class="muted">Encontrados no relato</small><div class="dg-sugs">${fromQ.map(s=>`<button type="button" class="dg-sug" onclick="DG.addSym('${s.id}')"><b>+ ${esc(s.t)}</b><small>Toque para adicionar</small></button>`).join('')}</div>`:''}
  ${(m=>m.length?`<small class="muted">Mais comuns aqui</small><div class="dg-chips dg-mus">${m.map(id=>`<button type="button" class="dg-chip" onclick="DG.addSym('${id}')">+ ${esc(SYM[id].t)}</button>`).join('')}</div>`:'')(MU.s.filter(id=>!d.sin.includes(id)&&!fromQ.some(x=>x.id==id)).slice(0,6))}
  <input id="dgsym" placeholder="Descreva: barulho no motor, esquentando…" autocomplete="off" aria-label="Descrever sintoma" value="${esc(UI.sym)}" oninput="DG.sin(this.value)" onkeydown="if(event.key=='Enter'){event.preventDefault();const b=document.querySelector('#dgsug .dg-sug');if(b)b.click()}">
  <div id="dgsug" class="dg-sugs">${symSug(o)}</div>
  ${d.sin.length?`<div class="dg-chips dg-sel">${d.sin.filter(id=>SYM[id]).map(id=>`<button type="button" class="dg-chip" aria-pressed="true" title="Tirar" onclick="DG.tsym('${id}')">${esc(SYM[id].t)} ×</button>`).join('')}</div>`:''}
  <details class="dg-all" ${UI.symAll?'open':''} ontoggle="DG.ui.symAll=this.open"><summary>Escolher na lista de sintomas</summary>${SG.map(g=>`<small class="muted dg-gl">${g[0]}</small><div class="dg-chips">${g[1].map(id=>`<button type="button" class="dg-chip" aria-pressed="${d.sin.includes(id)}" onclick="DG.tsym('${id}')">${esc(SYM[id].t)}</button>`).join('')}</div>`).join('')}</details>
 </div>
 <div class="dg-next"><span class="muted" id="dgab">${abMsg(o)}</span><button type="button" class="pr" onclick="DG.step('diag')">Ver diagnóstico →</button></div>`}
function codeCard(o,c){const v=vOf(o),r=lookupV(c,v);const tag=r&&r.custom?`<span class="mb" style="--c:${KB}">${r.custom.modelo?'Oficina · '+esc(r.custom.modelo):'Descrição da oficina'}</span>`:r&&r.auto?mb(r.auto=='fab'?'Sugestão automática':'Base ampliada',r.auto=='fab'?KA:KB):'';const en=r&&!r.custom&&r.en?`<small class="muted" style="display:block">SAE: ${esc(r.en)}</small>`:'';
 return`<div class="dg-cc"><span class="dg-ro">${esc(c)}</span><span class="dg-cct"><b>${esc(r&&r.t?r.t:'Sem descrição cadastrada')}</b>${en}${r?mb('Gravidade '+(SEV[r.s]||'Média'),r.s==3?KR:r.s==2?KA:KG):''} ${tag}${esqC(o,c)}</span>
  <span class="dg-cca">${r?`<button type="button" class="sm" onclick="DG.editCode('${c}')">Editar</button>`:`<button type="button" class="sm pr" onclick="DG.editCode('${c}')">+ Descrição</button>`}<button type="button" class="sm" aria-label="Remover ${esc(c)}" onclick="DG.rmCode('${c}')">×</button></span></div>`}
function abMsg(o){const d=dgOf(o),p=parseCode(UI.code),pc=p.ok&&!d.cod.includes(p.code),ps=UI.sym&&matchSym(UI.sym).some(x=>!d.sin.includes(x.id));
 const a=[];if(d.cod.length)a.push(plural(d.cod.length,'código','códigos'));if(d.sin.length)a.push(plural(d.sin.length,'sintoma','sintomas'));
 if(pc||ps)a.push((pc&&ps?'código e sintoma digitados':pc?'código digitado':'sintoma digitado')+' entram ao avançar');return a.length?a.join(' · '):'Digite um código ou escolha um sintoma'}
function stepDiag(o){const d=dgOf(o),av=eqSet(),M=matchCases(o),sug=suggestions(o,M),C=causesFor(o,M);
 {const pc0=pctCausas(C),cp=contraProva(o,pc0,av);if(cp&&cp.falta&&!sug.has(cp.falta))sug.set(cp.falta,{from:['Confirma '+pc0[0].t],hist:0,ord:sug.size})}
 if(!d.cod.length&&!d.sin.length&&!String(o.problema||'').trim())return empty('oslaudo','Informe os códigos de falha ou os sintomas para montar o diagnóstico.',`<button class="pr" onclick="DG.step('sin')">Informar sintomas e códigos</button>`);
 const ids=[...sug.keys()].sort((a,b)=>{const A=sug.get(a),B=sug.get(b);return(B.hist-A.hist)||((B.apr||0)-(A.apr||0))||(A.ord-B.ord)});
 const can=ids.filter(t=>hasEq(TESTS[t],av)||res(d,t)),cannot=ids.filter(t=>!can.includes(t)),reg=can.filter(t=>res(d,t)).length,fal=ids.filter(t=>res(d,t)=='falha');
 const shown=can.filter(t=>UI.tf=='pend'?!res(d,t):UI.tf=='falha'?res(d,t)=='falha':true),mx=C.length?C[0].w:1;
 return`<div class="dg-sum">${d.cod.map(c=>`<span class="dg-ro sm">${esc(c)}</span>`).join('')}${d.sin.map(s=>SYM[s]?`<span class="dg-tg">${esc(SYM[s].t)}</span>`:'').join('')}<button type="button" class="sm" onclick="DG.step('sin')">alterar</button></div>
 ${M.length?`<details class="card dg-fast"${reg?'':' open'}><summary class="dg-h"><b>Caminho rápido · casos já resolvidos na oficina</b><small class="muted">${plural(M.length,'defeito','defeitos')}: ${esc(M[0].def)}${M.length>1?'…':''}</small></summary><p class="muted" style="margin:0 0 8px">Carros que chegaram com os mesmos códigos ou sintomas e o defeito que foi encontrado.</p>
  ${M.slice(0,4).map(g=>{const last=g.casos[g.casos.length-1],ts=[...g.testes.entries()].sort((a,b)=>b[1]-a[1]).map(([t])=>TESTS[t]?TESTS[t].n:t);
   return`<div class="dg-case"><div class="dg-ct"><b>${esc(g.def)}</b><span class="dg-n">${plural(g.casos.length,'caso','casos')}${g.ok?' · '+g.ok+' confirmado'+(g.ok>1?'s':''):''}</span></div>
   <small>Em comum: ${[...g.codes].map(esc).join(', ')}${g.codes.size&&g.syms.size?' · ':''}${[...g.syms].map(s=>SYM[s]?esc(SYM[s].t):'').join(', ')}</small>
   ${ts.length?`<small><b>Confirmado com:</b> ${ts.map(esc).join(', ')}</small>`:''}${g.sols.size?`<small><b>Solução:</b> ${[...g.sols].slice(0,2).map(esc).join(' / ')}</small>`:''}
   <small>Último: ${esc([last.veh&&last.veh.modelo,last.veh&&last.veh.motor].filter(Boolean).join(' '))} · ${D(last.data)}</small>
   <div><button type="button" class="sm pr" onclick="DG.pick(${esc(JSON.stringify(g.def))},${esc(JSON.stringify(g.sis||''))})">É este o defeito</button></div></div>`}).join('')}</details>`:''}
 ${!can.length?ctxHTML(o):UI.glista?`<button type="button" class="sm dg-gbt" onclick="DG.ui.glista=0;render()">← Voltar ao modo guiado</button>`+ctxHTML(o):guiaHTML(o,can,sug,av,C,reg)+ctxHTML(o)+`<details class="dg-all"><summary>Todos os testes e causas</summary>`}
 ${C.length?'':'<!--'}<div class="card"><div class="dg-h"><b>Causas prováveis</b><small class="muted">da mais para a menos provável</small></div>
  <ol class="dg-causes">${C.slice(0,UI.cmore?8:3).map(c=>`<li class="${c.hist?'hist':''}"><span><b>${esc(c.t)}</b><small>${c.hist?`Encontrado em ${plural(c.hist,'caso','casos')} da oficina${c.src.length?' · ':''}`:''}${c.src.map(esc).join(' · ')}</small><i style="--w:${Math.round(c.w/mx*100)}%"></i></span><button type="button" class="sm" onclick="DG.pick(${esc(JSON.stringify(c.t))},'')">É este</button></li>`).join('')}</ol>${C.length>3?`<button type="button" class="sm dg-more" onclick="DG.ui.cmore=!DG.ui.cmore;render()">${UI.cmore?'Mostrar menos':'Ver mais '+(Math.min(8,C.length)-3)+' causas'}</button>`:''}</div>${C.length?'':'-->'}
 <div class="card"><div class="dg-h"><b>Testes</b><small class="muted">${reg} de ${can.length} feitos${fal.length?` · <span style="color:${KR}">${fal.length} fora do esperado</span>`:''}</small></div>
  <div class="dg-bar"><i style="width:${can.length?reg/can.length*100:0}%"></i></div>
  ${seg([['todos','Todos'],['pend','Pendentes'],['falha','Fora do esperado']],UI.tf,'_dgtf').replace(/setF\('_dgtf',/g,'DG.tfil(')}
  ${(UI.tmore?shown:[...shown.filter(t=>res(d,t)),...shown.filter(t=>!res(d,t))].slice(0,Math.max(5,shown.filter(t=>res(d,t)).length+3))).map(t=>tcard(o,t,sug.get(t),av)).join('')||'<p class="muted">Nenhum teste neste filtro.</p>'}
  ${(()=>{const n=shown.length-Math.max(5,shown.filter(t=>res(d,t)).length+3);return n>0||UI.tmore&&shown.length>5?`<button type="button" class="sm dg-more" onclick="DG.ui.tmore=!DG.ui.tmore;render()">${UI.tmore?'Mostrar menos testes':'Ver mais '+plural(n,'teste','testes')}</button>`:''})()}
  ${cannot.length?`<details class="dg-miss"><summary>${plural(cannot.length,'teste pede','testes pedem')} equipamento que a oficina não marcou</summary>${cannot.map(t=>tcard(o,t,sug.get(t),av)).join('')}</details>`:''}
  <label>Fazer outro teste</label>${tBusca('add','Digite: compressão, bobina, fumaça, injetor…')}
 </div>${!can.length||UI.glista?'':'</details>'}
 <div class="dg-next"><span class="muted">${plural(Object.values(d.t).filter(x=>x&&x.r).length,'teste registrado','testes registrados')}</span><button type="button" class="pr" onclick="DG.step('def')">Achei o defeito →</button></div>`}
function tcard(o,tid,info,av){const t=TESTS[tid],d=dgOf(o),r=d.t[tid]||{},man=d.ext.includes(tid),from=info?info.from:[],ab=!!(r.r||r.v||r.o||(UI.top||{})[tid]||(o.fotos||[]).some(f=>f.tid==tid));
 return`<div class="dg-tc${r.r?' r-'+r.r:''}"><div class="dg-th"><b>${esc(t.n)}</b><span class="dg-eqs">${info&&info.hist?`<span class="dg-hb">Confirmou defeito em ${plural(info.hist,'caso','casos')}</span>`:''}${eqLabel(t,av)}</span></div>
  ${valsCarro(o,tid)}${esqB(o,tid)}${from.length?`<small class="muted${from.some(f=>/^Aprendido/.test(f))?' dg-apr':''}">${from.some(f=>/^Aprendido/.test(f))?'':'Indicado por: '}${from.map(esc).join(' · ')}</small>`:''}
  ${t.meu?`${t.como||t.esp?`<details><summary>Como fazer e valor esperado</summary>${t.como?`<p>${esc(t.como)}</p>`:''}${t.esp?`<p><b>Esperado:</b> ${esc(t.esp)}</p>`:''}</details>`:''}<button type="button" class="dg-tmais" onclick="DG.editTeste('${tid}')">${t.como||t.esp?'Editar este teste':'Teste da oficina · escrever como fazer e o valor esperado'}</button>`:`${(window.DGILU||{})[tid]?`<div class="dg-ilu dg-ilu-v">${DGILU[tid].svg}<p>${esc(DGILU[tid].leg)}</p></div>`:''}<details><summary>Como fazer e valor esperado</summary><p>${esc(t.como)}</p><p><b>Esperado:</b> ${esc(t.esp)}</p></details>`}
  <div class="dg-seg${SWAPL[tid]?' dg-seg3':''}" role="group" aria-label="Resultado">${(SWAPL[tid]||[['ok','OK'],['falha','Fora'],['inc','Inconclusivo']]).map(([k,l])=>`<button type="button" data-r="${k}" aria-pressed="${r.r==k}" onclick="DG.res('${tid}','${k}')">${l}</button>`).join('')}</div>${patHTML(o,tid)}
  ${ab?`<div class="dg-tin"><input placeholder="Valor medido" value="${esc(r.v)}" onchange="DG.tval('${tid}','v',this.value)" aria-label="Valor medido"><input placeholder="Observação" value="${esc(r.o)}" onchange="DG.tval('${tid}','o',this.value)" aria-label="Observação"></div>${vaHTML(o,tid,r)}
  ${tfotos(o,tid)}`:UI.gcard===tid?`<div class="dg-tin dg-tin1"><input placeholder="${VALIDOS.has(tid)?'Valor medido: o app marca OK ou Fora':'Valor medido (opcional)'}" value="${esc(r.v)}" onchange="DG.tval('${tid}','v',this.value)" aria-label="Valor medido"></div>${vaHTML(o,tid,r)}<button type="button" class="dg-tmais" onclick="(DG.ui.top=DG.ui.top||{})['${tid}']=1;render()">+ observação ou foto</button>`:`<button type="button" class="dg-tmais" onclick="(DG.ui.top=DG.ui.top||{})['${tid}']=1;render()">+ valor medido, observação ou foto</button>`}
  ${man?`<button type="button" class="sm" onclick="DG.rmTest('${tid}')">Remover teste</button>`:''}</div>`}
/* 2.61: ponte com os Esquemas (esquemas.js carrega sob demanda) */
function esqOk(){if(window.ESQ&&ESQ.dgBloco)return true;if(typeof esqCarrega=='function'&&!UI.esqLd){UI.esqLd=1;esqCarrega().then(()=>{if(S.v=='diag'||S.v=='order')render()}).catch(()=>{})}return false}
const esqB=(o,tid)=>esqOk()?ESQ.dgBloco(o,tid):'';
const esqC=(o,c)=>esqOk()&&ESQ.dgCod?ESQ.dgCod(o,c):'';
const esqT=o=>esqOk()&&ESQ.dgTopo?ESQ.dgTopo(o)+(ESQ.dgExtra?ESQ.dgExtra(o):''):'';
const VALIDOS=new Set(['compdry','bat','fpress','vacidle','leak','ft','draw','refgnd','map','oilpress','ect','rpmcrank','misf','maf','injbal','pwrbal','injbench','o2heat','wbo2','iatect','ecugnd']);
function vaHTML(o,tid,r){if(r&&r.vesq)return'';const a=r&&String(r.v||'').trim()?valAval(tid,r.v,o):null;if(!a)return'';return`<small class="dg-va va-${a.st}">${a.st=='ok'?'✓':'✗'} ${esc(a.txt)}${r.auto?' · marcado pelo valor':''}</small>`}
/* busca de teste: digita e aparece */
const RLB={ok:'OK',falha:'Fora',inc:'Inconclusivo'};
function tbAcha(q,excl){syncT();const W=norm(q).replace(/[^a-z0-9 ]/g,' ').split(' ').filter(Boolean);if(!W.length)return[];
 return Object.values(TESTS).filter(t=>!(excl&&excl.has(t.id))).map(t=>{const nm=norm(t.n),tx=nm+' '+norm(t.eq.map(a=>a.split('+').map(x=>EQ[x]||x).join(' ')).join(' '))+' '+norm(t.como||'');
  if(!W.every(w=>tx.includes(w)))return null;return[t,W.reduce((a,w)=>a+(nm.includes(w)?(nm.startsWith(w)?3:2):0),0)]}).filter(Boolean).sort((a,b)=>b[1]-a[1]||a[0].n.localeCompare(b[0].n)).slice(0,8).map(x=>x[0])}
function tbRes(k){const el=document.getElementById('dgtbr-'+k);if(!el)return;const o=cur(),d=o?dgOf(o):{t:{}},q=UI['tb'+k]||'';
 const excl=k=='add'&&o?new Set([...suggestions(o,matchCases(o)).keys(),...(d.ext||[])]):null,L=tbAcha(q,excl);
 el.innerHTML=!q.trim()?'':L.length?L.map(t=>{const r=d.t&&d.t[t.id];return`<button type="button" class="dg-tbi" onclick="DG.tbPick('${k}','${t.id}')"><b>${esc(t.n)}</b>${r&&r.r?mb(RLB[r.r],r.r=='falha'?KR:r.r=='ok'?KG:KA):''}<small>${esc(t.esp||'')}</small></button>`}).join(''):`<p class="muted" style="margin:6px 0">Nenhum teste da lista com “${esc(q)}”.</p>`;
 if(q.trim().length>=3&&!Object.values(TESTS).some(t=>norm(t.n)==norm(q.trim())))el.innerHTML+=`<button type="button" class="dg-tbi dg-novo" onclick="DG.novoTeste('${k}')"><b>+ Criar o teste “${esc(q.trim())}”</b><small>Fica salvo na oficina e aparece como sugestão em carros com defeito parecido</small></button>`}
function tBusca(k,ph){return`<input id="dgtb-${k}" type="search" autocomplete="off" placeholder="${ph}" value="${esc(UI['tb'+k]||'')}" oninput="DG.tbF('${k}',this.value)"><div id="dgtbr-${k}" class="dg-tbr"></div>`}
function stepDef(o){const d=dgOf(o),C=causesFor(o,matchCases(o)).slice(0,6),done=Object.entries(d.t).filter(([,r])=>r&&r.r).sort((a,b)=>(a[1].r=='falha'?0:1)-(b[1].r=='falha'?0:1));
 const prev=[...new Set(casos().map(c=>c.def).filter(Boolean))];
 return`${d.fim?`<div class="card dg-ok"><b>✓ Salvo no histórico de casos${d.laudo?' e no laudo':''}</b><p class="muted" style="margin:4px 0 0">Quando outro carro chegar com ${esc(d.cod.join(', ')||'os mesmos sintomas')}, este defeito aparece no Caminho rápido.</p></div>`:''}
 ${confHTML(o)}${proxHTML(o)}
 <div class="card"><div class="dg-h"><b>Qual foi o defeito?</b></div>
  ${C.length?`<small class="muted">Toque para preencher</small><div class="dg-chips" style="margin-bottom:10px">${C.map(c=>`<button type="button" class="dg-chip" aria-pressed="${dkey(d.def)==dkey(c.t)}" onclick="DG.pick(${esc(JSON.stringify(c.t))},'',1)">${esc(c.t)}</button>`).join('')}</div>`:''}
  <label>Defeito encontrado<input id="dgdef" list="dgdl" value="${esc(d.def)}" placeholder="Ex.: Mangueira do respiro (PCV) rachada" onchange="DG.set('def',this.value)"></label><datalist id="dgdl">${prev.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <div class="g2"><label>Sistema<select id="dgsis" onchange="DG.set('sis',this.value)"><option value="">Escolha…</option>${SISTEMAS.map(s=>`<option ${d.sis==s?'selected':''}>${s}</option>`).join('')}</select></label>
</div>
  <div class="dg-tcx"><b class="dg-lb">Teste que confirmou</b>${d.tc&&TESTS[d.tc]?`<div class="dg-tcsel"><span><b>${esc(TESTS[d.tc].n)}</b>${d.t[d.tc]&&d.t[d.tc].r?' '+mb(RLB[d.t[d.tc].r],d.t[d.tc].r=='falha'?KR:d.t[d.tc].r=='ok'?KG:KA):''}</span><button type="button" class="sm" onclick="DG.set('tc','');render()">Trocar</button></div>`
   :`${done.length?`<small class="muted">Testes que você fez</small><div class="dg-chips" style="margin:4px 0 8px">${done.map(([t,r])=>TESTS[t]?`<button type="button" class="dg-chip" onclick="DG.tbPick('tc','${t}')">${esc(TESTS[t].n)} · ${RLB[r.r]}</button>`:'').join('')}</div>`:''}${tBusca('tc','Ou digite para procurar o teste…')}`}
  <label>Como foi o teste<textarea id="dgtcd" onchange="DG.set('tcd',this.value)" placeholder="Ex.: Correção em +24% na lenta; com o teste de fumaça apareceu vazamento na mangueira do servo-freio">${esc(d.tcd||'')}</textarea></label></div>
  <label>Solução / peças trocadas<textarea id="dgsol" onchange="DG.set('sol',this.value)" placeholder="Ex.: Troca da mangueira do respiro e reaprendizado da marcha lenta">${esc(d.sol)}</textarea></label>
  <label>Observações para o próximo mecânico<textarea onchange="DG.set('obs',this.value)" placeholder="Ex.: A mangueira rachada fica embaixo do coletor, só aparece com teste de fumaça">${esc(d.obs)}</textarea></label>
 </div>
 <div class="dg-next"><span class="muted">Salva no histórico da oficina e preenche o laudo da O.S.</span><button type="button" class="pr" onclick="DG.saveCase()">${d.fim?'Atualizar caso e laudo':'Salvar caso e preencher laudo'}</button></div>`}

/* status no botão da aba */
function dgInfo(o){const d=o.dg;if(!d||!started(o))return['Não iniciado','var(--mut)'];if(d.fim)return d.conf&&d.conf.r=='ok'?['Reparo confirmado',KG]:['Defeito achado',KG];
 const n=Object.values(d.t||{}).filter(x=>x&&x.r).length,f=Object.values(d.t||{}).filter(x=>x&&x.r=='falha').length;return[n?plural(n,'teste','testes'):'Em andamento',f?KR:KA]}

/* ================= AÇÕES ================= */
const cur=()=>(S.v=='order'||(S.v=='diag'&&S.id))?od(S.id):null;
const commit=o=>{if(o&&o.dg&&started(o)){cobra(o);if(!o.dg.tm&&!o.dg.fim)o.dg.tm={ms:0,on:Date.now()}}save();if(typeof osTabsRefresh=='function')osTabsRefresh()};
function commitDrafts(o){const d=dgOf(o);let n=0;const p=parseCode(UI.code);
 if(p.ok){if(!d.cod.includes(p.code)){d.cod.push(p.code);n++}UI.code=''}
 const s=UI.sym?matchSym(UI.sym).filter(x=>!d.sin.includes(x.id))[0]:null;if(s){d.sin.push(s.id);n++;UI.sym=''}if(n)commit(o);return n}

/* ================= MELHORIAS 2.7.0 ================= */
/* 2) cobrança do diagnóstico */
const taxa=()=>db.dgcfg&&db.dgcfg.taxa||null;
function cobra(o){const tx=taxa(),d=dgOf(o);if(d.fee||!tx||!(+tx.v>0)||['Concluída','Entregue'].includes(o.status))return;o.items=o.items||[];
 if(o.items.some(i=>i.dgfee||/diagn/.test(norm(i.d)))){d.fee='ja';return}
 o.items.push({iid:uid(),t:'Serviço',d:tx.d||'Diagnóstico',q:1,v:+tx.v,dgfee:1});d.fee=1;setTimeout(()=>toast('Cobrança do diagnóstico lançada na O.S. '+o.num+': '+R(+tx.v)),400)}
/* 9) cronômetro */
const tmMs=d=>d&&d.tm?(+d.tm.ms||0)+(d.tm.on?Date.now()-d.tm.on:0):0;
const tmTxt=ms=>{const m=Math.round(ms/60000);return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min'};
function tmPara(d){if(d.tm&&d.tm.on){d.tm.ms=(+d.tm.ms||0)+Date.now()-d.tm.on;d.tm.on=null}}
setInterval(()=>{const el=document.getElementById('dgtm');if(!el)return;const o=cur();if(o&&o.dg)el.textContent=tmTxt(tmMs(o.dg))},20000);
/* 5) retorno: o mesmo carro voltou com o mesmo problema */
const vidCaso=c=>c.vid||(c.os&&od(c.os)&&od(c.os).veh)||'';
function retornos(o){const d=dgOf(o);if(!o.veh||(!d.cod.length&&!d.sin.length))return[];const lim=new Date(Date.now()-30*864e5).toISOString().slice(0,10),ign=d.retIgn||[];
 return casos().filter(c=>c.os!==o.id&&vidCaso(c)==o.veh&&String(c.data||'')>=lim&&c.conf!='falhou'&&!ign.includes(c.id)&&((c.cod||[]).some(x=>d.cod.includes(x))||(c.sin||[]).some(x=>d.sin.includes(x))))}
function retornoHTML(o){return retornos(o).map(c=>`<div class="card dg-ret"><b>⚠ Este carro voltou</b><p style="margin:4px 0">Em ${D(c.data)}${c.num?' (O.S. '+esc(c.num)+')':''} ele teve <b>${esc(c.def)}</b> com ${esc([...(c.cod||[]),...(c.sin||[]).map(s=>SYM[s]?SYM[s].t:s)].join(', '))}${c.sol?'. Solução: '+esc(c.sol):''}.</p><p class="muted" style="margin:0 0 8px">Se é o mesmo problema, o reparo não resolveu e esse caso deixa de ser sugerido no caminho rápido.</p>
 <div class="bar" style="margin:0"><button type="button" class="pr" onclick="DG.retorno('${esc(c.id)}',1)">Não resolveu</button><button type="button" onclick="DG.retorno('${esc(c.id)}',0)">É outro problema</button></div></div>`).join('')}
/* 6) histórico do carro */
function histHTML(o){if(!o.veh)return'';const L=db.orders.filter(x=>x.veh==o.veh&&x.id!=o.id).sort((a,b)=>String(b.aberta||'').localeCompare(String(a.aberta||''))||String(b.num).localeCompare(String(a.num)));if(!L.length)return'';
 const u=L[0],ud=u.dg&&u.dg.def||((u.items||[]).find(i=>i.d&&!i.dgfee)||{}).d||u.problema||'';
 /* 2.65.0: a última O.S. aparece sem abrir; e avisa se já teve o mesmo código */
 const mesmo=dgOf(o).cod.filter(c=>L.some(x=>x.dg&&(x.dg.cod||[]).includes(c)));
 return`<details class="card dg-hist"><summary><b>Histórico deste carro</b> <span class="muted">${plural(L.length,'O.S. anterior','O.S. anteriores')}</span><small class="dg-hult">Última: ${D(u.aberta)}${ud?' · '+esc(String(ud).slice(0,60)):''}${mesmo.length?` · <b class="dg-hmc">já teve ${esc(mesmo.join(', '))}</b>`:''}</small></summary>${L.slice(0,8).map(x=>{const its=(x.items||[]).map(i=>i.d||i.t).filter(Boolean),dg=x.dg&&x.dg.def;
  return`<button type="button" class="dg-hi" onclick="go('order','${x.id}')"><span><b>O.S. ${esc(x.num)}</b> · ${D(x.aberta)} · ${esc(x.status)}</span><b>${R(oTot(x))}</b>${dg?`<small>Diagnóstico: ${esc(dg)}${x.dg.conf=='ok'?' ✓':''}</small>`:''}${its.length?`<small>${esc(its.slice(0,4).join(', '))}${its.length>4?'…':''}</small>`:''}</button>`}).join('')}${L.length>8?`<small class="muted">E mais ${L.length-8} na lista de O.S.</small>`:''}</details>`}
/* 7) fotos dos testes (vão para as fotos da O.S. e para o PDF) */
function tfotos(o,tid){const L=(o.fotos||[]).map((f,i)=>[f,i]).filter(([f])=>f.tid==tid);
 return`<div class="dg-tf">${L.map(([f,i])=>`<figure><img ${fimg(f.src)} alt="Foto do teste" onclick="verFoto(this.src)"><button type="button" aria-label="Remover foto" onclick="DG.tfotoRm(${i})">×</button></figure>`).join('')}<span class="dg-tfbs"><label class="dg-tfb" title="Tirar foto com a câmera">${svgi('cam')}<span>${L.length?'Mais foto':'Foto'}</span><input type="file" accept="image/*" capture="environment" hidden onchange="DG.tfoto('${tid}',this)"></label><label class="dg-tfb" title="Escolher da galeria">${svgi('galeria')}<span>Galeria</span><input type="file" accept="image/*" multiple hidden onchange="DG.tfoto('${tid}',this)"></label></span></div>`}
/* 8) dados do momento da falha (freeze frame) */
const FF=[['rpm','Rotação','rpm'],['temp','Temp. do motor','°C'],['carga','Carga','%'],['vel','Velocidade','km/h'],['map','MAP','kPa'],['stft','STFT','%'],['ltft','LTFT','%'],['tens','Bateria','V']];
const ffTxt=ff=>FF.filter(([k])=>ff&&ff[k]!=null&&String(ff[k]).trim()!=='').map(([k,l,u])=>`${l} ${ff[k]}${u?' '+u:''}`).join(' · ');
function ffHTML(o){const d=dgOf(o),ff=d.ff||{},t=ffTxt(ff);
 return`<details class="card dg-ff"${UI.ffAb?' open':''} ontoggle="DG.ui.ffAb=this.open?1:0"><summary><b>Dados do momento da falha</b> <span class="muted">${t?esc(t):'freeze frame (opcional)'}</span></summary>
 <div class="dg-ffoto"><label class="btn sm">${svgi('cam')}<span>Foto da tela do scanner</span><input type="file" accept="image/*" hidden onchange="DG.ffFoto(this)"></label><small id="dgffst" class="muted" aria-live="polite">Leio os valores e preencho. Confira depois.</small></div>
 <div class="dg-ffg">${FF.map(([k,l,u])=>`<label>${l}${u?' ('+u+')':''}<input inputmode="decimal" value="${esc(ff[k]==null?'':ff[k])}" onchange="DG.ffSet('${k}',this.value)"></label>`).join('')}</div></details>`}
function lerFF(txt){const t=norm(String(txt||'')).replace(/,/g,'.').replace(/\b(?:b|banco|bank)\s?[12]\b/g,' '),o={},n='[^0-9+\\-\\n]{0,24}?';
 const P=[['rpm','(?:rpm|rotacao(?: do motor)?|engine (?:speed|rpm))'+n+'(\\d{3,4})(?![\\d.])'],['temp','(?:temp\\w*\\.? ?(?:do |da )?(?:motor|liquido|arref\\w*|agua)|coolant temp\\w*|ect)'+n+'(-?\\d{1,3}(?:\\.\\d)?)'],
  ['carga','(?:carga(?: calculada| do motor)?|(?:calculated |engine )?load)'+n+'(\\d{1,3}(?:\\.\\d)?)'],['vel','(?:velocidade(?: do veiculo)?|vehicle speed|vss)'+n+'(\\d{1,3})(?![\\d.])'],
  ['map','(?:map|press\\w* (?:absoluta )?(?:do )?coletor|intake manifold\\w*(?: pressure)?)'+n+'(\\d{2,3}(?:\\.\\d)?)'],['stft','(?:stft|short term(?: fuel trim)?|correcao (?:de combustivel )?(?:de )?curto prazo|ft curto)'+n+'([+\\-]?\\d{1,2}(?:\\.\\d{1,2})?)'],
  ['ltft','(?:ltft|long term(?: fuel trim)?|correcao (?:de combustivel )?(?:de )?longo prazo|ft longo)'+n+'([+\\-]?\\d{1,2}(?:\\.\\d{1,2})?)'],['tens','(?:tensao(?: da bateria| do modulo)?|bateria|battery|control module voltage|voltage)'+n+'(\\d{1,2}\\.\\d{1,2})']];
 P.forEach(([k,rx])=>{const m=t.match(new RegExp(rx));if(m)o[k]=m[1].replace('.',',')});return o}
/* 3) relatório para o cliente */
function relTxt(o){const d=dgOf(o),c=cl(o.cli),v=vh(o.veh),vv=vOf(o),q=db.quotes.find(x=>x.os==o.id&&x.dg);
 const cods=d.cod.map(x=>{const r=lookupV(x,vv);return'• '+x+(r&&r.t?' — '+r.t:'')}).join('\n');
 /* 2.65.0: com o defeito achado, o cliente lê primeiro o que foi encontrado, o que fazer e quanto custa; a parte técnica vai no fim */
 if(d.def)return`Olá, ${c.nome||''}! Tudo bem?\n\nTerminamos o diagnóstico do seu ${vlabel(v)}${o.num?' (O.S. '+o.num+')':''}.\n`+
  `\n*O que encontramos*\n${d.def}\n`+(d.sol?`\n*O que precisa fazer*\n${d.sol}\n`:'')+(q?`\n*Valor:* ${R(sum(q.items,q.desc))} (orçamento Nº ${q.n})\n`:'')+
  (d.tc&&TESTS[d.tc]||d.tcd?`\n*Como confirmamos*\n${d.tc&&TESTS[d.tc]?TESTS[d.tc].n:''}${d.tc&&TESTS[d.tc]&&d.tcd?': ':''}${d.tcd||''}\n`:'')+
  (cods||d.sin.length||inspTxt(o)?`\n_Detalhes técnicos_\n${[cods,d.sin.map(s=>'• '+(SYM[s]?SYM[s].t:s)).join('\n'),inspTxt(o)?inspTxt(o).split('\n').map(x=>'• '+x).join('\n'):''].filter(Boolean).join('\n')}\n`:'')+
  `\nPosso seguir com o serviço? Qualquer dúvida, estou à disposição.\n\n${typeof empNome=='function'?empNome():''}`;
 return`Olá, ${c.nome||''}! Tudo bem?\n\nSegue o diagnóstico do seu ${vlabel(v)}${o.num?' (O.S. '+o.num+')':''}:\n`+
  (cods?`\n*Códigos de falha*\n${cods}\n`:'')+(d.sin.length?`\n*O que o carro apresentava*\n${d.sin.map(s=>'• '+(SYM[s]?SYM[s].t:s)).join('\n')}\n`:'')+
  (inspTxt(o)?`\n*Inspeção inicial*\n${inspTxt(o).split('\n').map(x=>'• '+x).join('\n')}\n`:'')+(d.def?`\n*O que encontramos*\n${d.def}\n`:'')+(d.tc&&TESTS[d.tc]||d.tcd?`\n*Como confirmamos*\n${d.tc&&TESTS[d.tc]?TESTS[d.tc].n:''}${d.tc&&TESTS[d.tc]&&d.tcd?': ':''}${d.tcd||''}\n`:'')+
  (d.sol?`\n*O que recomendamos*\n${d.sol}\n`:'')+(q?`\nOrçamento Nº ${q.n}: ${R(sum(q.items,q.desc))}\n`:'')+`\nQualquer dúvida, estou à disposição.\n\n${typeof empNome=='function'?empNome():''}`}
/* 10) confirmação do reparo */
function confHTML(o){const d=dgOf(o);if(!d.fim)return'';const tc=d.tc&&TESTS[d.tc],antes=tc&&d.t[d.tc]&&String(d.t[d.tc].v||'').trim(),dep=String(d.depois||'').trim(),a=tc&&dep?valAval(d.tc,dep,o):null;
 if(d.conf&&d.conf.r=='ok')return`<div class="card dg-ok"><b>✓ Reparo confirmado em ${D(d.conf.data)}</b><p class="muted" style="margin:4px 0 0">${d.conf.auto?'Automático: o carro não voltou com o mesmo problema em 30 dias. ':''}${dep?`${esc(tc?tc.n:'Teste')}: antes ${esc(antes||'—')} → depois ${esc(dep)}. `:''}Este caso conta como resolvido no caminho rápido.</p></div>`;
 /* 2.42.0: teste depois do reparo: o caso já sai confirmado, sem esperar 30 dias */
 return`<div class="card dg-conf"><b>Teste depois do reparo</b><ol class="dg-pos"><li>Apague os códigos.</li><li>Rode com o carro na condição em que a falha aparecia.</li><li>${tc?`Repita: <b>${esc(tc.n)}</b>${antes?` (antes: ${esc(antes)})`:''}`:'Repita o teste que mostrou o defeito'}.</li></ol>
 ${tc?`<label class="dg-dep">Valor depois do reparo<input id="dgdep" value="${esc(dep)}" placeholder="${antes?'Antes: '+esc(antes):'Ex.: 0 falhas, 170 psi'}" onchange="DG.set('depois',this.value);render()"></label>${a?`<small class="dg-va va-${a.st}">${a.st=='ok'?'✓':'✗'} ${esc(a.txt)}</small>`:''}`:''}
 <div class="bar" style="margin:8px 0 0"><button type="button" class="pr" onclick="DG.conf('ok')">${a&&a.st=='falha'?'Resolvido mesmo assim':'Resolvido ✓'}</button><button type="button" onclick="DG.conf('falhou')">${a&&a.st=='falha'?'Não resolveu ✗':'Não resolveu'}</button></div></div>`}
function proxHTML(o){const d=dgOf(o);if(!d.fim)return'';const q=db.quotes.find(x=>x.os==o.id&&x.dg);
 return`<div class="card"><b>Próximos passos</b><div class="dg-prox">
  <button type="button" class="${q?'':'pr'}" onclick="DG.orc()">${q?'Abrir o orçamento Nº '+esc(q.n):'Gerar orçamento'}</button>
  <button type="button" class="wa" onclick="DG.rel()">Enviar ao cliente (WhatsApp)</button></div></div>`}
/* 4) voz dentro do diagnóstico */
const VL={pe:'P',p:'P',be:'B',b:'B',ce:'C',c:'C',u:'U',a:'A',de:'D',d:'D',e:'E',efe:'F',f:'F'},VD={zero:'0',um:'1',uma:'1',dois:'2',duas:'2',tres:'3',quatro:'4',cinco:'5',seis:'6',meia:'6',sete:'7',oito:'8',nove:'9'};
function vozCodes(frase){const W=String(frase).split(/\s+/),out=new Set();let seq=[];
 const flush=()=>{const s=seq.join('');seq=[];(s.match(/[PBCU][0-3][0-9A-F]{3}/g)||[]).forEach(x=>out.add(x))};
 W.forEach(w=>{const k=norm(w).replace(/[^a-z0-9]/g,'');if(!k)return;if(/^[pbcu]?\d{1,5}$/.test(k)){seq.push(k.toUpperCase());return}if(k in VD){seq.push(VD[k]);return}if(k in VL){seq.push(VL[k]);return}flush()});flush();
 const n=norm(frase),m=n.match(/\bcodigos?\s+((?:\d\s*){4})\b/);if(m&&!out.size)out.add('P'+m[1].replace(/\s/g,''));return[...out]}
function vozDG(frase){const o=cur();if(!o||S.v!='diag')return null;const n=norm(frase),d=dgOf(o),rest=re=>{const m=String(frase).match(re);return m?m[m.length-1].trim().replace(/^[:,\-\s]+/,''):''};let m;
 if((m=rest(/\bcomo foi(?: o teste)?\s*[:,]?\s*(.+)$/i))){d.tcd=m;commit(o);render();return{msg:'Anotado em “Como foi o teste”'}}
 if(/^(?:o )?defeito\b/.test(n)&&(m=rest(/^(?:o\s+)?defeito(?:\s+(?:foi|é|e|encontrado|achado)(?=[\s:,]))?\s*[:,]?\s*(.+)$/i))){d.def=m;commit(o);UI.step[o.id]='def';render();return{msg:'Defeito: '+m}}
 if(/^(?:a )?(?:solucao|troquei|trocado|foi trocad)/.test(n)&&(m=rest(/^(?:a\s+)?(?:solu[cç][aã]o(?:\s+(?:foi|é|e)(?=[\s:,]))?|troquei|trocado|foi trocad[oa])\s*[:,]?\s*(.+)$/i))){d.sol=m;commit(o);render();return{msg:'Solução anotada'}}
 const rr=/\b(deu ok|ok|bom|normal|dentro)\b/.test(n)?'ok':/\b(fora|falha|falhou|ruim|alterad\w*|errad\w*)\b/.test(n)?'falha':/\b(inconclusiv\w*|nao deu pra saber|duvida)\b/.test(n)?'inc':'';
 if(/^teste\b/.test(n)&&rr){const q=n.replace(/^teste\s+(?:de\s+|do\s+|da\s+)?/,'').replace(/\b(deu ok|ok|bom|normal|dentro|fora|falha|falhou|ruim|alterad\w*|errad\w*|inconclusiv\w*|deu|esta|ficou|resultado)\b.*$/,'').trim();const t=q&&tbAcha(q)[0];
  if(t){const r=d.t[t.id]=d.t[t.id]&&typeof d.t[t.id]=='object'?d.t[t.id]:{};r.r=rr;r.at=Date.now();const vm=n.match(/(?:valor|deu|marcou|mediu)\s+([+\-]?\d+(?:[.,]\d+)?\s*\S*)/);if(vm)r.v=vm[1];if(rr=='falha'&&!d.tc)d.tc=t.id;if(!d.ext.includes(t.id)&&!suggestions(o,matchCases(o)).has(t.id))d.ext.push(t.id);commit(o);UI.step[o.id]='diag';render();return{msg:t.n+': '+RLB[rr]}}}
 const cs=vozCodes(frase);if(cs.length&&(/\b(codigo|codigos|falha|scanner)\b/.test(n)||/^[pbcu]/.test(n)||/^(pe|be|ce|u)\b/.test(n))){cs.forEach(c=>{if(!d.cod.includes(c))d.cod.push(c)});commit(o);UI.step[o.id]='sin';render();return{msg:(cs.length==1?'Código ':'Códigos ')+cs.join(', ')+' adicionado'+(cs.length>1?'s':'')}}
 if(/\b(sintoma|sintomas|apresenta|esta com|ta com)\b/.test(n)){const q=n.replace(/^.*?\b(sintomas?|apresenta|esta com|ta com)\b\s*(?:de\s+|e\s+)?/,''),L=matchSym(q).filter(s=>!d.sin.includes(s.id)).slice(0,1);
  if(L.length){d.sin.push(L[0].id);commit(o);UI.step[o.id]='sin';render();return{msg:'Sintoma: '+L[0].t}}return{msg:'Não achei esse sintoma. Toque nele na lista.'}}
 if(/\b(proxima etapa|ver diagnostico|testes e causas)\b/.test(n)){DG.step('diag');return{msg:'Testes e causas'}}
 if(/\b(salvar caso|salva o caso|terminar diagnostico)\b/.test(n)){DG.step('def');return{msg:'Confira e toque em Salvar caso'}}
 return null}

const DG={
 popRel(){const o=cur(),t=document.getElementById('poprel');if(!o||!t)return;o.problema=t.value.trim();UI.poprel='';if(!o.problema)return toast('Escreva o que o cliente relatou');UI.popk='';save();render()},
 popTudo(){const o=cur();if(!o)return;const P=dgOf(o).pop=dgOf(o).pop||{},I=P.insp=P.insp||{};INSP.forEach(x=>{if(!I[x[0]])I[x[0]]='ok'});UI.popk='';commit(o);render()},
 popI(k,v){const o=cur();if(!o)return;const P=dgOf(o).pop=dgOf(o).pop||{},I=P.insp=P.insp||{};I[k]=k!='obs'&&I[k]==v?'':v;if(INSP.every(x=>I[x[0]]))UI.popk='';commit(o);if(k!='obs')render()},
 popF(k,v){const o=cur();if(!o)return;const P=dgOf(o).pop=dgOf(o).pop||{};(P.fin=P.fin||{})[k]=v?1:0;commit(o);render()},
 popSet(k,v){const o=cur();if(!o)return;(dgOf(o).pop=dgOf(o).pop||{})[k]=v;commit(o);render()},
 popGo(st,foco){const o=cur();if(!o)return;UI.popk='';if(curStep(o)!=st)DG.step(st,1);else render();setTimeout(()=>{const e=foco&&document.getElementById(foco),alvo=e||document.querySelector('.dg-steps');if(alvo){alvo.scrollIntoView({block:'center',behavior:'smooth'});if(e)try{e.focus({preventScroll:true})}catch(x){}}},120)},
 step(k,force){const o=cur();if(!o)return;const st=curStep(o);
  if(st=='sin'&&k!='sin'){const dr=String(UI.code||'').trim(),p=parseCode(dr),d=dgOf(o);
   if(dr&&!p.ok&&!force)return msg({title:'Código de falha inválido',intro:`“${dr}” não é um código válido e não foi adicionado.`,items:['O código tem uma letra e 4 números. Exemplo: P0171','Pode digitar só os números (0171) que a letra P entra sozinha'],okLabel:'Corrigir o código',focus:'dgcode',warn:1,
    alt:(d.cod.length||d.sin.length||(UI.sym&&matchSym(UI.sym).length))?()=>{UI.code='';DG.step(k,1)}:null,altLabel:'Ignorar e continuar'});
   const n=commitDrafts(o);
   if(!d.cod.length&&!d.sin.length&&!String(o.problema||'').trim()){const ts=String(UI.sym||'').trim();return msg({title:'Falta informar o problema',intro:'Para montar o diagnóstico, informe pelo menos um destes:',items:['Código de falha lido no scanner (ex.: P0171)','Ou um sintoma: toque em um dos botões da lista de sintomas','Ou o relato do cliente, no passo 1 do POP'].concat(ts?[`O sintoma digitado “${ts}” não foi reconhecido. Escolha um na lista.`]:[]),okLabel:'Preencher',focus:'dgcode',warn:1})}
   if(n)toast(n==1?'O que estava digitado foi adicionado':n+' itens digitados foram adicionados')}
  UI.step[o.id]=k;render();const t=$('.dg-steps');if(t){const nv=$('#nav'),y=t.getBoundingClientRect().top+scrollY-(nv?nv.offsetHeight:0)-8;if(scrollY>y)scrollTo({top:y})}},
 cin(v){UI.code=v;const o=cur(),p=$('#dgprev');if(p)p.innerHTML=codePrev(o);const a=$('#dgab');if(a&&o)a.textContent=abMsg(o)},
 sin(v){UI.sym=v;const o=cur(),b=$('#dgsug');if(b&&o)b.innerHTML=symSug(o);const a=$('#dgab');if(a&&o)a.textContent=abMsg(o)},
 addCode(c){const o=cur();if(!o)return;carregaXB();const d=dgOf(o);const list=c?[c]:String(UI.code||'').split(/[\s,;]+/).filter(Boolean);
  const ok=[],bad=[];list.forEach(x=>{const p=parseCode(x);if(p.ok)ok.push(p.code);else if(!p.empty)bad.push(p.raw)});
  if(!ok.length&&!bad.length){const n=$('#dgcode');if(n)n.focus();return}
  if(bad.length&&!ok.length)return msg({title:'Código de falha inválido',intro:`“${bad.join(' ')}” não é um código válido.`,items:['O código tem uma letra e 4 números. Exemplo: P0171'],okLabel:'Corrigir',focus:'dgcode',warn:1});
  const added=ok.filter(x=>!d.cod.includes(x));added.forEach(x=>d.cod.push(x));if(!c)UI.code=bad.join(' ');if(added.length)commit(o);
  const unk=added.find(x=>!lookupV(x,vOf(o)));render();
  if(unk){DG.editCode(unk);toast(unk+' ainda não tem descrição: cadastre agora');return}
  const fab=added.find(x=>{const r=lookupV(x,vOf(o));return r&&r.auto=='fab'});
  if(fab){toast(fab+' é de fabricante: preenchi uma sugestão pelo tipo do código. Toque em Editar para ajustar');return}
  const n=$('#dgcode');if(n&&!c)n.focus();if(added.length)toast(added.length==1?'Código '+added[0]+' adicionado':added.length+' códigos adicionados');else if(ok.length)toast('Esse código já foi adicionado')},
 rmCode(c){const o=cur();if(!o)return;const d=dgOf(o),ir=()=>{d.cod=d.cod.filter(x=>x!=c);commit(o);render()};if(typeof desfazivel!='function')return ir();desfazivel(ir,'Código '+c+' tirado')},
 addSym(id){const o=cur();if(!o)return;const d=dgOf(o);if(!d.sin.includes(id))d.sin.push(id);UI.sym='';commit(o);render();toast('Sintoma adicionado: '+SYM[id].t)},
 tsym(id){const o=cur();if(!o)return;const d=dgOf(o);d.sin.includes(id)?d.sin=d.sin.filter(x=>x!=id):d.sin.push(id);commit(o);render()},
 tfil(k){UI.tf=k;render()},
 grupos:t=>grp(t),
 cond(k){const o=cur();if(!o)return;const d=dgOf(o),L=d.cond=Array.isArray(d.cond)?d.cond:[];const i=L.indexOf(k);if(i>=0)L.splice(i,1);else L.push(k);commit(o);render()},
 ctx(k,v){const o=cur();if(!o)return;const d=dgOf(o);d[k]=d[k]==v?'':v;commit(o);render()},
 comb(k,v){const o=cur();if(!o)return;const d=dgOf(o),c=d.comb=d.comb&&typeof d.comb=='object'?d.comb:{};v=String(v==null?'':v).trim();c[k]=k!='pct'&&c[k]==v?'':v;commit(o);render()},
 ft2(f,v){const o=cur();if(!o)return;const d=dgOf(o),r=d.t.ft=d.t.ft&&typeof d.t.ft=='object'?d.t.ft:{};r[f]=String(v==null?'':v).trim();const p=ftPat(r);
  const mud=p&&p!=r.pat;if(p){r.pat=p;r.r=PATS[p].r;r.at=Date.now();delete r.auto;if(r.r=='falha'&&!d.tc)d.tc='ft'}else if(r.pat){delete r.pat}commit(o);render();
  if(mud){const cb=d.comb||{};toast(PATS[p].t+(PATS[p].dica?'\n'+PATS[p].dica:'')+(PATS[p].r=='falha'&&(cb.ab=='hoje'||cb.ab=='semana')?'\nAbasteceu há pouco: pode ser só adaptação do flex.':''))}},
 pat(t,k){const o=cur();if(!o||!PATS[k])return;const d=dgOf(o),r=d.t[t]=d.t[t]&&typeof d.t[t]=='object'?d.t[t]:{};delete r.auto;if(r.pat==k){delete r.pat;r.r=null}else{r.pat=k;r.r=PATS[k].r;r.at=Date.now();if(r.r=='falha'&&!d.tc)d.tc=t}commit(o);render();if(r.pat&&PATS[k].dica)toast(PATS[k].t+'\n'+PATS[k].dica)},
 vivo(){const o=cur();if(!o)return;const v=dgOf(o).vivo||{};
  $('#modal').innerHTML=`<div class="ov"><div class="md dg-msg" role="dialog" aria-modal="true" aria-label="Dados ao vivo"><h2 style="margin-top:0">Dados ao vivo</h2><p class="muted" style="margin:-4px 0 10px">Motor quente, em marcha lenta, sem carga. Preencha o que o scanner mostra; o que não tiver, deixe em branco.</p>
  <div class="dg-vfoto"><label class="btn sm">${svgi('cam')}<span>Foto da tela do scanner</span><input type="file" accept="image/*" hidden onchange="DG.vivoFoto(this)"></label><small id="dgvst" class="muted" aria-live="polite">Leio os valores e preencho para você conferir.</small></div>
  <form class="dg-vivo" onsubmit="event.preventDefault();DG.vivoOk()"><div class="g2">${VIVO.map(([k,l,im])=>`<label>${l}<input name="${k}" inputmode="${im}" value="${esc(v[k]||'')}" autocomplete="off"></label>`).join('')}</div>
  <small class="muted">Sonda lambda pré-catalisador</small><div class="dq-chs" role="radiogroup" aria-label="Sonda lambda">${[['osc','Oscilando'],['pobre','Parada em pobre'],['rica','Parada em rica']].map(([k,l])=>`<label class="dq-ch"><input type="radio" name="o2" value="${k}" ${v.o2==k?'checked':''}> ${l}</label>`).join('')}</div>
  <div class="bar" style="margin:12px 0 0"><button type="button" onclick="closeM(1)">Cancelar</button><span class="sp"></span><button class="pr">Conferir</button></div></form></div></div>`;
  setTimeout(()=>{const i=document.querySelector('.dg-vivo input');if(i)i.focus()},30)},
 /* 2.66.3: foto da tela do freeze frame (ou de leituras): preenche os campos de "Dados do momento da falha" */
 async ffFoto(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;const o=cur();if(!o)return;const msg=t=>{const x=document.getElementById('dgffst');if(x)x.textContent=t};msg('Preparando a foto…');
  try{const cv=await ocrPrep(f);msg(ocrW?'Lendo os valores…':'Baixando o leitor (só na primeira vez)…');const w=await ocrWorker(m=>{if(m.status=='recognizing text')msg('Lendo os valores… '+Math.round((m.progress||0)*100)+'%')});
   const r=await w.recognize(cv),ff=lerFF(r.data.text||''),k=Object.keys(ff);
   if(!k.length)return msg('Não achei valores na foto. Fotografe de frente a tela do freeze frame, sem reflexo, ou digite.');
   const d=dgOf(o);d.ff=Object.assign({},d.ff||{},ff);UI.ffAb=1;commit(o);render();toast(plural(k.length,'valor lido','valores lidos')+' na foto · confira os campos')}
  catch(e){msg('Não consegui ler a foto: '+(e&&e.message||e)+'. Digite os valores.')}},
 /* 2.65.0: foto da tela de dados ao vivo: lê os valores e preenche (o mecânico confere antes) */
 async vivoFoto(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;const st=()=>document.getElementById('dgvst'),msg=t=>{const x=st();if(x)x.textContent=t};msg('Preparando a foto…');
  try{const cv=await ocrPrep(f);msg(ocrW?'Lendo os valores…':'Baixando o leitor (só na primeira vez)…');const w=await ocrWorker(m=>{if(m.status=='recognizing text')msg('Lendo os valores… '+Math.round((m.progress||0)*100)+'%')});
   const r=await w.recognize(cv),fm=document.querySelector('#modal form.dg-vivo');if(!fm)return;const v=lerVivo(r.data.text||''),k=Object.keys(v).filter(x=>fm[x]);
   k.forEach(x=>{fm[x].value=v[x];fm[x].classList.add('dg-lido')});
   msg(k.length?plural(k.length,'valor lido','valores lidos')+' (em destaque). Confira e toque em Conferir.':'Não achei valores na foto. Fotografe de frente a tela de dados ao vivo, sem reflexo, ou digite.')}
  catch(e){msg('Não consegui ler a foto: '+(e&&e.message||e)+'. Digite os valores.')}},
 vivoOk(){const o=cur(),f=document.querySelector('#modal form.dg-vivo');if(!o||!f)return;const d=dgOf(o),v={};VIVO.forEach(([k])=>{const x=String(f[k].value||'').trim();if(x)v[k]=x});const r2=f.querySelector('[name=o2]:checked');if(r2)v.o2=r2.value;d.vivo=v;
  const L=vivoAval(o,v);let n=0;L.forEach(x=>{if(!x.tid||!TESTS[x.tid])return;const r=d.t[x.tid]=d.t[x.tid]&&typeof d.t[x.tid]=='object'?d.t[x.tid]:{};if(r.r&&!r.auto&&!r.vivo)return;
   r.r=x.ok?'ok':'falha';r.auto=1;r.vivo=1;r.at=Date.now();if(x.val!=null)r.v=String(x.val);if(x.tid=='ft'){r.l=fx((parseFloat(String(v.st||0).replace(',','.'))||0)+(parseFloat(String(v.lt||0).replace(',','.'))||0));const p=ftPat(r);if(p)r.pat=p}if(!x.ok&&!d.tc)d.tc=x.tid;n++});
  closeM(1);commit(o);render();const fo=L.filter(x=>!x.ok).length;toast(L.length?(fo?plural(fo,'valor fora','valores fora')+' · as causas foram ajustadas':'Dados ao vivo dentro do esperado'):'Nenhum dado preenchido')},
 res(t,k){const o=cur();if(!o)return;const d=dgOf(o),r=d.t[t]=d.t[t]&&typeof d.t[t]=='object'?d.t[t]:{};delete r.auto;if(r.r==k){r.r=null;r.at=null}else{r.r=k;r.at=Date.now()}if(k=='falha'&&r.r&&!d.tc)d.tc=t;commit(o);render()},
 tval(t,f,v){const o=cur();if(!o)return;const d=dgOf(o),r=d.t[t]=d.t[t]&&typeof d.t[t]=='object'?d.t[t]:{};r[f]=v;if(f=='v')delete r.vesq;
  if(f=='v'&&(t=='compwet'||t=='compdry')){const w=d.t.compwet;if(w){const p=compPat(o);if(p){w.pat=p;w.r='falha';w.at=Date.now();if(!d.tc)d.tc='compwet'}else if(w.pat)delete w.pat}}
  /* 2.42.0: valor com referência marca OK/Fora sozinho (se o mecânico não marcou outra coisa) */
  /* espera um pouco: se o mecânico tocou OK/Fora logo depois de digitar, vale o toque dele */
  if(f=='v'){const t0=Date.now();commit(o);setTimeout(()=>{if(r.at&&r.at>=t0&&!r.auto)return;const a=valAval(t,r.v,o);
   if(a&&(!r.r||r.auto)){const mud=r.r!=a.st;r.r=a.st;r.auto=1;r.at=Date.now();if(a.st=='falha'&&!d.tc)d.tc=t;commit(o);render();if(mud)toast(a.st=='ok'?'Marcado OK pelo valor':'Marcado Fora pelo valor')}
   else if(!a&&r.auto){r.r=null;delete r.auto;commit(o);render()}else render()},300);return}commit(o)},
 /* 2.61: medida feita pela janela do multímetro dos Esquemas */
 esqMed(t,m){const o=cur();if(!o||!m)return;const d=dgOf(o),r=d.t[t]=d.t[t]&&typeof d.t[t]=='object'?d.t[t]:{};r.med=(Array.isArray(r.med)?r.med:[]).filter(x=>x.k!=m.k);r.med.push(m);if(r.med.length>8)r.med=r.med.slice(-8);
  if(!String(r.v||'').trim()||r.vesq){r.v=r.med.map(x=>x.v).join(' · ');r.vesq=1}
  if(!r.r||r.auto){const L=r.med,inc=L.some(x=>x.fc===0),fo=L.some(x=>x.st=='baixo'||x.st=='alto');const nv=inc?'inc':fo?'falha':'ok';r.r=nv;r.auto=1;r.at=Date.now();if(nv=='falha'&&!d.tc)d.tc=t}
  UI.gcard=t;commit(o);render()},
 /* 2.62: fusível/relé conferido antes dos testes (toque de novo desmarca) */
 esqFus(id,v){const o=cur();if(!o)return;const d=dgOf(o);d.fus=d.fus&&typeof d.fus=='object'?d.fus:{};if(d.fus[id]===v)delete d.fus[id];else d.fus[id]=v;commit(o);render()},
 tn(t){return(TESTS[t]||{}).n||t},
 tbF(k,v){UI['tb'+k]=v;tbRes(k)},
 tbPick(k,t){UI['tb'+k]='';if(k=='add')return DG.addTest(t);DG.set('tc',t);render();const el=document.getElementById('dgtcd');if(el&&!el.value)el.focus()},
 novoTeste(k){const n=String(UI['tb'+k]||'').trim().replace(/\s+/g,' ');if(n.length<3)return;const t={id:'u'+uid(),n:n[0].toUpperCase()+n.slice(1),como:'',esp:'',em:today()};meus().push(t);syncT();save();toast('Teste criado e salvo na oficina');DG.tbPick(k,t.id)},
 editTeste(id){const t=meus().find(x=>x.id==id);if(!t)return;modal('Teste da oficina',[['n','Nome do teste','text',null,1],['como','Como fazer (opcional)','area'],['esp','Valor ou resultado esperado (opcional)']],t,o=>{if(!String(o.n||'').trim())return toast('Informe o nome do teste');t.n=o.n.trim();t.como=String(o.como||'').trim();t.esp=String(o.esp||'').trim();syncT();save();render()})},
 delTeste(id){const t=meus().find(x=>x.id==id);if(!t)return;const n=db.orders.filter(o=>o.dg&&o.dg.t&&o.dg.t[id]&&o.dg.t[id].r).length;const ir=()=>{db.dtests=meus().filter(x=>x.id!=id);delete TESTS[id];db.orders.forEach(o=>{if(o.dg&&Array.isArray(o.dg.ext))o.dg.ext=o.dg.ext.filter(x=>x!=id)});save();render()};
  /* 2.53: exclui na hora e oferece Desfazer (antes perguntava) */
  const m='Teste “'+t.n+'” excluído'+(n?' · saiu de '+plural(n,'carro','carros'):'');if(typeof desfazivel!='function'){ir();return toast(m)}desfazivel(ir,m,()=>{syncT();render()})},
 addTest(t){const o=cur();if(!o||!t)return;const d=dgOf(o);if(!d.ext.includes(t))d.ext.push(t);UI.tf='todos';commit(o);render();toast('Teste adicionado à lista')},
 rmTest(t){const o=cur();if(!o)return;const d=dgOf(o),ir=()=>{d.ext=d.ext.filter(x=>x!=t);d.t[t]=null;commit(o);render()};if(typeof desfazivel!='function')return ir();desfazivel(ir,'Teste tirado: '+((TESTS[t]&&TESTS[t].n)||t))},
 pick(def,sis,stay){const o=cur();if(!o)return;const d=dgOf(o);d.def=def;if(sis)d.sis=sis;commit(o);if(stay)render();else DG.step('def')},
 set(k,v){const o=cur();if(!o)return;dgOf(o)[k]=v;commit(o)},
 saveCase(force){const o=cur();if(!o)return;const d=dgOf(o);
  ['dgdef','dgsis','dgtcd','dgsol'].forEach(id=>{const el=document.getElementById(id);if(el){const k={dgdef:'def',dgsis:'sis',dgtcd:'tcd',dgsol:'sol'}[id];d[k]=el.value}});
  if(!String(d.def||'').trim())return msg({title:'Falta o defeito encontrado',intro:'Escreva qual foi o defeito, ou toque em uma das causas logo acima para preencher.',okLabel:'Preencher',focus:'dgdef',warn:1});
  /* 2.42.0: sem teste confirmando, o caso fica "sem prova" e pesa menos no aprendizado */
  if(!d.tc&&!(force>=2))return msg({title:'Qual teste confirmou o defeito?',intro:'Escolha o teste que mostrou o defeito. Sem isso, o caso fica marcado como “sem prova” e pesa menos nas próximas sugestões (evita ensinar o app com troca de peça no chute).',okLabel:'Escolher o teste',focus:'dgtb-tc',alt:()=>DG.saveCase(2),altLabel:'Salvar sem prova',warn:1});
  if(d.tc&&res(d,d.tc)=='ok'&&!(force>=2))return msg({title:'O teste que confirmou deu OK',intro:`“${TESTS[d.tc]?TESTS[d.tc].n:'Teste'}” está marcado como OK. Para provar o defeito, ele deveria ter dado Fora. Confira o resultado ou escolha outro teste.`,okLabel:'Conferir',focus:'dgtb-tc',alt:()=>DG.saveCase(2),altLabel:'Salvar assim mesmo',warn:1});
  if(!force){const op=[];if(!d.sis)op.push('Sistema');if(!String(d.sol||'').trim())op.push('Solução / peças trocadas');
   if(op.length)return msg({title:'Faltam alguns campos',intro:'Estes campos ajudam no Caminho rápido dos próximos carros:',items:op,okLabel:'Preencher',focus:!d.sis?'dgsis':'dgsol',alt:()=>DG.saveCase(force||1),altLabel:'Salvar assim mesmo'})}
  tmPara(d);const v=vOf(o),id=d.caso||uid(),C=casos(),i=C.findIndex(x=>x.id==id),old=i>=0?C[i]:null;
  const c={id,os:o.id,num:o.num,data:today(),cod:[...d.cod],sin:[...d.sin],def:d.def.trim(),sis:d.sis||'',tc:d.tc||'',tcd:String(d.tcd||'').trim(),sol:String(d.sol||'').trim(),obs:String(d.obs||'').trim(),vid:o.veh||'',semProva:d.tc?undefined:1,prev0:Array.isArray(d.prev0)?d.prev0.slice(0,3):undefined,prev:(()=>{try{return pctCausas(causesFor(o,matchCases(o))).slice(0,3).map(x=>x.t)}catch(x){return undefined}})(),min:Math.round(tmMs(d)/60000)||0,ff:d.ff&&ffTxt(d.ff)?{...d.ff}:undefined,conf:old&&old.conf||null,veh:{modelo:v.modelo,motor:v.motor,ano:v.ano},km:v.km||'',
    vals:Object.fromEntries(Object.entries(d.t||{}).filter(([t,r])=>r&&r.r&&TESTS[t]).map(([t,r])=>[t,{r:r.r,v:String(r.v||'').trim()}])),
    pecas:(o.items||[]).filter(i=>/pe[çc]a/i.test(i.t||'')&&i.d).map(i=>i.d).slice(0,12),fotos:(o.fotos||[]).filter(f=>f.tid).length};
  if(i>=0)C[i]=c;else C.push(c);const novo=!d.caso;d.caso=id;d.fim=true;
  const n=fillLaudo(o);d.laudo=1;commit(o);render();scrollTo(0,0);
  toast((novo?'Caso salvo no histórico':'Caso atualizado')+(n?' · laudo preenchido ('+plural(n,'campo','campos')+')':''))},
 msgOk(){const f=DG._focus;closeM(1);if(f){const el=document.getElementById(f);if(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}}},
 msgAlt(){const a=DG._alt;closeM(1);if(a)a()},
 /* cadastro da descrição de um código */
 editCode(c){const o=cur(),v=o?vOf(o):{},r=lookupV(c,o?v:undefined);
  DG._ed={code:c,existing:r&&r.custom?r.custom.id:null,tests:r?[...r.tests]:[]};
  const q='https://www.google.com/search?q='+encodeURIComponent([c,'código de falha',v.modelo,v.motor].filter(Boolean).join(' '));
  $('#modal').innerHTML=`<div class="ov"><form class="md dg-ed" onsubmit="event.preventDefault();DG.saveCode()"><h2 style="margin-top:0">Descrição do ${esc(c)}</h2>
  <p class="muted" style="margin:0 0 10px">Fica salva para a próxima vez que o código aparecer.</p>
  <a class="btn" href="${q}" target="_blank" rel="noopener" style="text-decoration:none;margin-bottom:12px">Pesquisar ${esc(c)} no Google ↗</a>
  <label>Descrição do código<input id="dgct" value="${esc(r?r.t:'')}" placeholder="Ex.: Sinal de rotação — faixa/desempenho"></label>
  <label>O que significa (opcional)<textarea id="dgcm">${esc(r?r.m:'')}</textarea></label>
  <div class="g2"><label>Gravidade<select id="dgcs">${[1,2,3].map(n=>`<option value="${n}" ${(r?r.s:2)==n?'selected':''}>${SEV[n]}</option>`).join('')}</select></label>
  <label>Vale para<select id="dgce"><option value="todos">Todos os veículos</option>${v.modelo?`<option value="modelo" ${r&&r.custom&&r.custom.modelo?'selected':''}>Só ${esc(v.modelo)}</option>`:''}</select></label></div>
  <label>Causas prováveis (uma por linha, da mais provável)<textarea id="dgcc" style="min-height:96px">${esc(r?r.ca.join('\n'):'')}</textarea></label>
  <small class="muted">Testes sugeridos para este código</small><div class="dg-pick">${Object.values(TESTS).map(t=>`<label><input type="checkbox" value="${t.id}" ${DG._ed.tests.includes(t.id)?'checked':''} onchange="DG.edT(this)">${esc(t.n)}</label>`).join('')}</div>
  <div class="bar" style="margin:12px 0 0">${DG._ed.existing?`<button type="button" class="dg" onclick="confirmDel(this,()=>DG.delCode('${DG._ed.existing}'))">Apagar</button>`:''}<span class="sp"></span><button type="button" onclick="closeM(1)">Cancelar</button><button class="pr">Salvar</button></div></form></div>`;
  setTimeout(()=>{const x=$('#dgct');if(x)x.focus()},30)},
 edT(cb){const t=DG._ed.tests.filter(x=>x!=cb.value);if(cb.checked)t.push(cb.value);DG._ed.tests=t},
 saveCode(){const ed=DG._ed,o=cur(),v=o?vOf(o):{};const t=$('#dgct').value.trim();
  if(!t){const x=$('#dgct');x.style.borderColor=KR;x.focus();return toast('Escreva a descrição do código')}
  const modelo=$('#dgce').value=='modelo'&&v.modelo?v.modelo:'',id=ed.code+(modelo?'--'+dkey(modelo).replace(/ /g,'-').slice(0,60):''),L=codes();
  if(ed.existing&&ed.existing!=id){const j=L.findIndex(x=>x.id==ed.existing);if(j>=0)L.splice(j,1)}
  const rec={id,code:ed.code,modelo,t,m:$('#dgcm').value.trim(),s:+$('#dgcs').value||2,ca:$('#dgcc').value.split('\n').map(x=>x.trim()).filter(Boolean),tests:[...ed.tests],at:today()};
  const j=L.findIndex(x=>x.id==id);if(j>=0)L[j]=rec;else L.push(rec);save();closeM(1);render();toast(modelo?'Descrição salva para '+modelo:'Descrição salva para todos os veículos')},
 delCode(id){const L=codes(),j=L.findIndex(x=>x.id==id);if(j>=0)L.splice(j,1);save();closeM(1);render();toast('Descrição apagada')},
 /* página do menu */
 tab(k){S.f.dt=k;render();scrollTo(0,0)},
 novo(){if(!db.vehicles.length){DG.next='diag';return newOS()}
  modal('Diagnosticar qual carro?',[['veh','Veículo','busca',db.vehicles.map(v=>[v.id,vlabel(v),(cl(v.cli).nome||'')+' '+(v.cor||''),cl(v.cli).nome]),0]],{},f=>{if(!f.veh){DG.next='diag';return newOS()}DG.escolhe(f.veh)},'<p class="muted" style="margin:0">Carro que ainda não está cadastrado? Deixe em branco e toque em Salvar.</p>')},
 escolhe(vid){const v=vh(vid),ab=db.orders.filter(o=>o.veh==vid&&['Aberta','Em andamento','Aguardando peças'].includes(o.status)&&!osFora(o)).sort((a,b)=>String(b.aberta||'').localeCompare(String(a.aberta||''))||String(b.num).localeCompare(String(a.num)));
  if(!ab.length){DG.next='diag';return newOS({cli:v.cli,veh:vid})}
  $('#modal').innerHTML=`<div class="ov"><div class="md" role="dialog" aria-modal="true"><h2 style="margin-top:0">${esc(vlabel(v))} já tem O.S. aberta</h2><p class="muted" style="margin:0 0 10px">Use a O.S. que já existe para não ficar com duas do mesmo carro.</p>
   ${ab.map(o=>{const n=(o.items||[]).length;return`<button type="button" class="${o===ab[0]?'pr':''}" style="width:100%;text-align:left;margin:0 0 8px;display:block" onclick="closeM(1);DG.open('${o.id}')"><b>Usar a O.S. ${esc(o.num)}</b><small style="display:block;opacity:.85">${esc(o.status)} · entrada ${D(o.aberta)} · ${n?plural(n,'item','itens'):'sem itens'}${started(o)?' · já tem diagnóstico':''}</small></button>`}).join('')}
   <div class="bar" style="margin:6px 0 0"><button type="button" onclick="closeM(1)">Cancelar</button><span class="sp"></span><button type="button" onclick="closeM(1);DG.next='diag';newOS({cli:'${v.cli}',veh:'${vid}'})">Abrir O.S. nova</button></div></div></div>`},
 open(id){go('diag',id)},
 semDg(id){const o=od(id);if(!o||!o.id)return;const f=()=>{o.dgNao=1;save();render()};if(typeof desfazivel=='function')desfazivel(f,'O.S. '+o.num+' fora da lista de diagnóstico');else f()},
 delCaso(id){const C=casos(),j=C.findIndex(x=>x.id==id);if(j>=0)C.splice(j,1);db.orders.forEach(o=>{if(o.dg&&o.dg.caso==id){o.dg.caso=null;o.dg.fim=false}});save();render();toast('Caso excluído')},
 cq(v){carregaXB();UI.cq=v;const b=$('#dgcqo');if(b)b.innerHTML=consulta()},
 casoQ(v){UI.casoQ=v;const b=$('#dgcasos');if(b)b.innerHTML=casosList()},
 vq(v){UI.vq=v;const b=$('#dgvals');if(b)b.innerHTML=valsHTML()},
 eq(k,on){const s=eqSet();on?s.add(k):s.delete(k);db.dgcfg=Object.assign({},db.dgcfg||{},{eq:[...s]});save()},
 calc(){calcAll()},
 taxa(){if(!DONO())return;const v=nBR(($('#dgtxv')||{}).value||'0'),d=(($('#dgtxd')||{}).value||'').trim()||'Diagnóstico';if(!isFinite(v)||v<0)return toast('Valor inválido');db.dgcfg=Object.assign({},db.dgcfg||{},{taxa:{v:Math.round(v*100)/100,d}});save();render();toast(v>0?'Cobrança do diagnóstico: '+R(v):'Cobrança do diagnóstico desligada')},
 tmTog(){const o=cur();if(!o)return;const d=dgOf(o);d.tm=d.tm||{ms:0,on:null};if(d.tm.on)tmPara(d);else d.tm.on=Date.now();commit(o);render()},
 tmEdit(){const o=cur();if(!o||!o.dg||!o.dg.tm)return;const d=o.dg;modal('Tempo de diagnóstico',[['min','Minutos','text',0,1]],{min:String(Math.round(tmMs(d)/60000))},f=>{const m=Math.max(0,Math.round(nBR(f.min)||0));d.tm.ms=m*60000;if(d.tm.on)d.tm.on=Date.now();commit(o);render();toast('Tempo ajustado: '+tmTxt(m*60000))},'<p class="muted" style="margin:0">Corrija se o cronômetro ficou ligado sem querer.</p>')},
 retorno(id,nao){const o=cur();if(!o)return;const d=dgOf(o),c=casos().find(x=>x.id==id);if(!c)return;
  if(nao){c.conf='falhou';c.confEm=today();c.retornoOS=o.num;const oo=c.os&&od(c.os);if(oo&&oo.dg)oo.dg.conf={r:'falhou',data:today()};toast('Caso marcado como “não resolveu”')}else{d.retIgn=[...(d.retIgn||[]),id];toast('Ok, é outro problema')}commit(o);render()},
 tfoto(tid,inp){const F=[...(inp.files||[])].slice(0,6);inp.value='';const o=cur();if(!F.length||!o)return;o.fotos=o.fotos||[];let n=0;
  const um=k=>{if(k>=F.length){commit(o);render();return toast(n>1?n+' fotos guardadas no teste e nas fotos da O.S.':'Foto guardada no teste e nas fotos da O.S.')}
   picRef(F[k],ref=>{if(ref){const r=dgOf(o).t[tid]||{};o.fotos.push({id:uid(),t:'Teste: '+(TESTS[tid]?TESTS[tid].n:tid),src:ref,obs:r.v||'',tid});n++}um(k+1)})};um(0)},
 tfotoRm(i){const o=cur();if(!o||!o.fotos||!o.fotos[i])return;const ir=()=>{o.fotos.splice(i,1);commit(o);render()};if(typeof desfazivel!='function')return ir();desfazivel(ir,'Foto removida')},
 ffSet(k,v){const o=cur();if(!o)return;const d=dgOf(o);d.ff=Object.assign({},d.ff||{},{[k]:String(v).trim()});commit(o);const sm=document.querySelector('.dg-ff summary .muted');if(sm)sm.textContent=ffTxt(d.ff)||'freeze frame (opcional)'},
 orc(){const o=cur();if(!o)return;const d=dgOf(o),ex=db.quotes.find(x=>x.os==o.id&&x.dg);if(ex)return editQuote(ex.id);
  const fee=(o.items||[]).filter(i=>i.dgfee).map(i=>JSON.parse(JSON.stringify(i)));
  const prev=casos().filter(c=>c.os!==o.id&&dkey(c.def)===dkey(d.def)&&c.conf!='falhou').reverse().map(c=>od(c.os)).find(x=>x&&(x.items||[]).some(i=>!i.dgfee&&!/diagn/.test(norm(i.d))));
  const base=prev?prev.items.filter(i=>!i.dgfee&&!/diagn/.test(norm(i.d))).map(i=>{const c=JSON.parse(JSON.stringify(i));c.iid=uid();delete c.baixa;return c}):[{iid:uid(),t:'Serviço',d:d.sol||('Reparo: '+d.def),q:1,v:0}];
  const q={id:uid(),n:db.qseq,cli:o.cli,veh:o.veh,items:[...fee,...base],desc:0,prazo:'',obs:'Diagnóstico: '+d.def+(d.tcd?'\nComo confirmamos: '+d.tcd:''),status:'Rascunho',os:o.id,dg:o.id};
  db.qseq++;db.quotes.push(q);save();editQuote(q.id);toast(prev?'Orçamento montado com os itens da O.S. '+prev.num+' (mesmo defeito). Confira os valores.':'Orçamento criado. Coloque os valores das peças e do serviço.')},
 rel(){const o=cur();if(!o)return;const c=cl(o.cli);wa(c.tel,relTxt(o))},
 relOS(id){const o=od(id);if(!o||!o.id)return;wa(cl(o.cli).tel,relTxt(o))},
 conf(r){const o=cur();if(!o)return;const d=dgOf(o),c=d.caso&&casos().find(x=>x.id==d.caso);
  if(r=='ok'){const el=document.getElementById('dgdep');if(el)d.depois=el.value;d.conf={r:'ok',data:today(),pos:1};if(c){c.conf='ok';c.confEm=today();if(String(d.depois||'').trim())c.depois=String(d.depois).trim()}commit(o);render();return toast('Reparo confirmado. Este caso ganha destaque no caminho rápido.')}
  if(c){c.conf='falhou';c.confEm=today()}d.fim=false;d.conf=null;d.caso=null;d.laudo=0;if(d.tm&&!d.tm.on)d.tm.on=Date.now();UI.step[o.id]='diag';commit(o);render();scrollTo(0,0);toast('Caso marcado como “não resolveu”. Continue o diagnóstico.')},
 /* para os testes */ get testes(){return TESTS},sugIds(){const o=cur();return o?[...suggestions(o,matchCases(o)).keys()]:[]},aval(t,v){const o=cur()||{};return valAval(t,v,o)},causas(){const o=cur();return o?causesFor(o,matchCases(o)):[]},
 voz(frase){try{return vozDG(frase)}catch(x){console.warn('voz',x);return null}}
};

/* preenche o laudo técnico com o diagnóstico (só os campos vazios; códigos e testes são somados) */
function fillLaudo(o){const d=dgOf(o),L=lOf(o);let n=0;
 const cods=[...new Set([...lCods(L.cod),...d.cod])].join(', ');if(cods&&cods!=String(L.cod||'')){L.cod=cods;n++}
 const lines=Object.entries(d.t).filter(([t,r])=>r&&r.r&&TESTS[t]).map(([t,r])=>`${TESTS[t].n}: ${{ok:'dentro do esperado',falha:'fora do esperado',inc:'inconclusivo'}[r.r]}${r.v?' ('+r.v+')':''}${r.o?' — '+r.o:''}`);
 Object.entries(d.t).forEach(([t,r])=>{if(!r||!TESTS[t]||!Array.isArray(r.med))return;r.med.forEach(m=>lines.push(`Medido no esquema do carro: ${m.i}${m.fio?' (fio '+m.fio+(m.fc===1?', conferido':m.fc===0?', NÃO confere':'')+')':''}: ${m.v}${m.scan!=null?' (scanner '+String(m.scan).replace('.',',')+' V'+(m.scanDif?', diferente do pino':'')+')':''} — esperado ${m.ref} — ${m.fc===0?'inconclusivo':m.st=='ok'?'dentro':m.st=='lim'?'dentro, no limite':m.st=='baixo'?'abaixo':'acima'}`))});
 if(window.ESQ&&ESQ.dgConcl){Object.keys(d.t).forEach(t=>{const c=TESTS[t]&&ESQ.dgConcl(o,t);if(c)lines.push(`Conclusão do circuito (${TESTS[t].n}): ${c}`)});(ESQ.dgFusTxt?ESQ.dgFusTxt(o):[]).forEach(f=>lines.push('Conferido antes dos testes: '+f))}
 if(lines.length){const cur0=String(L.testes||'').trim(),add=lines.filter(x=>!cur0.includes(x));if(add.length){L.testes=(cur0?cur0+'\n':'')+add.join('\n');n++}}
 const eqs=[...new Set(Object.entries(d.t).filter(([t,r])=>r&&r.r&&TESTS[t]).flatMap(([t])=>{const av=eqSet(),alt=TESTS[t].eq.find(a=>a.split('+').every(x=>av.has(x)))||TESTS[t].eq[0];return alt.split('+').map(x=>EQ[x])}))].filter(x=>x!=EQ.vis);
 if(eqs.length&&!String(L.equip||'').trim()){L.equip=eqs.join(', ');n++}
 if(d.ff&&ffTxt(d.ff)){const ln='Momento da falha (freeze frame): '+ffTxt(d.ff),c0=String(L.testes||'').trim();if(!c0.includes(ln)){L.testes=(c0?c0+'\n':'')+ln;n++}}
 if(d.tcd){const ln='Teste que confirmou'+(d.tc&&TESTS[d.tc]?' ('+TESTS[d.tc].n+')':'')+': '+String(d.tcd).trim(),c0=String(L.testes||'').trim();if(!c0.includes(String(d.tcd).trim())){L.testes=(c0?c0+'\n':'')+ln;n++}}
 if(d.def&&!String(L.diag||'').trim()){L.diag=d.def;n++}
 if(d.sis&&!String(L.causa||'').trim()){L.causa=(d.obs?d.obs:'Sistema: '+d.sis);n++}
 if(d.sol&&!String(L.sol||'').trim()){L.sol=d.sol;n++}
 return n}

/* ================= PÁGINA "DIAGNÓSTICO" NO MENU ================= */
const DCOL='#C0392B';

/* ================= FOTO DO SCANNER: telas e ações ================= */
function fotoBtns(){return`<div class="dg-foto"><button type="button" class="dg-fsc" onclick="document.getElementById('dggal').click()">${svgi('cam')}<span>Foto do scanner<small>leio os códigos e as descrições</small></span></button>
 <input id="dgcam" type="file" accept="image/*" capture="environment" hidden onchange="DG.foto(this)"><input id="dggal" type="file" accept="image/*" hidden onchange="DG.foto(this)"></div>`}
function fotoProg(msg,pct){const b=$('#dgocrp');if(!b)return;b.querySelector('span').textContent=msg;const i=b.querySelector('i');if(i)i.style.width=Math.round((pct||0)*100)+'%'}
function fotoRev(){const F=DG._foto,o=cur(),v=o?vOf(o):{};
 const rows=F.itens.map((x,i)=>{const r=lookupV(x.code,v),baseT=r&&r.auto!='fab'?r.t:'',enB=r?(r.en||(XB&&XB[x.code]?XB[x.code][1]:'')):'',dif=x.desc&&baseT&&!parecido(x.desc,baseT)&&!(enB&&parecido(x.desc,enB)),igual=x.desc&&baseT&&!dif;
  x.dif=dif;x.base=baseT;if(x.esc==null)x.esc=dif?'':(x.desc&&!baseT?'scan':'base');
  return`<div class="dg-ocr${x.on?'':' off'}"><label class="dg-ocrh"><input type="checkbox" ${x.on?'checked':''} onchange="DG.fotoSet(${i},'on',this.checked)"><input class="dg-code sm" value="${esc(x.code)}" aria-label="Código" onchange="DG.fotoSet(${i},'code',this.value)">${x.vw?`<small class="dg-vw">${x.st=='presente'?'<b>Presente</b> · ':x.st=='passado'?'Passado · ':''}VW ${esc(x.vw)}</small>`:''}${dif?mb('Descrições diferentes',KA):igual?mb('Confere com a base',KG):!baseT&&x.desc?mb('Nova: vem do scanner',KB):''}</label>
  ${dif?`<p class="dg-ocrq"><b>O scanner e a base dizem coisas diferentes. Qual manter?</b></p>
   <label class="dg-opt${x.esc=='scan'?' on':''}"><input type="radio" name="dgo${i}" ${x.esc=='scan'?'checked':''} onchange="DG.fotoSet(${i},'esc','scan')"><span><small>Do scanner</small><textarea rows="2" oninput="DG.fotoSet(${i},'desc',this.value,1)">${esc(x.desc)}</textarea></span></label>
   <label class="dg-opt${x.esc=='base'?' on':''}"><input type="radio" name="dgo${i}" ${x.esc=='base'?'checked':''} onchange="DG.fotoSet(${i},'esc','base')"><span><small>Da base${r&&r.custom?' (da oficina)':''}</small><b>${esc(baseT)}</b></span></label>`
  :x.desc&&!baseT?`<label class="dg-opt on"><span><small>Descrição lida no scanner (pode corrigir)</small><textarea rows="2" oninput="DG.fotoSet(${i},'desc',this.value,1)">${esc(x.desc)}</textarea></span></label>${r?`<small class="muted">A base só tinha a sugestão genérica: “${esc(r.t)}”.</small>`:''}`
  :`<p class="muted" style="margin:6px 0 0">${esc(baseT||(r?r.t:'Sem descrição'))}</p>`}</div>`}).join('');
 const n=F.itens.filter(x=>x.on).length,falta=F.itens.some(x=>x.on&&x.dif&&!x.esc),ffk=Object.keys(F.ff||{});
 const ffb=ffk.length?`<div class="dg-ocr${F.ffOn?'':' off'}"><label class="dg-ocrh"><input type="checkbox" ${F.ffOn?'checked':''} onchange="DG._foto.ffOn=this.checked;fotoRev()"><b>Dados do momento da falha</b></label><p style="margin:6px 0 0">${esc(ffTxt(F.ff))}</p></div>`:'';
 $('#modal').innerHTML=`<div class="ov"><div class="md dg-ocrm" role="dialog" aria-modal="true"><h2 style="margin-top:0">${F.itens.length?plural(F.itens.length,'código encontrado','códigos encontrados'):'Dados do freeze frame encontrados'}</h2>
  <p class="muted" style="margin:0 0 10px">Confira o que li na foto. Desmarque o que estiver errado ou corrija o código.</p>${rows}${ffb}
  <details style="margin-top:10px"><summary class="muted">Ver o texto lido na foto</summary><pre class="dg-ocrt">${esc(F.txt)}</pre></details>
  <div class="bar" style="margin:12px 0 0"><button type="button" onclick="closeM(1)">Cancelar</button><span class="sp"></span><button type="button" class="pr" ${(n||F.ffOn)&&!falta?'':'disabled'} onclick="DG.fotoOk()">${falta?'Escolha qual descrição manter':n?'Adicionar '+plural(n,'código','códigos'):'Preencher os dados'}</button></div></div></div>`}
Object.assign(DG,{
 async foto(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;const o=cur();if(!o)return;carregaXB();
  $('#modal').innerHTML=`<div class="ov"><div class="md" role="dialog" aria-modal="true" aria-live="polite"><h2 style="margin-top:0">Lendo a foto do scanner</h2><div id="dgocrp" class="dg-ocrp"><span>Preparando a imagem…</span><div><i></i></div></div><p class="muted">Na primeira vez o leitor é baixado (cerca de 10 MB). Depois funciona mais rápido e sem internet.</p><div class="bar" style="margin:12px 0 0"><span class="sp"></span><button type="button" onclick="DG._foto=null;closeM(1)">Cancelar</button></div></div></div>`;
  const tk=DG._fotoTk=Date.now();
  try{const cv=await ocrPrep(f);fotoProg(ocrW?'Lendo o texto…':'Baixando o leitor…',.05);
   const w=await ocrWorker(m=>{if(DG._fotoTk!=tk)return;if(m.status=='recognizing text')fotoProg('Lendo o texto…',m.progress);else if(/load|init/i.test(m.status))fotoProg('Baixando o leitor…',(m.progress||0)*.9)});
   const r=await w.recognize(cv);if(DG._fotoTk!=tk||!$('#dgocrp'))return;const txt=r.data.text||'';
   await (XBload||Promise.resolve());const it=lerScanner(txt).map(x=>({...x,on:!dgOf(o).cod.includes(x.code),esc:null})),ff=lerFF(txt);
   if(!it.length&&!Object.keys(ff).length){$('#modal').innerHTML=`<div class="ov"><div class="md"><h2 style="margin-top:0">Não achei códigos na foto</h2><ul><li>Fotografe de frente, sem reflexo, com a tela inteira aparecendo.</li><li>Se a lista for longa, tire uma foto de cada parte.</li><li>Ou digite o código no campo.</li></ul>${txt.trim()?`<details><summary class="muted">Ver o texto lido</summary><pre class="dg-ocrt">${esc(txt)}</pre></details>`:''}<div class="bar" style="margin:12px 0 0"><span class="sp"></span><button type="button" class="pr" onclick="closeM(1)">Entendi</button></div></div></div>`;return}
   DG._foto={itens:it,txt,ff,ffOn:Object.keys(ff).length>0};fotoRev()}
  catch(e){$('#modal').innerHTML=`<div class="ov"><div class="md"><h2 style="margin-top:0">Não consegui ler a foto</h2><p>${esc(e&&e.message||String(e))}. Confira a internet na primeira vez (para baixar o leitor) ou digite o código.</p><div class="bar"><span class="sp"></span><button type="button" class="pr" onclick="closeM(1)">Entendi</button></div></div></div>`}},
 fotoSet(i,k,val,quiet){const x=DG._foto&&DG._foto.itens[i];if(!x)return;
  if(k=='code'){const p=parseCode(val);if(!p.ok)return toast('Código inválido: '+val);x.code=p.code;x.esc=null}else x[k]=val;
  if(k=='desc'){x.esc='scan';if(quiet){const rb=document.querySelector('input[name="dgo'+i+'"]');if(rb)rb.checked=true;document.querySelectorAll('#modal .dg-opt').forEach(l=>{const q=l.querySelector('input[type=radio]');if(q&&q.name=='dgo'+i)l.classList.toggle('on',q.checked)});
   const F=DG._foto,n=F.itens.filter(y=>y.on).length,falta=F.itens.some(y=>y.on&&y.dif&&!y.esc),bt=$('#modal .bar .pr');if(bt){bt.disabled=!(n&&!falta);bt.textContent=falta?'Escolha qual descrição manter':'Adicionar '+plural(n,'código','códigos')}return}}
  fotoRev()},
 fotoOk(){const F=DG._foto,o=cur();if(!F||!o)return;if(F.itens.some(y=>y.on&&y.dif&&!y.esc))return toast('Escolha qual descrição manter');const d=dgOf(o),v=vOf(o),L=codes();let n=0,s=0;
  F.itens.filter(x=>x.on).forEach(x=>{if(!d.cod.includes(x.code)){d.cod.push(x.code);n++}
   if(x.esc=='scan'&&x.desc.trim()){const r=lookupV(x.code,v),fab=ctype(x.code)!='Genérico (SAE)',modelo=fab&&v.modelo?v.modelo:'',id=x.code+(modelo?'--'+dkey(modelo).replace(/ /g,'-').slice(0,60):'');
    const old=L.find(y=>y.id==id),rec={...(old||{}),id,code:x.code,modelo,t:x.desc.trim(),m:(old&&old.m)||(r?r.m:''),s:(old&&old.s)||(r?r.s:2),ca:(old&&old.ca&&old.ca.length)?old.ca:(r?r.ca:[]),tests:(old&&old.tests&&old.tests.length)?old.tests:(r?r.tests:['codes']),at:today(),fonte:'scanner'};
    const j=L.findIndex(y=>y.id==id);if(j>=0)L[j]=rec;else L.push(rec);s++}});
  const ffOk=F.ffOn&&Object.keys(F.ff||{}).length;if(ffOk)d.ff=Object.assign({},d.ff||{},F.ff);
  DG._foto=null;commit(o);closeM(1);render();toast((ffOk?'Freeze frame preenchido · ':'')+(n?plural(n,'código adicionado','códigos adicionados'):'Nenhum código novo')+(s?' · '+plural(s,'descrição do scanner salva','descrições do scanner salvas'):''))},
});

/* ================= O.S.: SÓ O REGISTRO (o trabalho é feito no menu Diagnóstico) ================= */
function DGrec(o){const d=o.dg,v=vOf(o);
 if(!d||!started(o))return`<div class="card dg-rec">${empty('diag','Nenhum diagnóstico registrado nesta O.S.')}<button class="pr" style="width:100%" onclick="DG.open('${o.id}')">Fazer o diagnóstico</button></div>`;
 const[s,col]=dgInfo(o),feitos=Object.entries(d.t||{}).filter(([k,x])=>x&&x.r&&TESTS[k]);
 const R={ok:['OK',KG],falha:['Fora do esperado',KR],inc:['Inconclusivo',KA]};
 return`<div class="card dg-rec"><div class="dg-h"><b>Registro do diagnóstico</b>${mb(s,col)}</div>
  ${d.cod.length?`<small class="muted">Códigos de falha</small>${d.cod.map(c=>{const r=lookupV(c,v);return`<div class="dg-cc"><span class="dg-ro">${esc(c)}</span><span class="dg-cct"><b>${esc(r?r.t:'Sem descrição')}</b></span><span></span></div>`}).join('')}`:''}
  ${d.sin.length?`<small class="muted">Sintomas</small><div class="dg-chips" style="margin:4px 0 8px">${d.sin.map(x=>SYM[x]?mb(esc(SYM[x].t)):'').join(' ')}</div>`:''}
  ${feitos.length?`<small class="muted">Testes feitos</small><ul class="dg-recl">${feitos.map(([k,x])=>`<li>${mb(R[x.r]?R[x.r][0]:x.r,R[x.r]?R[x.r][1]:KA)} ${esc(TESTS[k].n)}${x.v?' — <b>'+esc(x.v)+'</b>':''}</li>`).join('')}</ul>`:''}
  ${d.fim?`<div class="dg-recf"><small class="muted">Defeito encontrado</small><b>${esc(d.def||'')}</b>${d.sis?mb(esc(d.sis),KB):''}${d.tc&&TESTS[d.tc]?`<div><small class="muted">Confirmado com:</small> ${esc(TESTS[d.tc].n)}</div>`:''}${d.tcd?`<div><small class="muted">Como foi o teste:</small> ${esc(d.tcd)}</div>`:''}${d.sol?`<div><small class="muted">Solução:</small> ${esc(d.sol)}</div>`:''}</div>`:''}
  ${d.ff&&ffTxt(d.ff)?`<small class="muted">Momento da falha</small><p style="margin:0">${esc(ffTxt(d.ff))}</p>`:''}
  ${d.tm?`<small class="muted">Tempo de diagnóstico</small><p style="margin:0">${tmTxt(tmMs(d))}</p>`:''}
  ${d.fim?`<p style="margin:8px 0 0">${d.conf&&d.conf.r=='ok'?'<b style="color:'+KG+'">✓ Reparo confirmado em '+D(d.conf.data)+'</b>':'<span class="muted">Reparo ainda não confirmado</span>'}</p><button style="width:100%;margin-top:10px" class="wa" onclick="DG.relOS('${o.id}')">Enviar diagnóstico ao cliente</button>`:''}
  <button style="width:100%;margin-top:10px" class="${d.fim?'':'pr'}" onclick="DG.open('${o.id}')">${d.fim?'Ver no Diagnóstico':'Continuar o diagnóstico'}</button></div>`}

/* ================= POP — Procedimento Operacional Padrão do diagnóstico ================= */
const INSP=[['bat','Bateria','tensão com o motor desligado (12,4 V ou mais)'],['flu','Óleo e água','nível e aspecto'],['vis','Visual do motor','vazamentos, chicotes, mangueiras, correias'],['pain','Painel','luzes de avaria acesas']];
function inspTxt(o,sep){const I=((o.dg||{}).pop||{}).insp||{},L=INSP.filter(x=>I[x[0]]).map(x=>x[1]+': '+(I[x[0]]=='at'?'precisa de atenção':'ok'));if(!L.length)return'';if(String(I.obs||'').trim())L.push('Obs.: '+String(I.obs).trim());return L.join(sep||'\n')}
function popSteps(o){const d=dgOf(o),P=d.pop=d.pop&&typeof d.pop=='object'?d.pop:{},I=P.insp||{},F=P.fin||{},q=db.quotes.find(x=>x.os==o.id&&x.status!='Recusado');
 return[
  {k:'rel',t:'Ouvir o cliente',s:'Anotar o que ele relata e quando acontece',ok:!!String(o.problema||'').trim(),res:String(o.problema||'').trim()},
  {k:'insp',t:'Inspeção inicial',s:'Bateria, óleo e água, visual do motor, painel',ok:INSP.every(x=>I[x[0]]),res:INSP.filter(x=>I[x[0]]=='at').map(x=>x[1]).join(', ')?'Atenção: '+INSP.filter(x=>I[x[0]]=='at').map(x=>x[1]).join(', '):'Tudo em ordem'},
  {k:'scan',t:'Ler os códigos no scanner',s:'Anotar códigos e dados do momento da falha',ok:!!(d.cod.length||P.semcod),res:d.cod.length?d.cod.join(', '):'Sem códigos gravados',go:'sin'},
  {k:'sin',t:'Confirmar os sintomas',s:'Ver o defeito acontecer (teste de rodagem, se preciso)',ok:!!(d.sin.length||P.semsin),res:d.sin.length?d.sin.filter(x=>SYM[x]).map(x=>SYM[x].t).join(', '):'Sem sintoma aparente',go:'sin'},
  {k:'tes',t:'Fazer os testes indicados',s:'Do mais provável para o menos; registrar cada resultado',ok:Object.values(d.t).some(x=>x&&x.r),res:plural(Object.values(d.t).filter(x=>x&&x.r).length,'teste registrado','testes registrados'),go:'diag'},
  {k:'def',t:'Fechar o defeito',s:'Causa, como confirmou e a solução',ok:!!d.fim,res:d.def||'',go:'def'},
  {k:'orc',t:'Orçamento e aprovação do cliente',s:'Só mexer no carro depois de aprovado',ok:!!q&&q.status=='Aprovado',res:q?'Orçamento Nº '+q.n+' · '+q.status:'',orc:1},
  {k:'fin',t:'Reparo e conferência final',s:'Apagar os códigos, testar de novo e confirmar o reparo',ok:!!(F.apag&&F.test&&d.conf&&d.conf.r=='ok'),res:'Reparo confirmado'}]}
function popHTML(o){const d=dgOf(o),L=popSteps(o),P=d.pop,n=L.filter(x=>x.ok).length,i=L.findIndex(x=>!x.ok),at=i<0?null:L[i],ab=UI.pop===undefined?false:UI.pop,I=P.insp||{},F=P.fin||{};
 const corpo=x=>{
  if(x.k=='rel')return`<div class="pop-in"><textarea id="poprel" rows="2" placeholder="Ex.: falha quando esquenta, luz da injeção acende na estrada…" oninput="DG.ui.poprel=this.value">${esc(UI.poprel!=null&&UI.poprel!==''?UI.poprel:(o.problema||''))}</textarea><button type="button" class="pr sm" onclick="DG.popRel()">Salvar relato</button></div>`;
  if(x.k=='insp'&&!ab&&UI.popk!='insp')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.popTudo()">✓ Tudo OK</button><button type="button" class="sm" onclick="DG.ui.popk='insp';render()">Marcar um por um</button></div>`;
  if(x.k=='insp')return`<div class="pop-insp">${INSP.map(([k,t,h])=>`<div class="pop-ir"><span><b>${t}</b><small>${h}</small></span><span class="dg-seg"><button type="button" data-r="ok" aria-pressed="${I[k]=='ok'}" onclick="DG.popI('${k}','ok')">OK</button><button type="button" data-r="falha" aria-pressed="${I[k]=='at'}" onclick="DG.popI('${k}','at')">Atenção</button></span></div>`).join('')}<input placeholder="Tensão da bateria e observações (opcional)" value="${esc(I.obs||'')}" onchange="DG.popI('obs',this.value)"></div>`;
  if(x.k=='scan')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.popGo('sin','dgcode')">Digitar ou fotografar os códigos</button><button type="button" class="sm" onclick="DG.popSet('semcod',1)">Não tem código</button></div>`;
  if(x.k=='sin')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.popGo('sin','dgsym')">Escolher os sintomas</button><button type="button" class="sm" onclick="DG.popSet('semsin',1)">Sem sintoma aparente</button></div>`;
  if(x.k=='tes')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.popGo('diag')">Ver causas e testes</button></div>`;
  if(x.k=='def')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.popGo('def')">Registrar o defeito encontrado</button></div>`;
  if(x.k=='orc')return`<div class="bar pop-b"><button type="button" class="pr sm" onclick="${typeof osOrc=='function'?`osOrc('${o.id}')`:'DG.orc()'}">${x.res?'Abrir o orçamento':'Fazer o orçamento'}</button>${x.res?'':`<button type="button" class="sm" onclick="DG.rel()">Enviar diagnóstico ao cliente</button>`}</div>`;
  return`<div class="pop-insp"><label class="pop-ck"><input type="checkbox" ${F.apag?'checked':''} onchange="DG.popF('apag',this.checked)"> Códigos apagados no scanner</label><label class="pop-ck"><input type="checkbox" ${F.test?'checked':''} onchange="DG.popF('test',this.checked)"> Testado de novo (rodagem) e o defeito não voltou</label>${d.fim&&!(d.conf&&d.conf.r=='ok')?`<div class="bar pop-b"><button type="button" class="pr sm" onclick="DG.conf('ok')">Reparo confirmado</button><button type="button" class="sm" onclick="DG.conf('falhou')">Não resolveu</button></div>`:''}</div>`};
 return`<div class="card pop${at?'':' fim'}"><button type="button" class="pop-h" aria-expanded="${ab}" onclick="DG.ui.pop=!${ab};render()"><span class="pop-tt"><small>POP · passo ${at?i+1:L.length} de ${L.length}</small><b>${at?at.t:'Procedimento completo'}</b></span><span class="pop-n">${n}/${L.length}</span></button>
 <div class="pop-bar">${L.map((x,j)=>`<i class="${x.ok?'ok':j==i?'at':''}"></i>`).join('')}</div>
 ${ab?`<ol class="pop-l">${L.map((x,j)=>`<li class="${x.ok?'ok':j==i?'at':''}"><span class="pop-c">${x.ok?'✓':j+1}</span><div><b>${x.t}</b><small>${x.ok&&x.res?esc(x.res):x.s}</small>${j==i||UI.popk==x.k?corpo(x):x.ok?`<button type="button" class="pop-ed" onclick="DG.ui.popk='${x.k}';render()">rever</button>`:''}</div></li>`).join('')}</ol>`
  :at?corpo(at):''}</div>`}
/* página de trabalho dentro do menu Diagnóstico */
/* ================= 2.39.0: aprender por carro, modo guiado, casos e resumo ================= */
const MARCAS=new Set(['fiat','vw','volks','volkswagen','gm','chevrolet','chev','ford','renault','toyota','honda','hyundai','nissan','peugeot','citroen','jeep','mitsubishi','kia','bmw','audi','mercedes','mb','benz','chery','caoa','byd','jac','suzuki','volvo','dodge','ram','land','rover','grande','novo','nova','new']);
/* modelo sem a marca: 'GM Onix' → onix, 'Vw. Saveiro' → saveiro, 'Volkswagen gol 2015 1.0' → gol */
const modNome=v=>{const t=modTok(v);return t?t[0].toUpperCase()+t.slice(1):''};
const modTok=v=>{const m=dkey((v&&v.modelo)||'').split(' ').find(w=>w.length>=2&&!MARCAS.has(w)&&!/^\d+$/.test(w))||'';return m};
const motKey=v=>motorChave((v&&v.motor)||'');
/* 2 = mesmo modelo e mesmo motor · 1 = mesmo modelo · 0 = outro carro */
function mesmoCarro(a,b){const ma=modTok(a);if(!ma||ma!==modTok(b))return 0;const ka=motKey(a),kb=motKey(b);return ka&&ka===kb?2:1}
const nomeCarro=(v,n)=>[v.modelo,n==2?v.motor:''].filter(Boolean).join(' ');
const dia30=()=>new Date(Date.now()-30*864e5).toISOString().slice(0,10);
const addDia=(d,n)=>{const t=new Date(String(d).slice(0,10)+'T12:00');t.setDate(t.getDate()+n);return t.toISOString().slice(0,10)};
/* palavras-chave para ligar teste e causa (bico injetor ↔ "Forma de onda do injetor") */
const RAIZ_NAO=new Set(['teste','tensa','sinal','valor','forma','medir','medid','senso','press','press','motor','carro','defei','probl','falha','ruim','quebr','danif','circu','verif','compa','todos','ligad','desli','marcha','lenta','atrav']);
const raizes=t=>new Set(norm(t).replace(/[^a-z0-9 ]/g,' ').split(' ').filter(w=>w.length>=4).map(w=>w.slice(0,5)).filter(w=>!RAIZ_NAO.has(w)));
const liga=(a,b)=>{const A=raizes(a);for(const x of raizes(b))if(A.has(x))return true;return false};
/* ================= 2.42.0: assertividade ================= */
/* 4) o que cada teste confere: "Fora" reforça e "OK" enfraquece só as causas destas palavras (sem acento) */
const TC={compdry:['anel','aneis','valvula','junta do cabecote','cabecote','compress'],compwet:['anel','aneis','valvula','junta do cabecote'],leak:['anel','aneis','valvula','junta do cabecote','cabecote'],relcomp:['anel','aneis','valvula','compress'],
 vacidle:['vacuo','entrada de ar','falsa de ar','vazamento de ar','junta do coletor','mangueira','pcv','respiro','servo','ponto','distribui'],vac2500:['escap','catalis','silencios','entupi'],exhvis:['escap','catalis','silencios'],
 smoke:['entrada de ar','falsa de ar','vazamento de ar','vacuo','mangueira','junta do coletor','pcv','respiro','servo','duto'],ft:['entrada de ar','falsa de ar','vacuo','mistura','injetor','bico','maf','sensor map','sonda','pressao de combustivel','bomba de combustivel','filtro de combustivel'],
 misf:['cilindro','vela','bobina','injetor','bico'],spark:['vela','bobina','cabo de vela','ignic','faisca'],ign:['vela','bobina','cabo de vela','ignic'],plugs:['vela','mistura','oleo','anel','aneis'],
 swapcoil:['bobina'],swapplug:['vela'],swapinj:['injetor','bico'],injwave:['injetor','bico'],noid:['injetor','bico','driver','rele','modulo'],
 fpress:['bomba de combustivel','bomba','filtro de combustivel','regulador','pressao de combustivel','pescador'],fhold:['gotej','regulador','retencao','vazamento de combustivel','injetor vazando','bico vazando'],faccel:['bomba','filtro de combustivel','pescador','pressao de combustivel'],
 fflow:['bomba','filtro de combustivel','pescador'],freg:['regulador'],pumpcur:['bomba'],pumpact:['bomba','rele da bomba','fusivel'],
 map:['sensor map',' map ','vacuo','mangueira do map'],maf:['maf','medidor de massa','entrada de ar','falsa de ar','filtro de ar'],tps:['tps','pedal','borboleta'],tbvis:['borboleta','tbi'],relearn:['borboleta','marcha lenta','aprendizado'],idle:['marcha lenta','borboleta','entrada de ar','falsa de ar','vacuo'],
 o2:['sonda','lambda',' o2 ','mistura'],o2post:['catalis','sonda pos'],ect:['sensor de temperatura','termostato',' ect ','temperatura'],irtemp:['termostato','radiador','sensor de temperatura','arrefec','bomba d agua','bomba dagua'],
 coolpress:['radiador','mangueira','bomba d agua','bomba dagua','arrefec','vazamento de agua','tampa','junta do cabecote'],co2:['junta do cabecote','cabecote','trinca'],coolvis:['arrefec','agua','radiador','reservatorio','tampa'],fan:['ventoinha','eletroventilador'],
 ckpcmp:['distribui','corrente','correia dentada','ponto','tensor','roda fonica','sensor de rotacao',' ckp ',' cmp ','fase','variador','vvt'],timingmk:['distribui','corrente','correia dentada','ponto','tensor'],vvt:['vvt','variador','solenoide','comando variavel','oleo'],
 oilvis:['oleo','viscosidade'],oilpress:['bomba de oleo','pressao de oleo','oleo','bronzina','pescador'],oilcons:['anel','aneis','retentor','consumo de oleo','turbo'],blowby:['anel','aneis','pcv','respiro','blow'],
 knock:['detonac','combustivel','ponto'],bat:['bateria','alternador','regulador de tensao','carga'],ripple:['alternador','diodo'],drop:['cabo','massa','aterramento','terminal','conector','motor de partida'],draw:['fuga','consumo','bateria'],
 refgnd:['chicote','conector','massa','alimentacao','referencia','sensor','ecu','modulo'],can:['rede',' can ','modulo','chicote'],imob:['imobilizador','chave','transponder'],rpmcrank:['sensor de rotacao',' ckp ','motor de partida','bateria','roda fonica'],
 coldstart:['partida a frio','tanquinho','aquecedor','eletrovalvula','etanol'],boost:['turbo','wastegate','intercooler'],belt:['correia','tensor','polia'],mounts:['coxim','coxins'],stetho:['rolamento','ruido','tucho','polia','tensor'],
 turnhand:['travad','bronzina','calco'],
 injbal:['injetor','bico'],pwrbal:['cilindro','compress','vela','bobina','injetor','bico','anel','aneis','valvula'],injbench:['injetor','bico'],injcur:['injetor','bico'],
 o2resp:['sonda','lambda',' o2 '],o2heat:['aquecedor','sonda','lambda'],wbo2:['sonda','lambda','banda larga','mistura'],evap:['canister','purga','evap'],
 iatect:['sensor de temperatura','iat',' ect ','temperatura do ar'],advload:['detonac','ponto','sensor de rotacao','entrada de ar','falsa de ar','compress'],
 iacpos:['marcha lenta','borboleta','motor de passo','iac','entrada de ar','falsa de ar'],flexad:['etanol','combustivel','adapta','flex','partida a frio'],
 ecugnd:['massa','aterramento','alimentacao','ecu','modulo','chicote','rele'],gdirail:['alta pressao','bomba de alta','rail','injecao direta','sensor de pressao do combustivel','valvula reguladora'],leaksvis:['vazamento','junta','retentor'],airfilter:['filtro de ar','duto'],fuelq:['combustivel','gasolina','etanol','agua']};
const nC=t=>' '+norm(String(t||'')).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ')+' ';
/* o teste confere esta causa? (tabela acima; se o teste não está nela, pelo nome, como antes) */
const lk=(tid,causa)=>{const L=TC[tid];if(L){const c=nC(causa);return L.some(k=>c.includes(k))}return TESTS[tid]?liga(TESTS[tid].n,causa):false};
/* 3) o que os casos da oficina ensinam: para cada teste, quantas vezes deu OK/Fora em cada defeito */
function aprMapa(){const S={};casos().forEach(c=>{if(c.conf=='falhou'||!c.vals)return;const k=dkey(c.def);if(!k)return;const w=c.semProva?0.5:1;
 Object.entries(c.vals).forEach(([t,r])=>{if(!r||(r.r!='ok'&&r.r!='falha'))return;const a=S[t]=S[t]||{},b=a[k]=a[k]||{ok:0,falha:0};b[r.r]+=w;grp(c.def).forEach(g=>{const bg=a['g:'+g]=a['g:'+g]||{ok:0,falha:0};bg[r.r]+=w})})});return S}
/* peso de um resultado sobre uma causa: o da tabela, misturado com o aprendido quando há 2 casos ou mais */
function fatorTeste(tid,r,causa,S){const M=MAT[tid];let f;
 if(M){let best=null;grp(causa).forEach(g=>{if(M[g]){const v=M[g][r=='falha'?0:1];if(best==null||Math.abs(Math.log(v))>Math.abs(Math.log(best)))best=v}});f=best!=null?best:(r=='falha'?.85:1)}
 else{const ex=!!TC[tid],l=lk(tid,causa);f=l?(r=='falha'?(ex?2.5:2.2):(ex?0.4:0.55)):1}
 const b0=S&&S[tid],b=b0&&(b0[dkey(causa)]||grp(causa).map(g=>b0['g:'+g]).find(x=>x&&x.ok+x.falha>=2));if(b){const n=b.ok+b.falha;if(n>=2){const p=(b[r]+0.5)/(n+1),fa=Math.min(3,Math.max(0.25,p/0.5)),a=n/(n+3);return[Math.pow(f,1-a)*Math.pow(fa,a),1]}}return[f,0]}
/* 5) freeze frame: em que condição a falha apareceu muda a causa provável */
const ffN=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(x)?x:null};
function ffAjuste(o,m){const d=dgOf(o),f=d.ff||{},rpm=ffN(f.rpm),carga=ffN(f.carga),temp=ffN(f.temp),tens=ffN(f.tens),st=ffN(f.stft),lt=ffN(f.ltft),soma=(st||0)+(lt||0),C=d.cod;
 const pobre=C.some(c=>/^P017[14]$/.test(c))||(st!=null||lt!=null)&&soma>10,rica=C.some(c=>/^P017[25]$/.test(c))||(st!=null||lt!=null)&&soma<-10,falh=C.some(c=>/^P030\d$/.test(c));
 const ar=/entrada de ar|falsa de ar|vacuo|vazamento de ar|mangueira|junta do coletor|pcv|respiro|servo/,comb=/bomba|filtro de combustivel|pressao de combustivel|pescador|regulador/,ign=/vela|bobina|cabo de vela|ignic/,lenta=rpm!=null&&rpm<1200,carregado=rpm!=null&&rpm>2000||carga!=null&&carga>50;
 const mul=(rx,k,why)=>m.forEach(x=>{if(rx.test(nC(x.t))){x.w*=k;if(k>1&&!x.src.includes(why))x.src.push(why)}});let n=0;
 if(pobre&&lenta){mul(ar,1.8,'freeze frame: pobre na lenta');mul(comb,.7);n++}
 if(pobre&&carregado){mul(comb,1.8,'freeze frame: pobre com carga');mul(ar,.7);n++}
 if(rica&&lenta){mul(/injetor|bico|gotej|regulador|canister|purga/,1.5,'freeze frame: rica na lenta');n++}
 if(falh&&carregado){mul(ign,1.5,'freeze frame: falha com carga');n++}
 if(falh&&lenta&&!carregado){mul(/vacuo|entrada de ar|falsa de ar|injetor|bico|valvula/,1.3,'freeze frame: falha na lenta');n++}
 if(temp!=null&&temp<60){mul(/termostato|sensor de temperatura|partida a frio|tanquinho| ect /,1.6,'freeze frame: motor frio');n++}
 if(tens!=null&&tens<11.5){mul(/bateria|alternador|massa|aterramento|cabo/,1.6,'freeze frame: tensão baixa');n++}
 return n}
/* 2) o valor medido decide OK ou Fora (referência geral; o manual do carro manda) */
const nums=v=>(String(v||'').replace(/(\d),(\d)/g,'$1.$2').match(/[+-]?\d+(?:\.\d+)?/g)||[]).map(Number);
const fx=x=>String(Math.round(x*100)/100).replace('.',',');
function litros(o){const m=String(motorNorm(vOf(o).motor)).match(/^(\d\.\d)/);return m?+m[1]:0}
function valAval(tid,v,o){if(tid=='misf')v=String(v||'').replace(/cil\w*\.?\s*\d+/gi,' ');const N=nums(v),u=String(v||'').toLowerCase();if(!N.length)return null;const R=(ok,esp,un)=>({st:ok?'ok':'falha',txt:(ok?'Dentro do esperado':'Fora do esperado')+' ('+esp+(un?' '+un:'')+')'});
 const rng=(L,a,b)=>L.every(x=>(a==null||x>=a)&&(b==null||x<=b));
 switch(tid){
  case'compdry':case'compwet':{const bar=N.every(x=>x<25),a=bar?8.5:120,b=bar?14:200,mx=Math.max(...N),mn=Math.min(...N),dif=N.length>1?(mx-mn)/mx*100:0;
   if(tid=='compwet')return null;const ok=rng(N,a,b)&&dif<=10;return R(ok,`${fx(a)}–${fx(b)} ${bar?'bar':'psi'}${N.length>1?', diferença até 10% (deu '+Math.round(dif)+'%)':''}`)}
  case'bat':{const L=N.map(x=>x>=13?[x,13.8,14.7]:x>=11?[x,12.4,13]:[x,9.6,99]);return R(L.every(([x,a,b])=>x>=a&&x<=b),N.length==1?(N[0]>=13?'ligado 13,8–14,7':N[0]>=11?'repouso ≥ 12,4':'partida ≥ 9,6'):'repouso ≥ 12,4 · partida ≥ 9,6 · ligado 13,8–14,7','V')}
  case'fpress':{const L=N.map(x=>x>15?x/14.5:x);return R(rng(L,2.5,4),'2,5–4 bar')}
  case'vacidle':return R(rng(N,17,21),'17–21','inHg');
  case'leak':return R(rng(N,0,15),'até 15','%');
  case'ft':{const sm=N.length==2?N[0]+N[1]:N[0];return R(sm>=-10&&sm<=10,'soma entre −10 e +10%'+(N.length==2?', deu '+fx(sm)+'%':''))}
  case'draw':{const L=N.map(x=>/ma/.test(u)?x:x<2?x*1000:x);return R(rng(L,0,50),'abaixo de 50','mA')}
  case'refgnd':{if(N.length==1&&N[0]<1)return R(N[0]<=0.1,'massa até 0,1','V');return R(rng(N.filter(x=>x>=1),4.9,5.1),'4,9–5,1','V')}
  case'map':{if(N.length==1&&N[0]>60)return R(rng(N,80,105),'motor desligado ≈ 100','kPa');return R(rng(N,25,40),'marcha lenta 25–40','kPa')}
  case'oilpress':return N.length>=2?R(N[0]>=1&&N[1]>=3&&N[1]<=5,'lenta ≥ 1 · 3.000 rpm 3–5','bar'):R(N[0]>=1,'lenta quente ≥ 1','bar');
  case'ect':return N[0]>60?R(rng(N,85,105),'quente 85–105','°C'):null;
  case'rpmcrank':return R(N[0]>=150,'acima de ~150','rpm');
  case'misf':return R(Math.max(...N.map(Math.abs))<=2,'zero ou quase zero');
  case'injbal':case'injbench':{if(N.length<2)return null;const L=N.map(Math.abs),mx=Math.max(...L),mn=Math.min(...L),md=L.reduce((a,b)=>a+b,0)/L.length,lim=tid=='injbal'?10:5,dif=(mx-mn)/md*100;return R(dif<=lim,'diferença até '+lim+'% (deu '+Math.round(dif)+'%)')}
  case'pwrbal':{if(N.length<2)return null;const L=N.map(Math.abs),mx=Math.max(...L),mn=Math.min(...L);return R(mn>=.7*mx,'todos derrubam parecido; o menor deu '+Math.round(mn/mx*100)+'% do maior')}
  case'o2heat':return R(rng([N[0]],1.5,20),'em geral 2–15 Ω (veja o manual)');
  case'wbo2':return N[0]<3?R(rng([N[0]],.97,1.03),'lambda ≈ 1,00 na marcha lenta'):null;
  case'iatect':return N.length>=2?R(Math.abs(N[0]-N[1])<=5,'diferença até 5 °C (deu '+fx(Math.abs(N[0]-N[1]))+')'):null;
  case'ecugnd':return N.every(x=>x<2)?R(rng(N,0,.1),'massa até 0,1','V'):R(rng(N.filter(x=>x>=2),9.6,15),'alimentação ≥ 9,6 V na partida','V');
  case'maf':{const l=litros(o);if(!l)return null;return R(rng([N[0]],1.5*l,2.5*l),`marcha lenta ${fx(1.5*l)}–${fx(2.5*l)} (motor ${fx(l)})`,'g/s')}
 }return null}
/* causas com porcentagem (top 6 somam 100%) */
function pctCausas(C){const T=C.slice(0,6),s=T.reduce((a,c)=>a+Math.max(c.w,0),0)||1;return T.map(c=>({...c,p:Math.max(1,Math.round(Math.max(c.w,0)/s*100))}))}
/* 1) o que a oficina já resolveu neste modelo */
function modeloHTML(o){const v=vOf(o),mt=modTok(v);if(!mt)return'';
 const C=casos().filter(c=>c.os!==o.id&&c.conf!='falhou'&&mesmoCarro(v,c.veh||{})),g=new Map();
 C.forEach(c=>{const k=dkey(c.def);if(!k)return;const x=g.get(k)||{def:c.def,n:0,ok:0,mot:0};x.n++;if(c.conf=='ok')x.ok++;if(mesmoCarro(v,c.veh||{})==2)x.mot++;g.set(k,x)});
 const L=[...g.values()].sort((a,b)=>(b.mot-a.mot)||(b.n-a.n)).slice(0,3),P=new Map();
 db.orders.forEach(x=>{if(x.id==o.id)return;const vv=vh(x.veh);if(!vv||!vv.id||!mesmoCarro(v,vv))return;(x.items||[]).forEach(i=>{if(!/pe[çc]a/i.test(i.t||'')||!i.d)return;const k=dkey(i.d).split(' ').slice(0,3).join(' ');if(!k)return;const y=P.get(k)||{d:i.d,n:0};y.n++;P.set(k,y)})});
 const pc=[...P.values()].sort((a,b)=>b.n-a.n).slice(0,4);if(!L.length&&!pc.length)return'';
 /* 2.65.0: recolhido, com o principal no resumo (tela mais limpa) */
 return`<details class="card dg-mod"><summary class="dg-h"><b>Neste modelo · ${esc(v.modelo)}</b><small class="muted">${[C.length?plural(C.length,'caso resolvido','casos resolvidos'):'',L.length?'mais comum: '+esc(L[0].def):pc.length?'peça: '+esc(pc[0].d):''].filter(Boolean).join(' · ')}</small></summary>
 ${L.map(x=>`<button type="button" class="dg-modl" onclick="DG.verCasos('${esc(mt)}')"><span>${esc(x.def)}</span><small>${x.n}×${x.ok?' · '+x.ok+' ✓':''}${x.mot?' · mesmo motor':''}</small></button>`).join('')}
 ${pc.length?`<small class="dg-modp"><b>Peças mais trocadas:</b> ${pc.map(p=>esc(p.d)+(p.n>1?' ('+p.n+')':'')).join(' · ')}</small>`:''}</details>`}
/* 2) valores que a oficina já mediu neste modelo/motor */
function valsCarro(o,tid){const v=vOf(o);if(!modTok(v))return'';const A=[];
 db.orders.forEach(x=>{if(x.id==o.id||!x.dg||!x.dg.t)return;const r=x.dg.t[tid];if(!r||!r.r||!String(r.v||'').trim())return;const vv=vh(x.veh),n=vv&&vv.id?mesmoCarro(v,vv):0;if(n)A.push({n,r:r.r,v:String(r.v).trim(),d:x.aberta||''})});
 if(!A.length)return'';const lv=A.some(a=>a.n==2)?2:1,B=A.filter(a=>a.n>=lv).sort((a,b)=>a.d<b.d?-1:1),u=r=>[...new Set(B.filter(a=>a.r==r).map(a=>a.v))].slice(-4),ok=u('ok'),fo=u('falha');if(!ok.length&&!fo.length)return'';
 return`<small class="dg-vm"><b>Medido neste ${esc(nomeCarro(v,lv))}:</b> ${ok.length?`<span class="dg-vok">bom ${ok.map(esc).join(' · ')}</span>`:''}${ok.length&&fo.length?' &nbsp; ':''}${fo.length?`<span class="dg-vfo">fora ${fo.map(esc).join(' · ')}</span>`:''} <span class="muted">(${plural(B.length,'carro','carros')})</span></small>`}
/* 3) modo guiado: o próximo teste que mais ajuda */
/* testes que decidem sozinhos (resultado claro) ganham um pouco de preferência */
const DECIS=new Set(['swapcoil','swapplug','swapinj','compwet','leak','smoke','co2','injbal','pwrbal','injbench']);
function proxTeste(o,can,C,av){const d=dgOf(o),P=can.filter(t=>!res(d,t));if(!P.length)return null;
 const g3=new Set(pctCausas(C).slice(0,3).flatMap(c=>grp(c.t))),util={bat:['elet','ecu'],ft:['ar','combb','maf','map','o2','combq','flex','evap']};
 const bas=BASE.filter(t=>P.includes(t)&&util[t].some(g=>g3.has(g)));if(bas.length)return{t:bas[0],why:bas[0]=='bat'?'Básico primeiro: com bateria fraca, as leituras dos sensores enganam':'Básico primeiro: as correções mostram se falta ar ou combustível',min:tmin(bas[0])};
 if(P.includes('wsslive')&&soChassi(o)&&!['wssres','wssvis'].some(t=>res(d,t)))return{t:'wsslive',why:'Primeiro no ABS: o scanner mostra qual roda o módulo não está lendo',min:tmin('wsslive')};
 const pc=pctCausas(C);if(!pc.length)return{t:P[0],why:'',min:tmin(P[0])};
 const cp=contraProva(o,pc,av);if(cp&&cp.falta&&P.includes(cp.falta))return{t:cp.falta,why:'Confirma '+pc[0].t+' antes de trocar a peça',min:tmin(cp.falta)};
 const p=pc.map(c=>c.p/100),sp=p.reduce((a,b)=>a+b,0)||1,pn=p.map(x=>x/sp),H=ent(pn);let best=null;
 P.forEach((t,i)=>{const a=pc.map(c=>pFora(t,c.t)),pf=pn.reduce((s,x,j)=>s+x*a[j],0);let g=0;
  if(pf>.001&&pf<.999){const pF=pn.map((x,j)=>x*a[j]/pf),pO=pn.map((x,j)=>x*(1-a[j])/(1-pf));g=H-(pf*ent(pF)+(1-pf)*ent(pO))}
  const sc=g/(1+tmin(t)/15)+(DECIS.has(t)?.002:0)-i*1e-5;if(!best||sc>best.sc)best={t,sc,a}});
 const A=pc[0],B=pc[1],aA=best.a[0],aB=B?best.a[1]:aA;
 const why=B&&Math.abs(aA-aB)>.3?`Separa as duas primeiras: ${A.t} × ${B.t}`:aA>.5&&B&&aB>.5?`Confere ${A.t} e ${B.t}`:aA>.5?`Confere ${A.t}`:'';return{t:best.t,why,min:tmin(best.t)}}
function guiaHTML(o,can,sug,av,C,reg){const d=dgOf(o),px=proxTeste(o,can,C,av),nx=px&&px.t,pc=pctCausas(C),feitos=can.filter(t=>res(d,t)),cp=contraProva(o,pc,av);UI.gnx=nx;
 if(!d.prev0&&pc.length&&!Object.values(d.t||{}).some(r=>r&&r.r))d.prev0=pc.slice(0,3).map(c=>c.t);
 return`<div class="card dg-guia"><div class="dg-h"><b>Diagnóstico guiado</b><button type="button" class="sm" onclick="DG.ui.glista=1;render()">Ver lista</button></div>
 ${pc.length?`<div class="dg-pct" aria-label="Causas mais prováveis">${pc.slice(0,3).filter((c,i)=>!i||c.p>=10).map(c=>`<div><span>${esc(c.t)}</span><b>${c.p}%</b><i style="--w:${c.p}%"></i></div>`).join('')}${C.apr||C.ff||C.cx?`<small class="dg-pnota">${[C.apr?'Ajustado com os casos da oficina':'',C.ff?'Considerando o freeze frame':'',C.cx?'Considerando quando a falha acontece':''].filter(Boolean).join(' · ')}</small>`:''}</div>`:''}
 ${C.base?`<small class="dg-pres falha">Bateria ou massa fora: as leituras dos sensores valem menos. Resolva isso primeiro.</small>`:''}
 ${cp?cp.ok?`<div class="dg-cp ok">✓ <b>${esc(pc[0].t)}</b> confirmado por: ${esc(TESTS[cp.ok].n)}</div>`:cp.okd&&!cp.falta?`<div class="dg-cp av">⚠ O teste direto (${esc(TESTS[cp.okd].n)}) deu OK. Reveja esta causa antes de trocar a peça.</div>`:cp.falta?`<div class="dg-cp pend">Antes de trocar a peça, confirme <b>${esc(pc[0].t)}</b> com: ${esc(TESTS[cp.falta].n)}</div>`:'':''}
 ${nx?`<small class="dg-gnx">Faça agora · ~${px.min} min · ${reg} de ${can.length} testes feitos</small>${px.why?`<small class="dg-why">${esc(px.why)}</small>`:''}${(()=>{UI.gcard=nx;const h=tcard(o,nx,sug.get(nx),av);UI.gcard=null;return h})().replace('<details><summary>Como fazer','<details open><summary>Como fazer')}`:`<p class="muted" style="margin:8px 0 0">Todos os testes indicados foram feitos. ${C.length?'Se um deles deu fora, toque em “Achei o defeito”.':''} Para outro teste, toque em “Ver lista”.</p>`}
 <div class="dg-feitos">${(()=>{/* 2.41.1: muitos testes feitos viram "+N": os "Fora" e "?" aparecem primeiro */const ord=feitos.slice().sort((a,b)=>(res(d,a)=='ok')-(res(d,b)=='ok')),mx=UI.gfz||ord.length<=5?ord.length:4,mais=ord.length-mx;return ord.slice(0,mx).map(t=>{const r=res(d,t);return`<button type="button" class="dg-fz r-${r}" onclick="DG.ui.glista=1;render()">${r=='ok'?'✓':r=='falha'?'✗':'?'} ${esc(TESTS[t].n)}</button>`}).join('')+(mais>0?`<button type="button" class="dg-fz dg-fzm" onclick="DG.ui.gfz=1;render()">+${mais} feitos</button>`:'')})()}<button type="button" class="dg-fz dg-gout" onclick="DG.ui.glista=1;render();setTimeout(()=>{const i=document.getElementById('dgtb-add');if(i){i.scrollIntoView({block:'center'});i.focus()}},60)">+ Outro teste</button></div></div>`}
/* ---- 2.52.0: cartão "quando a falha acontece" + combustível + dados ao vivo ---- */
const VIVO=[['rpm','Rotação (rpm)','numeric'],['ect','Temperatura (°C)','numeric'],['map','MAP (kPa)','decimal'],['maf','MAF (g/s)','decimal'],['tps','TPS (% ou V)','decimal'],['av','Avanço (°)','decimal'],['ti','Tempo de injeção (ms)','decimal'],['st','STFT (%)','decimal'],['lt','LTFT (%)','decimal']];
/* 2.65.0: valores da tela de dados ao vivo do scanner (mesmos nomes do freeze frame + MAF, TPS, avanço e tempo de injeção) */
function lerVivo(txt){const f=lerFF(txt),o={};[['rpm','rpm'],['temp','ect'],['map','map'],['stft','st'],['ltft','lt']].forEach(([a,b])=>{if(f[a]!=null)o[b]=f[a]});
 const t=norm(String(txt||'')).replace(/,/g,'.').replace(/\b(?:b|banco|bank)\s?[12]\b/g,' '),n='[^0-9+\\-\\n]{0,24}?';
 [['maf','(?:\\bmaf\\b|fluxo de (?:massa de )?ar|mass air ?flow|vazao de ar|massa de ar)'+n+'(\\d{1,3}(?:\\.\\d{1,2})?)'],
  ['tps','(?:\\btps\\b|posicao (?:da )?borboleta|borboleta|throttle(?: position)?)'+n+'(\\d{1,3}(?:\\.\\d{1,2})?)'],
  ['av','(?:avanco(?: de ignicao| da ignicao)?|ignition (?:timing|advance)|timing advance|ponto de ignicao)'+n+'(-?\\d{1,2}(?:\\.\\d)?)'],
  ['ti','(?:tempo de injecao|injection (?:time|pulse(?: width)?)|pulso (?:de |do )?inje\\w*|largura de pulso|\\bti\\b)'+n+'(\\d{1,2}(?:\\.\\d{1,2})?)']]
  .forEach(([k,rx])=>{const m=t.match(new RegExp(rx));if(m)o[k]=m[1].replace('.',',')});return o}
function vivoAval(o,v){const n=k=>{const x=parseFloat(String(v[k]==null?'':v[k]).replace(',','.'));return isFinite(x)?x:null},L=[],lt=litros(o);
 const chk=(k,ok,txt,tid,val)=>{if(n(k)==null)return;L.push({k,ok,txt,tid,val})};
 chk('rpm',n('rpm')>=600&&n('rpm')<=1000,'Rotação 600–1.000 rpm','idle',v.rpm);
 chk('ect',n('ect')>=85&&n('ect')<=105,'Temperatura 85–105 °C','ect',v.ect);
 chk('map',n('map')>=25&&n('map')<=40,'MAP 25–40 kPa','map',v.map);
 if(n('maf')!=null){const a=lt?lt*1.5:2,b=lt?lt*2.5:7;chk('maf',n('maf')>=a&&n('maf')<=b,`MAF ${fx(a)}–${fx(b)} g/s`,'maf',v.maf)}
 if(n('tps')!=null){const x=n('tps');chk('tps',x<=1.2?(x>=.3&&x<=.9):x<=5,x<=1.2?'TPS 0,3–0,9 V':'TPS 0–5%',null)}
 chk('av',n('av')>=3&&n('av')<=25,'Avanço 3–25°',null);
 chk('ti',n('ti')>=1.5&&n('ti')<=5,'Injeção 1,5–5 ms',null);
 if(n('st')!=null||n('lt')!=null){const sm=(n('st')||0)+(n('lt')||0);L.push({k:'ft',ok:sm>=-10&&sm<=10,txt:'Correções somadas entre −10 e +10% (deu '+fx(sm)+'%)',tid:'ft',val:fx(n('st')||0)+' '+fx(n('lt')||0)})}
 if(v.o2){L.push({k:'o2',ok:v.o2=='osc',txt:v.o2=='osc'?'Sonda oscilando':v.o2=='pobre'?'Sonda parada em pobre (< 0,3 V)':'Sonda parada em rica (> 0,6 V)',tid:'o2',val:v.o2=='osc'?'oscila':v.o2})}
 return L}
function ctxResumo(d){const cn=d.cond||[],cb=d.comb||{},a=[];cn.forEach(c=>{const x=CONDS.find(y=>y[0]==c);if(x)a.push(x[1].toLowerCase())});
 if(d.agora)a.push(d.agora=='sim'?'acontecendo agora':'não está acontecendo agora');if(cb.tq)a.push({gas:'gasolina',eta:'etanol',mist:'mistura'}[cb.tq]);return a.join(' · ')}
function ctxHTML(o){const d=dgOf(o),cn=d.cond||[],cb=d.comb||{},vv=d.vivo||{},vl=vivoAval(o,vv),fora=vl.filter(x=>!x.ok),cheio=cn.length||d.agora||cb.tq,feitos=Object.values(d.t||{}).some(r=>r&&r.r);
 const ch=(k,lb,on,fn)=>`<button type="button" class="dq-ch${on?' on':''}" aria-pressed="${!!on}" onclick="${fn}">${lb}</button>`;
 /* 2.65.0: fica recolhido, abaixo do teste da vez (um passo por vez) */
 return`<details class="card dg-ctx"${UI.ctxOpen?' open':''} ontoggle="DG.ui.ctxOpen=this.open"><summary><b>Quando a falha acontece</b><small>${cheio?esc(ctxResumo(d)):'Toque para responder · melhora o acerto'}${vl.length?` · dados ao vivo: ${fora.length?plural(fora.length,'fora','fora'):'tudo ok'}`:''}</small></summary>
 <div class="dq-chs" role="group" aria-label="Quando acontece">${CONDS.map(([k,l])=>ch(k,l,cn.includes(k),`DG.cond('${k}')`)).join('')}</div>
 <div class="dq-row"><span>Está acontecendo agora?</span>${ch('s','Sim',d.agora=='sim',"DG.ctx('agora','sim')")}${ch('n','Não',d.agora=='nao',"DG.ctx('agora','nao')")}</div>
 <div class="dq-row"><span>No tanque</span>${[['gas','Gasolina'],['eta','Etanol'],['mist','Mistura']].map(([k,l])=>ch(k,l,cb.tq==k,`DG.comb('tq','${k}')`)).join('')}</div>
 <div class="dq-row"><span>Abasteceu</span>${[['hoje','Hoje/ontem'],['semana','Esta semana'],['antes','Faz tempo']].map(([k,l])=>ch(k,l,cb.ab==k,`DG.comb('ab','${k}')`)).join('')}</div>
 <label class="dq-ent">% de etanol aprendido (scanner)<input inputmode="numeric" value="${esc(cb.pct||'')}" placeholder="ex.: 27" onchange="DG.comb('pct',this.value)"></label>
 <div class="dq-vivo"><button type="button" class="sm" onclick="DG.vivo()">${vl.length?'Dados ao vivo · '+(fora.length?plural(fora.length,'fora','fora'):'tudo ok'):'+ Dados ao vivo (motor quente, lenta)'}</button>${fora.length?`<small>${fora.map(x=>'✗ '+esc(x.txt)).join(' · ')}</small>`:''}</div></details>`}
function patHTML(o,tid){const d=dgOf(o),r=d.t[tid]||{};
 if(tid=='ft'){const p=r.pat&&PATS[r.pat],cb=d.comb||{};return`<div class="dg-pat"><small>Correção somada (STFT + LTFT), motor quente</small><div class="dg-pat2"><label>Lenta<input inputmode="decimal" value="${esc(r.l||'')}" placeholder="+%" onchange="DG.ft2('l',this.value)"></label><label>2.500 rpm<input inputmode="decimal" value="${esc(r.a||'')}" placeholder="+%" onchange="DG.ft2('a',this.value)"></label></div>${p?`<small class="dg-pres ${p.r}">${esc(p.t)}${p.dica?' · '+esc(p.dica):''}</small>`:''}${p&&p.r=='falha'&&(cb.ab=='hoje'||cb.ab=='semana')?`<small class="dg-pres inc">Abasteceu há pouco: rode 10–15 min e leia de novo (pode ser só adaptação do flex).</small>`:''}</div>`}
 if(tid=='vacidle'||tid=='vac2500')return`<div class="dg-pat"><small>Como o ponteiro ficou?</small><div class="dq-chs">${VACP.map(k=>`<button type="button" class="dq-ch${r.pat==k?' on':''}" aria-pressed="${r.pat==k}" onclick="DG.pat('${tid}','${k}')">${esc(PATS[k].t)}</button>`).join('')}</div>${r.pat&&PATS[r.pat].dica?`<small class="dg-pres falha">${esc(PATS[r.pat].dica)}</small>`:''}</div>`;
 if(tid=='compwet'){const p=r.pat&&PATS[r.pat];return`<div class="dg-pat"><small>Digite a compressão molhada de cada cilindro (mesma ordem da seca). O app compara com a seca.</small>${p?`<small class="dg-pres falha">${esc(p.t)}</small>`:''}</div>`}
 return''}
const SWAPL={swapcoil:[['falha','A falha foi junto'],['ok','Ficou no cilindro'],['inc','A falha sumiu']],swapplug:[['falha','A falha foi junto'],['ok','Ficou no cilindro'],['inc','A falha sumiu']],swapinj:[['falha','A falha foi junto'],['ok','Ficou no cilindro'],['inc','A falha sumiu']]};

/* 5) caso confirmado sozinho: 30 dias sem o carro voltar com o mesmo problema */
let AUTOC=0;
function autoConf(){if(AUTOC)return 0;AUTOC=1;const lim=dia30();let ch=0;
 casos().forEach(c=>{if(c.conf||!c.data||c.data>lim)return;const vid=vidCaso(c),fim=addDia(c.data,30);
  const voltou=vid&&db.orders.some(x=>x.id!==c.os&&x.veh==vid&&String(x.aberta||'')>=c.data&&String(x.aberta||'')<=fim&&x.dg&&((x.dg.cod||[]).some(k=>(c.cod||[]).includes(k))||(x.dg.sin||[]).some(k=>(c.sin||[]).includes(k))));
  if(voltou)return;c.conf='ok';c.confEm=today();c.confAuto=1;const o=c.os&&od(c.os);if(o&&o.dg&&!(o.dg.conf&&o.dg.conf.r))o.dg.conf={r:'ok',data:today(),auto:1};ch++});
 if(ch)save();return ch}
/* 4) nomes de defeito parecidos (para juntar) */
const DEF_NAO=new Set(['ruim','defe','danif','queim','quebr','probl','falha','troca','trocad','gasto','gasta','sujo','suja','com','sem']);
const assin=t=>[...raizes(t)].filter(w=>!DEF_NAO.has(w.slice(0,4))&&!DEF_NAO.has(w)).sort().join(' ');
function parecidos(){const g=new Map();casos().forEach(c=>{const a=assin(c.def);if(!a)return;const x=g.get(a)||new Map();const k=String(c.def).trim();x.set(k,(x.get(k)||0)+1);g.set(a,x)});
 return[...g.values()].filter(m=>m.size>1).map(m=>[...m.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]))}
/* 6) resumo do que mais aparece */
function resumoHTML(){const C=casos();if(!C.length)return'';const mes=today().slice(0,7),M=C.filter(c=>String(c.data||'').startsWith(mes)),tm=C.filter(c=>c.min>0),
  ok=C.filter(c=>c.conf=='ok').length,vol=C.filter(c=>c.conf=='falhou').length,cnt=(L,f)=>{const m=new Map();L.forEach(x=>{const k=f(x);if(k)m.set(k,(m.get(k)||0)+1)});return[...m.entries()].sort((a,b)=>b[1]-a[1])};
 const defs=cnt(C,c=>String(c.def||'').trim()).slice(0,5),mods=cnt(C,c=>modNome(c.veh)),tcs=cnt(C,c=>c.tc&&TESTS[c.tc]?TESTS[c.tc].n:'').slice(0,4);
 const st=(v,l)=>`<div><b>${v}</b><small>${l}</small></div>`;
 const acerta=(df,t)=>{if(!df||!t)return false;const a=dkey(df),b=dkey(t);if(a==b||a.includes(b)||b.includes(a))return true;const ga=grp(df);return ga.length>0&&grp(t).some(g=>ga.includes(g))};
 const A0=C.filter(c=>c.conf!='falhou'&&Array.isArray(c.prev0)&&c.prev0.length),A1=C.filter(c=>c.conf!='falhou'&&Array.isArray(c.prev)&&c.prev.length),pc=(n,L)=>L.length?Math.round(n/L.length*100)+'%':'—';
 const a1=A0.filter(c=>acerta(c.def,c.prev0[0])).length,a3=A0.filter(c=>c.prev0.some(t=>acerta(c.def,t))).length,af=A1.filter(c=>acerta(c.def,c.prev[0])).length;
 const porS=new Map();A1.forEach(c=>(c.sin||[]).forEach(s=>{const x=porS.get(s)||{n:0,ok:0};x.n++;if(acerta(c.def,c.prev[0]))x.ok++;porS.set(s,x)}));const PS=[...porS.entries()].filter(([,x])=>x.n>=2).sort((a,b)=>b[1].n-a[1].n).slice(0,5);
 const acc=A0.length||A1.length?`<div class="dg-acc"><b>Acerto do guiado</b><div><span>De primeira<b>${pc(a1,A0)}</b></span><span>Nas 3 primeiras<b>${pc(a3,A0)}</b></span><span>Depois dos testes<b>${pc(af,A1)}</b></span></div><small class="muted">${plural(Math.max(A0.length,A1.length),'caso medido','casos medidos')} · conta a partir da 2.52</small></div>`:'';
 return`<div class="card dg-res"><div class="dg-rs">${st(M.length,'casos no mês')}${st(tm.length?tmTxt(tm.reduce((a,c)=>a+c.min,0)/tm.length*60000):'—','tempo médio')}${st(C.length?Math.round(ok/C.length*100)+'%':'—','confirmados')}${st(vol,vol==1?'voltou':'voltaram')}</div>${acc}
 <details><summary>O que mais aparece</summary>${PS.length?`<b class="dg-rh">Acerto por sintoma (depois dos testes)</b>${PS.map(([k,x])=>`<div class="dg-rl"><span>${esc(SYM[k]?SYM[k].t:k)}</span><b>${Math.round(x.ok/x.n*100)}% <small class="muted">(${x.n})</small></b></div>`).join('')}`:''}
 ${defs.length?`<b class="dg-rh">Defeitos mais comuns</b>${defs.map(([k,n])=>`<div class="dg-rl"><span>${esc(k)}</span><b>${n}</b></div>`).join('')}`:''}
 ${mods.length?`<b class="dg-rh">Por modelo</b>${mods.slice(0,4).map(([m,n])=>{const top=cnt(C.filter(c=>modNome(c.veh)==m),c=>String(c.def||'').trim())[0];return`<div class="dg-rl"><span>${esc(m)}${top?` <small class="muted">· ${esc(top[0])}</small>`:''}</span><b>${n}</b></div>`}).join('')}`:''}
 ${tcs.length?`<b class="dg-rh">Testes que mais acharam o defeito</b>${tcs.map(([k,n])=>`<div class="dg-rl"><span>${esc(k)}</span><b>${n}</b></div>`).join('')}`:''}
 </details></div>`}

function Vtrab(o){const v=vh(o.veh),c=cl(o.cli),[s,col]=dgInfo(o);
 return`<div class="dg-top"><button type="button" class="sm" onclick="go('diag')">← Diagnósticos</button><span class="sp"></span>${o.veh&&typeof esqOS=='function'?`<button type="button" class="sm dg-esq" onclick="esqOS('${o.id}')" aria-label="Ver os esquemas elétricos deste carro"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;fill:none;stroke:#E67E22;stroke-width:2;vertical-align:-3px">${ICO.esq||''}</svg> Esquemas</button>`:''}<button type="button" class="sm" onclick="go('order','${o.id}','diag')">Abrir O.S. ${esc(o.num)}</button></div>${esqT(o)}
 <div class="card dg-car"><div><b style="font-size:18px">${esc(vlabel(v))}</b><small class="muted" style="display:block">${esc(c.nome||'Sem cliente')} · O.S. ${esc(o.num)}${v.km?' · '+esc(v.km)+' km':''}</small></div><div class="dg-cars">${mb(s,col)}${o.dg&&o.dg.tm?`<span class="dg-tmr"><span aria-label="Tempo de diagnóstico">⏱ <b id="dgtm" onclick="DG.tmEdit()">${tmTxt(tmMs(o.dg))}</b></span>${o.dg.fim?'':`<button type="button" class="sm" onclick="DG.tmTog()">${o.dg.tm.on?'Pausar':'Continuar'}</button>`}</span>`:''}</div></div>
 ${retornoHTML(o)}${modeloHTML(o)}${popHTML(o)}${histHTML(o)}`+DGtab(o)}

function Vdiag(){autoConf();if(S.id){const o0=od(S.id);if(o0)return Vtrab(o0)}
 const k=S.f.dt||'and',O=db.orders.filter(started),and=O.filter(o=>!o.dg.fim&&!osFora(o));
 const T=[['and','Abertos'],['casos','Casos'],['cons','Consulta']],TX=[['val','Valores'],['calc','Calculadoras'],['cod','Códigos'],['eq','Equipamentos']],xo=TX.find(x=>x[0]==k);
 let b='';
 if(k=='and'){const conc=O.filter(o=>o.dg.fim).slice(-10).reverse();
  b=(DONO()&&!taxa()?`<div class="fbar">${svgi('alert')}<span>Defina o valor da <b>cobrança do diagnóstico</b> para ela entrar sozinha na O.S.</span><button class="sm" onclick="DG.tab('eq')">Definir</button></div>`:'')+sech('Em andamento',and.length?plural(and.length,'carro','carros'):'')+(and.slice().reverse().map(dgCard).join('')||empty('diag','Nenhum diagnóstico em andamento. Toque em “+ Diagnosticar” para começar.'))+
   (E=>E.length?sech('Esperando diagnóstico',plural(E.length,'carro','carros'))+E.slice(0,6).map(espCard).join('')+(E.length>6?`<p class="muted">E mais ${E.length-6} no pátio.</p>`:''):'')(espDg())+
   (O.filter(o=>o.dg.fim&&!(o.dg.conf&&o.dg.conf.r=='ok')).length?sech('Confirmar o reparo',plural(O.filter(o=>o.dg.fim&&!(o.dg.conf&&o.dg.conf.r=='ok')).length,'carro','carros'))+O.filter(o=>o.dg.fim&&!(o.dg.conf&&o.dg.conf.r=='ok')).slice(-10).reverse().map(dgCard).join(''):'')+
   (conc.filter(o=>o.dg.conf&&o.dg.conf.r=='ok').length?sech('Concluídos recentemente','')+conc.filter(o=>o.dg.conf&&o.dg.conf.r=='ok').map(dgCard).join(''):'')+
   `<details class="card dg-how"${(db.dcasos||[]).length||O.length?'':' open'}><summary><b>Como funciona</b></summary><ol><li>Toque em <b>+ Diagnosticar</b> (ou num carro em andamento).</li><li>Informe os <b>códigos de falha</b>: digite ou tire uma <b>foto da tela do scanner</b>. Depois os <b>sintomas</b>.</li><li>Veja o <b>caminho rápido</b> dos casos parecidos, as causas prováveis e faça os testes marcando o resultado.</li><li>Achou o defeito? Salve: ele entra nos <b>Casos resolvidos</b> e preenche o <b>Laudo</b> da O.S. Na O.S. fica só o registro.</li></ol></details>`}
 if(k=='casos'){const PZ=parecidos();b=resumoHTML()+PZ.slice(0,3).map(L=>`<div class="fbar dg-pz"><span>Nomes parecidos: ${L.map(x=>'“'+esc(x)+'”').join(' e ')}</span><button class="sm" onclick="DG.juntar(${esc(JSON.stringify(L))})">Juntar</button></div>`).join('')+srchIn('Buscar modelo, código, sintoma, defeito ou peça',UI.casoQ,'DG.casoQ(this.value)')+(typeof G.fimaExpHTML=='function'?G.fimaExpHTML():'')+topCodes()+`<div id="dgcasos">${casosList()}</div>`}
 if(k=='cons')b=srchIn('Código (P0301) ou sintoma (falha ao acelerar)',UI.cq,'DG.cq(this.value)')+`<div class="dg-chips" style="margin:8px 0 12px">${['P0171','P0300','P0335','falha ao acelerar','barulho no motor','esquentando','partida a frio'].map(x=>`<button type="button" class="dg-chip" onclick="document.getElementById('dgcqi').value='${x}';DG.cq('${x}')">${x}</button>`).join('')}</div><div id="dgcqo">${consulta()}</div>`;
 if(k=='cod'){const L=codes().slice().sort((a,b)=>String(a.code).localeCompare(b.code));
  b=`<p class="muted">Descrições de códigos cadastradas pela oficina. Elas são criadas quando você edita a descrição de um código ou escolhe a descrição do scanner na foto.</p>`+(L.map(x=>lcard({c:KB,n:`<span class="dg-ro sm">${esc(x.code)}</span>`,pill:mb(x.modelo?'Só '+esc(x.modelo):'Todos os veículos',KB),t:esc(x.t),m:esc((x.ca||[]).slice(0,3).join(' · ')),f:`<span class="sp"></span><button class="sm dg" onclick="confirmDel(this,()=>{const L=db.dcodes,j=L.findIndex(y=>y.id=='${esc(x.id)}');if(j>=0)L.splice(j,1);save();render()})">Apagar</button>`})).join('')||empty('notas','Nenhum código descrito pela oficina ainda.'))}
 if(k=='val')b=srchIn('Filtrar: bateria, MAP, compressão, óleo…',UI.vq,'DG.vq(this.value)')+`<p class="muted" style="margin:8px 0">Valores típicos para motores gasolina, etanol e flex. Confirme sempre no manual da montadora.</p><div id="dgvals">${valsHTML()}</div>`;
 if(k=='calc'){b=calcHTML();setTimeout(calcAll,0)}
 if(k=='eq'){const s=eqSet(),tx=taxa()||{};b=`<div class="card"><b>Cobrança do diagnóstico</b><p class="muted" style="margin:4px 0 10px">Entra sozinha na O.S. quando o diagnóstico começa (uma vez por O.S.). Deixe 0 para não cobrar.</p>${DONO()?`<div class="g2"><label>Valor (R$)<input id="dgtxv" inputmode="decimal" value="${tx.v!=null?esc(String(tx.v).replace('.',',')):''}" placeholder="150,00"></label><label>Descrição na O.S.<input id="dgtxd" value="${esc(tx.d||'Diagnóstico com scanner')}"></label></div><button class="pr" onclick="DG.taxa()">Salvar</button>`:`<p><b>${tx.v>0?R(tx.v)+' · '+esc(tx.d||''):'Não definida'}</b> <span class="muted">(só o dono altera)</span></p>`}</div>`+`<div class="card"><b>Equipamentos da oficina</b><p class="muted" style="margin:4px 0 10px">Os testes que usam equipamento não marcado vão para o fim da lista no diagnóstico.</p><div class="dg-eqlist">${Object.keys(EQ).map(x=>`<label><input type="checkbox" ${s.has(x)?'checked':''} onchange="DG.eq('${x}',this.checked)">${EQ[x]}</label>`).join('')}</div></div>`+meusHTML()}
 return head({ico:'diag',kick:'Motores gasolina, etanol e flex',title:'Diagnóstico',c:DCOL,right:`<button class="pr hb" onclick="DG.novo()">+ Diagnosticar</button>`})+
  `<div class="seg dg-seg4" role="group">${T.map(([x,t])=>`<button type="button" class="${k==x?'on':''}" aria-pressed="${k==x}" onclick="DG.tab('${x}')">${t}</button>`).join('')}<button type="button" class="${xo?'on':''}" aria-pressed="${!!xo}" aria-expanded="${!!UI.tx}" onclick="DG.ui.tx=!DG.ui.tx;render()">${xo?xo[1]:'Mais'} ▾</button></div>${UI.tx?`<div class="dg-txm">${TX.map(([x,t])=>`<button type="button" class="sm${k==x?' on':''}" onclick="DG.ui.tx=0;DG.tab('${x}')">${t}</button>`).join('')}</div>`:''}`+b}
const srchIn=(ph,v,fn)=>`<div class="srch">${svgi('search')}<input ${fn.includes('cq')?'id="dgcqi"':''} type="search" placeholder="${ph}" value="${esc(v)}" oninput="${fn}"></div>`;
/* 2.65.0: na lista, o carro em andamento mostra o próximo teste do guiado e há quanto tempo está parado */
function proxDe(o){try{const d=dgOf(o);if(d.fim||!d.cod.length&&!d.sin.length)return'';const av=eqSet(),M=matchCases(o),sug=suggestions(o,M),C=causesFor(o,M);
 {const pc0=pctCausas(C),cp=contraProva(o,pc0,av);if(cp&&cp.falta&&!sug.has(cp.falta))sug.set(cp.falta,{from:[],hist:0,ord:sug.size})}
 const ids=[...sug.keys()].sort((a,b)=>{const A=sug.get(a),B=sug.get(b);return(B.hist-A.hist)||((B.apr||0)-(A.apr||0))||(A.ord-B.ord)}),can=ids.filter(t=>TESTS[t]&&(hasEq(TESTS[t],av)||res(d,t)));
 const px=proxTeste(o,can,C,av);return px&&px.t&&TESTS[px.t]?TESTS[px.t].n:''}catch(x){return''}}
const haTxt=ts=>{const m=Math.max(1,Math.round((Date.now()-ts)/60000));return m<60?'há '+m+' min':m<1440?'há '+Math.round(m/60)+' h':'há '+plural(Math.round(m/1440),'dia','dias')};
const ultAt=o=>Math.max(0,...Object.values((o.dg&&o.dg.t)||{}).map(r=>r&&+r.at||0));
function dgCard(o){const d=o.dg,v=vh(o.veh),c=cl(o.cli),[s,col]=dgInfo(o),nx=!d.fim?proxDe(o):'',ua=!d.fim?ultAt(o):0;
 return lcard({c:d.fim?KG:KA,n:'O.S. '+esc(o.num),pill:mb(s,col),t:esc(vlabel(v)),m:`${esc(c.nome||'Sem cliente')}${d.def?' · Defeito: '+esc(d.def):''}`,f:(d.cod||[]).map(x=>`<span class="dg-ro sm">${esc(x)}</span>`).join('')+(d.sin||[]).map(x=>SYM[x]?mb(esc(SYM[x].t)):'').join('')+
  (x=>x?`<small class="dg-cnx">${x}</small>`:'')(d.fim?'':[nx?'<b>Próximo:</b> '+esc(nx):'',d.tm?'⏱ '+tmTxt(tmMs(d)):'',ua?'último teste '+haTxt(ua):''].filter(Boolean).join(' · ')),on:`DG.open('${o.id}')`})}
/* 2.65.0: carros no pátio sem diagnóstico começado, com relato de quem precisa de scanner/testes (luz, falha, não pega…), dos últimos 30 dias */
const RXDG=/\b(luz|injecao|injetor|falh\w*|codigo|scanner|eletric\w*|nao (?:pega|liga|da partida)|morre|apag\w*|marcha lenta|lenta|engasg\w*|tranc\w*|bateria|alternador|sensor|sonda|abs|airbag|consumo|perde (?:forca|potencia)|sem forca|fraco|fumac\w*|esquent\w*|superaquec\w*|partida|ignicao|bobina|vela|check|pisca|painel)\b/;
const espDg=()=>{const lim=new Date(Date.now()-30*864e5).toISOString().slice(0,10);return db.orders.filter(o=>!started(o)&&!o.dgNao&&['Aberta','Em andamento'].includes(o.status)&&!osFora(o)&&RXDG.test(norm(o.problema||''))&&String(o.aberta||'')>=lim).sort((a,b)=>String(a.aberta||'').localeCompare(String(b.aberta||'')))};
function espCard(o){const v=vh(o.veh),c=cl(o.cli),dd=o.aberta?Math.round((new Date(today()+'T12:00')-new Date(o.aberta+'T12:00'))/864e5):0;
 return lcard({c:'var(--mut)',n:'O.S. '+esc(o.num),pill:mb(dd>0?'esperando '+plural(dd,'dia','dias'):'entrou hoje',dd>1?KR:KM),t:esc(vlabel(v)),m:`${esc(c.nome||'Sem cliente')} · ${esc(String(o.problema).slice(0,80))}`,
  f:`<span class="sp"></span><button type="button" class="sm" onclick="event.stopPropagation();DG.semDg('${o.id}')">Não precisa</button><button type="button" class="sm pr" onclick="event.stopPropagation();DG.open('${o.id}')">Diagnosticar</button>`,on:`DG.open('${o.id}')`})}
function topCodes(){const m=new Map(),mm=new Map();casos().forEach(c=>{(c.cod||[]).forEach(x=>m.set(x,(m.get(x)||0)+1));const md=modNome(c.veh);if(md)mm.set(md,(mm.get(md)||0)+1)});const t=[...[...mm.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),...[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6)];
 return t.length?`<div class="dg-chips dg-chrow" style="margin:8px 0 10px">${t.map(([c,n])=>`<button type="button" class="dg-chip" onclick="document.querySelector('.srch input').value='${c}';DG.casoQ('${c}')">${c} · ${n}</button>`).join('')}</div>`:''}
function casoHTML(c){const v=c.veh||{},o=c.os?od(c.os):null,pc=(c.pecas&&c.pecas.length?c.pecas:o?(o.items||[]).filter(i=>/pe[çc]a/i.test(i.t||'')&&i.d).map(i=>i.d):[]),
  vals=Object.entries(c.vals||{}).filter(([t,r])=>TESTS[t]&&r.v),nf=o?(o.fotos||[]).filter(f=>f.tid).length:(c.fotos||0);
 return`<details class="dg-cs"><summary><span class="dg-cst"><b>${esc(c.def)}</b><small>${esc([v.modelo,v.motor].filter(Boolean).join(' '))||'Carro sem modelo'} · ${D(c.data)}${(c.cod||[]).length?' · '+esc(c.cod.join(', ')):''}</small></span>${c.semProva?`<i class="dg-sp" title="Sem teste confirmando">sem prova</i>`:''}${c.conf=='ok'?`<i class="dg-ck" title="Reparo confirmado">✓</i>`:c.conf=='falhou'?`<i class="dg-cx" title="Não resolveu">✗</i>`:''}</summary>
 <div class="dg-csb">${(c.sin||[]).length?`<p><b>Sintomas:</b> ${(c.sin||[]).map(x=>SYM[x]?esc(SYM[x].t):'').filter(Boolean).join(', ')}</p>`:''}${c.sis?`<p><b>Sistema:</b> ${esc(c.sis)}</p>`:''}
 ${c.tc&&TESTS[c.tc]?`<p><b>Confirmado com:</b> ${esc(TESTS[c.tc].n)}${c.vals&&c.vals[c.tc]&&c.vals[c.tc].v?' · '+esc(c.vals[c.tc].v):''}</p>`:''}${c.tcd?`<p><b>Como foi:</b> ${esc(c.tcd)}</p>`:''}${c.depois?`<p><b>Depois do reparo:</b> ${esc(c.depois)}</p>`:''}
 ${vals.length?`<p><b>Valores medidos:</b> ${vals.map(([t,r])=>`${esc(TESTS[t].n)} <span class="${r.r=='falha'?'dg-vfo':'dg-vok'}">${esc(r.v)}</span>`).join(' · ')}</p>`:''}
 ${c.sol?`<p><b>Solução:</b> ${esc(c.sol)}</p>`:''}${pc.length?`<p><b>Peças:</b> ${pc.map(esc).join(', ')}</p>`:''}${c.ff&&ffTxt(c.ff)?`<p><b>Freeze frame:</b> ${esc(ffTxt(c.ff))}</p>`:''}${c.obs?`<p><b>Obs.:</b> ${esc(c.obs)}</p>`:''}
 <p class="muted">${c.km?esc(c.km)+' km · ':''}${c.min?'⏱ '+tmTxt(c.min*60000)+' · ':''}${nf?plural(nf,'foto','fotos')+' dos testes · ':''}${c.conf=='ok'?(c.confAuto?'✓ confirmado (não voltou em 30 dias)':'✓ reparo confirmado'):c.conf=='falhou'?'não resolveu':'ainda não confirmado'}</p>
 <label class="dg-csn">Nome do defeito<input value="${esc(c.def)}" onchange="DG.renCaso('${esc(c.id)}',this.value)"></label>
 <div class="bar">${o?`<button class="sm" onclick="DG.open('${o.id}')">Abrir o diagnóstico</button>`:''}<span class="sp"></span><button class="sm dg" onclick="confirmDel(this,()=>DG.delCaso('${esc(c.id)}'))">Excluir</button></div></div></details>`}
function casosList(){const all=casos().slice().reverse(),q=norm(UI.casoQ).trim();
 const L=q?all.filter(c=>norm([c.def,c.sis,c.sol,c.obs,(c.cod||[]).join(' '),(c.sin||[]).map(s=>SYM[s]?SYM[s].t:'').join(' '),c.veh&&c.veh.modelo,c.veh&&c.veh.motor,(c.pecas||[]).join(' ')].join(' ')).includes(q)):all;
 if(!all.length)return empty('diag','Nenhum caso resolvido ainda. Termine um diagnóstico na aba Diagnóstico da O.S. e toque em “Salvar caso”. Os próximos carros com o mesmo problema vão mostrar o caminho rápido.');
 return L.map(casoHTML).join('')||'<p class="muted">Nenhum caso encontrado.</p>'}
function testList(ids){const av=eqSet();return ids.map(t=>{const x=TESTS[t];return`<div class="dg-tc"><div class="dg-th"><b>${esc(x.n)}</b><span class="dg-eqs">${eqLabel(x,av)}</span></div><p>${esc(x.como)}</p><p><b>Esperado:</b> ${esc(x.esp)}</p></div>`}).join('')}
function casesBox(f){const cs=casos().filter(f);return cs.length?`<div class="card dg-fast"><b>Na sua oficina · ${plural(cs.length,'caso resolvido','casos resolvidos')}</b>${cs.slice(-4).reverse().map(casoHTML).join('')}</div>`:''}
function consulta(){const raw=String(UI.cq||'').trim();if(!raw)return'';const p=parseCode(raw);
 if(p.ok&&raw.replace(/\s/g,'').length<=6){const v=p.code,r=lookupV(v,undefined);
  if(!r)return casesBox(c=>(c.cod||[]).includes(v))+`<div class="card"><div class="dg-cc"><span class="dg-ro">${v}</span><span class="dg-cct"><b>Código ainda sem descrição</b><small class="muted">${SYS[v[0]]} · ${ctype(v)}</small></span></div><p class="muted">Para cadastrar a descrição, adicione o código num diagnóstico e toque em “+ Descrição”.</p><a class="btn" style="text-decoration:none" href="https://www.google.com/search?q=${encodeURIComponent(v+' código de falha')}" target="_blank" rel="noopener">Pesquisar no Google ↗</a></div>`;
  return casesBox(c=>(c.cod||[]).includes(v))+`<div class="card"><div class="dg-cc"><span class="dg-ro">${r.c}</span><span class="dg-cct"><b>${esc(r.t)}</b>${!r.custom&&r.en?`<small class="muted" style="display:block">SAE: ${esc(r.en)}</small>`:''}${mb('Gravidade '+SEV[r.s],r.s==3?KR:r.s==2?KA:KG)} ${r.custom?mb('Descrição da oficina',KB):r.auto?mb(r.auto=='fab'?'Sugestão automática':'Base ampliada',r.auto=='fab'?KA:KB):''}</span></div>${r.m?`<p>${esc(r.m)}</p>`:''}<b>Causas prováveis</b><ol>${r.ca.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><b>Testes, nesta ordem</b>${testList(r.tests)}</div>`}
 const ss=matchSym(raw);let h=ss.length?casesBox(c=>(c.sin||[]).includes(ss[0].id)):'';
 h+=ss.map((s,i)=>`<div class="card"><b style="font-size:18px">${esc(s.t)}</b>${s.ca.length?`<p style="margin:6px 0 2px"><b>Causas prováveis</b></p><ol>${s.ca.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}${i==0?`<b>Testes, nesta ordem</b>${testList(s.tests)}`:`<details><summary>Ver ${s.tests.length} testes</summary>${testList(s.tests)}</details>`}</div>`).join('');
 return h||`<p class="muted">Nada encontrado para “${esc(raw)}”. Tente o código completo (P0301) ou outras palavras.</p>`}
function valsHTML(){const n=norm(UI.vq).trim();const h=VALS.map(g=>{const rows=g[1].filter(r=>!n||norm(r.join(' ')+' '+g[0]).includes(n));if(!rows.length)return'';
 return`<div class="card"><b>${g[0]}</b><div style="overflow-x:auto"><table><tr><th>Item</th><th>Condição</th><th class="n">Valor típico</th></tr>${rows.map(r=>`<tr><td>${r[0]}</td><td class="muted">${r[1]}</td><td class="n dg-v">${r[2]}</td></tr>`).join('')}</table></div></div>`}).join('');return h||'<p class="muted">Nenhum valor encontrado.</p>'}

/* ================= CALCULADORAS ================= */
const num=v=>{if(v==null)return NaN;v=String(v).trim().replace(',','.');return v===''?NaN:Number(v)};
const fmt=(n,d=1)=>Number(n).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const gv=id=>{const x=document.getElementById(id);return x?x.value:''};
function box(cls,big,lines){return`<div class="dg-out ${cls}"><b>${big}</b>${lines.map(l=>`<p>${l}</p>`).join('')}</div>`}
function calcHTML(){const inp=(id,l,v,ph)=>`<label>${l}<input id="${id}" inputmode="decimal" value="${v||''}" placeholder="${ph||''}" oninput="DG.calc()"></label>`;
 return`<p class="muted">Os campos vêm com um exemplo. Troque pelos valores medidos no carro.</p><div class="dg-tools">
 <div class="card"><b>Correção de combustível</b><div class="g2">${inp('dgs1','STFT banco 1 (%)','6')}${inp('dgl1','LTFT banco 1 (%)','14')}${inp('dgs2','STFT banco 2 (%)','','opcional')}${inp('dgl2','LTFT banco 2 (%)','','opcional')}</div>
  <label>Comportamento a 2.500 rpm<select id="dgw" onchange="DG.calc()"><option value="ml">Correção melhora (fica perto de 0)</option><option value="alta">Correção piora (aumenta)</option><option value="igual">Fica parecida</option><option value="nd">Não medi</option></select></label><div id="dgft"></div></div>
 <div class="card"><b>Teste de compressão</b><div class="g2"><label>Cilindros<select id="dgnc" onchange="DG.calc()">${[3,4,5,6,8].map(n=>`<option ${n==4?'selected':''}>${n}</option>`).join('')}</select></label><label>Unidade<select id="dgcu" onchange="DG.calc()"><option value="psi">psi</option><option value="bar">bar</option></select></label></div>
  <div class="g2" id="dgcyl">${[165,160,158,128,'','','',''].map((v,i)=>`<label class="dgcy" ${i>=4?'hidden':''}>Cilindro ${i+1}<input id="dgcy${i}" inputmode="decimal" value="${v}" oninput="DG.calc()"></label>`).join('')}</div><div id="dgcp"></div></div>
 <div class="card"><b>Bateria e carga</b><div class="g2">${inp('dgbr','Repouso (V)','12,32')}${inp('dgbp','Na partida (V)','10,1')}${inp('dgbc','Motor ligado (V)','14,2')}</div><div id="dgbt"></div></div>
 <div class="card"><b>Queda de tensão</b><label>Circuito medido (sob carga)<select id="dgdc" onchange="DG.calc()"><option value="0.5">Positivo do motor de partida (máx. 0,5 V)</option><option value="0.3">Massa motor/carroceria na partida (máx. 0,3 V)</option><option value="0.3">Saída do alternador até a bateria (máx. 0,3 V)</option><option value="0.3">Alimentação de carga: ventoinha, bomba (máx. 0,3 V)</option><option value="0.1">Massa de sensor ou ECU (máx. 0,1 V)</option></select></label>${inp('dgdv','Queda medida (V)','0,72')}<div id="dgdr"></div></div></div>`}
function calcAll(){if(!document.getElementById('dgft'))return;
 {const s1=num(gv('dgs1')),l1=num(gv('dgl1')),s2=num(gv('dgs2')),l2=num(gv('dgl2')),w=gv('dgw');let h;
  if(isNaN(s1)||isNaN(l1))h=box('','—',['Preencha STFT e LTFT do banco 1.']);else{const t1=s1+l1,h2=!isNaN(s2)&&!isNaN(l2),t2=h2?s2+l2:null,wo=h2&&Math.abs(t2)>Math.abs(t1)?t2:t1,a=Math.abs(wo),lean=wo>0,L=[];
   L.push(a<=10?'Dentro do normal (±10%).':a<=25?`Mistura ${lean?'pobre':'rica'}: a ECU está compensando. Investigar.`:`Mistura ${lean?'pobre':'rica'} fora do limite: provável código ${lean?'P0171/P0174':'P0172/P0175'}.`);
   if(a>10){if(lean){if(w=='ml')L.push('Melhora em rotação: forte indício de <b>entrada falsa de ar</b>.');else if(w=='alta')L.push('Piora em rotação: suspeite de <b>falta de combustível</b> (bomba, filtro, regulador) ou MAF lendo pouco.');else if(w=='igual')L.push('Igual em toda faixa: verifique <b>MAF</b>, pressão de combustível e vazamento no escapamento antes da sonda.')}else L.push('Verifique pressão alta, injetor pingando, purga do canister aberta e sensor de temperatura.');
    if(h2){const df=Math.abs(t1-t2);L.push(df<=8?'Bancos parecidos: causa comum aos dois (MAF, combustível, admissão).':`Diferença de ${fmt(df,0)} pontos entre bancos: procure no banco com maior correção.`)}}
   h=box(a<=10?'ok':a<=25?'warn':'bad',`B1 ${t1>0?'+':''}${fmt(t1,0)}%${h2?` · B2 ${t2>0?'+':''}${fmt(t2,0)}%`:''}`,L)}$('#dgft').innerHTML=h}
 {const n=+gv('dgnc'),u=gv('dgcu'),d0=u=='bar'?1:0;document.querySelectorAll('.dgcy').forEach((l,i)=>l.hidden=i>=n);const vals=[];for(let i=0;i<n;i++)vals.push(num(gv('dgcy'+i)));const ok=vals.filter(v=>!isNaN(v)&&v>0);let h;
  if(ok.length<2)h=box('','—',['Preencha pelo menos dois cilindros.']);else{const mx=Math.max(...ok),mn=Math.min(...ok),vp=(mx-mn)/mx*100,st=vals.map(v=>isNaN(v)||v<=0?null:v/mx*100<75?'bad':v/mx*100<90?'warn':'ok'),low=st.map((s,i)=>s&&s!='ok'?i:-1).filter(i=>i>=0),col={ok:KG,warn:KA,bad:KR};
   const bars='<div class="dg-cyl">'+vals.map((v,i)=>st[i]?`<div><span>C${i+1}</span><i style="--w:${v/mx*100}%;--c:${col[st[i]]}"></i><span>${fmt(v,d0)}</span></div>`:'').join('')+'</div>';
   const L=[`Variação entre maior e menor: <b>${fmt(vp,1)}%</b> (aceitável até 10%).`];if(low.length){L.push(`Compressão baixa: ${low.map(i=>'C'+(i+1)).join(', ')}.`);if(low.some((v,k)=>k>0&&v-low[k-1]==1))L.push('Dois cilindros vizinhos baixos: suspeite de <b>junta do cabeçote</b> entre eles.');L.push('Faça o teste molhado: se subir bastante, <b>anéis</b>; se não mudar, <b>válvula</b> ou junta.')}
   h=bars+box(low.some(i=>st[i]=='bad')?'bad':(vp>10||low.length)?'warn':'ok',`${fmt(vp,1)}% de variação`,L)}$('#dgcp').innerHTML=h}
 {const soc=v=>{const t=[[11.89,0],[12.06,25],[12.24,50],[12.45,75],[12.65,100]];if(v<=t[0][0])return 0;if(v>=t[4][0])return 100;for(let i=1;i<t.length;i++)if(v<=t[i][0]){const[a,pa]=t[i-1],[b,pb]=t[i];return pa+(v-a)/(b-a)*(pb-pa)}return 100};
  const r=num(gv('dgbr')),p=num(gv('dgbp')),c=num(gv('dgbc'));let h='';
  if(!isNaN(r)){const s=soc(r);h+=box(s>=75?'ok':s>=50?'warn':'bad',`${fmt(s,0)}% de carga`,[`Repouso ${fmt(r,2)} V. ${s>=75?'Carga adequada.':s>=50?'Carga baixa: recarregue antes de testar.':'Descarregada: recarregue e teste sob carga.'}`])}
  if(!isNaN(p))h+=box(p>=9.6?'ok':'bad',`${fmt(p,1)} V na partida`,[p>=9.6?'Bateria e cabos aguentam a partida.':'Abaixo de 9,6 V: bateria fraca, cabo com resistência ou motor de partida consumindo demais.']);
  if(!isNaN(c))h+=box(c<13.2||c>15?'bad':c<13.8||c>14.7?'warn':'ok',`${fmt(c,1)} V com motor ligado`,[c<13.2?'Não está carregando: alternador, correia ou cabos.':c>15?'Sobrecarga: regulador do alternador com defeito.':c<13.8||c>14.7?'Fora da faixa comum. Normal se o alternador for controlado pela ECU.':'Sistema de carga dentro da faixa.']);$('#dgbt').innerHTML=h}
 {const lim=num(gv('dgdc')),v=num(gv('dgdv'));$('#dgdr').innerHTML=isNaN(v)?box('','—',['Informe a queda medida.']):box(v<=lim?'ok':v<=lim*1.5?'warn':'bad',`${fmt(v,2)} V`,[v<=lim?`Dentro do limite de ${fmt(lim,1)} V.`:`Acima do limite de ${fmt(lim,1)} V. Procure terminal oxidado, cabo fino ou conexão frouxa. Meça por trechos.`])}}

/* ================= ESTILO ================= */
const css=`
.dg-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px}
.dg-stp{display:flex;align-items:center;gap:8px;text-align:left;padding:9px 10px;border:1px solid var(--ln);border-top:4px solid var(--ln);border-radius:10px;background:var(--sf);color:var(--mut);margin:0;min-width:0}
.dg-stp b{font:600 15px "Barlow Condensed",sans-serif;flex:none}.dg-stp span{font-size:13px;line-height:1.2}
.dg-stp.ok{border-top-color:#2E8B57;color:var(--ink)}.dg-stp.on{border-top-color:var(--hi);color:var(--ink);background:color-mix(in srgb,var(--hi) 12%,var(--sf))}.dg-stp.on span{font-weight:700}
.dg-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:10px}.dg-h b{font:600 19px "Barlow Condensed",sans-serif}
.dg-row{display:flex;gap:8px;align-items:stretch}.dg-row input{margin:0;flex:1;min-width:0}.dg-row button{margin:0}
.dg-code{font:700 20px ui-monospace,Menlo,monospace!important;letter-spacing:.08em;text-transform:uppercase}
.dg-prev:empty{display:none}
.dg-meu{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--ln)}.dg-meu>div{flex:1;min-width:0}.dg-meu b{display:block}.dg-meu small{display:block;color:var(--mut);font-size:12.5px}.dg-meu button{margin:0;flex:none}
.dg-novo{border-style:dashed!important;border-color:var(--hi)!important}.dg-novo b{color:var(--hi)}.dg-apr{color:var(--hi)!important;font-weight:600}
.dg-sel{margin:8px 0 2px}.dg-all{margin-top:8px;border-top:1px solid var(--ln);padding-top:4px}.dg-all>summary{cursor:pointer;padding:8px 0;font-weight:600;color:var(--mut)}
.dg-more{display:block;width:100%;margin:8px 0 0;border-style:dashed}
.dg-tmais{margin:0;padding:4px 0;border:0;background:none;color:var(--mut);font-size:13px;text-align:left;font-weight:500;text-decoration:underline dotted;min-height:32px}
.dg-tc{gap:5px;padding:10px 12px}.dg-causes li{padding:7px 10px}
.iabar{padding:8px 12px!important}.iabar .iatx b{font-size:14.5px}.iabar .iaic{width:34px;height:34px}.iabar button{padding:6px 12px;min-height:38px}
.pop{padding:0;overflow:hidden;border-left:5px solid var(--hi)}.pop.fim{border-left-color:#2E8B57}
.pop-h{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:11px 14px 8px;border:0;border-radius:0;background:none;color:var(--ink);text-align:left}
.pop-tt{flex:1;min-width:0}.pop-tt small{display:block;font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--mut);font-weight:600}.pop-tt b{display:block;font:700 19px/1.2 "Barlow Condensed","Barlow",sans-serif}
.pop-n{flex:none;font:700 15px/1 "Barlow Condensed",sans-serif;padding:5px 9px;border-radius:99px;background:color-mix(in srgb,var(--hi) 18%,transparent);color:var(--hi)}.pop.fim .pop-n{background:color-mix(in srgb,#2E8B57 22%,transparent);color:#2E8B57}
.pop-h::after{content:'▾';color:var(--mut)}.pop-h[aria-expanded=true]::after{transform:rotate(180deg)}
.pop-bar{display:flex;gap:3px;padding:0 14px}.pop-bar i{flex:1;height:5px;border-radius:3px;background:var(--ln)}.pop-bar i.ok{background:#2E8B57}.pop-bar i.at{background:var(--hi)}
.pop-s{display:block;padding:8px 14px 0;color:var(--mut);font-size:13.5px}
.pop>.pop-b,.pop>.pop-in,.pop>.pop-insp{padding:8px 14px 12px}.pop>.pop-s:last-child{padding-bottom:12px}
.pop-b{margin:0;display:flex;gap:8px;flex-wrap:wrap}.pop-b button{margin:0}
.pop-in{display:grid;gap:8px}.pop-in textarea{margin:0}.pop-in button{justify-self:start;margin:0}
.pop-insp{display:grid;gap:8px}.pop-insp input:not([type=checkbox]){margin:0}
.pop-ir{display:flex;align-items:center;gap:10px}.pop-ir>span:first-child{flex:1;min-width:0}.pop-ir b{display:block;font-size:15px}.pop-ir small{display:block;color:var(--mut);font-size:12px}.pop-ir .dg-seg{flex:none;margin:0}
.pop-ck{display:flex;align-items:center;gap:10px;margin:0;font-weight:500;min-height:36px}.pop-ck input{width:22px;height:22px;margin:0;flex:none}
.pop-l{list-style:none;margin:0;padding:6px 14px 12px;display:grid;gap:2px}
.pop-l li{display:flex;gap:10px;padding:8px 0;border-top:1px solid var(--ln)}.pop-l li:first-child{border-top:0}.pop-l li>div{flex:1;min-width:0}
.pop-l b{display:block;font-size:15px}.pop-l small{display:block;color:var(--mut);font-size:12.5px;overflow-wrap:anywhere}
.pop-c{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:700 13px/1 "Barlow",sans-serif;background:var(--ln);color:var(--mut)}
.pop-l li.ok .pop-c{background:#2E8B57;color:#fff}.pop-l li.at .pop-c{background:var(--hi);color:#1a1a1a}.pop-l li.ok b{color:var(--mut);font-weight:600}
.pop-l .pop-b,.pop-l .pop-in,.pop-l .pop-insp{margin-top:8px}
.pop-ed{margin:2px 0 0;padding:0;border:0;background:none;color:var(--mut);font-size:12.5px;text-decoration:underline dotted;min-height:28px}
.dg-prev{margin:8px 0 10px;padding:8px 11px;border:1px dashed var(--ln);border-radius:8px;font-size:14px}.dg-prev b{font-family:ui-monospace,Menlo,monospace}
.dg-err{color:#B4472E;font-weight:600}
.dg-ro{font:700 15px ui-monospace,Menlo,monospace;padding:5px 9px;border-radius:5px;background:#17181A;color:#F5B700;white-space:nowrap;letter-spacing:.04em}.dg-ro.sm{font-size:12.5px;padding:2px 7px}
.dg-cc{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 10px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);margin-bottom:6px}
.dg-cct b{display:block;line-height:1.25;margin-bottom:3px}.dg-cca{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.dg-cca button{margin:0}
.dg-sugrow{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--mut);margin-bottom:8px}.dg-sugrow button{margin:0}
.dg-sugs{display:grid;gap:6px;margin:6px 0 4px}
.dg-sug{text-align:left;border:1px solid var(--hi);background:color-mix(in srgb,var(--hi) 12%,var(--sf));border-radius:8px;padding:9px 12px;margin:0}.dg-sug small{display:block;color:var(--mut);font-weight:500}
.dg-gl{display:block;margin:12px 0 5px;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;font-weight:600}
.dg-chips{display:flex;gap:6px;flex-wrap:wrap}
.dg-chip{border:1px solid var(--ln);background:var(--sf);border-radius:99px;padding:7px 12px;margin:0;font-weight:500;font-size:14px}
.dg-chip[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}.dg-chip[aria-pressed="true"]::before{content:"✓ "}
.dg-next{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:5;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:var(--sf);border:1px solid var(--ln);border-radius:12px;padding:10px 12px;margin:12px 0 4px;box-shadow:0 6px 22px rgba(0,0,0,.18)}
.dg-next span{flex:1 1 160px;font-size:13px}.dg-next button{margin:0;padding:10px 16px}
.dg-sum{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px}.dg-sum button{margin:0}
.dg-tg{font-size:13px;padding:3px 9px;border-radius:99px;border:1px solid var(--ln);background:var(--sf)}
.dg-fast{border:2px solid var(--hi);background:color-mix(in srgb,var(--hi) 9%,var(--sf))}
/* 2.39.0 */
.dg-mod .dg-h{margin-bottom:6px}.dg-modl{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;margin:0 0 6px;min-height:44px;padding:8px 12px;text-align:left;border-radius:10px}.dg-modl small{color:var(--mut);white-space:nowrap}.dg-modp{display:block;color:var(--mut);font-size:13px;margin-top:4px}
.dg-vm{display:block;font-size:13px;margin:2px 0 4px}.dg-vok{color:#3fb06f;font-weight:700}.dg-vfo{color:#E07A5F;font-weight:700}
.dg-guia{border:2px solid var(--hi)}.dg-guia .dg-h{margin-bottom:8px}.dg-pct{display:grid;gap:7px;margin-bottom:12px}.dg-pct>div{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:14px}.dg-pct b{color:var(--hi)}
.dg-pct i{grid-column:1/-1;height:5px;border-radius:9px;background:var(--ln);position:relative;overflow:hidden}.dg-pct i::after{content:"";position:absolute;inset:0;width:var(--w);background:var(--hi);border-radius:9px}
.dg-gnx{display:block;color:var(--mut);font-size:12.5px;font-weight:700;letter-spacing:.3px;text-transform:uppercase;margin:4px 0 6px}.dg-guia .dg-tc{margin:0}
.dg-feitos{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.dg-fz{margin:0;min-height:34px;padding:4px 10px;font-size:13px;border-radius:99px}.dg-gout{border-style:dashed;color:var(--mut)}.dg-fz.r-ok{color:#3fb06f}.dg-fz.r-falha{color:#E07A5F;border-color:#E07A5F}
.dg-all{margin:0 0 12px}.dg-all>summary{cursor:pointer;color:var(--mut);font-weight:700;padding:10px 2px;list-style:none}.dg-all>summary::-webkit-details-marker{display:none}.dg-all>summary::before{content:'▸ '}.dg-all[open]>summary::before{content:'▾ '}.dg-gbt{margin:0 0 10px}
.dg-seg4{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))}.dg-seg4 button{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dg-txm{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 12px}.dg-txm button{margin:0}.dg-txm .on{border-color:var(--hi);color:var(--hi)}
.dg-cs{border:1px solid var(--ln);border-radius:12px;background:var(--sf);margin:0 0 8px}.dg-cs>summary{display:flex;align-items:center;gap:10px;padding:12px;cursor:pointer;list-style:none;min-height:44px}.dg-cs>summary::-webkit-details-marker{display:none}
.dg-cst{flex:1;min-width:0}.dg-cst b{display:block;font-size:15.5px}.dg-cst small{display:block;color:var(--mut);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dg-ck,.dg-cx{font-style:normal;font-weight:800;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;flex:none;font-size:14px}.dg-ck{color:#3fb06f;background:color-mix(in srgb,#2E8B57 18%,transparent)}.dg-cx{color:#E07A5F;background:color-mix(in srgb,#E07A5F 18%,transparent)}
.dg-csb{padding:0 12px 12px;font-size:14px}.dg-csb p{margin:0 0 6px}.dg-csn{display:block;margin:8px 0;font-size:13px;color:var(--mut)}.dg-csn input{margin:4px 0 0;width:100%}.dg-csb .bar{margin:6px 0 0}
.dg-res{padding:12px}.dg-rs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}.dg-rs b{display:block;font-size:19px}.dg-rs small{color:var(--mut);font-size:11.5px}
.dg-res details{margin-top:8px}.dg-res summary{cursor:pointer;color:var(--hi);font-weight:700;font-size:14px;padding:6px 0}.dg-rh{display:block;margin:10px 0 4px;font-size:13px;color:var(--mut);text-transform:uppercase;letter-spacing:.3px}.dg-rl{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--ln);font-size:14px}
.dg-pz{margin:0 0 10px}.dg-chrow{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none}.dg-chrow::-webkit-scrollbar{display:none}.dg-chrow .dg-chip{flex:none}
.dg-case{display:grid;gap:4px;background:var(--sf);border:1px solid var(--ln);border-radius:8px;padding:10px 12px;margin-top:8px}.dg-case small{color:var(--mut);font-size:13px}.dg-case button{margin:4px 0 0}
.dg-ct{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.dg-ct b{font-size:16px}
.dg-n{font:600 12px Barlow,sans-serif;padding:2px 8px;border-radius:99px;background:var(--ink);color:var(--bg);white-space:nowrap}
.dg-causes{list-style:none;margin:0;padding:0;display:grid;gap:6px;counter-reset:c}
.dg-causes li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 10px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);counter-increment:c}
.dg-causes li::before{content:counter(c);font:600 15px "Barlow Condensed",sans-serif;color:var(--mut);width:1.2em;text-align:right}
.dg-causes li.hist{border-color:var(--hi);background:color-mix(in srgb,var(--hi) 10%,var(--sf))}
.dg-causes small{display:block;color:var(--mut);font-size:12px}.dg-causes i{display:block;height:4px;max-width:200px;border-radius:2px;margin-top:4px;background:linear-gradient(90deg,var(--hi) var(--w),var(--ln) var(--w))}.dg-causes button{margin:0}
.dg-bar{height:6px;border-radius:3px;background:var(--ln);overflow:hidden;margin:0 0 12px}.dg-bar i{display:block;height:100%;background:#2E8B57}
.dg-tc{border:1px solid var(--ln);border-left:5px solid var(--ln);border-radius:10px;padding:11px 12px;margin-bottom:8px;background:var(--bg);display:grid;gap:7px}
.dg-tc.r-ok{border-left-color:#2E8B57}.dg-tc.r-falha{border-left-color:#B4472E;background:color-mix(in srgb,#B4472E 9%,var(--sf))}.dg-tc.r-inc{border-left-color:#C98200}
.dg-tc p{margin:4px 0;font-size:14px}.dg-tc details summary{cursor:pointer;color:var(--ac);font-weight:600;font-size:14px}.dg-tc input{margin:0}.dg-tc>button{justify-self:start;margin:0}
.dg-th{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start}
.dg-eqs{display:flex;gap:4px;flex-wrap:wrap}.dg-eq{font-size:11.5px;font-weight:600;padding:2px 6px;border-radius:4px;border:1px solid var(--ln);background:var(--sf);color:var(--mut);white-space:nowrap}.dg-eq.miss{border-style:dashed;opacity:.7}
.dg-hb{font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:4px;background:var(--hi);color:#17181A;white-space:nowrap}
.dg-seg{display:grid;grid-template-columns:repeat(3,auto);width:fit-content;max-width:100%;border:1px solid var(--ln);border-radius:8px;overflow:hidden}
.dg-seg button{border:0;border-right:1px solid var(--ln);border-radius:0;margin:0;background:var(--sf);padding:8px 14px}.dg-seg button:last-child{border-right:0}
.dg-seg button[aria-pressed="true"][data-r="ok"]{background:#2E8B57;color:#fff}.dg-seg button[aria-pressed="true"][data-r="falha"]{background:#B4472E;color:#fff}.dg-seg button[aria-pressed="true"][data-r="inc"]{background:#C98200;color:#fff}
.dg-tin{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:8px}
.dg-miss summary{cursor:pointer;color:var(--ac);font-weight:600;margin:6px 0 8px}
.dg-ok{border:2px solid #2E8B57;background:color-mix(in srgb,#2E8B57 10%,var(--sf))}
.dg-msg{border-top:6px solid var(--hi)}.dg-msg.warn{border-top-color:#B4472E}.dg-msg ul{margin:0;padding-left:1.2em;display:grid;gap:6px}
.dg-ed{max-width:560px}.dg-pick{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:2px;max-height:240px;overflow:auto;border:1px solid var(--ln);border-radius:8px;padding:4px;background:var(--bg);margin-top:4px}
.dg-pick label{display:flex;gap:8px;align-items:flex-start;margin:0;padding:5px 6px;color:var(--ink);font-size:13.5px}.dg-pick input,.dg-eqlist input{width:auto;margin:2px 0 0;accent-color:#2E8B57}
.dg-eqlist{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px}.dg-eqlist label{display:flex;gap:10px;align-items:center;margin:0;padding:9px 12px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--ink);font-size:14px}
.dg-how ol{margin:6px 0 0;padding-left:1.2em;display:grid;gap:4px}
.dg-v{font-family:ui-monospace,Menlo,monospace;font-size:13px;white-space:nowrap}
.dg-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.dg-tools .card{margin:0}.dg-tools .card>b{display:block;font:600 19px "Barlow Condensed",sans-serif;margin-bottom:8px}
.dg-out{border-radius:8px;padding:10px 12px;margin-top:6px;background:var(--bg);border:1px solid var(--ln)}.dg-out b{font:700 19px ui-monospace,Menlo,monospace}.dg-out p{margin:4px 0 0;font-size:14px}
.dg-out.ok{background:color-mix(in srgb,#2E8B57 12%,var(--sf));border-color:transparent}.dg-out.ok>b{color:#2E8B57}
.dg-out.warn{background:color-mix(in srgb,#C98200 13%,var(--sf));border-color:transparent}.dg-out.warn>b{color:#C98200}
.dg-out.bad{background:color-mix(in srgb,#B4472E 12%,var(--sf));border-color:transparent}.dg-out.bad>b{color:#B4472E}
.dg-cyl{display:grid;gap:5px;margin-top:6px}.dg-cyl div{display:grid;grid-template-columns:30px 1fr 48px;gap:8px;align-items:center;font:500 13px ui-monospace,Menlo,monospace}.dg-cyl i{height:12px;border-radius:2px;background:linear-gradient(90deg,var(--c) var(--w),var(--ln) var(--w))}.dg-cyl span:last-child{text-align:right}
@media (max-width:760px){.dg-stp{flex-direction:column;align-items:flex-start;gap:2px}.dg-stp span{font-size:12px}.dg-tin{grid-template-columns:1fr}.dg-tools{grid-template-columns:1fr}.dg-causes li{grid-template-columns:auto minmax(0,1fr)}.dg-causes li button{grid-column:2;justify-self:start}}

.dg-foto{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 10px}.dg-foto button{display:inline-flex;gap:6px;align-items:center}.dg-foto button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}.dg-foto small{flex-basis:100%}
.dg-ocr{border:1px solid var(--ln);border-radius:10px;padding:10px;margin:8px 0}.dg-ocr.off{opacity:.55}.dg-ocrh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0}.dg-ocrh input[type=checkbox]{width:22px;height:22px}
.dg-ocrh .dg-code.sm{width:96px;font-size:16px;padding:6px 8px;margin:0}.dg-ocrq{margin:8px 0 4px}.dg-vw{font-size:14px;color:var(--mut,#9aa0a6)}.dg-vw b{color:#E74C3C}
.dg-opt{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--ln);border-radius:8px;padding:8px;margin:6px 0;cursor:pointer}.dg-opt.on{border-color:${KB};box-shadow:0 0 0 1px ${KB} inset}
.dg-opt input[type=radio]{margin-top:4px;width:20px;height:20px}.dg-opt span{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}.dg-opt textarea{width:100%;margin:0;min-height:52px}
.dg-ocrp span{display:block;margin-bottom:8px}.dg-ocrp div{height:8px;border-radius:4px;background:var(--ln);overflow:hidden}.dg-ocrp i{display:block;height:100%;width:3%;background:${KB};transition:width .3s}
.dg-ocrm .bar{position:sticky;bottom:-16px;background:inherit;padding:10px 0 4px;margin-bottom:-4px!important;border-top:1px solid var(--ln)}
.dg-ocrt{white-space:pre-wrap;font-size:12px;max-height:180px;overflow:auto;background:var(--bg);padding:8px;border-radius:6px}
.dg-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}.dg-top .sm{min-height:44px}.dg-car{display:flex;justify-content:space-between;gap:10px;align-items:center}
.dg-rec small.muted{display:block;margin:8px 0 4px}.dg-recl{list-style:none;padding:0;margin:0}.dg-recl li{padding:4px 0}.dg-recf{border-top:1px solid var(--ln);margin-top:8px;padding-top:4px}.dg-recf b{display:block;font-size:17px}

.dg-tbr{display:flex;flex-direction:column;gap:6px;margin:6px 0 4px}.dg-tbi{display:block;text-align:left;width:100%;padding:9px 10px}.dg-tbi b{margin-right:6px}.dg-tbi small{display:block;color:var(--mut);font-weight:400;margin-top:2px}
.dg-tcx{margin-top:12px}.dg-lb{display:block;margin-bottom:6px}.dg-tcsel{display:flex;justify-content:space-between;gap:8px;align-items:center;border:1px solid var(--ln);border-radius:8px;padding:8px 10px;margin-bottom:8px}

.dg-ret{border-color:#C98200;border-left:5px solid #C98200}.dg-conf{border-left:5px solid #C98200}
/* 2.42.0: assertividade */
.dg-why{display:block;margin:2px 0 6px;font-size:12.5px;color:var(--hi);font-weight:700}.dg-pnota{display:block;margin-top:4px;font-size:12px;color:var(--mut)}
.dg-va{display:block;margin:6px 0 0;font-size:13px;font-weight:700}.dg-va.va-ok{color:#3fb06f}.dg-va.va-falha{color:#E07A5F}
.dg-sp{font-style:normal;font-size:11px;font-weight:700;color:var(--mut);border:1px solid var(--ln);border-radius:99px;padding:1px 7px;margin-left:6px;white-space:nowrap}
.dg-pos{margin:6px 0 8px;padding-left:20px;font-size:14px}.dg-pos li{margin:2px 0}.dg-dep{display:block;margin:4px 0 0}
/* 2.41.0: tempo dentro do cartão do carro */
.dg-steps{gap:5px;margin-bottom:10px}.dg-steps .dg-stp{flex-direction:row;align-items:center;justify-content:center;gap:6px;padding:6px 8px;min-height:40px;border-top:1px solid var(--ln);border-bottom:3px solid var(--ln);border-radius:9px}
.dg-steps .dg-stp b{font-size:14px}.dg-steps .dg-stp span{font-size:13.5px;white-space:nowrap}.dg-steps .dg-stp.ok{border-bottom-color:#2E8B57;border-top-color:var(--ln)}.dg-steps .dg-stp.on{border-bottom-color:var(--hi);border-top-color:var(--ln)}
.pop-h{padding:9px 14px 7px}.pop-tt b{font-size:17.5px}.pop>.pop-b{padding:8px 14px 12px}
.dg-fsc{display:flex!important;align-items:center;gap:10px!important;width:100%;justify-content:flex-start;text-align:left;padding:10px 12px}.dg-fsc span{display:grid;font-weight:700}.dg-fsc small{font-weight:400;color:var(--mut);font-size:12.5px}
details.dg-how>summary{cursor:pointer;list-style:none}details.dg-how>summary::-webkit-details-marker{display:none}details.dg-how>summary::before{content:'? ';display:inline-grid;place-items:center;width:20px;height:20px;margin-right:6px;border-radius:50%;background:var(--ln);color:var(--ink);font-weight:800;font-size:12px}
.dg-next{margin-right:0}.dg-tin1{grid-template-columns:1fr!important}
/* 2.41.1: a barra do fim não flutua mais: fica no fim da etapa, sem tampar a tela */
.dg-next.dg-next{position:static;box-shadow:none}.dg-fzm{font-weight:700}
.dg-cars{display:grid;justify-items:end;gap:6px;flex:none}.dg-tmr{display:flex;align-items:center;gap:6px;font-size:13.5px;color:var(--mut)}.dg-tmr #dgtm{cursor:pointer;text-decoration:underline dotted;color:var(--ink)}.dg-tmr button{margin:0;min-height:32px;padding:4px 10px}
.dg-hist summary,.dg-ff summary{cursor:pointer;list-style:revert}.dg-hi{display:grid;grid-template-columns:1fr auto;gap:2px 8px;width:100%;text-align:left;margin:8px 0 0;padding:9px 10px}.dg-hi small{grid-column:1/-1;color:var(--mut);font-weight:400}
.dg-ffg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px}.dg-ffg label{margin:0 0 8px}
.dg-tf{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.dg-tf figure{position:relative;margin:0;width:64px;height:64px}.dg-tf img{width:64px;height:64px;object-fit:cover;border-radius:8px;cursor:zoom-in}
.dg-tf figure button{position:absolute;top:-8px;right:-8px;width:26px;height:26px;min-height:0;padding:0;border-radius:50%;line-height:1}
.dg-tfb{display:inline-flex;align-items:center;gap:6px;border:1px dashed var(--ln);border-radius:8px;padding:8px 12px;cursor:pointer;margin:0;font-weight:600}.dg-tfb svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2}.dg-tfbs{display:flex;gap:8px;flex-wrap:wrap}
.dg-prox{display:flex;flex-direction:column;gap:8px;margin-top:8px}.dg-prox button{width:100%}
`;
const st=document.createElement('style');st.id='dg-css';st.textContent=css;document.head.appendChild(st);

/* ================= LIGAÇÃO COM O GESTOR ================= */
/* resumo do caso para a consulta à IA (vai junto em cada pergunta) */
DG.iaCtx=function(o){const d=dgOf(o),v=vh(o.veh)||{},V=vOf(o),L=[],R={ok:'OK',falha:'Falha',inc:'Inconclusivo'};
 L.push('Carro: '+[v.modelo,v.ano,v.motor,v.comb].filter(Boolean).join(' ')+((o.km||v.km)?' · '+(o.km||v.km)+' km':''));
 if(o.problema)L.push('Queixa do cliente: '+o.problema);
 if(d.sin.length)L.push('Sintomas: '+d.sin.map(x=>SYM[x]?SYM[x].t:x).join('; '));
 if(d.cod.length)L.push('Códigos de falha:\n'+d.cod.map(c=>{const r=lookupV(c,V);return'- '+c+(r?' — '+r.t:'')}).join('\n'));
 if(d.ff&&ffTxt(d.ff))L.push('Freeze frame: '+ffTxt(d.ff));
 const T=Object.entries(d.t||{}).filter(([k,x])=>x&&(x.r||x.v||x.o)&&TESTS[k]);
 if(T.length)L.push('Testes já feitos:\n'+T.map(([k,x])=>'- '+TESTS[k].n+': '+(R[x.r]||'sem resultado')+(x.v?' — '+x.v:'')+(x.o?' ('+x.o+')':'')).join('\n'));
 const pend=(d.ext||[]).filter(k=>TESTS[k]&&!(d.t[k]&&d.t[k].r));if(pend.length)L.push('Testes planejados: '+pend.map(k=>TESTS[k].n).join('; '));
 if(d.def&&!d.fim)L.push('Hipótese do mecânico: '+d.def+(d.sis?' (sistema: '+d.sis+')':''));
 if(d.obs)L.push('Observações: '+d.obs);
 L.push('Equipamentos da oficina: '+[...eqSet()].map(k=>EQ[k]).filter(Boolean).join(', '));
 const H=db.orders.filter(x=>x.veh&&x.veh==o.veh&&x.id!=o.id).sort((a,b)=>(b.aberta||'').localeCompare(a.aberta||'')).slice(0,3);
 if(H.length)L.push('Serviços anteriores neste carro:\n'+H.map(x=>'- '+D(x.aberta)+(x.km?' · '+x.km+' km':'')+': '+((x.items||[]).slice(0,4).map(i=>i.d).join(', ')||'sem itens')+(x.dg&&x.dg.def?' · defeito: '+x.dg.def:'')).join('\n'));
 return L.join('\n')};
/* PDF do diagnóstico (quando o defeito ainda não foi achado): carro, códigos, sintomas, freeze frame, testes com fotos */
async function genDgPDF(o){if(await noLib())return;await fpre(o);const d=dgOf(o),v=vh(o.veh)||{},V=vOf(o),R={ok:['OK',[46,139,87]],falha:['FALHA',[194,65,42]],inc:['INCONCLUSIVO',[201,130,0]]};
 const Z=mkDoc('DIAGNÓSTICO','O.S. '+o.num,['Data: '+D(today()),d.fim?'Defeito: '+(d.def||'—'):'Defeito ainda não encontrado',d.tm?'Tempo: '+tmTxt(tmMs(d)):'']),M=Z.M,CW=Z.CW,doc=Z.d,tx=Z.tx;
 Z.cards({t:'VEÍCULO',rows:[['Modelo',v.modelo,1],['Placa',v.placa,1],['Ano',v.ano],['Motor',v.motor],['Combustível',v.comb||o.combTipo],['Km',(o.km||v.km)&&(o.km||v.km)+' km']]},
  {t:'CASO',rows:[['Queixa',o.problema||'—',1],['Entrada',D(o.aberta)],['Mecânico',o.mec],['Hipótese',!d.fim&&d.def?d.def+(d.sis?' ('+d.sis+')':''):'']]});
 if(d.cod.length){Z.sec('Códigos de falha');Z.table([{h:'Código',w:.16},{h:'Descrição',w:.6},{h:'Tipo',w:.24}],d.cod.map(c=>{const r=lookupV(c,V);return[c,r?r.t:'Sem descrição',ctype(c)]}))}
 if(d.sin.length)Z.note('Sintomas',d.sin.map(x=>SYM[x]?SYM[x].t:x).join(' · '));
 if(d.ff&&ffTxt(d.ff))Z.note('Freeze frame (momento da falha)',ffTxt(d.ff));
 if(inspTxt(o))Z.note('Inspeção inicial',inspTxt(o,' · '));
 const T=Object.entries(d.t||{}).filter(([k,x])=>x&&(x.r||x.v||x.o)&&TESTS[k]).sort((a,b)=>(a[1].at||0)-(b[1].at||0));
 Z.sec('Testes realizados ('+T.length+')');
 if(!T.length)Z.note('Testes','Nenhum teste registrado ainda.');
 T.forEach(([k,x],n)=>{const t=TESTS[k],F=(o.fotos||[]).filter(f=>f.tid==k&&fdata(f.src)),rr=R[x.r],tw=CW-10,
   L=[[`${n+1}. ${t.n}`,11,1],x.v&&['Valor medido: '+x.v,10,1],x.o&&['Observação: '+x.o,9.5],t.esp&&['Esperado: '+t.esp,9],t.como&&['Como foi feito: '+t.como,8.5]].filter(Boolean).map(([s,z,b])=>[Z.lines(s,tw-(rr?34:0),z,b),z,b]),
   th=L.reduce((a,[l,z])=>a+l.length*z*.42+1.4,0),rows=Math.ceil(F.length/3),fh=F.length?rows*44+2:0,h=th+fh+8;
  Z.need(Math.min(h,200)+4);const y0=Z.y;doc.setDrawColor(...PC.ln);doc.setFillColor(255,255,255);doc.rect(M,y0,CW,h,'FD');doc.setFillColor(...(rr?rr[1]:PC.ln));doc.rect(M,y0,1.6,h,'F');
  if(rr){doc.setFillColor(...rr[1]);doc.roundedRect(M+CW-33,y0+3,30,6,1.5,1.5,'F');tx(rr[0],M+CW-18,y0+7.2,{b:1,s:8,c:PC.wh,a:'center'})}
  let y=y0+6.5;L.forEach(([l,z,b])=>{l.forEach(s=>{tx(s,M+5,y,{s:z,b,g:z<9.6&&!b});y+=z*.42});y+=1.4});
  if(F.length){let i=0;for(const f of F){const cx=M+5+(i%3)*((CW-10)/3),cy=y+Math.floor(i/3)*44;doc.setFillColor(...PC.bg);doc.rect(cx,cy,(CW-10)/3-3,41,'F');Z.img(f.src,cx+1,cy+1,(CW-10)/3-5,39);i++}}
  Z.y=y0+h+4});
 const pend=(d.ext||[]).filter(k=>TESTS[k]&&!(d.t[k]&&d.t[k].r));if(pend.length)Z.note('Testes planejados e ainda não feitos',pend.map(k=>TESTS[k].n).join(' · '));
 const outras=(o.fotos||[]).filter(f=>!f.tid&&/diag|scanner/i.test(f.t||'')&&fdata(f.src));
 if(outras.length){Z.sec('Outras fotos do diagnóstico');let i=0;for(const f of outras){if(i%3==0){Z.need(46)}const cx=M+(i%3)*(CW/3),cy=Z.y;doc.setFillColor(...PC.bg);doc.rect(cx,cy,CW/3-3,41,'F');Z.img(f.src,cx+1,cy+1,CW/3-5,39);i++;if(i%3==0)Z.y+=45}if(i%3)Z.y+=45}
 if(d.obs)Z.note('Observações',d.obs);
 const H=db.orders.filter(x=>x.veh&&x.veh==o.veh&&x.id!=o.id).sort((a,b)=>(b.aberta||'').localeCompare(a.aberta||'')).slice(0,5);
 if(H.length){Z.sec('Serviços anteriores neste carro');Z.table([{h:'Data',w:.16},{h:'Km',w:.14},{h:'Serviços',w:.7}],H.map(x=>[D(x.aberta),x.km?x.km+' km':'—',[((x.items||[]).slice(0,5).map(i=>i.d).join(', ')||'Sem itens'),x.dg&&x.dg.def?'Defeito: '+x.dg.def:'']]))}
 Z.note('Equipamentos disponíveis',[...eqSet()].map(k=>EQ[k]).filter(Boolean).join(' · '));
 if(!d.fim)Z.note('Situação','Defeito ainda não encontrado. Relatório para análise e apoio técnico.');
 await Z.end(`Diagnostico-OS-${o.num}${v.modelo?'-'+v.modelo.replace(/[^\wÀ-ú]+/g,'_'):''}`)}
/* 2.63.2: perguntar ao Claude. Monta o caso em texto (carro, relato, códigos, sintomas, testes com valores, medidas do esquema e causas que o app considera) e manda pelo compartilhar do celular */
function claudeTxt(o){const d=dgOf(o),v=vh(o.veh)||{},V=vOf(o),L=[],cb=d.comb||{},vv=d.vivo||{};
 L.push('Sou mecânico e ainda não encontrei o defeito deste carro. Analise os dados abaixo e me diga as causas mais prováveis, em ordem, e os próximos testes: como fazer, onde medir e o valor esperado. Considere o que já foi testado e deu OK. Responda em português do Brasil, direto ao ponto.');
 L.push('','VEÍCULO');[['Modelo',v.modelo],['Ano',v.ano],['Motor',v.motor],['Combustível',v.comb||o.combTipo],['Km',(o.km||v.km)&&(o.km||v.km)+' km']].forEach(([k,x])=>{if(x)L.push(`- ${k}: ${x}`)});
 if(o.problema)L.push('','RELATO DO CLIENTE',o.problema);
 if(d.cod.length){L.push('','CÓDIGOS DE FALHA');d.cod.forEach(c=>{const r=lookupV(c,V);L.push(`- ${c}: ${r&&r.t?r.t:'sem descrição'}`)})}
 if(d.ff&&ffTxt(d.ff))L.push('','MOMENTO DA FALHA (freeze frame)',ffTxt(d.ff));
 if(d.sin.length)L.push('','SINTOMAS',...d.sin.map(x=>'- '+(SYM[x]?SYM[x].t:x)));
 if((d.cond||[]).length)L.push('','QUANDO ACONTECE',(d.cond||[]).map(c=>(CONDS.find(x=>x[0]==c)||[])[1]||c).join(' · '));
 const cbt=[cb.tq&&{gas:'Gasolina',eta:'Etanol',mist:'Mistura'}[cb.tq],cb.ab&&'abasteceu: '+cb.ab,cb.pct!=null&&cb.pct!==''&&'álcool no tanque: '+cb.pct+'%'].filter(Boolean);if(cbt.length)L.push('','COMBUSTÍVEL',cbt.join(' · '));
 const vt=VIVO.filter(([k])=>vv[k]!=null&&String(vv[k]).trim()!=='').map(([k,l])=>`${l}: ${vv[k]}`);if(vt.length)L.push('','DADOS AO VIVO (scanner)',vt.join(' · '));
 if(inspTxt(o))L.push('','INSPEÇÃO INICIAL',inspTxt(o,' · '));
 const T=Object.entries(d.t||{}).filter(([k,x])=>x&&(x.r||x.v||x.o)&&TESTS[k]).sort((a,b)=>(a[1].at||0)-(b[1].at||0));
 L.push('','TESTES FEITOS ('+T.length+')');if(!T.length)L.push('Nenhum teste registrado ainda.');
 T.forEach(([k,x],n)=>{const tt=TESTS[k];L.push(`${n+1}. ${tt.n}: ${x.r?{ok:'OK (dentro do esperado)',falha:'FORA do esperado',inc:'inconclusivo'}[x.r]:'sem resultado'}`);if(x.v)L.push('   Medido: '+x.v);if(x.o)L.push('   Obs.: '+x.o);if(tt.esp)L.push('   Esperado: '+tt.esp);
  (Array.isArray(x.med)?x.med:[]).forEach(m=>L.push(`   No esquema: ${m.i}${m.fio?' (fio '+m.fio+')':''}: ${m.v}, esperado ${m.ref}${m.scan!=null?' · scanner '+String(m.scan).replace('.',',')+' V':''}`));
  const c=window.ESQ&&ESQ.dgConcl&&ESQ.dgConcl(o,k);if(c)L.push('   Conclusão do circuito: '+c)});
 const fus=window.ESQ&&ESQ.dgFusTxt?ESQ.dgFusTxt(o):[];if(fus.length)L.push('','FUSÍVEIS E RELÉS CONFERIDOS',...fus.map(f=>'- '+f));
 const pend=(d.ext||[]).filter(k=>TESTS[k]&&!(d.t[k]&&d.t[k].r));if(pend.length)L.push('','TESTES PLANEJADOS E AINDA NÃO FEITOS',pend.map(k=>TESTS[k].n).join(' · '));
 try{const C=pctCausas(causesFor(o,matchCases(o)));if(C.length)L.push('','CAUSAS QUE O APP CONSIDERA AGORA',...C.map(c=>`- ${c.t} (${c.p}%)`))}catch(x){}
 if(d.def)L.push('','HIPÓTESE DO MECÂNICO',d.def+(d.sis?' ('+d.sis+')':''));
 if(d.obs)L.push('','OBSERVAÇÕES',d.obs);
 const H=db.orders.filter(x=>x.veh&&x.veh==o.veh&&x.id!=o.id).sort((a,b)=>(b.aberta||'').localeCompare(a.aberta||'')).slice(0,5);
 if(H.length)L.push('','SERVIÇOS ANTERIORES NESTE CARRO',...H.map(x=>`- ${D(x.aberta)}: ${(x.items||[]).slice(0,5).map(i=>i.d).join(', ')||'sem itens'}${x.dg&&x.dg.def?' · defeito: '+x.dg.def:''}`));
 L.push('','EQUIPAMENTOS QUE TENHO',[...eqSet()].map(k=>EQ[k]).filter(Boolean).join(' · '));
 return L.join('\n')}
DG.claudeTxt=claudeTxt;
/* Fima (2.68.0): caso resolvido no formato do pacote do Fima. Sem nome, telefone nem placa do cliente. */
DG.fimaCasos=()=>casos().filter(c=>c&&c.id&&(String(c.def||'').trim()||String(c.sol||'').trim()));
DG.fimaCaso=function(c){const ve=c.veh||{},V={modelo:ve.modelo||'',motor:ve.motor||'',ano:ve.ano||''},v=vh(c.vid)||{},o=c.os?od(c.os):null,dt=o&&o.dg&&o.dg.t||{},R={ok:'ok',falha:'falha',inc:'inconclusivo'};
 const obs=[c.conf=='falhou'?'Atenção: o carro voltou e este reparo NÃO resolveu.':'',c.tc&&TESTS[c.tc]?'Defeito confirmado pelo teste: '+TESTS[c.tc].n+(c.tcd?' ('+c.tcd+')':''):(c.tcd?'Como foi confirmado: '+c.tcd:''),c.depois?'Depois do reparo: '+c.depois:'',c.obs||''].filter(Boolean).join('\n');
 const km=parseInt(String(c.km||'').replace(/\D/g,''),10);
 return{id:'gestor-caso-'+c.id,os:String(c.num||(o&&o.num)||''),data:c.data||'',
  veiculo:{modelo:V.modelo,ano:String(V.ano||''),motor:V.motor,combustivel:v.comb||'',...(km>0?{km}:{})},
  queixa:o&&o.problema||'',sintomas:(c.sin||[]).map(x=>SYM[x]?SYM[x].t:String(x)),
  codigos:(c.cod||[]).map(k=>{let r=null;try{r=lookupV(k,V)}catch(x){}return{codigo:k,descricao:r&&r.t||''}}),
  freeze_frame:c.ff?ffTxt(c.ff):'',
  testes:Object.entries(c.vals||{}).filter(([k,x])=>x&&TESTS[k]).map(([k,x])=>({nome:TESTS[k].n,resultado:R[x.r]||'',valor:String(x.v||''),obs:String(dt[k]&&dt[k].o||'')})),
  sistema:c.sis||'',defeito:String(c.def||''),solucao:String(c.sol||''),pecas:(c.pecas||[]).slice(),confirmado:c.conf=='ok',tempo_min:c.min||0,observacoes:obs}};
DG.claude=async function(oid){const o=od(oid)||cur();if(!o)return;const t=claudeTxt(o);
 if(navigator.share){try{await navigator.share({title:'Diagnóstico · O.S. '+o.num,text:t});return}catch(x){if(x&&x.name=='AbortError')return}}
 DG.claudeCopia(o.id,1)};
DG.claudeCopia=async function(oid,abre){const o=od(oid)||cur();if(!o)return;const t=claudeTxt(o);let ok=0;try{await navigator.clipboard.writeText(t);ok=1}catch(x){}
 if(ok){toast(abre?'Texto copiado. Cole no chat do Claude':'Texto do diagnóstico copiado');if(abre)window.open('https://claude.ai/new','_blank','noopener');return}
 $('#modal').innerHTML=`<div class="ov"><div class="md dg-msg" role="dialog" aria-modal="true" aria-label="Texto para o Claude"><h2 style="margin-top:0">Texto para o Claude</h2><p class="muted" style="margin:-4px 0 8px">Toque em Copiar e cole no chat do Claude.</p><textarea id="dgclt" readonly rows="12" style="width:100%;font-size:14px">${esc(t)}</textarea><div class="bar" style="margin:10px 0 0"><button type="button" onclick="$('#modal').innerHTML=''">Fechar</button><span class="sp"></span><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Abrir o Claude</a><button type="button" class="pr" onclick="const x=document.getElementById('dgclt');x.select();document.execCommand('copy');toast('Copiado')">Copiar</button></div></div></div>`};
DG.pdf=async function(oid){const o=od(oid)||cur();if(!o)return;toast('Gerando o PDF do diagnóstico...');try{await genDgPDF(o)}catch(x){toast('Não consegui gerar o PDF')}};
DG.pdfEnvia=async function(oid){const o=od(oid)||cur();if(!o)return;toast('Gerando o PDF do diagnóstico...');CAP={};try{await genDgPDF(o)}catch(x){CAP=null;return toast('Não consegui gerar o PDF')}
 const r=CAP;CAP=null;if(!r||!r.blob)return;const f=new File([r.blob],r.name,{type:'application/pdf'});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:r.name,text:'Diagnóstico da O.S. '+o.num})}catch(x){}}else{dlBlob(r.blob,r.name);toast('PDF salvo. Anexe no WhatsApp para enviar.')}};
DG.TESTS=TESTS;DG.SIS=SISTEMAS;DG.ui=UI;Object.assign(DG,{
 verCasos(mt){UI.casoQ=mt;UI.tx=0;go('diag',0,0,{dt:'casos'})},
 renCaso(id,v){const c=casos().find(x=>x.id==id),n=String(v||'').trim();if(!c||!n)return;const o=c.os&&od(c.os);c.def=n;if(o&&o.dg&&o.dg.caso==id)o.dg.def=n;save();toast('Nome do defeito atualizado')},
 juntar(L){if(!Array.isArray(L)||L.length<2)return;const alvo=L[0];let n=0;casos().forEach(c=>{if(L.includes(String(c.def).trim())&&c.def!==alvo){c.def=alvo;n++;const o=c.os&&od(c.os);if(o&&o.dg&&o.dg.caso==c.id)o.dg.def=alvo}});save();render();toast(plural(n,'caso renomeado','casos renomeados')+' para “'+alvo+'”')}
});
{const st2=document.createElement('style');st2.textContent=`
.dg-ctx{padding:12px 14px}.dg-ctx>summary{cursor:pointer;list-style:none}.dg-ctx>summary::-webkit-details-marker{display:none}.dg-ctx>summary b{display:block}.dg-ctx>summary small{display:block;color:var(--mut);font-size:13px;margin-top:2px}.dg-ctx[open]>summary{margin-bottom:10px}
.dq-chs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.dq-ch{margin:0;padding:6px 11px;min-height:34px;border-radius:99px;font-size:14px;font-weight:600;border:1px solid var(--ln);background:transparent;color:var(--mut);display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.dq-ch.on,.dq-ch:has(input:checked){background:color-mix(in srgb,var(--hi) 22%,transparent);border-color:var(--hi);color:var(--ink)}.dq-ch input{margin:0;width:auto;min-height:0}
.dq-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 0 8px}.dq-row>span{flex:0 0 100%;font-size:13px;color:var(--mut);font-weight:600}
.dq-ent{display:block;font-size:13px;color:var(--mut);margin:4px 0 10px}.dq-ent input{display:block;width:120px;margin-top:4px}
.dq-vivo small{display:block;color:#D0553A;font-size:13px;margin-top:6px}.dq-vivo button{margin:0}
.dg-pat{margin:8px 0 4px}.dg-pat>small{display:block;color:var(--mut);font-size:13px;margin-bottom:6px}.dg-pat2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dg-pat2 label{font-size:13px;color:var(--mut);margin:0}.dg-pat2 input{margin-top:4px}
.dg-pres{display:block;font-size:13px;margin:6px 0 0;font-weight:600}.dg-pres.falha{color:#D0553A}.dg-pres.ok{color:#3FA56C}.dg-pres.inc{color:#D9A21B}
.dg-cp{margin:8px 0;padding:9px 11px;border-radius:10px;font-size:14px;line-height:1.35}.dg-cp.ok{background:color-mix(in srgb,#2E8B57 16%,transparent);color:var(--ink)}.dg-cp.pend{background:color-mix(in srgb,var(--hi) 16%,transparent)}.dg-cp.av{background:color-mix(in srgb,#B4472E 16%,transparent)}
.dg-seg3 button{font-size:13.5px;padding-left:6px;padding-right:6px}
.dg-acc{border-top:1px solid var(--ln);margin-top:10px;padding-top:10px}.dg-acc>b{display:block;font-size:14px;margin-bottom:6px}.dg-acc>div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.dg-acc span{font-size:12.5px;color:var(--mut)}.dg-acc span b{display:block;font-size:20px;color:var(--ink)}.dg-acc>small{display:block;margin-top:6px;font-size:12px}
`;document.head.appendChild(st2)}
/* 2.65.0: tela mais limpa (caminho rápido e "neste modelo" recolhem), histórico com a última O.S., mais usados, foto dos dados ao vivo, próximo teste na lista */
{const st3=document.createElement('style');st3.id='dg-css-265';st3.textContent=`
.dg-fast>summary,.dg-mod>summary{cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;margin:0}
.dg-fast>summary::-webkit-details-marker,.dg-mod>summary::-webkit-details-marker{display:none}
.dg-fast>summary::after,.dg-mod>summary::after{content:'▾';color:var(--mut);margin-left:auto;order:2}
.dg-fast[open]>summary::after,.dg-mod[open]>summary::after{content:'▴'}
.dg-fast>summary small,.dg-mod>summary small{order:3;flex-basis:100%;font-size:15px}
.dg-fast[open]>summary,.dg-mod[open]>summary{margin-bottom:8px}
.dg-hist summary .dg-hult{display:block;font-size:15px;color:var(--mut);margin:2px 0 0 18px}.dg-hmc{color:#C2412A}
.dg-mu{margin-top:8px}.dg-mus{margin:4px 0 10px}
.dg-vfoto,.dg-ffoto{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:0 0 12px}.dg-vfoto .btn,.dg-ffoto .btn{display:inline-flex;align-items:center;gap:6px;margin:0;min-height:48px}.dg-vfoto svg,.dg-ffoto svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.dg-vfoto small,.dg-ffoto small{flex:1 1 180px;font-size:15px}
.dg-vivo input.dg-lido{outline:2px solid var(--hi);background:color-mix(in srgb,var(--hi) 14%,var(--sf))}
.dg-cnx{display:block;flex-basis:100%;font-size:15px;color:var(--mut);margin-top:4px;line-height:1.35}.dg-cnx b{color:var(--ink,inherit)}
`;document.head.appendChild(st3)}
G.DG=DG;G.DGtab=DGtab;G.DGrec=DGrec;G.dgInfo=dgInfo;G.Vdiag=Vdiag;
/* "+ Diagnosticar": depois de criar a O.S., abre direto na aba Diagnóstico */
if(typeof go=='function'){const _go=go;go=function(v,id,tab,f){if(v=='order'&&DG.next){DG.next=null;return _go('diag',id)}return _go(v,id,tab,f)}}
/* ao trocar de O.S., limpa o que estava digitado */
let _last=null;const _rs=setInterval(()=>{if(S&&(S.v=='order'||S.v=='diag')&&S.id&&S.id!==_last){_last=S.id;UI.code='';UI.sym='';UI.tf='todos'}},400);
})(window);
