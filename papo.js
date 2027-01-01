/* Fio-Mar Gestor — papo.js (2.80.0): bate-papo do caso a distância. O mesmo arquivo serve a página do mecânico (caso.js) e o Gestor (casos.js).
   Aqui ficam também as ferramentas de foto e vídeo: diminuir, tirar a localização e cobrir placa ou rosto.
   ATENÇÃO: toda mensagem foi escrita por outra pessoa. Nada vai para a tela sem esc(). */
(function (G) {
'use strict';
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mb = (n) => (n / 1048576).toFixed(n < 1048576 ? 1 : 0).replace('.', ',') + ' MB';
const TZ = 'America/Sao_Paulo', diaDe = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ });
const hora = (s) => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) };
const dia = (s) => { const d = new Date(s); if (isNaN(d)) return ''; const a = diaDe(d); return a == diaDe(new Date()) ? 'Hoje' : a == diaDe(new Date(Date.now() - 864e5)) ? 'Ontem' : `${a.slice(8)}/${a.slice(5, 7)}/${a.slice(0, 4)}` };
const VBYTES = 45 * 1048576, VSEG = 60, AMAX = 6, VMAX = 2;

/* ---------- fotos e vídeos ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
const paraBlob = (c) => new Promise((ok, er) => c.toBlob((b) => (b ? ok(b) : er(new Error('foto'))), 'image/jpeg', .82));
async function abreImg(blob) { const u = URL.createObjectURL(blob); try { const i = new Image(); await new Promise((ok, er) => { i.onload = ok; i.onerror = er; i.src = u }); return i } finally { setTimeout(() => URL.revokeObjectURL(u), 5000) } }
/* redesenhar a foto também tira a localização que o celular guarda dentro dela */
async function foto(f) {
  const i = await abreImg(f), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  const b = await paraBlob(c); return { tipo: 'foto', nome: 'Foto', blob: b, url: URL.createObjectURL(b) };
}
/* vídeo grande é regravado menor no próprio celular, para caber e gastar menos internet */
const ACEITOS = ['video/mp4', 'video/webm', 'video/quicktime'];
async function video(f, prog) {
  let b = f;
  if (f.size > 10 * 1048576 || !ACEITOS.includes(f.type)) { try { const n = await encolhe(f, prog); if (n.size && (n.size < f.size || !ACEITOS.includes(f.type))) b = n } catch (x) { if (x.message == 'longo') throw new Error('O vídeo passa de 1 minuto. Corte na galeria e escolha de novo.') } }
  if (!ACEITOS.includes(b.type.split(';')[0]) || b.size > VBYTES) throw new Error('O vídeo ficou grande demais. Grave um mais curto, de até 20 segundos.');
  return b;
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
async function tapa(a, raiz, pronto) {
  const im = await abreImg(a.blob), c = canvas(im.naturalWidth, im.naturalHeight), x = c.getContext('2d'), Q = []; let ini = null, cur = null; estilo(raiz);
  const des = () => { x.drawImage(im, 0, 0); x.fillStyle = '#000'; [...Q, cur].filter(Boolean).forEach((q) => x.fillRect(q[0], q[1], q[2], q[3])) };
  const o = document.createElement('div'); o.id = 'tampa'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Cobrir parte da foto'); o.innerHTML = '<b>Passe o dedo por cima do que quer cobrir</b><div><button type="button" data-t="v">Desfazer</button><button type="button" data-t="c">Cancelar</button><button type="button" data-t="ok">Pronto</button></div>';
  o.insertBefore(c, o.lastElementChild); (raiz.body || raiz).appendChild(o); des();
  const pt = (e) => { const r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height); return [(e.clientX - r.left - (r.width - c.width * k) / 2) / k, (e.clientY - r.top - (r.height - c.height * k) / 2) / k] };
  c.onpointerdown = (e) => { ini = pt(e); try { c.setPointerCapture(e.pointerId) } catch (y) {} };
  c.onpointermove = (e) => { if (!ini) return; const p = pt(e); cur = [Math.min(ini[0], p[0]), Math.min(ini[1], p[1]), Math.abs(p[0] - ini[0]), Math.abs(p[1] - ini[1])]; des() };
  c.onpointerup = c.onpointercancel = () => { if (cur && cur[2] > 4 && cur[3] > 4) Q.push(cur); ini = cur = null; des() };
  o.onclick = async (e) => { const t = e.target.dataset && e.target.dataset.t; if (t == 'v') { Q.pop(); des() } if (t == 'c') o.remove(); if (t == 'ok') { if (Q.length) { const b = await paraBlob(c); URL.revokeObjectURL(a.url); a.blob = b; a.url = URL.createObjectURL(b) } o.remove(); pronto() } };
}
const meta = (a) => ({ nome: a.nome, mime: a.blob.type, bytes: a.blob.size });

/* ---------- aparência ---------- */
const CSS = `
.pp{display:flex;flex-direction:column;gap:8px}.pp *{box-sizing:border-box;min-width:0}.pp button{margin:0}
.ppl{display:flex;flex-direction:column;gap:6px;max-height:min(58vh,520px);overflow-y:auto;overscroll-behavior:contain;background:var(--bg);border:1px solid var(--ln);border-radius:10px;padding:10px}
.ppl>p{margin:0;color:var(--mut);font-size:15px;text-align:center}
.ppd{align-self:center;color:var(--mut);font-size:14px;margin:4px 0}.ppn{align-self:stretch;text-align:center;color:var(--ink);font-size:14px;font-weight:600;border-top:2px solid var(--hi);padding-top:4px}
.ppm{align-self:flex-start;max-width:86%;background:var(--sf);border:1px solid var(--ln);border-radius:4px 12px 12px 12px;padding:8px 10px;font-size:16px;line-height:1.4;overflow-wrap:anywhere}
.ppm.eu{align-self:flex-end;background:#FFF1C2;border-color:#E8CF7A;color:#191B1E;border-radius:12px 4px 12px 12px}
.ppm span{white-space:pre-wrap}.ppm small{display:block;text-align:right;font-size:13px;color:var(--mut);margin-top:2px}.ppm.eu small{color:#5B5233}
.ppm button.ppf{display:block;width:100%;padding:0;border:0;background:none;overflow:hidden;border-radius:8px;margin:0 0 6px;min-height:0}.ppf img{display:block;width:100%;max-height:260px;object-fit:cover;min-height:80px;background:var(--ln)}
.ppm video{display:block;width:100%;max-height:60vh;background:#000;border-radius:8px;margin:0 0 6px}.ppm button.ppv{display:flex;align-items:center;gap:8px;justify-content:center;width:100%;min-height:52px;padding:8px 12px;margin:0 0 6px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font-size:16px;font-weight:600}
.ppx{font-style:italic;color:var(--mut);margin:0 0 4px;font-size:15px}.ppm.eu .ppx{color:#5B5233}
.ppe{margin:0;color:var(--bad,#B4472E);font-weight:600;font-size:15px}.ppe:empty,.ppg:empty,.ppa:empty{display:none}.ppg{margin:0;font-size:15px;font-weight:600}
.ppa{display:grid;gap:6px}.ppa>div{display:flex;gap:10px;align-items:center;border:1px solid var(--ln);border-radius:8px;padding:6px 8px;font-size:15px;flex-wrap:wrap}.ppa img{width:56px;height:56px;object-fit:cover;border-radius:6px}.ppa b{flex:1;font-weight:600}.ppa button{min-height:44px;padding:4px 10px;font-size:15px}
.pp textarea{width:100%;min-height:52px;max-height:160px;margin:0;padding:10px 12px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);color:var(--ink);font:17px/1.35 Barlow,system-ui,sans-serif;resize:vertical}
.ppb{display:grid;grid-template-columns:auto auto 1fr;gap:8px}.ppb button{min-height:48px;padding:8px 14px;font-size:16px}.ppb .pr{width:auto;min-height:48px;font-size:17px}
#ppz{position:fixed;inset:0;z-index:80;background:#17181A;display:flex;flex-direction:column;padding:10px;gap:10px}#ppz img{flex:1;min-height:0;width:100%;object-fit:contain}#ppz button{min-height:52px;width:100%;margin:0;background:#fff;color:#17181A;border:0;border-radius:10px;font:600 17px Barlow,system-ui,sans-serif}
#tampa{position:fixed;inset:0;z-index:80;background:#17181A;color:#fff;display:flex;flex-direction:column;padding:12px;gap:10px}#tampa canvas{flex:1;min-height:0;width:100%;object-fit:contain;touch-action:none}#tampa div{display:flex;gap:8px}#tampa div button{flex:1;margin:0;min-height:52px;background:#fff;color:#17181A;border:0;border-radius:10px;font:600 16px Barlow,system-ui,sans-serif}
`;
function estilo(raiz) { if (raiz.querySelector('#ppcss')) return; const s = document.createElement('style'); s.id = 'ppcss'; s.textContent = CSS; (raiz.head || raiz).appendChild(s) }

/* ---------- o bate-papo ----------
   o.eu      'mec' ou 'voce' (dono): de quem é a tela
   o.busca   (marca) → {marca, status, rodada, aberto, conversa, arqs, visto} ou só {marca} quando nada mudou
   o.fala    (texto, arquivos) → {ok, arqs: [lugar | null]} ou {erro, msg}
   o.sobe    (lugar, blob, progresso); o.pronto() confirma os envios
   o.urls    (arquivos) → {id: endereço}
   o.mudou   (dados novos)  */
function cria(o) {
  const raiz = o.raiz || document, T = { d: o.d || null, texto: '', A: [], U: {}, V: {}, el: null, ocup: false, erro: '', prog: '', novaDe: o.novaDe || '', ult: Date.now(), tm: 0, buscando: null, em: 0, rola: null };
  const q = (s) => T.el && T.el.querySelector(s), vivo = () => !!T.el && (T.el.isConnected !== false) && !!T.el.parentNode;
  const arqsDe = (m) => (m.arqs || []).map((id) => (T.d.arqs || []).find((a) => a.id == id) || { id, apagado: true, tipo: 'foto' });
  const urlBoa = (id) => { const u = T.U[id]; return u && (!u.ate || u.ate > Date.now()) ? u.u : '' };

  function midia(a, m) {
    if (a.apagado) return `<p class="ppx">${a.tipo == 'video' ? 'Vídeo apagado' : 'Foto apagada'}</p>`;
    if (!a.pronto) return `<p class="ppx">${Date.now() - new Date(m.em) < 6e5 ? 'Enviando ' + (a.tipo == 'video' ? 'vídeo' : 'foto') + '…' : a.tipo == 'video' ? 'O vídeo não chegou' : 'A foto não chegou'}</p>`;
    if (a.tipo == 'foto') return `<button type="button" class="ppf" data-p="foto" data-id="${esc(a.id)}" aria-label="Ampliar a foto">${urlBoa(a.id) ? `<img src="${esc(urlBoa(a.id))}" alt="Foto da conversa">` : '<img alt="Abrindo a foto…">'}</button>`;
    return T.V[a.id] && urlBoa(a.id) ? `<video src="${esc(urlBoa(a.id))}" controls playsinline preload="metadata"></video>` : `<button type="button" class="ppv" data-p="video" data-id="${esc(a.id)}">▶ Ver o vídeo${a.bytes ? ` (${mb(a.bytes)})` : ''}</button>`;
  }
  function lista() {
    const L = (T.d && T.d.conversa) || [], ult = [...L].reverse().find((m) => m.de == o.eu); let d0 = '', nova = false;
    if (!L.length) return `<p>${esc(o.vazio || 'Nenhuma mensagem ainda.')}</p>`;
    return L.map((m) => {
      const d = dia(m.em), eu = m.de == o.eu; let h = ''; if (d != d0) { d0 = d; h += `<div class="ppd">${esc(d)}</div>` }
      if (!eu && !nova && T.novaDe && new Date(m.em) > new Date(T.novaDe)) { nova = true; h += '<div class="ppn">Mensagem nova</div>' }
      return h + `<div class="ppm${eu ? ' eu' : ''}">${arqsDe(m).map((a) => midia(a, m)).join('')}${m.texto ? `<span>${esc(m.texto)}</span>` : ''}<small>${eu ? 'Você' : esc(o.outro || '')} · ${esc(hora(m.em))}${eu && m == ult && o.visto ? (T.d.visto && new Date(T.d.visto) >= new Date(m.em) ? ' · visto' : ' · ainda não viu') : ''}</small></div>`;
    }).join('');
  }
  const anexos = () => T.A.map((a, i) => `<div>${a.tipo == 'foto' ? `<img src="${esc(a.url)}" alt="Foto escolhida">` : ''}<b>${a.tipo == 'foto' ? 'Foto' : 'Vídeo'} ${a.prep ? esc(a.prep) : mb(a.blob.size)}</b>${a.tipo == 'foto' ? `<button type="button" data-p="tapa" data-i="${i}">Cobrir placa ou rosto</button>` : ''}<button type="button" data-p="tira" data-i="${i}">Tirar</button></div>`).join('');
  function pinta(so) {
    if (!vivo()) return; const l = q('.ppl');
    /* vídeo tocando: espera parar para não cortar */
    const v = l && so != 'baixo' && [...l.querySelectorAll('video')].find((x) => x.paused === false && !x.ended);
    if (v) v.onpause = v.onended = () => pinta(); else if (l && so != 'baixo') { const fim = T.rola == null || l.scrollHeight - l.scrollTop - l.clientHeight < 80; l.innerHTML = lista(); if (fim) l.scrollTop = l.scrollHeight; fotos() }
    const e = q('.ppe'), g = q('.ppg'), a = q('.ppa'), b = q('[data-p=manda]'); if (e) e.textContent = T.erro; if (g) g.textContent = T.prog; if (a) a.innerHTML = anexos(); if (b) { b.disabled = T.ocup; b.textContent = T.ocup ? 'Enviando…' : 'Enviar' }
  }
  async function fotos() {
    const F = ((T.d && T.d.arqs) || []).filter((a) => a.tipo == 'foto' && a.pronto && !a.apagado && !urlBoa(a.id)).slice(-20); if (!F.length || T.pegando) return; T.pegando = true;
    try { await pega(F); F.forEach((a) => { const b = q(`[data-id="${a.id}"] img`), u = urlBoa(a.id); if (b && u) { b.src = u; b.alt = 'Foto da conversa' } }); const l = q('.ppl'); if (l && T.rola == null) setTimeout(() => { l.scrollTop = l.scrollHeight }, 300) } catch (x) {} T.pegando = false;
  }
  async function pega(L) { const r = await o.urls(L); Object.keys(r).forEach((id) => { T.U[id] = { u: r[id], ate: o.dura ? Date.now() + o.dura : 0 } }) }

  function monta(el) {
    T.el = el; estilo(raiz); const ab = !T.d || T.d.aberto !== false;
    el.innerHTML = `<div class="pp"><div class="ppl" role="log" aria-label="Mensagens" tabindex="0"></div>${ab ? `<p class="ppe" role="alert"></p><p class="ppg" role="status"></p><div class="ppa"></div><textarea maxlength="1500" rows="2" aria-label="Sua mensagem" placeholder="Escreva aqui"></textarea><input type="file" accept="image/*" multiple hidden data-pf="foto"><input type="file" accept="video/*" hidden data-pf="video"><div class="ppb"><button type="button" data-p="poefoto">Foto</button><button type="button" data-p="poevideo">Vídeo</button><button type="button" class="pr" data-p="manda">Enviar</button></div>` : '<p class="ppx">O bate-papo deste caso já fechou.</p>'}</div>`;
    const t = q('textarea'); if (t) { t.value = T.texto; t.oninput = () => { T.texto = t.value; T.ult = Date.now() } }
    const l = q('.ppl'); l.onscroll = () => { T.rola = l.scrollHeight - l.scrollTop - l.clientHeight < 80 ? null : l.scrollTop };
    el.onclick = (e) => { const b = e.target.closest && e.target.closest('[data-p]'); if (b) clica(b) };
    el.querySelectorAll('input[type=file]').forEach((i) => { i.onchange = () => { const F = [...(i.files || [])]; i.value = ''; i.getAttribute('data-pf') == 'foto' ? poeFotos(F) : F[0] && poeVideo(F[0]) } });
    const r = T.rola; pinta(); if (r != null) { l.scrollTop = r; T.rola = r } agenda(Date.now() - T.em > 1e3);
  }
  function clica(b) {
    const k = b.dataset.p, i = +b.dataset.i, id = b.dataset.id, a = id && ((T.d && T.d.arqs) || []).find((x) => x.id == id);
    if (k == 'manda') return manda(); if (k == 'poefoto') return q('[data-pf=foto]').click(); if (k == 'poevideo') return q('[data-pf=video]').click();
    if (T.ocup) return; if (k == 'tira') { const [x] = T.A.splice(i, 1); if (x && x.url) URL.revokeObjectURL(x.url); pinta('baixo') } if (k == 'tapa') tapa(T.A[i], raiz, () => pinta('baixo'));
    if (k == 'foto' && a) pega([a]).then(() => zoom(urlBoa(id))).catch(() => falha('Não consegui abrir a foto. Tente de novo.'));
    if (k == 'video' && a) { b.textContent = 'Abrindo…'; b.disabled = true; pega([a]).then(() => { if (!urlBoa(id)) throw 0; T.V[id] = 1; pinta() }).catch(() => { falha('Não consegui abrir o vídeo. Tente de novo.'); pinta() }) }
  }
  function zoom(u) { if (!u) return falha('Não consegui abrir a foto. Tente de novo.'); const z = document.createElement('div'); z.id = 'ppz'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Foto ampliada'); z.innerHTML = `<img src="${esc(u)}" alt="Foto ampliada"><button type="button">Fechar</button>`; z.onclick = () => z.remove(); (raiz.body || raiz).appendChild(z) }
  const falha = (m) => { T.erro = m; pinta('baixo') };

  async function poeFotos(F) { for (const f of F) { if (T.A.length >= AMAX) { falha(`São até ${AMAX} arquivos por mensagem.`); break } try { T.A.push(await foto(f)); falha('') } catch (x) { falha('Não consegui abrir uma das fotos. Tente tirar um print dela.') } } }
  async function poeVideo(f) {
    if (T.A.length >= AMAX || T.A.filter((a) => a.tipo == 'video').length >= VMAX) return falha(`São até ${VMAX} vídeos e ${AMAX} arquivos por mensagem.`);
    const a = { tipo: 'video', nome: 'Vídeo', blob: f, prep: 'preparando…' }; T.A.push(a); falha('');
    try { a.blob = await video(f, (p) => { a.prep = `diminuindo ${Math.round(p * 100)}%`; pinta('baixo') }); a.prep = '' } catch (x) { T.A = T.A.filter((y) => y != a); T.erro = x.message }
    pinta('baixo');
  }
  async function manda() {
    if (T.ocup) return; const t = T.texto.trim(), A = T.A; if (!t && !A.length) return falha('Escreva a mensagem ou escolha uma foto.'); if (A.some((a) => a.prep)) return falha('Espere o vídeo terminar de ser preparado.');
    T.ocup = true; T.erro = ''; T.prog = ''; pinta('baixo'); const sobrou = [];
    try {
      const r = await o.fala(t, A.map(meta)); if (r.erro) throw new Error(r.msg); T.texto = ''; const x = q('textarea'); if (x) x.value = ''; let cheio = 0;
      for (let i = 0; i < A.length; i++) {
        const l = (r.arqs || [])[i]; if (!l) { cheio++; continue } let foi = 0;
        const diz = (p) => { T.prog = `Enviando arquivo ${i + 1} de ${A.length}${p ? `, ${Math.round(p * 100)}%` : ''}. Não feche a página.`; const g = q('.ppg'); if (g) g.textContent = T.prog }; diz(0);
        for (let k = 0; k < 2 && !foi; k++) try { await o.sobe(l, A[i].blob, diz); foi = 1 } catch (e) {} if (!foi) sobrou.push(A[i]);
      }
      if (A.length) try { await o.pronto() } catch (e) {} A.forEach((a) => { if (a.url && !sobrou.includes(a)) URL.revokeObjectURL(a.url) }); T.A = sobrou;
      T.erro = sobrou.length ? (sobrou.length == 1 ? 'Um arquivo não foi.' : sobrou.length + ' arquivos não foram.') + ' Toque em Enviar para tentar de novo.' : cheio ? 'O texto foi, mas não há espaço para ' + (cheio == 1 ? 'um arquivo.' : cheio + ' arquivos.') : '';
    } catch (x) { T.erro = /fetch|network|Failed|internet/i.test(x && x.message || '') ? 'Sem internet. Sua mensagem continua aqui, tente de novo.' : (x && x.message) || 'Não consegui mandar. Tente de novo.' }
    T.ocup = false; T.prog = ''; T.rola = null; T.novaDe = ''; T.ult = Date.now(); pinta('baixo'); await atualiza();
  }
  /* procura novidade: a cada 8 segundos enquanto a conversa anda, e cada vez mais devagar quando ninguém escreve */
  function atualiza() {
    if (T.buscando) return T.buscando; return T.buscando = (async () => { T.em = Date.now(); try { const r = await o.busca(T.d ? T.d.marca : ''); if (r && r.conversa) { const n = T.d ? T.d.conversa.length : 0; T.d = r; if (r.conversa.length != n) T.ult = Date.now(); if (vivo()) { if ((q('textarea') ? true : false) != (r.aberto !== false)) monta(T.el); else pinta() } if (o.mudou) o.mudou(r) } } catch (x) {} T.buscando = null })();
  }
  function agenda(ja) { clearTimeout(T.tm); if (!vivo()) return; const p = Date.now() - T.ult, ms = ja ? 0 : p < 18e4 ? 8e3 : p < 9e5 ? 2e4 : 6e4; T.tm = setTimeout(async () => { if (!vivo()) return; if (document.visibilityState != 'hidden' && !(T.el.getClientRects && !T.el.getClientRects().length)) await atualiza(); agenda() }, ms); if (T.tm.unref) T.tm.unref() }
  return { monta, vivo, atualiza, agenda, T, foco() { const t = q('textarea'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus() } }, para() { clearTimeout(T.tm); T.el = null } };
}
G.PAPO = { cria, foto, video, tapa, meta, estilo };
})(typeof window == 'undefined' ? globalThis : window);
