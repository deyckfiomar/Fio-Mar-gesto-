/* Fio-Mar Gestor — aparelhos.js (2.81.0; troca de senha na 2.82.0): aparelhos conectados na conta (só o dono) e troca da própria senha.
   Mostra quem está com o login aberto, avisa quando um aparelho novo entra e tira os outros.
   O servidor (apar_confere, a cada minuto) é quem descobre a entrada nova; aqui fica a tela, a faixa de aviso e o "fui eu".
   O nome do modelo é dito pelo próprio aparelho: serve de pista, não de prova. Nada vai para a tela sem ee(). */
(function (G) {
'use strict';
const $q = (s) => document.querySelector(s), ee = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = G.APAR = { L: null, pend: [], erro: '', sem: false, em: 0, ses: null }, TEMPO = 5 * 60e3;
const quando = (s) => { const d = new Date(s); if (!s || isNaN(d)) return ''; const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), k = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return (k == 0 ? 'hoje' : k == -1 ? 'ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })) + ' às ' + h };
const dias = (s) => Math.floor((Date.now() - new Date(s)) / 864e5);
const rede = (x) => /fetch|network|Failed|conex/i.test(String(x && x.message || x)) ? 'Sem internet. Tente de novo.' : 'Não consegui agora. Tente de novo.';
const podeVer = () => typeof SES != 'undefined' && SES && OF && SB && DONO();
const nomeDe = (a) => a.rapido ? 'Entrou e já saiu' : a.tipo;

/* modelo do aparelho, quando o navegador conta (Chrome no Android conta; iPhone não) */
let MODELO = null;
async function modelo() { if (MODELO != null) return MODELO; try { const d = navigator.userAgentData, r = d && d.getHighEntropyValues ? await d.getHighEntropyValues(['model']) : null; MODELO = String(r && r.model || '').slice(0, 40) } catch (x) { MODELO = '' } return MODELO }

/* "estou aberto aqui": anota o uso e recebe as entradas de outros aparelhos que ainda não foram confirmadas */
let OI = null;
async function oi() {
  if (X.sem || !podeVer() || OI) return; const ses = SES; X.em = Date.now(); X.ses = ses;
  OI = (async () => {
    try {
      const { data, error } = await SB.rpc('apar_oi', { p_nome: await modelo() });
      if (error) { if (/PGRST202|42883|Could not find/i.test((error.code || '') + ' ' + (error.message || ''))) X.sem = true; return }
      if (SES !== ses || !data || !data.dono) return;
      if (data.fora) return await fora();
      const antes = X.pend.map((a) => a.id).join(); X.pend = Array.isArray(data.pend) ? data.pend : [];
      if (X.pend.map((a) => a.id).join() != antes) { faixa(); if (S.v == 'aparelhos') carrega() }
    } catch (x) { /* sem internet: tenta na próxima */ } finally { OI = null }
  })();
  return OI
}
/* este aparelho foi tirado da conta: fecha o Gestor aqui. O que não foi salvo fica guardado neste aparelho para quando entrar de novo */
async function fora() {
  try { if (DIRTY) { await IDB.set(pk(), { data: JSON.parse(JSON.stringify(db)), base: verAt(), ts: Date.now() }); DIRTY = false } } catch (x) {}
  try { await SB.auth.signOut({ scope: 'local' }) } catch (x) {}
  X.pend = []; X.L = null; closeM(); await doOut(); toast('Este aparelho foi tirado da conta. Para usar de novo, entre com e-mail e senha.')
}

async function carrega() {
  if (!podeVer()) return;
  try { const { data, error } = await SB.rpc('apar_lista'); if (error) throw error; X.L = data && data.logins || []; X.erro = '' } catch (x) { X.erro = rede(x) }
  if (S.v == 'aparelhos') render(1)
}
G.aparAbre = function () { closeM(); X.erro = ''; go('aparelhos'); carrega() };
G.aparRecarrega = function () { X.erro = ''; X.L = null; render(1); carrega() };
G.aparFuiEu = async function (id) {
  const ids = id ? [id] : X.pend.map((a) => a.id); if (!ids.length) return;
  try { const { error } = await SB.rpc('apar_confirma', { p_ids: ids }); if (error) throw error } catch (x) { return toast('Não consegui confirmar. ' + rede(x)) }
  X.pend = X.pend.filter((a) => !ids.includes(a.id)); faixa(); toast('Entrada confirmada'); if (S.v == 'aparelhos') carrega()
};
/* tira todos os outros aparelhos deste login (o próprio login do Supabase faz isso). Este continua */
G.aparTira = async function (b) {
  if (b && !b.dataset.ok) { b.dataset.ok = 1; b.classList.add('dg'); b.textContent = 'Toque de novo para tirar os outros'; setTimeout(() => { if (b.isConnected !== false && b.dataset.ok && !b.disabled) { delete b.dataset.ok; b.textContent = 'Tirar os outros aparelhos' } }, 5000); return }
  if (b) { b.disabled = true; b.textContent = 'Tirando…' }
  try { const r = await SB.auth.signOut({ scope: 'others' }); if (r && r.error) throw r.error } catch (x) { if (b) { b.disabled = false; delete b.dataset.ok; b.textContent = 'Tirar os outros aparelhos' } return toast('Não consegui tirar. ' + rede(x)) }
  await avisosFora(); await carrega(); const eu = (X.L || []).find((l) => l.meu), sobrou = eu ? eu.ativos.filter((a) => !a.este).length : 0;
  toast(X.erro ? 'Pedido feito, mas não consegui conferir a lista. Abra de novo com internet.' : sobrou ? 'Não saíram todos. Tente de novo.' : 'Pronto: só este aparelho continua na conta')
};

/* aparelho tirado também deixa de receber os avisos do celular. Se for um aparelho do dono, o aviso volta quando ele entrar de novo */
async function avisosFora() {
  try {
    const r = 'serviceWorker' in navigator && navigator.serviceWorker.ready ? await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 3000))]) : null, s = r && r.pushManager ? await r.pushManager.getSubscription() : null;
    let q = SB.from('push_subs').delete().eq('email', String(SES.user.email || '').toLowerCase()); if (s) q = q.neq('endpoint', s.endpoint); await q
  } catch (x) {}
}

/* ---------- trocar a senha (dono e equipe, cada um a sua) ----------
   Uma ligação à parte confere a senha atual e faz a troca; o login deste aparelho só muda depois que deu certo.
   Com a senha trocada, o servidor derruba os outros aparelhos. A senha não é guardada em lugar nenhum. */
const corpoSenha = () => `<form id="snf" onsubmit="senhaTroca(event)" autocomplete="on"><p class="muted apm" style="margin-top:0">Login: ${ee(SES.user.email)}</p><input type="text" name="username" autocomplete="username" value="${ee(SES.user.email)}" hidden>
  <label>Senha de agora<input type="password" name="sna" autocomplete="current-password" autocapitalize="none" spellcheck="false" required></label>
  <label>Senha nova<input type="password" name="snn" autocomplete="new-password" autocapitalize="none" spellcheck="false" required></label><p class="muted apm">No mínimo 8 letras ou números. Uma frase comprida é melhor, e que você não use em outro lugar.</p>
  <label>Repita a senha nova<input type="password" name="snr" autocomplete="new-password" autocapitalize="none" spellcheck="false" required></label>
  <label class="aps"><input type="checkbox" onchange="senhaVe(this.checked)"> Mostrar as senhas</label>
  <p class="aper" id="sne" role="alert"></p><p class="muted apm">Os outros aparelhos saem da conta. Este continua.</p>
  <button class="pr apb" id="snb">Trocar a senha</button></form>`;
G.senhaAbre = function () { if (typeof SES == 'undefined' || !SES) return; $q('#modal').innerHTML = `<div class="ov psh-ov" onclick="if(event.target===this)closeM()"><div class="md psh" role="dialog" aria-modal="true" aria-label="Trocar a senha"><div class="psh-h"><h2>Trocar a senha</h2><button type="button" class="ib" aria-label="Fechar" onclick="closeM()">×</button></div>${corpoSenha()}</div></div>` };
G.senhaVe = function (v) { document.querySelectorAll('#snf [autocomplete$=password]').forEach((i) => { i.type = v ? 'text' : 'password' }) };
const erroSenha = (x, novo) => { const c = String(x && x.code || ''), m = String(x && x.message || x || ''), t = c + ' ' + m;
  if (/rate|too many|429/i.test(t) || x && x.status == 429) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (!novo && /invalid/i.test(t)) return 'A senha de agora não está certa.';
  if (novo && /same_password|different from/i.test(t)) return 'A senha nova precisa ser diferente da de agora.';
  if (novo && /weak|at least|characters|pwned/i.test(t)) return 'Senha fraca. Use uma mais comprida, com letras e números.';
  return /fetch|network|Failed|timeout/i.test(t) ? '' : 'Não consegui trocar. Tente de novo daqui a pouco.' };
let TROCANDO = false;
G.senhaTroca = async function (ev) {
  if (ev && ev.preventDefault) ev.preventDefault(); if (TROCANDO) return; const f = $q('#snf'); if (!f || !SES) return;
  const v = (n) => f.querySelector(`[name=${n}]`).value, a = v('sna'), n = v('snn'), b = $q('#snb'), diz = (t) => { const p = $q('#sne'); if (p) p.textContent = t };
  diz(''); if (!a) return diz('Escreva a senha de agora.'); if (n.length < 8) return diz('A senha nova precisa ter no mínimo 8 letras ou números.'); if (n !== v('snr')) return diz('As duas senhas novas não estão iguais.'); if (n === a) return diz('A senha nova precisa ser diferente da de agora.');
  if (n.toLowerCase() == String(SES.user.email || '').toLowerCase() || n.toLowerCase() == String(SES.user.email || '').split('@')[0].toLowerCase()) return diz('Não use o e-mail como senha.');
  const fim = (t) => { TROCANDO = false; if (b) { b.disabled = false; b.textContent = 'Trocar a senha' } diz(t) };
  TROCANDO = true; if (b) { b.disabled = true; b.textContent = 'Trocando…' }
  const uid = SES.user.id, email = SES.user.email; let L = null;
  try {
    if (DIRTY) await push();
    const c = cfg0(); L = window.supabase.createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'fm_troca_senha' } });
    const r = await L.auth.signInWithPassword({ email, password: a }); if (r.error) return fim(erroSenha(r.error) || 'Sem internet. A senha não mudou.');
    if (!r.data || !r.data.user || r.data.user.id !== uid) { await L.auth.signOut({ scope: 'local' }); return fim('Não consegui trocar. Tente de novo daqui a pouco.') }
  } catch (x) { return fim(erroSenha(x) || 'Sem internet. A senha não mudou.') }
  try {
    const u = await L.auth.updateUser({ password: n, current_password: a }); if (u.error) throw u.error
  } catch (x) { const t = erroSenha(x, 1); try { await L.auth.signOut({ scope: 'local' }) } catch (y) {} return fim(t || 'A internet caiu no meio da troca. Se a senha de agora parar de funcionar, use a nova.') }
  /* daqui em diante a senha já mudou */
  try { await L.auth.signOut({ scope: 'others' }) } catch (x) {}
  let s = null; try { const g = await L.auth.getSession(), k = g.data.session, r = await SB.auth.setSession({ access_token: k.access_token, refresh_token: k.refresh_token }); if (!r.error) s = r.data.session } catch (x) {}
  TROCANDO = false; f.reset && f.reset(); closeM();
  if (!s) { await doOut(); return toast('Senha trocada. Entre de novo com a senha nova.') }
  SES = s; X.ses = null; await avisosFora(); try { rtDesliga(); rtLiga() } catch (x) {}
  X.L = null; render(1); if (S.v == 'aparelhos') carrega();
  $q('#modal').innerHTML = `<div class="ov"><div class="md"><h2 style="margin-top:0">Senha trocada</h2><p>A senha nova já vale para ${ee(email)}. Só este aparelho continua na conta. Nos outros, o acesso acaba em até 1 hora, e para voltar precisa da senha nova.</p>${DONO() ? '<p class="muted">Pode chegar um aviso de entrada de agora: é desta troca. Se você tem outro login, a senha dele não mudou.</p>' : ''}<div class="bar"><span class="sp"></span><button type="button" class="pr" onclick="closeM()">Entendi</button></div></div></div>`
};

function cartao(a, meu) {
  const novo = !a.conf && !a.este, parado = a.saiu ? 0 : dias(a.uso);
  return `<div class="card apc${a.este ? ' eu' : novo ? ' nv' : ''}"><div class="aph"><b>${ee(nomeDe(a))}</b>${a.este ? '<span class="p" style="--c:#2E8B57">Este aparelho</span>' : novo ? '<span class="p" style="--c:#D97706">Não confirmado</span>' : ''}</div>
   ${a.nome ? `<p>Modelo informado: ${ee(a.nome)}</p>` : ''}<p>Entrou ${ee(quando(a.entrou))}</p>
   ${a.saiu ? (a.rapido ? '' : `<p>Saiu ${ee(quando(a.saiu))}</p>`) : a.este ? '<p>Em uso agora</p>' : `<p>Último uso ${ee(quando(a.uso))}${parado > 6 ? ` (parado há ${parado} dias)` : ''}</p>`}
   ${novo ? `<button type="button" class="apb" onclick="aparFuiEu('${/^[0-9a-f-]{36}$/.test(a.id) ? a.id : ''}')">Fui eu</button>` : ''}</div>`
}
V.aparelhos = function () {
  const cab = head({ ico: 'apar', kick: 'Segurança da conta', title: 'Aparelhos conectados' });
  if (X.sem) return cab + '<div class="card">Esta tela ainda não está pronta no servidor.</div>';
  if (!X.L) { if (!X.erro) setTimeout(() => { if (!X.L && !X.erro) carrega() }, 0); return cab + (X.erro ? `<div class="card"><p style="margin:0 0 10px">${ee(X.erro)}</p><button type="button" onclick="aparRecarrega()">Tentar de novo</button></div>` : '<div class="card">Carregando…</div>') }
  const av = typeof avEstado == 'function' ? avEstado() : '';
  return cab + (X.erro ? `<div class="card">${ee(X.erro)} A lista abaixo é a última que chegou.</div>` : '') + (av == 'off' || av == 'neg' ? `<div class="card apc nv"><p style="margin:0 0 8px">Os avisos estão desligados neste aparelho. Ligue para ele tocar quando alguém entrar na sua conta.</p><button type="button" class="apb" onclick="avAbre()">Ligar avisos</button></div>` : '') +
    X.L.map((l) => { const outros = l.ativos.filter((a) => !a.este).length;
      return sech(l.meu ? 'Sua conta' : 'Outro login de dono', String(l.ativos.length)) + `<p class="muted apm">${ee(l.email)}</p>` +
        (l.ativos.map((a) => cartao(a, l.meu)).join('') || '<p class="muted">Nenhum aparelho conectado.</p>') +
        (l.meu && outros ? `<div class="card"><button type="button" class="apt" onclick="aparTira(this)">Tirar os outros aparelhos</button><p class="muted apm">Só este continua. Nos outros, o Gestor fecha sozinho em poucos minutos. O acesso deles acaba de vez em até 1 hora.</p></div>` : '') +
        (!l.meu && l.ativos.length ? '<p class="muted apm">Para tirar aparelhos deste login, entre no Gestor com ele.</p>' : '') +
        (l.sairam.length ? `<details class="card apd"><summary>Já saíram (${l.sairam.length})</summary>${l.sairam.map((a) => cartao(a, l.meu)).join('')}</details>` : '') }).join('') +
    `<div class="card"><b>Não foi você?</b><p class="apm">Troque a senha: isso também tira os outros aparelhos. Só tirar não basta, porque quem sabe a senha entra de novo.</p><button type="button" class="apb" style="margin:0 0 14px" onclick="senhaAbre()">Trocar a senha</button>
     <b>O que esta tela não sabe</b><p class="apm">O lugar de onde a pessoa entrou e quem ela é. O modelo só aparece quando o próprio aparelho informa. A hora do último uso pode ter até 1 hora de diferença. Cada vez que alguém digita a senha conta como uma entrada, mesmo no mesmo celular.</p></div>`
};

/* faixa no alto de qualquer tela, até o dono responder */
function faixa() {
  const m = $q('#main'), v = $q('#apfx'); if (v) v.remove(); if (!m || !podeVer() || PEND || BLOQ || SEMOF || !X.pend.length || S.v == 'aparelhos') return;
  const a = X.pend[0], n = X.pend.length;
  m.insertAdjacentHTML('afterbegin', `<div class="card apfx" id="apfx" role="alert"><b>${n > 1 ? n + ' entradas novas na sua conta' : a.rapido ? 'Alguém entrou e já saiu da sua conta' : 'Um aparelho novo entrou na sua conta'}</b><p>${n > 1 ? 'A última: ' : ''}${a.rapido ? '' : ee(a.tipo) + (a.nome ? ' (' + ee(a.nome) + ')' : '') + ', '}${ee(quando(a.entrou))}${a.meu ? '' : ', no login ' + ee(a.login)}. Foi você?</p><div class="apfb"><button type="button" onclick="aparFuiEu()">${n > 1 ? 'Fui eu em todas' : 'Fui eu'}</button><button type="button" class="pr" onclick="aparAbre()">Ver aparelhos</button></div></div>`)
}
const _r = render;
G.render = render = function () {
  const x = _r.apply(this, arguments);
  try { if (typeof SES == 'undefined' || !SES) { X.pend = []; X.L = null; X.ses = null } else { faixa(); if (X.ses !== SES && podeVer()) { X.ses = SES; setTimeout(oi, 0) } } } catch (e) {}
  return x
};
setInterval(() => { if (document.visibilityState != 'hidden' && Date.now() - X.em > TEMPO - 5e3) oi() }, 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState == 'visible' && Date.now() - X.em > 60e3) oi() });

/* toque no aviso do celular: abre a tela */
let AP0 = false; try { const q = new URLSearchParams(location.search); if (q.get('apar')) { AP0 = true; history.replaceState(null, '', location.pathname + location.hash) } } catch (e) {}
if ('serviceWorker' in navigator && navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (ev) => { if (!(ev.data || {}).apar) return; if (podeVer()) { oi(); aparAbre() } else AP0 = true });
if (AP0) { const t = setInterval(() => { if (podeVer() && db.orders) { clearInterval(t); AP0 = false; aparAbre() } }, 400); setTimeout(() => clearInterval(t), 6e4) }

/* ---------- ligar no app: menu Mais e folha Sair ---------- */
ICO.apar = '<rect x="3" y="4" width="13" height="10" rx="1.5"/><path d="M7 18h5M9.5 14v4"/><rect x="15" y="9" width="6" height="11" rx="1.5"/>';
ICO.chav = '<circle cx="8" cy="15" r="4.5"/><path d="M11.3 11.7L20 3M16 7l3 3M13.5 9.5l2 2"/>';
if (!DONLY.includes('aparelhos')) DONLY.push('aparelhos');
if (typeof maisAcoes == 'function') { const _m = maisAcoes; G.maisAcoes = maisAcoes = function () { const r = _m.apply(this, arguments); if (DONO() && !X.sem) { const g = [...document.querySelectorAll('#modal .pgrid')].pop(); if (g) g.insertAdjacentHTML('beforeend', `<button type="button" onclick="aparAbre()">${svgi('apar')}<span>Aparelhos conectados</span></button>`) } return r } }
if (typeof sairSheet == 'function') { const _s = sairSheet; G.sairSheet = function () { const r = _s.apply(this, arguments), g = $q('#modal .osml'); if (g) g.insertAdjacentHTML('afterbegin', (DONO() && !X.sem ? `<button type="button" onclick="aparAbre()">${svgi('apar')}<span>Ver aparelhos conectados</span></button>` : '') + `<button type="button" onclick="senhaAbre()">${svgi('chav')}<span>Trocar a senha</span></button>`); return r } }
const st = document.createElement('style'); st.textContent = `
.apc{border-left:5px solid var(--ln)}.apc.eu{border-left-color:#2E8B57}.apc.nv{border-left-color:#D97706}.apc p{margin:3px 0 0;overflow-wrap:anywhere}.aph{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.aph b{font-size:18px}
.apb,.apt{width:100%;min-height:48px;margin:10px 0 0}.apt{margin:0}.apm{margin:4px 0 10px;overflow-wrap:anywhere}.apd>summary{cursor:pointer;min-height:32px}.apd .apc{border-width:0 0 0 5px;padding:6px 10px;margin:10px 0 0}
.aps{display:flex!important;align-items:center;gap:10px;min-height:44px;font-weight:400!important}.aps input{width:22px!important;height:22px;margin:0!important;flex:none}.aper{color:var(--bad);font-weight:600;margin:4px 0 8px;min-height:1.3em}
.apfx{border-left:6px solid #D97706}.apfx b{font-size:18px}.apfx p{margin:4px 0 10px;overflow-wrap:anywhere}.apfb{display:grid;grid-template-columns:1fr 1fr;gap:8px}.apfb button{margin:0;min-height:48px}
`; document.head.appendChild(st);
if (typeof SES != 'undefined' && SES) setTimeout(() => { try { render(1) } catch (e) {} }, 0);
})(window);
