/* Fio-Mar Gestor — aparelhos.js (2.81.0): aparelhos conectados na conta. Só o dono.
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
  await carrega(); const eu = (X.L || []).find((l) => l.meu), sobrou = eu ? eu.ativos.filter((a) => !a.este).length : 0;
  toast(X.erro ? 'Pedido feito, mas não consegui conferir a lista. Abra de novo com internet.' : sobrou ? 'Não saíram todos. Tente de novo.' : 'Pronto: só este aparelho continua na conta')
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
    `<div class="card"><b>Não foi você?</b><p class="apm">Tire os outros aparelhos e troque a senha logo depois. Só tirar não basta: quem sabe a senha entra de novo.</p>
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
if (!DONLY.includes('aparelhos')) DONLY.push('aparelhos');
if (typeof maisAcoes == 'function') { const _m = maisAcoes; G.maisAcoes = maisAcoes = function () { const r = _m.apply(this, arguments); if (DONO() && !X.sem) { const g = [...document.querySelectorAll('#modal .pgrid')].pop(); if (g) g.insertAdjacentHTML('beforeend', `<button type="button" onclick="aparAbre()">${svgi('apar')}<span>Aparelhos conectados</span></button>`) } return r } }
if (typeof sairSheet == 'function') { const _s = sairSheet; G.sairSheet = function () { const r = _s.apply(this, arguments); if (DONO() && !X.sem) { const g = $q('#modal .osml'); if (g) g.insertAdjacentHTML('afterbegin', `<button type="button" onclick="aparAbre()">${svgi('apar')}<span>Ver aparelhos conectados</span></button>`) } return r } }
const st = document.createElement('style'); st.textContent = `
.apc{border-left:5px solid var(--ln)}.apc.eu{border-left-color:#2E8B57}.apc.nv{border-left-color:#D97706}.apc p{margin:3px 0 0;overflow-wrap:anywhere}.aph{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.aph b{font-size:18px}
.apb,.apt{width:100%;min-height:48px;margin:10px 0 0}.apt{margin:0}.apm{margin:4px 0 10px;overflow-wrap:anywhere}.apd>summary{cursor:pointer;min-height:32px}.apd .apc{border-width:0 0 0 5px;padding:6px 10px;margin:10px 0 0}
.apfx{border-left:6px solid #D97706}.apfx b{font-size:18px}.apfx p{margin:4px 0 10px;overflow-wrap:anywhere}.apfb{display:grid;grid-template-columns:1fr 1fr;gap:8px}.apfb button{margin:0;min-height:48px}
`; document.head.appendChild(st);
if (typeof SES != 'undefined' && SES) setTimeout(() => { try { render(1) } catch (e) {} }, 0);
})(window);
