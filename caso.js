/* Fio-Mar Gestor — página do mecânico (2.77.0; sem número obrigatório na 2.79.1): envia um caso a distância e acompanha pelo link secreto (#codigo).
   Não usa login e não vê nada do Gestor: só chama as funções públicas casos_* do banco.
   Tudo que vem do banco passa por esc() antes de ir para a tela. */
(function (G) {
'use strict';
const URL_SB = 'https://jnlzgximqqeknrzsqxcz.supabase.co', CHAVE = 'sb_publishable_jjlMojbaAok74-O4j3JkZg_At3523HK', OFICINA = 'fio-mar';
const RAIZ = G.CASO_RAIZ || document, $ = (s) => RAIZ.querySelector(s), $$ = (s) => [...RAIZ.querySelectorAll(s)], el = (id) => $('#' + id);
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R$ = (n) => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mb = (n) => (n / 1048576).toFixed(n < 1048576 ? 1 : 0).replace('.', ',') + ' MB';
const dia = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR') };
const hh = (t) => t.replace(/^0/, '').replace(':00', 'h').replace(':', 'h'), DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/* [null, ['08:00','18:00'], …] vira "Segunda a sexta, das 8h às 18h. Sábado, das 8h às 12h." */
function atende(H) {
  const G0 = []; [1, 2, 3, 4, 5, 6, 0].forEach((d) => { const h = (H || [])[d], u = G0[G0.length - 1]; if (!h) return G0.push(null); const k = h.join(); u && u.k == k ? u.b = d : G0.push({ k, a: d, b: d, h }) });
  return G0.filter(Boolean).map((g) => { const t = (g.a == g.b ? DS[g.a] : `${DS[g.a]} ${(g.a + 1) % 7 == g.b ? 'e' : 'a'} ${DS[g.b]}`) + `, das ${hh(g.h[0])} às ${hh(g.h[1])}.`; return t[0].toUpperCase() + t.slice(1) }).join(' ');
}
const TZ = 'America/Sao_Paulo', dSP = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ });
/* "hoje às 16h30", "segunda (28/12) às 10h", no horário de Brasília */
function quando(s) {
  const d = new Date(s); if (!s || isNaN(d)) return ''; const h = hh(d.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })), a = dSP(d), b = new Date();
  return (a == dSP(b) ? 'hoje' : a == dSP(new Date(+b + 864e5)) ? 'amanhã' : `${d.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long' }).replace('-feira', '')} (${a.slice(8)}/${a.slice(5, 7)})`) + ' às ' + h;
}
const FMAX = 8, VMAX = 2, VBYTES = 45 * 1048576, VSEG = 60;

/* na versão de teste, CASO_API troca o banco por dados inventados */
const API = G.CASO_API || {
  async rpc(fn, args) {
    const r = await fetch(URL_SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: CHAVE, Authorization: 'Bearer ' + CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error('Não consegui falar com a oficina. Tente de novo.');
    return r.status == 204 ? null : r.json();
  },
  sobe(a, blob, prog) {
    return new Promise((ok, er) => {
      const x = new XMLHttpRequest(); x.open('POST', `${URL_SB}/storage/v1/object/${a.bucket}/${a.path}`);
      x.setRequestHeader('apikey', CHAVE); x.setRequestHeader('Authorization', 'Bearer ' + CHAVE); x.setRequestHeader('Content-Type', blob.type.split(';')[0]);
      x.upload.onprogress = (e) => e.lengthComputable && prog(e.loaded / e.total);
      x.onload = () => (x.status < 300 ? ok() : er(new Error('envio'))); x.onerror = () => er(new Error('envio')); x.send(blob);
    });
  }
};

const RISCOS = [['freio', 'Freio, direção, suspensão, pneu ou roda'], ['airbag', 'Airbag ou cinto de segurança'], ['fogo', 'Vazamento ou cheiro de combustível, fumaça ou fogo'], ['motor', 'Motor superaquecendo ou sem pressão de óleo'], ['alta', 'Alta tensão de híbrido ou elétrico']];
const LIMITE = 'Este relatório foi feito a distância, com as informações e medidas enviadas pelo mecânico responsável. Ele orienta os testes e não substitui o exame do carro. Confirme cada teste antes de trocar peças. Ele não libera o veículo para rodar e não avalia itens de segurança.';
let CFG = null, CASO = null, ARQ = [], TOKEN = '', OCUPADO = false;
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch (x) { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (x) {} } };

/* ---------- começo ---------- */
async function abre() {
  const h = API.link ? G.CASO_TOKEN || '' : String(location.hash || '').slice(1); TOKEN = /^[0-9a-f]{64}$/.test(h) ? h : ''; if (h && !TOKEN) return aviso('Este link não está inteiro', 'Copie o link todo e abra de novo.');
  ARQ.forEach((a) => a.url && URL.revokeObjectURL(a.url)); ARQ = [];
  try {
    if (TOKEN) { CASO = await API.rpc('casos_ve', { p_token: TOKEN }); if (!CASO) return aviso('Este link não vale mais', 'Confira se copiou o link inteiro.'); rodape(CASO.publico, CASO.termos); return telaCaso() }
    CFG = await API.rpc('casos_pagina', { p_cod: OFICINA }); if (!CFG) return aviso('Página fechada no momento', 'Não estou recebendo casos novos agora. Tente outro dia.');
    rodape(CFG.publico, CFG); telaForm();
  } catch (x) { $('#app').innerHTML = `<section class="av"><h2>Não abriu</h2><p>Confira a internet e tente de novo.</p><button type="button" class="w" data-a="abre">Tentar de novo</button></section>` }
}
const aviso = (t, p) => { $('#app').innerHTML = `<section class="av"><h2>${esc(t)}</h2><p>${esc(p)}</p></section>` };
/* o que a lei pede numa oferta a distância: quem vende, documento, endereço, contato, preço e como desistir */
function rodape(p, t) {
  p = p || {}; $('#de').textContent = p.nome || '';
  $('#pe').innerHTML = `<p><b>${esc(p.nome)}</b>${p.doc ? ' · ' + esc(p.doc) : ''}<br>${esc(p.end)}<br>${[p.whats && 'WhatsApp ' + esc(fone(p.whats)), esc(p.email)].filter(Boolean).join(' · ')}</p>
  <p><b>Seus dados:</b> uso só para atender este caso. Fotos e vídeos são apagados ${esc(t && t.dias_midia || 30)} dias depois que o caso fecha. O texto fica também na minha cópia de segurança, que some 30 dias depois de apagado. Posso usar inteligência artificial para ajudar a montar os testes, sem o seu nome e telefone, e confiro tudo antes de mandar. Para apagar antes, é só pedir ${p.whats ? 'no WhatsApp' : p.email ? 'por e-mail' : 'aqui'}.</p>`;
}
const fone = (t) => { t = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return t.length < 10 ? t : `(${t.slice(0, 2)}) ${t.slice(2, -4)}-${t.slice(-4)}` };
const waUrl = (t, m) => { t = String(t || '').replace(/\D/g, ''); if (t.length <= 11) t = '55' + t; return `https://wa.me/${t}?text=${encodeURIComponent(m)}` };
/* o dono pode deixar o número fora da página (publico.whats vazio): aí tudo se resolve por aqui ou por e-mail */
const pub = () => (CASO || CFG || {}).publico || {}, chame = () => pub().whats ? 'me chame no WhatsApp' : pub().email ? 'escreva para ' + pub().email : 'volte a esta página';
const link = () => API.link ? API.link(TOKEN) : location.href.split('#')[0] + '#' + TOKEN;

/* ---------- formulário ---------- */
const campo = (id, l, o = {}) => `<label for="${id}">${l}${o.d ? `<small>${o.d}</small>` : ''}${o.t ? `<textarea id="${id}" name="${id}" maxlength="${o.x || 1500}" placeholder="${esc(o.p || '')}"></textarea>` : `<input id="${id}" name="${id}" maxlength="${o.x || 60}" placeholder="${esc(o.p || '')}" ${o.i ? `inputmode="${o.i}"` : ''} ${o.a ? `autocomplete="${o.a}"` : ''}>`}</label>`;
const caixaArq = () => `<div id="arqs"></div><input type="file" id="fft" accept="image/*" multiple hidden><input type="file" id="fvd" accept="video/*" hidden>
  <div class="g"><button type="button" data-a="foto">+ Fotos</button><button type="button" data-a="video">+ Vídeo</button></div>`;
const meus = () => { const L = (LS.get('caso_meus') || []).filter((x) => /^[0-9a-f]{64}$/.test(x.t)); return L.length ? `<section><h2>Seus casos</h2>${L.slice(0, 5).map((x) => `<button type="button" class="w" data-a="vai" data-t="${x.t}">Caso ${esc(x.n)}: ${esc(x.c)}</button>`).join('')}</section>` : '' };
function telaForm() {
  $('#tit').textContent = 'Carro difícil? Mande o caso.';
  const c = CFG;
  $('#app').innerHTML = `<section class="at"><h2>Contar o caso é grátis</h2>
   <p>Ajudo outros mecânicos em defeito difícil de injeção e elétrica. Leio o caso e digo se dá para ajudar de longe.</p>
   <p>Se der, são <b>${esc(R$(c.preco))} por carro</b>, no Pix, antes de começar. Os testes chegam <b>${esc(c.prazo)}</b>.</p>
   <p class="m">Atendimento: ${esc(atende(c.horario))}${c.aberto ? '' : ' <b>Agora estou fora do horário.</b> Pode mandar o caso, eu leio quando abrir.'}</p></section>
  ${meus()}
  <form id="f" novalidate>
  <section><h2>É algum destes defeitos?</h2>${RISCOS.map(([k, t]) => `<label class="c"><input type="checkbox" name="risco" value="${k}" id="r_${k}"><span>${t}</span></label>`).join('')}
   <label class="c"><input type="checkbox" id="sem_risco"><span><b>Nenhum destes</b></span></label></section>
  <section class="av" id="para" hidden><h2>Pare o carro e examine no local</h2><p>Este tipo de defeito não dá para atender de longe com segurança. Não rode com o carro. Não cobro nada por isso.</p></section>
  <div id="resto" hidden>
  <section><h2>O carro</h2><div class="g">${campo('marca', 'Marca', { p: 'Fiat' })}${campo('modelo', 'Modelo', { p: 'Palio Weekend' })}${campo('ano', 'Ano', { p: '2012', i: 'numeric', x: 9 })}${campo('km', 'Km', { i: 'numeric', x: 12 })}</div>
   ${campo('motor', 'Motor', { p: '1.4 Fire Flex' })}
   <label for="comb">Combustível no tanque<select id="comb"><option value="">Não sei</option><option>Gasolina</option><option>Etanol</option><option>Misturado</option><option>GNV</option><option>Diesel</option></select></label></section>
  <section><h2>O defeito</h2>${campo('faz', 'O que o carro faz?', { t: 1, x: 2000 })}${campo('quando', 'Quando acontece?', { t: 1, x: 800, p: 'Frio, quente, marcha lenta, acelerando…' })}${campo('desde', 'Desde quando?', { x: 200, p: 'Depois de trocar a correia, há 2 semanas…' })}
   ${campo('codigos', 'Códigos do scanner', { t: 1, x: 800, d: 'Todos, antes de apagar. Se não tiver scanner, escreva isso.', p: 'P0101, P0171' })}</section>
  <section><h2>O que já foi feito</h2>${campo('trocas', 'Peças já trocadas', { t: 1 })}${campo('testes', 'Testes já feitos e o resultado', { t: 1, x: 2000 })}${campo('medidas', 'Medidas de multímetro ou osciloscópio', { t: 1 })}${campo('equip', 'Que aparelhos você tem?', { x: 300, p: 'Scanner, multímetro, manômetro…' })}</section>
  <section><h2>Fotos e vídeo</h2><p class="m">Foto da tela do scanner e um vídeo curto do defeito, com som, ajudam muito. Até ${FMAX} fotos e ${VMAX} vídeos de 1 minuto.</p><p class="m"><b>Cubra placa, documento e rosto.</b> Em cada foto tem um botão para isso.</p>${caixaArq()}</section>
  <section><h2>Seus dados</h2>${campo('nome', 'Seu nome', { a: 'name', x: 80 })}${campo('tel', 'WhatsApp com DDD', { i: 'tel', a: 'tel', x: 20 })}${campo('oficina', 'Oficina', { x: 80 })}${campo('cidade', 'Cidade', { x: 80 })}
   <div class="hp" aria-hidden="true"><label>Site<input id="site" tabindex="-1" autocomplete="off"></label></div></section>
  <section><h2>Antes de mandar</h2>
   <p>Você recebe os testes na ordem, com o valor esperado, e um relatório no fim. Ajusto os testes até duas vezes com os seus resultados.</p>
   <p>${esc(c.devolucao)}</p><p class="m">${LIMITE}</p>
   <label class="c"><input type="checkbox" id="aceito"><span>Sou mecânico, li e concordo com essas condições.</span></label>
   <p id="erro" role="alert"></p><div id="prog" hidden><p id="progt" role="status"></p><progress id="progb" max="1" value="0"></progress></div>
   <button type="submit" class="pr" id="vai">Mandar o caso</button><p class="m" style="margin:10px 0 0">Mandar agora não cobra nada.</p></section>
  </div></form>`;
  const g = LS.get('caso_rasc'); if (g) Object.entries(g).forEach(([k, v]) => { const i = el(k); if (i && i.type != 'checkbox' && k != 'site') i.value = v });
  pintaArq();
}
const IDS = ['marca', 'modelo', 'ano', 'km', 'motor', 'comb', 'faz', 'quando', 'desde', 'codigos', 'trocas', 'testes', 'medidas', 'equip', 'nome', 'tel', 'oficina', 'cidade'];
const dados = () => { const d = {}; IDS.forEach((k) => { const i = el(k); d[k] = i ? i.value.trim() : '' }); return d };
function risco(alvo) {
  const n = $('#sem_risco'), R = $$('input[name=risco]'); if (!n) return;
  if (alvo == n && n.checked) R.forEach((x) => { x.checked = false }); else if (alvo && alvo.checked && alvo != n) n.checked = false;
  $('#para').hidden = !R.some((x) => x.checked); $('#resto').hidden = !n.checked;
}
const FALTA = [['modelo', 'o modelo do carro'], ['ano', 'o ano'], ['motor', 'o motor'], ['faz', 'o que o carro faz (com pelo menos 10 letras)'], ['nome', 'o seu nome'], ['tel', 'o WhatsApp com DDD']];
function confere(d) {
  for (const [k, t] of FALTA) if (!d[k] || (k == 'faz' && d[k].length < 10) || (k == 'nome' && d[k].length < 2) || (k == 'tel' && !/^\d{10,13}$/.test(d[k].replace(/\D/g, '')))) return [k, 'Falta preencher ' + t + '.'];
  if (!$('#aceito').checked) return ['aceito', 'Marque que você leu e concorda com as condições.'];
  return null;
}
const erro = (m, id) => { const e = $('#erro'); if (e) e.textContent = m || ''; if (id) { const i = el(id); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }) } } };
async function manda() {
  if (OCUPADO) return; const d = dados(), f = confere(d); if (f) return erro(f[1], f[0]);
  if (ARQ.some((a) => a.prep)) return erro('Espere o vídeo terminar de ser preparado.'); erro('');
  OCUPADO = true; $('#vai').disabled = true;
  try {
    const r = await API.rpc('casos_envia', { p_cod: OFICINA, p_dados: { ...d, risco: [], sem_risco: true, aceito: true, site: $('#site').value }, p_arqs: ARQ.map(meta) });
    if (r.erro) throw new Error(r.msg);
    LS.set('caso_rasc', null); TOKEN = r.token; if (API.link) G.CASO_TOKEN = TOKEN; else history.replaceState(null, '', '#' + TOKEN);
    const L = LS.get('caso_meus') || []; LS.set('caso_meus', [{ t: TOKEN, n: r.num, c: d.modelo }, ...L].slice(0, 20));
    const falhou = await sobeTudo(r.arqs); OCUPADO = false; await abre(); if (falhou) avisaFalha(falhou);
  } catch (x) { OCUPADO = false; const b = $('#vai'); if (b) b.disabled = false; erro(x.message || 'Não consegui mandar. Tente de novo.') }
}
const avisaFalha = (n) => $('#app').insertAdjacentHTML('afterbegin', `<section class="av" role="alert"><h2>O caso chegou, mas ${n == 1 ? 'um arquivo não foi' : n + ' arquivos não foram'}</h2><p>${pub().whats || pub().email ? `Mande ${n == 1 ? 'ele' : 'eles'} ${pub().whats ? 'pelo WhatsApp' : 'por e-mail para ' + esc(pub().email)} e diga o número do caso.` : 'Confira a internet. Se eu precisar, peço de novo aqui.'}</p></section>`);

/* ---------- fotos e vídeos ---------- */
const meta = (a) => ({ nome: a.nome, mime: a.blob.type, bytes: a.blob.size });
async function sobeTudo(lug) {
  let falhou = 0; if (!ARQ.length) return 0; const p = $('#prog'); if (p) p.hidden = false;
  for (let i = 0; i < ARQ.length; i++) {
    const t = $('#progt'), b = $('#progb'); if (t) t.textContent = `Enviando arquivo ${i + 1} de ${ARQ.length}. Não feche a página.`; if (b) b.value = 0;
    if (!lug || !lug[i]) { falhou++; continue }
    let foi = 0; for (let k = 0; k < 2 && !foi; k++) try { await API.sobe(lug[i], ARQ[i].blob, (x) => { if (b) b.value = x }); foi = 1 } catch (x) {}
    if (!foi) falhou++;
  }
  try { await API.rpc('casos_arq_ok', { p_token: TOKEN }) } catch (x) {} return falhou;
}
function pintaArq() {
  const b = $('#arqs'); if (!b) return;
  b.innerHTML = ARQ.map((a, i) => `<div class="arq">${a.tipo == 'foto' ? `<img src="${a.url}" alt="Foto ${i + 1}">` : ''}<div><b>${a.tipo == 'foto' ? 'Foto' : 'Vídeo'}</b> <span class="m">${a.prep ? esc(a.prep) : mb(a.blob.size)}</span><br>${a.tipo == 'foto' ? `<button type="button" data-a="tapa" data-i="${i}">Cobrir placa ou rosto</button>` : ''}<button type="button" data-a="tira" data-i="${i}">Tirar</button></div></div>`).join('');
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
const paraBlob = (c) => new Promise((ok, er) => c.toBlob((b) => (b ? ok(b) : er(new Error('foto'))), 'image/jpeg', .82));
async function abreImg(blob) { const u = URL.createObjectURL(blob); try { const i = new Image(); await new Promise((ok, er) => { i.onload = ok; i.onerror = er; i.src = u }); return i } finally { setTimeout(() => URL.revokeObjectURL(u), 5000) } }
/* redesenhar a foto também tira a localização que o celular guarda dentro dela */
async function poeFotos(fs) {
  for (const f of fs) {
    if (ARQ.filter((a) => a.tipo == 'foto').length >= FMAX) { erro(`São até ${FMAX} fotos.`); break }
    try { const i = await abreImg(f), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      const b = await paraBlob(c); ARQ.push({ tipo: 'foto', nome: 'Foto', blob: b, url: URL.createObjectURL(b) }); erro('') } catch (x) { erro('Não consegui abrir uma das fotos. Tente tirar um print dela.') }
    pintaArq();
  }
}
/* vídeo grande é regravado menor no próprio celular, para caber e gastar menos internet */
const ACEITOS = ['video/mp4', 'video/webm', 'video/quicktime'];
async function poeVideo(f) {
  if (ARQ.filter((a) => a.tipo == 'video').length >= VMAX) return erro(`São até ${VMAX} vídeos.`);
  const a = { tipo: 'video', nome: 'Vídeo', blob: f, prep: 'preparando…' }; ARQ.push(a); pintaArq(); erro('');
  try {
    if (f.size > 10 * 1048576 || !ACEITOS.includes(f.type)) { try { const n = await encolhe(f, (p) => { a.prep = `diminuindo ${Math.round(p * 100)}%`; pintaArq() }); if (n.size && (n.size < f.size || !ACEITOS.includes(f.type))) a.blob = n } catch (x) { if (x.message == 'longo') throw x } }
    if (!ACEITOS.includes(a.blob.type.split(';')[0]) || a.blob.size > VBYTES) throw new Error('grande');
    a.prep = '';
  } catch (x) { ARQ = ARQ.filter((y) => y != a); erro(x.message == 'longo' ? 'O vídeo passa de 1 minuto. Corte na galeria e escolha de novo.' : 'O vídeo ficou grande demais. Grave um mais curto, de até 20 segundos.') }
  pintaArq();
}
async function encolhe(f, prog) {
  const v = document.createElement('video'), u = URL.createObjectURL(f); v.src = u; v.playsInline = true; v.preload = 'auto';
  try {
    await new Promise((ok, er) => { v.onloadeddata = ok; v.onerror = () => er(new Error('abre')); setTimeout(() => er(new Error('demora')), 15000) });
    if (v.duration > VSEG + 1) throw new Error('longo');
    const tipo = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => G.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!tipo) throw new Error('grava');
    const k = Math.min(1, 720 / Math.min(v.videoWidth, v.videoHeight)), c = canvas(Math.round(v.videoWidth * k / 2) * 2, Math.round(v.videoHeight * k / 2) * 2), x = c.getContext('2d'), s = c.captureStream(25);
    let ac = null; try { ac = new (G.AudioContext || G.webkitAudioContext)(); const d = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(d); d.stream.getAudioTracks().forEach((t) => s.addTrack(t)); await ac.resume() } catch (y) { ac = null }
    const m = new MediaRecorder(s, { mimeType: tipo, videoBitsPerSecond: 1800000, audioBitsPerSecond: 96000 }), P = []; m.ondataavailable = (e) => e.data.size && P.push(e.data);
    let fim = false; const q = () => { if (fim) return; x.drawImage(v, 0, 0, c.width, c.height); prog(v.currentTime / v.duration); setTimeout(q, 40) };
    const pronto = new Promise((ok, er) => { m.onstop = ok; m.onerror = er; v.onended = () => { fim = true; m.stop() }; v.onerror = er; setTimeout(() => er(new Error('demora')), (v.duration * 2 + 20) * 1000) });
    m.start(1000); await v.play(); q(); await pronto; fim = true; if (ac) ac.close();
    return new Blob(P, { type: tipo.split(';')[0] });
  } finally { try { v.pause() } catch (y) {} URL.revokeObjectURL(u) }
}
/* cobrir placa, documento ou rosto: o quadro preto fica gravado na foto antes de ela sair do celular */
async function tapa(i) {
  const a = ARQ[i], im = await abreImg(a.blob), c = canvas(im.naturalWidth, im.naturalHeight), x = c.getContext('2d'), Q = []; let ini = null, cur = null;
  const des = () => { x.drawImage(im, 0, 0); x.fillStyle = '#000'; [...Q, cur].filter(Boolean).forEach((q) => x.fillRect(q[0], q[1], q[2], q[3])) };
  const o = document.createElement('div'); o.id = 'tampa'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Cobrir parte da foto'); o.innerHTML = '<b>Passe o dedo por cima do que quer cobrir</b><div><button type="button" data-t="v">Desfazer</button><button type="button" data-t="c">Cancelar</button><button type="button" data-t="ok">Pronto</button></div>';
  o.insertBefore(c, o.lastElementChild); (RAIZ.body || RAIZ).appendChild(o); des();
  const pt = (e) => { const r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height); return [(e.clientX - r.left - (r.width - c.width * k) / 2) / k, (e.clientY - r.top - (r.height - c.height * k) / 2) / k] };
  c.onpointerdown = (e) => { ini = pt(e); try { c.setPointerCapture(e.pointerId) } catch (y) {} };
  c.onpointermove = (e) => { if (!ini) return; const p = pt(e); cur = [Math.min(ini[0], p[0]), Math.min(ini[1], p[1]), Math.abs(p[0] - ini[0]), Math.abs(p[1] - ini[1])]; des() };
  c.onpointerup = c.onpointercancel = () => { if (cur && cur[2] > 4 && cur[3] > 4) Q.push(cur); ini = cur = null; des() };
  o.onclick = async (e) => { const t = e.target.dataset && e.target.dataset.t; if (t == 'v') { Q.pop(); des() } if (t == 'c') o.remove(); if (t == 'ok') { if (Q.length) { const b = await paraBlob(c); URL.revokeObjectURL(a.url); a.blob = b; a.url = URL.createObjectURL(b) } o.remove(); pintaArq() } };
}

/* ---------- acompanhar ---------- */
const ETAPA = { novo: 0, falta: 0, aceito: 1, pago: 2, roteiro: 2, resultado: 2, fechado: 3 };
const carro = (v) => [v.marca, v.modelo, v.ano, v.motor].filter(Boolean).join(' ');
const bloco = (t, x) => (x ? `<h3>${t}</h3><p class="pre">${esc(x)}</p>` : '');
const RES = { ok: 'Dentro do esperado', fora: 'Fora do esperado', nao: 'Não fiz' };
function testes(L, form) {
  return L.map((t, i) => `<div class="tes"><h3>${i + 1}. ${esc(t.nome)}</h3>${t.como ? `<p class="pre">${esc(t.como)}</p>` : ''}${t.fig ? `<div class="fgs" data-f="${esc(t.fig)}"></div>` : ''}<dl>${t.esperado ? `<dt>Esperado</dt><dd><b>${esc(t.esperado)}</b></dd>` : ''}${t.sedif ? `<dt>Se der diferente</dt><dd class="pre">${esc(t.sedif)}</dd>` : ''}</dl>
   ${form ? `<div class="seg" role="radiogroup" aria-label="Resultado do teste ${i + 1}">${Object.entries(RES).map(([k, l]) => `<label><input type="radio" name="t${i}" value="${k}"><span>${l}</span></label>`).join('')}</div>${campo('v' + i, 'Quanto deu?', { x: 200, p: 'Ex.: 0,4 V' })}${campo('o' + i, 'Observação', { x: 600 })}` : ''}</div>`).join('');
}
/* 2.79.0: ilustrações dos testes. O arquivo só é baixado quando há teste com desenho; se não abrir, o texto do teste basta */
let FIGP = null;
const baixaFig = () => FIGP = FIGP || new Promise((ok, no) => { if (G.FIG) return ok(); const s = document.createElement('script'); s.src = 'figuras.js?v=2'; s.onload = () => G.FIG ? ok() : no(); s.onerror = () => { FIGP = null; no() }; document.head.appendChild(s) });
async function pintaFig() {
  if (!$('[data-f]')) return; try { await baixaFig() } catch (x) { $$('[data-f]').forEach((d) => { d.innerHTML = '<p class="m">O desenho não abriu. Siga o texto do teste.</p>' }); return }
  $$('[data-f]').forEach((d) => { const L = G.FIG.lista(d.dataset.f); d.innerHTML = L.map((k) => `<figure class="fg">${G.FIG.svg(k)}<figcaption>${esc(G.FIG.L[k].leg)}</figcaption></figure>`).join('') + (L.length ? `<p class="m">${esc(G.FIG.NOTA)}</p>` : '') });
}
function telaCaso() {
  const c = CASO, e = ETAPA[c.status], p = c.publico || {}, msg = `Oi! É sobre o caso ${c.num}, ${carro(c.veic)}.`, S = [];
  $('#tit').textContent = `Caso ${c.num}: ${[c.veic.modelo, c.veic.ano].filter(Boolean).join(' ')}`;
  if (e != null) S.push(`<section><ol class="et">${['Recebido', 'Pix', 'Testes', 'Relatório'].map((t, i) => `<li class="${i < e || c.status == 'fechado' ? 'f' : i == e ? 'a' : ''}">${t}</li>`).join('')}</ol></section>`);
  if (c.status == 'novo') S.push(`<section class="bom"><h2>Caso recebido</h2><p>${p.whats ? 'Vou ler e te respondo no WhatsApp se dá para ajudar.' : 'Vou ler e responder aqui, nesta página, se dá para ajudar.'} Até aqui não custa nada.</p><p><b>Guarde este link.</b> ${p.whats ? 'É por ele que você acompanha.' : 'A resposta aparece nele. Abra de novo mais tarde.'}</p><button type="button" class="w" data-a="copia" data-x="${esc(link())}">Copiar o link do caso</button>${p.whats ? `<a class="b wa w" href="${esc(waUrl(p.whats, `Oi! Mandei o caso ${c.num}, ${carro(c.veic)}, pela página.`))}" target="_blank" rel="noopener">Avisar no WhatsApp</a>` : ''}</section>`);
  if (c.status == 'falta') S.push(`<section class="at"><h2>Preciso de mais uma informação</h2><p class="pre">${esc((c.conversa.filter((m) => m.de == 'voce').pop() || {}).texto)}</p>${campo('texto', 'Sua resposta', { t: 1, x: 2000 })}${caixaArq()}${fimResp('Mandar a resposta')}</section>`);
  if (c.status == 'aceito') S.push(`<section class="at"><h2>Dá para ajudar. São ${esc(R$(c.preco))}.</h2>${c.motivo ? `<p class="pre">${esc(c.motivo)}</p>` : ''}${c.pix ? `<p>Copie o Pix e cole no app do banco. Confira o nome: <b>${esc(c.pix_nome)}</b>.</p><div class="cod">${esc(c.pix)}</div><button type="button" class="pr" data-a="copia" data-x="${esc(c.pix)}">Copiar o Pix</button>` : `<p>${p.whats ? 'Vou te mandar o Pix no WhatsApp.' : 'O Pix vai aparecer aqui. Volte daqui a pouco.'}</p>`}${c.disse_pago_em ? `<p style="margin-top:14px"><b>Você avisou que pagou.</b> Vou conferir no banco e começar.</p>${p.whats ? `<a class="b wa w" href="${esc(waUrl(p.whats, msg + ' Já fiz o Pix. Segue o comprovante.'))}" target="_blank" rel="noopener">Mandar o comprovante no WhatsApp</a>` : ''}` : '<button type="button" class="w" data-a="paguei">Já fiz o Pix</button>'}${c.vence_agora ? `<p class="m" style="margin-top:10px">Pagando agora, os testes chegam até <b>${esc(quando(c.vence_agora))}</b>. Conto só o horário de atendimento: ${esc(atende((c.termos || {}).horario))}</p>` : ''}<p class="m" style="margin-top:10px">Começo depois que o Pix cair. Pagando, você confirma o pedido: ${esc((c.termos || {}).devolucao)}</p></section>`);
  if (c.status == 'pago') S.push(`<section class="bom"><h2>Pix recebido</h2><p>Estou montando os testes. Chegam até <b>${esc(quando(c.vence_em))}</b>${p.whats ? ' e eu te aviso no WhatsApp.' : '. Eles aparecem aqui nesta página.'}</p></section>`);
  if (c.status == 'roteiro') { const r = c.roteiro; S.push(`<section class="at"><h2>Seus testes${c.rodada > 1 ? ', ajuste ' + (c.rodada - 1) : ''}</h2>${bloco('O que as provas mostram', r.provas)}${bloco('O que ainda é suspeita', r.suspeitas)}${bloco('O que não dá para ver de longe', r.limites)}</section><section><h2>Faça nesta ordem</h2>${testes(r.testes, 1)}</section><section><h2>Mandar os resultados</h2>${campo('texto', 'Quer contar mais alguma coisa?', { t: 1, x: 2000 })}<p class="m">Cubra placa, documento e rosto nas fotos.</p>${caixaArq()}${fimResp('Mandar os resultados')}</section>`) }
  if (c.status == 'resultado') S.push(`<section class="bom"><h2>Resultados recebidos</h2><p>${p.whats ? 'Vou analisar e te aviso no WhatsApp o próximo passo.' : 'Vou analisar. O próximo passo aparece aqui, nesta página.'}</p></section>`);
  if (c.status == 'fechado') { const r = c.relatorio; S.push(`<section class="bom"><h2>Relatório</h2>${bloco(r.confirmada ? 'Causa confirmada' : 'Causa provável, ainda não confirmada', r.causa)}${r.confirmada ? bloco('O teste que confirmou', r.prova) : ''}${bloco('O que as provas mostram', r.mostra)}${bloco('O que fazer agora', r.fazer)}${bloco('O que ainda é suspeita', r.suspeita)}${bloco('O que não foi possível verificar de longe', r.faltou)}<p class="m">${LIMITE}</p>${c.tem_pdf ? '<button type="button" class="pr" data-a="pdf">Baixar o relatório em PDF</button>' : ''}</section>`);
    if (c.devolvido_em) S.push(`<section><h2>Dinheiro devolvido</h2><p>Devolvi ${esc(R$(c.preco))} no Pix em ${dia(c.devolvido_em)}.</p></section>`);
    S.push(c.retorno ? `<section class="bom"><h2>${c.retorno.r == 'sim' ? 'Que bom que resolveu' : 'Recebi seu retorno'}</h2><p>${c.retorno.r == 'sim' ? 'Obrigado por contar.' : p.whats ? 'Vou ler e te respondo no WhatsApp.' : 'Vou ler e responder aqui, nesta página.'}</p></section>` : `<section class="at"><h2>Deu certo no carro?</h2><p>Depois de fazer o serviço, conte aqui. Se não resolveu, eu olho o caso de novo.</p>${campo('texto', 'O que aconteceu? (opcional)', { t: 1, x: 1000 })}<p id="erro" role="alert"></p><div class="g" style="margin-top:12px"><button type="button" data-a="ret" data-r="sim">Resolveu</button><button type="button" data-a="ret" data-r="nao">Não resolveu</button></div></section>`) }
  if (c.status == 'devolvido') S.push(`<section class="av"><h2>Caso encerrado, dinheiro devolvido</h2><p class="pre">${esc(c.motivo)}</p><p>Devolvi ${esc(R$(c.preco))} no Pix em ${dia(c.devolvido_em)}. Se não recebeu, ${esc(chame())}.</p></section>`);
  if (c.status == 'recusado') S.push(`<section class="av"><h2>Este caso não dá para atender de longe</h2><p class="pre">${esc(c.motivo)}</p><p>Você não paga nada.</p></section>`);
  if (c.status == 'desistiu') S.push(`<section><h2>Você desistiu deste caso</h2><p>${c.pago_em ? (c.devolvido_em ? `O dinheiro foi devolvido em ${dia(c.devolvido_em)}.` : 'Vou devolver o valor inteiro no Pix. Se não receber, ' + esc(chame()) + '.') : 'Nada foi cobrado.'}</p></section>`);
  if (c.resultados.length) S.push(`<details><summary class="b w" style="margin:0 0 14px">Resultados que você mandou</summary><section>${c.resultados.map((r) => `<h3>${dia(r.em)}</h3>${r.testes.map((t) => `<p>${esc((r.roteiro.testes[t.i] || {}).nome)}: <b>${RES[t.r]}</b>${t.v ? ' · ' + esc(t.v) : ''}${t.o ? '<br><span class="m">' + esc(t.o) + '</span>' : ''}</p>`).join('')}${r.texto ? `<p class="pre">${esc(r.texto)}</p>` : ''}`).join('')}</section></details>`);
  const o = c.relato; S.push(`<section><h2>O que você mandou</h2><p><b>${esc(carro(c.veic))}</b>${c.veic.km ? ' · ' + esc(c.veic.km) + ' km' : ''}</p>${bloco('Defeito', o.faz)}${bloco('Quando', o.quando)}${bloco('Códigos', o.codigos)}<p class="m">${c.arqs.length ? `${c.arqs.filter((a) => a.tipo == 'foto').length} foto(s) e ${c.arqs.filter((a) => a.tipo == 'video').length} vídeo(s) recebidos.` : 'Sem fotos nem vídeos.'}</p></section>`);
  if (!['novo', 'aceito'].includes(c.status) && p.whats) S.push(`<a class="b wa" href="${esc(waUrl(p.whats, msg))}" target="_blank" rel="noopener">Falar no WhatsApp</a>`);
  if (c.pode_desistir) S.push(`<button type="button" class="w" data-a="desiste">Desistir deste caso</button><div id="des" hidden><section class="av" style="margin-top:14px"><h2>Quer mesmo desistir?</h2><p>${c.pago_em ? 'O valor volta inteiro para você no Pix.' : 'Nada é cobrado.'} O caso não pode ser reaberto por aqui.</p><button type="button" class="w" data-a="desiste2">Sim, desistir</button></section></div>`);
  if (['novo', 'aceito', 'pago', 'resultado'].includes(c.status)) S.push('<button type="button" class="w" data-a="abre">Atualizar</button>');
  if (['novo', 'fechado', 'recusado', 'desistiu', 'devolvido'].includes(c.status)) S.push('<button type="button" class="w" data-a="outro">Mandar outro caso</button>');
  $('#app').innerHTML = S.join(''); pintaArq(); pintaFig();
}
const fimResp = (t) => `<p id="erro" role="alert"></p><div id="prog" hidden><p id="progt" role="status"></p><progress id="progb" max="1" value="0"></progress></div><button type="button" class="pr" id="vai" data-a="resp" style="margin-top:12px">${t}</button>`;
async function responde() {
  if (OCUPADO) return; const p = { texto: ($('#texto') || {}).value || '' };
  if (ARQ.some((a) => a.prep)) return erro('Espere o vídeo terminar de ser preparado.');
  if (CASO.status == 'roteiro') p.testes = CASO.roteiro.testes.map((t, i) => { const r = $(`input[name=t${i}]:checked`), v = el('v' + i).value.trim(), o = el('o' + i).value.trim(); return { i, r: r ? r.value : '', v, o } });
  if (p.testes) { const s = p.testes.findIndex((t) => !t.r && (t.v || t.o)); if (s >= 0) return erro(`No teste ${s + 1}, marque se deu dentro ou fora do esperado.`) }
  OCUPADO = true; $('#vai').disabled = true; erro('');
  try { const r = await API.rpc('casos_responde', { p_token: TOKEN, p, p_arqs: ARQ.map(meta) }); if (r.erro) throw new Error(r.msg); const n = await sobeTudo(r.arqs); OCUPADO = false; await abre(); if (n) avisaFalha(n); scrollTo(0, 0) }
  catch (x) { OCUPADO = false; const b = $('#vai'); if (b) b.disabled = false; erro(x.message || 'Não consegui mandar. Tente de novo.') }
}
async function pdf(b) {
  b.disabled = true; try { const t = await API.rpc('casos_pdf', { p_token: TOKEN }); if (!t) throw 0; const bin = atob(t), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const bl = new Blob([u], { type: 'application/pdf' }), n = `Relatorio-caso-${CASO.num}.pdf`; if (API.salva) return await API.salva(bl, n);
    const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) } catch (x) { b.textContent = 'Não baixou. Tente de novo' } finally { b.disabled = false }
}

/* ---------- toques ---------- */
const irPara = (t) => { if (API.link) { G.CASO_TOKEN = t; return abre() } if (t) location.hash = t; else { history.replaceState(null, '', location.pathname); abre() } scrollTo(0, 0) };
const ACT = {
  vai: (b) => irPara(b.dataset.t), outro: () => irPara(''),
  abre, resp: responde,
  paguei: async (b) => { b.disabled = true; try { await API.rpc('casos_paguei', { p_token: TOKEN }); await abre() } catch (x) { b.disabled = false; b.textContent = 'Não foi. Tente de novo' } },
  ret: async (b) => { if (OCUPADO) return; OCUPADO = true; erro(''); try { const r = await API.rpc('casos_retorno', { p_token: TOKEN, p: { r: b.dataset.r, texto: ($('#texto') || {}).value || '' } }); if (r.erro) throw new Error(r.msg); OCUPADO = false; await abre() } catch (x) { OCUPADO = false; erro(x.message || 'Não consegui mandar. Tente de novo.') } }, foto: () => $('#fft').click(), video: () => $('#fvd').click(),
  tira: (b) => { const a = ARQ.splice(+b.dataset.i, 1)[0]; if (a && a.url) URL.revokeObjectURL(a.url); pintaArq() }, tapa: (b) => tapa(+b.dataset.i), pdf,
  copia: async (b) => { const t = b.textContent; try { await navigator.clipboard.writeText(b.dataset.x); b.textContent = 'Copiado' } catch (x) { b.textContent = 'Segure o dedo no texto para copiar'; if (!$('.cod')) b.insertAdjacentHTML('beforebegin', `<div class="cod">${esc(b.dataset.x)}</div>`) } setTimeout(() => { b.textContent = t }, 2500) },
  desiste: () => { $('#des').hidden = false; $('#des').scrollIntoView({ block: 'center' }) },
  desiste2: async (b) => { b.disabled = true; try { const r = await API.rpc('casos_desiste', { p_token: TOKEN }); if (r.erro) throw new Error(r.msg); await abre(); scrollTo(0, 0) } catch (x) { b.disabled = false; b.textContent = x.message } }
};
RAIZ.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) ACT[b.dataset.a](b) });
RAIZ.addEventListener('submit', (e) => { e.preventDefault(); manda() });
RAIZ.addEventListener('change', (e) => { const t = e.target; if (t.id == 'sem_risco' || t.name == 'risco') return risco(t); if (t.id == 'fft') { const L = [...t.files]; t.value = ''; return poeFotos(L) } if (t.id == 'fvd') { const f = t.files[0]; t.value = ''; if (f) poeVideo(f) } });
let TR = 0; RAIZ.addEventListener('input', () => { if (!$('#f')) return; clearTimeout(TR); TR = setTimeout(() => $('#f') && LS.set('caso_rasc', dados()), 400) });
addEventListener('hashchange', () => { if (!OCUPADO && !API.link) abre() });
/* voltou para a página: vê se o caso andou, sem atrapalhar quem está escrevendo */
document.addEventListener('visibilitychange', () => { if (document.visibilityState == 'visible' && !OCUPADO && TOKEN && CASO && ['novo', 'aceito', 'pago', 'resultado'].includes(CASO.status)) abre() });
addEventListener('beforeunload', (e) => { if (OCUPADO) e.preventDefault() });
G.CASO = { abre }; abre();
})(window);
