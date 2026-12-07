/* Fio-Mar Gestor — esquemas.js (2.54.0): módulo Esquemas Elétricos
   Carregado só ao abrir o módulo (esq.js). Dados no Supabase (tabelas esq_*, por oficina, com RLS),
   arquivos no bucket privado "esquemas" (link assinado). Cópia no aparelho (IndexedDB) para usar sem internet.
   Telas: esq (busca e lista), esqv (visualizador). O cadastro fica no esquemas-adm.js.
   Os esquemas são enviados pela própria oficina; nenhum esquema de fabricante vem no código. */
(function (G) {
  'use strict';
  const $q = (s) => document.querySelector(s);
  const sheet = (tit, body) => { $('#modal').innerHTML = `<div class="ov psh-ov"><div class="md psh" role="dialog" aria-modal="true" aria-label="${e(tit)}"><div class="psh-h"><h2>${tit}</h2><button type="button" class="ib" aria-label="Fechar" onclick="closeM()">×</button></div>${body}</div></div>` };
  const meu = () => (typeof SES != 'undefined' && SES && SES.user && SES.user.id) || '';
  const online = () => navigator.onLine !== false;
  const semNet = (x) => !online() || /fetch|network|internet|Failed/i.test(String((x && (x.message || x)) || ''));
  const msgErro = (x) => semNet(x) ? 'Sem internet agora.' : 'O servidor não respondeu (' + String((x && x.message) || x || 'erro').slice(0, 80) + ').';
  const res = async (p) => { const { data, error } = await p; if (error) throw error; return data };
  const ICON = (k) => svgi(k);
  const natural = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { numeric: true, sensitivity: 'base' });
  const ANO = new Date().getFullYear();

  /* ícones do módulo */
  Object.assign(ICO, {
    esqstar: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    esqoff: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    esqok: '<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 12 4 4 0 0 0 6 19.8z"/><path d="m9 14 2 2 4-4"/>',
    esqfus: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 6h4M10 18h4M12 9v6"/>',
    esqfio: '<path d="M3 7c4 0 4 10 8 10s4-10 8-10"/><circle cx="3" cy="7" r="1.5"/><circle cx="21" cy="7" r="1.5"/>',
    esqpin: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    esqfull: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    esqlua: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    esqsol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    esqmais: '<circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M20 20l-3.5-3.5"/>',
    esqmenos: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-3.5-3.5"/>',
    esqgira: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>',
    esqcel: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M18 12h.01"/>',
    esqcar: ICO.vehicles || '',
    esqdots: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    esqger: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    esqup: '<path d="M12 20V9"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/>',
    esqx: '<path d="M6 6l12 12M18 6 6 18"/>',
    esqnota: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  });

  /* ---------- CSS do módulo (prefixo esq-) ---------- */
  if (!$q('#esq-css')) {
    const st = document.createElement('style'); st.id = 'esq-css';
    st.textContent = `
.esq-box{font-size:16px}
.esq-busca{position:relative;margin:0 0 12px}
.esq-busca input{width:100%;min-height:52px;font-size:17px;padding:0 14px 0 46px;border-radius:14px}
.esq-busca svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;opacity:.7;pointer-events:none}
.esq-casc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px}
.esq-casc label{display:flex;flex-direction:column;gap:4px;font-size:14px;font-weight:600;margin:0}
.esq-casc select{min-height:50px;font-size:16px}
.esq-casc .esq-limpa{grid-column:1/-1;justify-self:start}
.esq-bt{min-height:48px;font-size:16px}
.esq-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
.esq-chips::-webkit-scrollbar{display:none}
.esq-chips button{flex:none;min-height:44px;border-radius:22px;padding:0 16px;font-size:15px;white-space:nowrap}
.esq-chips button.on{background:#E67E22;color:#fff;border-color:#E67E22}
.esq-chips button small{opacity:.8;margin-left:6px;font-weight:700}
.esq-lista{display:grid;gap:10px}
.esq-it{display:flex;gap:12px;align-items:center;min-height:72px;padding:10px 12px;border:1px solid var(--ln);border-radius:14px;background:var(--card,transparent);cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.esq-it:active{transform:scale(.99)}
.esq-th{width:64px;height:64px;border-radius:10px;flex:none;object-fit:cover;background:var(--ln);display:flex;align-items:center;justify-content:center;overflow:hidden}
.esq-th svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.8;opacity:.55}
.esq-th img{width:100%;height:100%;object-fit:cover}
.esq-it .esq-tx{flex:1;min-width:0}
.esq-it b{display:block;font-size:16px;line-height:1.25;overflow-wrap:anywhere}
.esq-it small{display:block;font-size:14px;opacity:.8;margin-top:3px;overflow-wrap:anywhere}
.esq-bdg{display:flex;flex-direction:column;gap:6px;align-items:center;flex:none}
.esq-bdg svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2}
.esq-bdg .fav svg{fill:#F5B700;stroke:#C98200}
.esq-bdg .off{color:#2E8B57}
.esq-vcard{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;border:2px solid #E67E22;margin:0 0 12px}
.esq-vcard svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.8;flex:none}
.esq-vcard b{font-size:17px;display:block}
.esq-vcard small{font-size:14px;opacity:.8}
.esq-vcard .sp{flex:1}
.esq-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 12px}
.esq-seg button{min-height:48px;font-size:15px;padding:0 6px;line-height:1.15}
.esq-seg button.on{background:#E67E22;color:#fff;border-color:#E67E22}
.esq-msg{padding:18px 16px;border-radius:14px;border:1px dashed var(--ln);font-size:16px;line-height:1.45}
.esq-msg.erro{border-style:solid;border-color:#B4472E}
.esq-msg .bar{margin-top:12px}
.esq-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:18px 0 8px}
.esq-h h2{font-size:18px;margin:0}
.esq-h small{font-size:14px;opacity:.8}
.esq-res-tipo{font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#E67E22}
.esq-fio{display:inline-block;width:30px;height:16px;border-radius:8px;vertical-align:middle;border:1px solid rgba(127,127,127,.6);background:linear-gradient(180deg,var(--a) 0 34%,var(--b) 34% 66%,var(--a) 66%);flex:none}
.esq-fio.liso{background:var(--a)}
.esq-fio.q{background:repeating-linear-gradient(45deg,transparent 0 4px,rgba(127,127,127,.5) 4px 6px)}
.esq-cor{display:inline-flex;align-items:center;gap:8px;font-weight:700;white-space:nowrap}
.esq-tab{width:100%;border-collapse:collapse;font-size:16px}
.esq-tab th,.esq-tab td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--ln);vertical-align:top}
.esq-tab th{font-size:13px;text-transform:uppercase;letter-spacing:.03em;opacity:.75}
.esq-con{border:1px solid var(--ln);border-radius:14px;padding:12px;margin:0 0 12px}
.esq-con h3{margin:0;font-size:17px}
.esq-con .esq-loc{font-size:14px;opacity:.8;margin:2px 0 6px}
.esq-pino{display:grid;grid-template-columns:52px 1fr;gap:4px 10px;padding:10px 0;border-top:1px solid var(--ln)}
.esq-pino .n{grid-row:span 3;font-size:20px;font-weight:800;text-align:center;align-self:center;border-radius:10px;border:2px solid var(--ln);min-height:48px;display:flex;align-items:center;justify-content:center}
.esq-pino .f{font-size:16px}
.esq-pino .v{font-size:15px;opacity:.9}
.esq-cx{border:1px solid var(--ln);border-radius:14px;padding:12px;margin:0 0 12px}
.esq-cx h3{margin:0 0 2px;font-size:17px}
.esq-fus{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--ln);font-size:16px}
.esq-fus .p{font-weight:800;min-width:48px;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;border:2px solid var(--ln)}
.esq-fus .a{display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap}
.esq-fus .a i{width:14px;height:22px;border-radius:3px;border:1px solid rgba(127,127,127,.7);display:inline-block}
.esq-fus.hl{background:rgba(230,126,34,.14);border-radius:10px}
.esq-rl{font-size:12px;font-weight:800;padding:2px 8px;border-radius:8px;background:#2F6FB0;color:#fff;margin-right:6px}
/* visualizador em modo foco (2.57): ocupa a tela toda, barras finas por cima do desenho e gaveta de conectores */
body.esq-foco #nav,body.esq-foco #bnav,body.esq-foco #ver{display:none!important}
body.esq-foco{overflow:hidden}
body.esq-foco #main.vt{animation:none}
.esq-vw{--bg:#131416;--sf:#1E2023;--ink:#ECEDEE;--mut:#9A9FA6;--ln:#33363C;--ac:#F5B700;--on:#17181A;color-scheme:dark;position:fixed;inset:0;z-index:18;display:flex;flex-direction:column;background:#131416;color:#ECEDEE;font-size:16px;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.esq-area{position:relative;flex:1;min-height:0;min-width:0}
.esq-stage{position:absolute;inset:0;overflow:hidden;background:#26272B;touch-action:none;user-select:none;-webkit-user-select:none}
.esq-stage.noite{background:#000}
.esq-pan{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.esq-pan canvas,.esq-pan img{display:block;max-width:none;background:#fff;-webkit-user-drag:none}
.esq-pan .esq-det{position:absolute;pointer-events:none}
.esq-pins{position:absolute;left:0;top:0;pointer-events:none}
.esq-mk{position:absolute;transform:translate(-50%,-100%) scale(var(--is,1));transform-origin:50% 100%;pointer-events:auto;min-width:34px;height:34px;border-radius:17px 17px 17px 4px;background:#E67E22;color:#fff;font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);padding:0 6px;margin:0;width:auto}
.esq-over{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#fff;font-size:16px;text-align:center;padding:20px;background:rgba(0,0,0,.35)}
.esq-over .bar{justify-content:center}
.esq-vbar{position:absolute;left:0;right:0;z-index:3;display:flex;align-items:center;gap:6px;padding:8px 10px;transition:opacity .18s,transform .18s}
.esq-vbar.top{top:0;padding-bottom:16px;background:linear-gradient(180deg,rgba(19,20,22,.96) 0,rgba(19,20,22,.88) 68%,rgba(19,20,22,0))}
.esq-vbar.bot{bottom:0;padding-top:16px;background:linear-gradient(0deg,rgba(19,20,22,.96) 0,rgba(19,20,22,.88) 68%,rgba(19,20,22,0))}
.esq-vbar .t{flex:1;min-width:0;padding:0 2px}
.esq-vbar .t b{display:block;font-size:17px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.esq-vbar .t small{display:flex;align-items:center;gap:5px;font-size:14px;color:var(--mut);white-space:nowrap;overflow:hidden}
.esq-vbar .t small span{overflow:hidden;text-overflow:ellipsis}
.esq-vbar .t small svg{width:16px;height:16px;flex:none;fill:none;stroke:#3CB371;stroke-width:2}
.esq-vbar .sp{flex:1}
.esq-ib{min-width:48px;min-height:48px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;flex:none}
.esq-ib svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2}
.esq-vw .esq-ib{width:48px;background:rgba(255,255,255,.07);color:#ECEDEE;border:1px solid rgba(255,255,255,.1);margin:0}
.esq-vw .esq-ib.on{background:#E67E22;color:#fff;border-color:#E67E22}
.esq-ib.fav svg{fill:#F5B700;stroke:#C98200}
.esq-pg2{display:inline-flex;align-items:center;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1)}
.esq-pg2[hidden]{display:none}
.esq-vw .esq-pg2 .esq-ib{background:none;border:0;font-size:26px;font-weight:700;line-height:1}
.esq-pg2 span{min-width:52px;text-align:center;font-weight:700;font-size:16px;font-variant-numeric:tabular-nums}
.esq-pbt{min-height:48px;border-radius:24px;padding:0 16px 0 13px;display:inline-flex;align-items:center;gap:8px;font-size:16px;font-weight:700;background:#E67E22;color:#fff;border:0;flex:none;width:auto;margin:0}
.esq-pbt svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
.esq-pbt small{background:rgba(0,0,0,.22);border-radius:10px;padding:1px 8px;font-size:14px}
.esq-vw.gav .esq-pbt{background:rgba(255,255,255,.14)}
.esq-vw .esq-pg2 .esq-ib{width:44px;min-width:44px}
@media (max-width:430px){#esq-bfull{display:none}}
@media (max-width:380px){.esq-pbt .l{display:none}.esq-pbt{padding:0 13px}}
.esq-chip2{position:absolute;z-index:3;min-height:44px;border-radius:22px;padding:0 16px;font-size:15px;font-weight:700;display:inline-flex;align-items:center;gap:7px;background:rgba(19,20,22,.9);color:#fff;border:1px solid rgba(255,255,255,.2);width:auto;margin:0;transition:opacity .18s}
.esq-chip2 svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2}
.esq-chip2[hidden]{display:none}
.esq-fit{right:10px;bottom:76px}
.esq-osb{left:50%;transform:translateX(-50%);top:74px;white-space:nowrap}
.esq-osb.ok{background:#2E7D4F;border-color:#2E7D4F}
.esq-vw.limpo .esq-vbar,.esq-vw.limpo .esq-chip2{opacity:0;pointer-events:none}
.esq-vw.limpo .esq-vbar.top{transform:translateY(-10px)}
.esq-vw.limpo .esq-vbar.bot{transform:translateY(10px)}
.esq-dica{position:absolute;left:50%;bottom:80px;transform:translateX(-50%);z-index:4;background:#E67E22;color:#fff;padding:10px 16px;border-radius:22px;font-size:16px;font-weight:700;pointer-events:none;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.esq-br{display:flex;align-items:center;gap:12px;font-size:16px;padding:4px 2px}
.esq-br svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;flex:none}
.esq-br input{flex:1;min-height:44px}
/* gaveta: conectores, anotações e informações */
.esq-gav{flex:none;height:0;overflow:hidden;display:flex;flex-direction:column;background:#1B1C1F;border-top:1px solid rgba(255,255,255,.1);container-type:inline-size;transition:height .2s ease}
.esq-vw.gav .esq-gav{height:56%}
.esq-vw.gav.alto .esq-gav{height:88%}
.esq-gav-h{flex:none;position:relative;display:flex;align-items:center;gap:8px;padding:20px 10px 8px}
.esq-gav-h .pega{position:absolute;left:50%;top:0;transform:translateX(-50%);width:96px;height:22px;min-height:0;border:0;background:none;padding:0;margin:0;cursor:grab;touch-action:none}
.esq-gav-h .pega::before{content:'';position:absolute;left:50%;top:8px;transform:translateX(-50%);width:40px;height:5px;border-radius:3px;background:rgba(255,255,255,.32)}
.esq-gav-h .esq-seg{flex:1;margin:0}
.esq-gav-b{flex:1;min-height:0;overflow:auto;padding:4px 12px 20px;overscroll-behavior:contain}
@media (orientation:landscape) and (min-width:600px){
  .esq-vw{flex-direction:row}
  .esq-gav{height:auto!important;width:0;border-top:0;border-left:1px solid rgba(255,255,255,.1);transition:width .2s ease}
  .esq-vw.gav .esq-gav{width:min(44%,480px)}
  .esq-gav-h{padding-top:10px}
  .esq-gav-h .pega{display:none}
}
/* pinos em tabela */
.esq-pfil{position:relative;margin:2px 0 12px}
.esq-pfil input{width:100%;min-height:48px;font-size:16px;padding:0 12px 0 42px;border-radius:12px}
.esq-pfil svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;opacity:.65;pointer-events:none}
.esq-cn{margin:0 0 16px}
.esq-cn h3{display:flex;align-items:baseline;gap:8px;margin:0 0 2px;font-size:16px;line-height:1.3}
.esq-cn h3 .c{color:#F0A35C;font-weight:800;flex:none}
.esq-cn h3 .nm{min-width:0;overflow-wrap:anywhere}
.esq-cn h3 small{margin-left:auto;font-size:14px;color:var(--mut);font-weight:600;white-space:nowrap}
.esq-cn .loc{font-size:14px;color:var(--mut);margin:0 0 6px}
.esq-pt{border:1px solid var(--ln);border-radius:12px;overflow:hidden}
.esq-pr{display:grid;grid-template-columns:40px 96px minmax(0,1fr);align-items:center;gap:0 10px;min-height:48px;padding:6px 10px;border-top:1px solid var(--ln);font-size:16px}
.esq-pr:first-child{border-top:0}
.esq-pr.hd{min-height:0;padding:7px 10px;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--mut);background:rgba(255,255,255,.03)}
.esq-pr .n{font-weight:800;font-size:17px;text-align:center;font-variant-numeric:tabular-nums}
.esq-pr .c{min-width:0;overflow:hidden}
.esq-pr .c .esq-cor{gap:6px;font-size:15px;white-space:normal}
.esq-pr .c .esq-fio{width:22px;height:12px}
.esq-pr .f{min-width:0;overflow-wrap:anywhere;line-height:1.3}
.esq-pr .f small{display:block;font-size:15px;color:#F0A35C;font-weight:600;margin-top:1px}
.esq-pr .v{display:none}
.esq-pr.hl{background:rgba(230,126,34,.18);box-shadow:inset 3px 0 0 #E67E22}
.esq-pr[hidden],.esq-cn[hidden]{display:none}
@container (min-width:560px){
  .esq-pr{grid-template-columns:48px 120px minmax(0,1fr) minmax(0,1fr)}
  .esq-pr .f small{display:none}
  .esq-pr .v{display:block;color:#F0A35C;font-weight:600;overflow-wrap:anywhere}
}
.esq-nota{display:flex;gap:10px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--ln);font-size:16px}
.esq-nota .mk{flex:none;min-width:34px;height:34px;border-radius:17px;background:#E67E22;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
.esq-nota .tx{flex:1;min-width:0;overflow-wrap:anywhere;white-space:pre-wrap}
.esq-nota small{display:block;opacity:.75;font-size:13px;margin-top:4px}
.esq-form textarea{width:100%;min-height:90px;font-size:16px}
.esq-leg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.esq-leg div{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln);border-radius:12px;font-size:16px;min-height:48px}
.esq-leg b{min-width:28px}
@media (max-width:380px){.esq-casc{gap:8px}}
/* tela inicial (2.57): busca com "Gerenciar", carros com a sigla da marca */
.esq-brow{display:flex;gap:8px;margin:0 0 12px}
.esq-brow .esq-busca{flex:1;min-width:0;margin:0}
.esq-ger{flex:none;min-height:52px;width:auto;padding:0 14px;border-radius:14px;display:inline-flex;align-items:center;gap:8px;font-size:16px;font-weight:700;margin:0}
.esq-ger svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
@media (max-width:390px){.esq-ger span{display:none}.esq-ger{width:52px;justify-content:center;padding:0}}
.esq-gm{display:grid;gap:10px}
.esq-gm>button{min-height:60px;font-size:17px;font-weight:700;display:flex;align-items:center;gap:14px;text-align:left;padding:8px 16px;border-radius:14px;width:100%;margin:0}
.esq-gm>button svg{width:24px;height:24px;flex:none;fill:none;stroke:currentColor;stroke-width:2}
.esq-gm>button small{display:block;font-size:14px;opacity:.78;font-weight:500;margin-top:2px}
.esq-gm .esq-zm{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.esq-gm .esq-zm button{min-height:52px;font-size:16px;font-weight:700;width:100%;margin:0;display:flex;align-items:center;justify-content:center;gap:8px}
.esq-gm .esq-zm svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
.esq-mca{font-family:'Barlow Condensed',Barlow,sans-serif;font-weight:700;font-size:21px;letter-spacing:.03em;color:#fff;background:var(--mc,#555)!important;opacity:1}
.esq-it.vazio{opacity:.62}
.esq-it.vazio .esq-mca{filter:grayscale(.6)}
.esq-vcard .esq-mca{width:48px;height:48px;font-size:18px;border-radius:10px}
.esq-vcard .esq-ib{border-radius:12px}
.esq-vcard .esq-troca{min-height:44px;flex:none;width:auto;margin:0;padding:0 14px;font-size:15px}
.esq-vcard .esq-ib.ok{color:#2E8B57}
.esq-seg button small{margin-left:6px;font-weight:800;font-size:14px;opacity:.85}
.esq-mig{display:flex;flex-wrap:wrap;align-items:center;gap:2px 4px;margin:0 0 10px;font-size:16px}
.esq-mig button{min-height:48px;width:auto;margin:0;padding:0 8px;background:none;border:0;color:#E67E22;font-weight:700;font-size:16px;text-decoration:underline;text-underline-offset:3px}
.esq-mig span{color:var(--mut);font-weight:700}
.esq-mig b{padding:0 8px;font-size:16px}
.esq-fabs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:0 0 16px}
.esq-fab{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-height:132px;padding:14px;margin:0;width:100%;text-align:left;border-radius:16px;border:1px solid var(--ln);background:var(--sf);color:var(--ink)}
.esq-fab .esq-th{width:56px;height:56px;border-radius:12px;font-size:20px}
.esq-fab b{font-size:17px;line-height:1.2;overflow-wrap:anywhere}
.esq-fab small{font-size:14px;color:var(--mut);line-height:1.3}
.esq-fab.vazio{opacity:.62}
.esq-chev{flex:none;width:10px;height:10px;border-right:2px solid var(--mut);border-top:2px solid var(--mut);transform:rotate(45deg);margin:0 6px 0 auto}
.esq-anos{margin:0 0 6px}
.esq-anos button{min-height:48px}
.esq-seg.rola{display:flex;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.esq-seg.rola::-webkit-scrollbar{display:none}
.esq-seg.rola button{flex:1 0 auto;padding-left:14px;padding-right:14px;white-space:nowrap}
/* 2.58: dados técnicos dos componentes */
.esq-cps{display:grid;gap:10px;margin:0 0 14px}
.esq-cp{border:1px solid var(--ln);border-radius:14px;background:var(--sf);overflow:hidden}
.esq-cp[hidden]{display:none}
.esq-cp>summary{list-style:none;display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 14px;cursor:pointer;font-size:16px;font-weight:700}
.esq-cp>summary::-webkit-details-marker{display:none}
.esq-cp>summary::after{content:'';width:9px;height:9px;border-right:2px solid var(--mut);border-bottom:2px solid var(--mut);transform:rotate(45deg);margin:-4px 4px 0 auto;flex:none;transition:transform .15s}
.esq-cp[open]>summary::after{transform:rotate(-135deg);margin-top:4px}
.esq-cp .sg{flex:none;min-width:54px;height:36px;padding:0 8px;border-radius:9px;background:#E67E22;color:#fff;font-family:'Barlow Condensed',Barlow,sans-serif;font-size:19px;font-weight:700;letter-spacing:.03em;display:inline-flex;align-items:center;justify-content:center}
.esq-cp .sg.vz{background:rgba(230,126,34,.16);color:#E67E22}
.esq-cp .sg svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2}
.esq-cp .nm{flex:1;min-width:0;line-height:1.25;overflow-wrap:anywhere}
.esq-cp summary small{flex:none;font-size:14px;color:var(--mut);font-weight:600}
.esq-cpb{padding:0 14px 14px}
.esq-cpb h4{margin:12px 0 6px;font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}
.esq-kv{border:1px solid var(--ln);border-radius:10px;overflow:hidden}
.esq-kvl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 12px;align-items:center;min-height:46px;padding:7px 12px;border-top:1px solid var(--ln);font-size:16px;line-height:1.3}
.esq-kvl:first-child{border-top:0}
.esq-kvl span{overflow-wrap:anywhere}
.esq-kvl b{color:#E67E22;font-weight:700;overflow-wrap:anywhere;text-align:right}
.esq-vw .esq-kvl b{color:#F0A35C}
.esq-kvl.hl,.esq-tbc tr.hl td{background:rgba(230,126,34,.16)}
.esq-tbw{overflow-x:auto;border:1px solid var(--ln);border-radius:10px}
.esq-tbc{width:100%;border-collapse:collapse;font-size:16px;font-variant-numeric:tabular-nums}
.esq-tbc th{text-align:left;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);padding:8px 10px;background:rgba(127,127,127,.06);white-space:nowrap}
.esq-tbc td{padding:9px 10px;border-top:1px solid var(--ln);white-space:nowrap}
.esq-tbc td:not(:first-child){color:#E67E22;font-weight:600}
.esq-vw .esq-tbc td:not(:first-child){color:#F0A35C}
.esq-cpn{margin:10px 0 0;font-size:15px;color:var(--mut);font-style:italic;line-height:1.35}
.esq-cpf{margin-top:12px;min-height:44px}
.esq-cpa{display:flex;flex-wrap:wrap;gap:8px}.esq-cpa .esq-cpf{min-height:48px}
.esq-cpdica{font-size:14px;margin:10px 0 0}.esq-cpdica .esq-mi{color:#E67E22;opacity:1}
.esq-mi{display:inline-block;width:18px;height:18px;margin-left:6px;vertical-align:-3px;flex:none;background:currentColor;opacity:.75;-webkit-mask:var(--esq-mi) center/contain no-repeat;mask:var(--esq-mi) center/contain no-repeat}
:root{--esq-mi:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Crect x='5' y='2' width='14' height='20' rx='2'/%3E%3Crect x='8' y='5' width='8' height='5' rx='1'/%3E%3Ccircle cx='12' cy='16' r='2.5'/%3E%3C/svg%3E")}
[data-med]{cursor:pointer}
[data-med]:focus-visible{outline:2px solid #E67E22;outline-offset:-2px}
.esq-med{font-size:16px}
.esq-med .it{margin:0 0 10px;font-weight:700;overflow-wrap:anywhere}
.esq-med .ref{display:grid;gap:2px;padding:12px 14px;border:1px solid var(--ln);border-radius:12px;margin:0 0 12px}
.esq-med .ref small{font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}
.esq-med .ref b{font-size:20px;color:#E67E22;overflow-wrap:anywhere}
.esq-med .ref span{font-size:15px;color:var(--mut)}
.esq-med .in{display:grid;gap:6px;font-weight:600;margin:0 0 12px}
.esq-med .cx{display:flex;align-items:center;gap:10px}
.esq-med .cx input{flex:1;min-width:0;min-height:56px;font-size:24px;font-weight:700;font-variant-numeric:tabular-nums}
.esq-med .cx span{font-size:20px;font-weight:800;min-width:40px}
.esq-med .res{min-height:56px;border-radius:12px;padding:10px 14px;display:flex;flex-direction:column;justify-content:center;gap:2px;font-size:18px;border:1px dashed var(--ln)}
.esq-med .res:empty{border-color:transparent}
.esq-med .res small{font-size:15px;font-weight:600}
.esq-med .res.ok{background:rgba(46,139,87,.16);border:1px solid #2E8B57;color:#1f7a4a}
.esq-med .res.lim{background:rgba(201,130,0,.16);border:1px solid #C98200;color:#9a6400}
.esq-med .res.baixo,.esq-med .res.alto{background:rgba(194,65,42,.15);border:1px solid #C2412A;color:#B4472E}
.esq-med .res.un{border:1px solid var(--ln)}
[data-theme=dark] .esq-med .res.ok{color:#6fd39b}[data-theme=dark] .esq-med .res.lim{color:#f2c04f}[data-theme=dark] .esq-med .res.baixo,[data-theme=dark] .esq-med .res.alto{color:#ff8d73}
.esq-med .dica{font-size:14px;margin:12px 0 0}
.esq-med .fio{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 6px;font-weight:700}
.esq-med .fio .esq-seg2{margin:0}.esq-med .fio .esq-seg2 button{min-height:44px;padding:0 14px}
.esq-med .fiod{font-size:14px;margin:0 0 12px}.esq-med .fiod.aviso{color:#B4472E;font-weight:700}[data-theme=dark] .esq-med .fiod.aviso{color:#ff8d73}
.esq-med .hist{font-size:15px;margin:10px 0 0}.esq-med .hist .ok{color:#2E8B57}.esq-med .hist .fo{color:#C2412A}
.esq-dg{margin:8px 0 6px;border:1px solid var(--ln);border-left:4px solid #E67E22;border-radius:12px;background:rgba(230,126,34,.05)}
.esq-dg>summary{list-style:none;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px;cursor:pointer}
.esq-dg>summary::-webkit-details-marker{display:none}
.esq-dgi{flex:none;display:inline-flex;color:#E67E22}.esq-dgi svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
.esq-dg .tx,.esq-dgt .tx{flex:1;min-width:0;display:grid;line-height:1.25}.esq-dg .tx b,.esq-dgt .tx b{font-size:16px}.esq-dg .tx small,.esq-dgt .tx small{font-size:14px;color:var(--mut);overflow-wrap:anywhere}
.esq-dgm{flex:none;font-size:13px;font-weight:800;padding:3px 9px;border-radius:10px;white-space:nowrap}
.esq-dgm.ok{background:rgba(46,139,87,.16);color:#2E8B57}.esq-dgm.fo{background:rgba(194,65,42,.15);color:#C2412A}.esq-dgm.inc{background:rgba(201,130,0,.16);color:#9a6400}
[data-theme=dark] .esq-dgm.ok{color:#6fd39b}[data-theme=dark] .esq-dgm.fo{color:#ff8d73}[data-theme=dark] .esq-dgm.inc{color:#f2c04f}
.esq-dgb{padding:0 12px 12px}
.esq-dgr{display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 4px;border-top:1px solid var(--ln)}
.esq-dgr.med{cursor:pointer}.esq-dgr.med:active{background:rgba(230,126,34,.1)}
.esq-dgr .pn{flex:none;min-width:52px;display:grid;justify-items:center;font-size:12px;font-weight:700;color:var(--mut);line-height:1.1}.esq-dgr .pn b{font-size:20px;color:var(--tx,inherit)}
.esq-dgr .fn{flex:1;min-width:0;display:grid;font-size:16px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}.esq-dgr .fn small{font-size:14px;font-weight:500;color:var(--mut)}
.esq-dgr .esq-fio{width:22px;height:12px}
.esq-dgf{display:flex;align-items:flex-start;gap:8px;margin:8px 0 0;font-size:15px;font-weight:600}.esq-dgf svg{width:20px;height:20px;flex:none;fill:none;stroke:#E67E22;stroke-width:2}.esq-dgf span{display:grid}.esq-dgf small{font-weight:500;color:var(--mut);font-size:14px}
.esq-cpb>.esq-dgf{margin:0 0 10px}
.esq-dgd{font-size:14px;margin:8px 0 0}
.esq-dga{margin-top:10px;min-height:44px}
.esq-dgt{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;margin:0 0 10px;border:1px solid var(--ln);border-left:4px solid #E67E22;border-radius:12px}
.esq-dgt .sm{min-height:44px}.esq-dgt.ok .tx small{color:#2E8B57}.esq-dgt.aviso{border-left-color:#C2412A;background:rgba(194,65,42,.07)}.esq-dgt.aviso .tx small{color:#B4472E;font-weight:700}
[data-theme=dark] .esq-dgt.ok .tx small{color:#6fd39b}[data-theme=dark] .esq-dgt.aviso .tx small{color:#ff8d73}
.esq-dgt.liga .sm{flex:1 1 auto}
.esq-dgh{margin:10px 0 2px;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
.esq-pp{display:inline-block;width:max-content;font-style:normal;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;padding:1px 7px;border-radius:8px;margin:0 0 2px;background:rgba(127,127,127,.16)}
.esq-pp.ref,.esq-pp.alim{background:rgba(194,65,42,.15);color:#C2412A}.esq-pp.massa{background:rgba(127,127,127,.22)}.esq-pp.sinal{background:rgba(52,120,198,.16);color:#2F6DB5}.esq-pp.cmd{background:rgba(230,126,34,.16);color:#C46512}
[data-theme=dark] .esq-pp.ref,[data-theme=dark] .esq-pp.alim{color:#ff8d73}[data-theme=dark] .esq-pp.sinal{color:#7fb2ef}[data-theme=dark] .esq-pp.cmd{color:#f0a35e}
.esq-dgr .gen{font-style:normal;font-size:12px;font-weight:700;padding:0 6px;border-radius:6px;border:1px solid var(--ln)}
.esq-dgr small.rm{color:#2E8B57}.esq-dgr small.sh{color:#B4472E;font-weight:700}[data-theme=dark] .esq-dgr small.rm{color:#6fd39b}[data-theme=dark] .esq-dgr small.sh{color:#ff8d73}
.esq-dgc2{margin:10px 0 4px;padding:10px 12px;border-radius:10px;font-size:15px;font-weight:600;line-height:1.35;border:1px solid var(--ln)}
.esq-dgc2.ok{background:rgba(46,139,87,.12);border-color:#2E8B57}.esq-dgc2.fo{background:rgba(194,65,42,.1);border-color:#C2412A}.esq-dgc2.lim,.esq-dgc2.inc{background:rgba(201,130,0,.12);border-color:#C98200}.esq-dgc2.and{border-style:dashed}
.esq-comum{margin:0 0 10px}
.esq-dgff{margin:8px 0 0;border-top:1px solid var(--ln)}.esq-dgff>summary{min-height:48px;display:flex;align-items:center;font-weight:700;cursor:pointer;color:#E67E22}
.esq-fp{margin:0 0 10px}
.esq-fpr{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--ln)}.esq-fpr .fn{flex:1 1 180px;min-width:0;display:grid;font-size:15px}.esq-fpr .fn small{color:var(--mut);font-size:14px}
.esq-fpr .esq-seg2{margin:0}.esq-fpr .esq-seg2 button{min-height:44px;padding:0 16px}.esq-fpr .esq-seg2 button.on.fo{background:#C2412A;color:#fff}
.esq-med .scan{margin-top:12px}
.esq-dgc{display:inline-flex;align-items:center;gap:6px;min-height:40px;margin:6px 0 0;padding:4px 12px;border-radius:20px;border:1px solid #E67E22;background:rgba(230,126,34,.08);color:inherit;font-size:14px;font-weight:700;max-width:100%}
.esq-dgc svg{width:18px;height:18px;flex:none;fill:none;stroke:#E67E22;stroke-width:2}.esq-dgc span{overflow-wrap:anywhere;text-align:left;line-height:1.2}
.esq-vw.banc #esq-painel{font-size:20px}
.esq-vw.banc .esq-pr:not(.hd){min-height:68px;font-size:19px}.esq-vw.banc .esq-pr .n{font-size:26px}.esq-vw.banc .esq-pr .f small{font-size:18px}.esq-vw.banc .esq-pr .c .esq-fio{width:34px;height:18px}
.esq-vw.banc .esq-kvl{min-height:60px;font-size:19px}.esq-vw.banc .esq-kvl b{font-size:21px}
.esq-sgt{font-family:'Barlow Condensed',Barlow,sans-serif;font-weight:700;font-size:19px;color:#fff;background:#E67E22!important}
.esq-casc select{min-height:50px}
`;
    document.head.appendChild(st);
  }

  /* ---------- cores dos fios ---------- */
  const CORES = { PT: ['Preto', '#111111'], VM: ['Vermelho', '#D32F2F'], AM: ['Amarelo', '#FBC02D'], AZ: ['Azul', '#1E63C6'], VD: ['Verde', '#2E8B3E'], BR: ['Branco', '#F5F5F5'], MR: ['Marrom', '#7B4A26'], CZ: ['Cinza', '#8A8F96'], LJ: ['Laranja', '#EF7D1A'], RS: ['Rosa', '#E97FB0'], VI: ['Violeta', '#7E4BB5'] };
  const NOMECOR = {}; Object.entries(CORES).forEach(([k, [n]]) => { NOMECOR[nrm(n)] = k }); Object.assign(NOMECOR, { roxo: 'VI', lilas: 'VI', bege: null });
  const SIN = { LR: 'LJ', PR: 'PT' }; /* outras siglas comuns (LR = laranja) */
  const sigla = (t) => { const s = String(t || '').trim(); const u = s.toUpperCase(); if (CORES[u]) return u; if (SIN[u]) return SIN[u]; const n = nrm(s); return NOMECOR[n] || null };
  /* "VM/BR" = vermelho com listra branca */
  function corFio(txt) {
    let t = String(txt || '').trim(); if (!t) return '<span class="muted">—</span>';
    /* "N/I" = cor não informada no original; "*" = cor provável (conferir no chicote) */
    if (/^n\/?i$/i.test(t)) return '<span class="esq-cor" title="cor não informada"><span class="esq-fio q" aria-hidden="true"></span><span class="muted" style="font-weight:600">não informada</span></span>';
    const prov = /\*/.test(t); t = t.replace(/\*/g, '').trim();
    if (prov) return corFio(t).replace('</span>' + e(t.toUpperCase()) + '</span>', '</span>' + e(t.toUpperCase()) + ' <small style="font-weight:700;color:#C98200">conferir</small></span>').replace('title="', 'title="provável: ');
    const p = t.split(/\s*[\/\-–+]\s*/).filter(Boolean), a = sigla(p[0]), b = p[1] ? sigla(p[1]) : null;
    const nome = [a ? CORES[a][0] : p[0], p[1] ? (b ? CORES[b][0] : p[1]) : ''].filter(Boolean).join(' com listra ').toLowerCase();
    const sw = !a ? '<span class="esq-fio q" aria-hidden="true"></span>' : `<span class="esq-fio${b ? '' : ' liso'}" style="--a:${CORES[a][1]};--b:${b ? CORES[b][1] : CORES[a][1]}" aria-hidden="true"></span>`;
    return `<span class="esq-cor" title="${e(nome)}">${sw}${e(t.toUpperCase())}</span>`;
  }
  G.esqCorFio = corFio;
  /* cor padrão do fusível lâmina pela amperagem */
  const FCOR = { 1: '#111', 2: '#9E9E9E', 3: '#7E4BB5', 4: '#E97FB0', 5: '#D2B48C', 7.5: '#7B4A26', 10: '#D32F2F', 15: '#1E63C6', 20: '#FBC02D', 25: '#F5F5F5', 30: '#2E8B3E', 35: '#5D7A8C', 40: '#EF7D1A', 50: '#D32F2F', 60: '#1E63C6' };

  /* ---------- estado e cópia no aparelho ---------- */
  const C = { cat: null, em: 0, carr: null, erro: '', velha: false, fav: new Set(), off: {}, offOk: false, det: {}, fus: {}, nota: {}, thumb: {}, url: {}, blob: {} };
  const KC = () => 'esq:cat:' + OF, KO = () => 'esq:off:' + OF, KF = () => 'esq:fav:' + OF + ':' + meu();
  const KD = (id) => 'esq:det:' + id, KA = (id) => 'esq:arq:' + id, KU = (vid) => 'esq:fus:' + vid, KN = (id) => 'esq:not:' + id + ':' + meu();
  const ESQ = G.ESQ = { C, V: {} };
  const naTela = () => ['esq', 'esqv', 'esqadm'].includes(S.v);
  const redesenha = () => { if (naTela() && !$q('#modal .ov')) render() };

  IDB.get(KO()).then((o) => { C.off = o || {}; C.offOk = true; if (naTela()) redesenha() });

  /* catálogo inteiro da oficina (marcas, modelos, veículos, sistemas e esquemas) */
  async function carregaCat(forca) {
    if (C.carr) return C.carr;
    if (C.cat && !forca && Date.now() - C.em < 60e3) return C.cat;
    C.carr = (async () => {
      /* 2.57: abre na hora com a cópia do aparelho e atualiza pela internet logo em seguida */
      if (!C.cat) { const g0 = await IDB.get(KC()); if (g0 && !C.cat) { C.cat = g0; C.em = 0; const f0 = await IDB.get(KF()); if (f0) C.fav = new Set(f0); redesenha() } }
      try {
        if (!online()) throw new Error('offline');
        const of = OF;
        const [ma, mo, ve, si, es, fa, cp] = await Promise.all([
          res(SB.from('esq_marcas').select('*').eq('oficina_id', of)),
          res(SB.from('esq_modelos').select('*').eq('oficina_id', of)),
          res(SB.from('esq_veiculos').select('*').eq('oficina_id', of)),
          res(SB.from('esq_sistemas').select('*')),
          res(SB.from('esq_esquemas').select('id,oficina_id,veiculo_id,sistema_id,titulo,descricao,arquivo_path,miniatura_path,tipo,paginas,tags,created_at').eq('oficina_id', of)),
          res(SB.from('esq_favoritos').select('esquema_id').eq('oficina_id', of)).catch(() => null),
          res(SB.from('esq_componentes').select('*').eq('oficina_id', of)).catch(() => null),
        ]);
        C.cat = { marcas: ma || [], modelos: mo || [], veiculos: ve || [], sistemas: (si || []).filter((s) => !s.oficina_id || s.oficina_id == of), esquemas: es || [], componentes: cp || (C.cat && C.cat.componentes) || [] };
        C.em = Date.now(); C.erro = ''; C.velha = false;
        if (fa) { C.fav = new Set(fa.map((x) => x.esquema_id)); IDB.set(KF(), [...C.fav]) }
        IDB.set(KC(), { ...C.cat, em: C.em });
      } catch (x) {
        const g = await IDB.get(KC());
        if (g) { C.cat = g; C.em = Date.now(); C.velha = true; C.erro = ''; const f = await IDB.get(KF()); if (f) C.fav = new Set(f) }
        else C.erro = msgErro(x);
      } finally { C.carr = null }
      redesenha(); return C.cat;
    })();
    return C.carr;
  }
  ESQ.carregaCat = carregaCat;
  ESQ.limpa = () => { C.cat = null; C.em = 0 };

  /* ---------- consultas do catálogo ---------- */
  const cat = () => C.cat || { marcas: [], modelos: [], veiculos: [], sistemas: [], esquemas: [], componentes: [] };
  const marca = (id) => cat().marcas.find((x) => x.id == id) || {};
  const modelo = (id) => cat().modelos.find((x) => x.id == id) || {};
  const veic = (id) => cat().veiculos.find((x) => x.id == id) || null;
  const sist = (id) => cat().sistemas.find((x) => x.id == id) || {};
  const esqm = (id) => cat().esquemas.find((x) => x.id == id) || null;
  const anos = (v) => !v || !v.ano_inicio ? '' : v.ano_fim && v.ano_fim != v.ano_inicio ? v.ano_inicio + '–' + v.ano_fim : v.ano_fim ? String(v.ano_inicio) : v.ano_inicio + ' em diante';
  const vMod = (v) => { const m = modelo(v.modelo_id); return [marca(m.marca_id).nome, m.nome].filter(Boolean).join(' ') };
  const vNome = (v) => !v ? 'Carro não encontrado' : [vMod(v), v.motor, v.versao].filter(Boolean).join(' ');
  const vSub = (v) => !v ? '' : [anos(v), v.combustivel].filter(Boolean).join(' · ');
  const vAnos = (v) => { const a = v.ano_inicio || null, b = v.ano_fim || (a ? ANO + 1 : null); if (!a) return []; const L = []; for (let y = a; y <= Math.min(b, a + 60); y++) L.push(y); return L };
  const ordS = (a, b) => (a.ordem || 100) - (b.ordem || 100) || natural(a.nome, b.nome);
  ESQ.q = { cat, marca, modelo, veic, sist, esqm, anos, vMod, vNome, vSub, natural, res, online, msgErro, sheet, meu, corFio, CORES, FCOR };

  /* filtro em cascata: marca → modelo → ano → motor/versão (S.f: ma, mo, ano, vv) */
  function cascata() {
    const f = S.f, C0 = cat();
    const marcas = C0.marcas.slice().sort((a, b) => natural(a.nome, b.nome));
    const modelos = f.ma ? C0.modelos.filter((m) => m.marca_id == f.ma).sort((a, b) => natural(a.nome, b.nome)) : [];
    let vs = f.mo ? C0.veiculos.filter((v) => v.modelo_id == f.mo) : [];
    const anosL = [...new Set(vs.flatMap(vAnos))].sort((a, b) => b - a);
    if (f.ano) vs = vs.filter((v) => !v.ano_inicio || vAnos(v).includes(+f.ano));
    vs.sort((a, b) => natural([a.motor, a.versao].join(' '), [b.motor, b.versao].join(' ')));
    const opt = (L, cur, vk, lk, ph) => `<option value="">${ph}</option>` + L.map((x) => `<option value="${e(x[vk])}" ${String(cur || '') == String(x[vk]) ? 'selected' : ''}>${e(typeof lk == 'function' ? lk(x) : x[lk])}</option>`).join('');
    return `<div class="esq-casc" role="group" aria-label="Escolher o carro">
      <select aria-label="Marca" onchange="esqF('ma',this.value)">${opt(marcas, f.ma, 'id', 'nome', marcas.length ? 'Marca' : 'Nenhuma marca')}</select>
      <select aria-label="Modelo" onchange="esqF('mo',this.value)" ${f.ma ? '' : 'disabled'}>${opt(modelos, f.mo, 'id', 'nome', 'Modelo')}</select>
      <select aria-label="Ano" onchange="esqF('ano',this.value)" ${f.mo && anosL.length ? '' : 'disabled'}>${opt(anosL.map((y) => ({ y })), f.ano, 'y', 'y', f.mo ? (anosL.length ? 'Todos os anos' : 'Sem ano') : 'Ano')}</select>
      <select aria-label="Motor ou versão" onchange="esqF('vv',this.value)" ${f.mo ? '' : 'disabled'}>${opt(vs, f.vv, 'id', (v) => [v.motor, v.versao, v.combustivel].filter(Boolean).join(' ') + (v.ano_inicio ? ' (' + anos(v) + ')' : '') || 'Versão única', f.mo ? (vs.length ? 'Motor / versão' : 'Nenhum') : 'Motor / versão')}</select>
      ${f.ma ? `<button type="button" class="sm esq-limpa" onclick="esqF('ma','')">Limpar a escolha</button>` : ''}
    </div>`;
  }
  G.esqF = function (k, v, semAuto) {
    const f = S.f = { ...S.f };
    const dep = { ma: ['mo', 'ano', 'vv', 'sis', 'tab', 'casc', 'hl'], mo: ['ano', 'vv', 'sis', 'tab'], ano: ['vv', 'sis'], vv: ['sis'] };
    f[k] = v; (dep[k] || []).forEach((d) => delete f[d]);
    if (k == 'vv' && v) { const x = veic(v); if (x) { f.mo = x.modelo_id; f.ma = modelo(x.modelo_id).marca_id } }
    /* um só carro possível: escolhe sozinho */
    if (!semAuto && (k == 'mo' || k == 'ano') && f.mo && !f.vv) { const vs = cat().veiculos.filter((x) => x.modelo_id == f.mo && (!f.ano || !x.ano_inicio || vAnos(x).includes(+f.ano))); if (vs.length == 1) f.vv = vs[0].id }
    if (!semAuto && k == 'ma' && v) { const ms = cat().modelos.filter((m) => m.marca_id == v); if (ms.length == 1) { f.mo = ms[0].id; const vs = cat().veiculos.filter((x) => x.modelo_id == f.mo); if (vs.length == 1) f.vv = vs[0].id } }
    S.f = f; render(); };

  /* ---------- carro do cliente → carro do catálogo ---------- */
  /* liga pelo campo esqv do veículo; se não tiver, tenta achar pelo modelo e ano escritos */
  function doCliente(cv) {
    const v = typeof vh == 'function' ? vh(cv) : null; if (!v || !v.id) return { v: null };
    if (v.esqv && veic(v.esqv)) return { v, ok: v.esqv };
    const t = nrm([v.modelo, v.motor].join(' ')), ano = parseInt(v.ano) || 0;
    const nota = (x) => { const m = modelo(x.modelo_id), mk = marca(m.marca_id); let s = 0; const mn = nrm(m.nome); if (mn && new RegExp('(^|\\W)' + mn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\W|$)').test(t)) s += 3; else return 0; if (mk.nome && t.includes(nrm(mk.nome))) s += 1; if (x.motor && t.includes(nrm(x.motor).split(' ')[0])) s += 1; if (ano && x.ano_inicio) s += vAnos(x).includes(ano) ? 2 : -3; return s };
    const L = cat().veiculos.map((x) => [x, nota(x)]).filter((p) => p[1] > 0).sort((a, b) => b[1] - a[1]);
    return { v, sug: L.slice(0, 4).map((p) => p[0]) };
  }
  G.esqLiga = function (cv, vid) {
    const v = vh(cv); if (!v || !v.id) return;
    const antes = v.esqv; v.esqv = vid || ''; if (!vid) delete v.esqv; save();
    const f = { ...S.f, cv }; delete f.sug; if (vid) { const x = veic(vid); if (x) { f.vv = vid; f.mo = x.modelo_id; f.ma = modelo(x.modelo_id).marca_id } } S.f = f; render();
    if (typeof desfazCom == 'function') desfazCom(vid ? 'Carro do cliente ligado a ' + vNome(veic(vid)) : 'Ligação desfeita', () => { if (antes) v.esqv = antes; else delete v.esqv; save(); render() });
  };

  /* ---------- miniaturas: link assinado, carregadas quando aparecem na tela ---------- */
  async function urlAss(path, seg) {
    const c = C.url[path]; if (c && c.ate > Date.now() + 60e3) return c.u;
    const { data, error } = await SB.storage.from('esquemas').createSignedUrl(path, seg || 3600);
    if (error || !data) throw error || new Error('sem link');
    const u = data.signedUrl || data.signedURL; C.url[path] = { u, ate: Date.now() + (seg || 3600) * 1000 }; return u;
  }
  ESQ.urlAss = urlAss;
  /* a CSP do app só aceita imagem de blob:/data:, então o arquivo vem pelo link assinado (connect-src *.supabase.co) e vira blob: */
  async function blobDe(path, seg) { const r = await fetch(await urlAss(path, seg)); if (!r.ok) throw new Error('erro ' + r.status); return r.blob() }
  ESQ.blobDe = blobDe;
  let IO = null;
  function miniaturas() {
    const L = [...document.querySelectorAll('[data-esqmin]')]; if (!L.length) return;
    const carrega = async (el) => {
      const id = el.dataset.esqmin, x = esqm(id); el.removeAttribute('data-esqmin'); if (!x) return;
      try {
        let u = C.thumb[id];
        if (!u) { const a = C.off[id] && (await IDB.get(KA(id))); let b = a && (a.min || (x.tipo != 'pdf' ? a.blob : null)); if (!b && !x.miniatura_path) b = await IDB.get('esq:min:' + id); if (!b && online()) { if (x.miniatura_path) b = await blobDe(x.miniatura_path); else if (x.tipo != 'pdf' && x.arquivo_path) b = C.blob[id] || await blobDe(x.arquivo_path) } if (b) u = URL.createObjectURL(b.type ? b : new Blob([b], { type: x.tipo == 'svg' ? 'image/svg+xml' : 'image/png' })) }
        if (u) { C.thumb[id] = u; el.innerHTML = `<img src="${e(u)}" alt="" loading="lazy" decoding="async">` }
      } catch (z) {}
    };
    if ('IntersectionObserver' in window) { if (IO) IO.disconnect(); IO = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { IO.unobserve(x.target); carrega(x.target) } }), { rootMargin: '200px' }); L.forEach((el) => IO.observe(el)) }
    else L.forEach(carrega);
  }

  ESQ.miniaturas = miniaturas;
  /* ---------- cartão de esquema ---------- */
  const TIPO = { pdf: 'PDF', imagem: 'Imagem', svg: 'Desenho (SVG)' };
  /* 2.57: duas linhas só (título; sistema · carro · páginas); dentro do carro, sem repetir o carro */
  function itEsq(x, extra, semCarro) {
    const v = veic(x.veiculo_id), s = sist(x.sistema_id), fav = C.fav.has(x.id), off = !!C.off[x.id];
    const pag = !x.arquivo_path ? 'Sem arquivo' : x.tipo == 'pdf' && x.paginas > 1 ? x.paginas + ' páginas' : '';
    return `<button type="button" class="esq-it" onclick="go('esqv','${x.id}',null,${extra ? e(JSON.stringify(extra)) : '{}'})">
      <span class="esq-th" data-esqmin="${x.id}">${ICON('esq')}</span>
      <span class="esq-tx"><b>${e(x.titulo)}</b><small>${e([s.nome, semCarro ? '' : vNome(v), pag].filter(Boolean).join(' · '))}</small></span>
      <span class="esq-bdg">${fav ? `<span class="fav" title="Favorito" aria-label="Favorito">${ICON('esqstar')}</span>` : ''}${off ? `<span class="off" title="Disponível sem internet" aria-label="Disponível sem internet">${ICON('esqok')}</span>` : ''}</span>
    </button>`;
  }
  ESQ.itEsq = itEsq;
  /* sigla da marca num quadrado com cor própria (só letras: nada de logotipo de fabricante) */
  const SIGM = { volkswagen: 'VW', chevrolet: 'GM', 'mercedes-benz': 'MB', 'land rover': 'LR', 'alfa romeo': 'AR', citroen: 'CIT', peugeot: 'PEU', renault: 'REN', hyundai: 'HYU', toyota: 'TOY', honda: 'HON', nissan: 'NIS', mitsubishi: 'MIT', chery: 'CHE', 'caoa chery': 'CHE', suzuki: 'SUZ', yamaha: 'YAM', volvo: 'VOL', porsche: 'POR', chrysler: 'CHR', dodge: 'DOD', troller: 'TRO' };
  const siglaM = (n) => { const k = nrm(n || '').trim(); if (!k) return '?'; if (SIGM[k]) return SIGM[k]; const w = k.split(/[\s-]+/).filter(Boolean); if (w.length > 1) return w.map((p) => p[0]).join('').slice(0, 3).toUpperCase(); return (k.length <= 4 ? k : k.slice(0, 3)).toUpperCase() };
  const corM = (n) => { let h = 7; for (const ch of nrm(n || '')) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 30% 34%)` };
  const marcaDe = (v) => v ? marca(modelo(v.modelo_id).marca_id).nome || '' : '';
  const selo = (v) => { const n = marcaDe(v); return `<span class="esq-th esq-mca" style="--mc:${corM(n)}" aria-hidden="true">${e(siglaM(n))}</span>` };
  ESQ.siglaM = siglaM;

  /* ---------- busca livre (servidor, com cópia no aparelho quando estiver sem internet) ---------- */
  const B = { q: '', r: null, load: false, err: '', local: false, t: 0, n: 0 };
  /* mesma ideia do servidor: cada palavra precisa aparecer ou ser parecida (erro de digitação) */
  const tri = (s) => { const t = '  ' + s + ' ', o = new Set(); for (let i = 0; i < t.length - 2; i++) o.add(t.slice(i, i + 3)); return o };
  const simPal = (w, doc) => { const W = tri(w); let best = 0; doc.split(/\s+/).forEach((d) => { if (!d) return; const D2 = tri(d); let c = 0; W.forEach((g) => { if (D2.has(g)) c++ }); const s = c / (W.size + D2.size - c); if (s > best) best = s }); return best };
  async function buscaLocal(q) {
    const W = [...new Set(nrm(q).split(/[\s,;/]+/).filter(Boolean))]; if (!W.length) return [];
    const docs = [];
    cat().esquemas.forEach((x) => { const v = veic(x.veiculo_id); const d = C.det[x.id]; docs.push({ tipo: 'esquema', id: x.id, veiculo_id: x.veiculo_id, esquema_id: x.id, titulo: x.titulo, detalhe: [sist(x.sistema_id).nome, vNome(v)].filter(Boolean).join(' · '), d: nrm([vNome(v), v && v.ano_inicio, v && v.ano_fim, v && v.combustivel, sist(x.sistema_id).nome, x.titulo, x.descricao, (x.tags || []).join(' '), d ? d.con.map((c) => [c.codigo, c.nome, c.localizacao, ...(d.pin[c.id] || []).map((p) => [p.funcao, p.cor_fio].join(' '))].join(' ')).join(' ') : ''].join(' ')) }) });
    Object.entries(C.fus).forEach(([vid, L]) => { const v = veic(vid); (L || []).forEach((f) => docs.push({ tipo: f.tipo, id: f.id, veiculo_id: vid, esquema_id: null, titulo: [f.tipo == 'rele' ? 'Relé' : 'Fusível', f.posicao, f.circuito].filter(Boolean).join(' '), detalhe: [[f.caixa, f.amperagem ? f.amperagem + ' A' : ''].filter(Boolean).join(' '), vNome(v)].filter(Boolean).join(' · '), d: nrm([vNome(v), v && v.ano_inicio, f.tipo == 'rele' ? 'rele' : 'fusivel', f.caixa, f.localizacao_caixa, f.posicao, f.circuito, f.amperagem].join(' ')) })) });
    const out = [];
    docs.forEach((d) => { let sc = 0, ok = true; W.forEach((w) => { if (d.d.includes(w)) sc += 1; else { const s = w.length >= 3 ? simPal(w, d.d) : 0; if (s >= 0.4) sc += s; else ok = false } }); if (ok) out.push({ ...d, score: sc }) });
    return out.sort((a, b) => b.score - a.score || natural(a.titulo, b.titulo)).slice(0, 40);
  }
  ESQ.buscaLocal = buscaLocal;
  async function busca(q) {
    const n = ++B.n; B.q = q; B.err = '';
    if (!q.trim()) { B.r = null; B.load = false; return pintaBusca() }
    B.load = true; pintaBusca();
    let r = null, local = false;
    try { if (!online() || C.velha) throw new Error('offline'); r = await res(SB.rpc('esq_buscar', { of: OF, q, lim: 40 })) }
    catch (x) { try { r = await buscaLocal(q); local = true } catch (z) { B.err = msgErro(x) } }
    if (n != B.n) return;
    B.r = [...buscaComp(q), ...(r || [])]; B.local = local; B.load = false; pintaBusca();
  }
  G.esqBuscaLimpa = function () { clearTimeout(B.t); B.n++; B.q = ''; B.r = null; B.load = false; B.err = '' };
  G.esqBusca = function (q) { clearTimeout(B.t); B.t = setTimeout(() => busca(q), 320) };
  ESQ.busca = busca;
  function resBusca() {
    if (!B.q.trim()) return '';
    if (B.load && !B.r) return '<div class="esq-msg" role="status"><span class="esq-spin" style="display:inline-block;vertical-align:middle;margin-right:10px"></span>Procurando…</div>';
    if (B.err) return `<div class="esq-msg erro" role="alert">Não deu para procurar. ${e(B.err)}</div>`;
    const R0 = B.r || [];
    if (!R0.length) return `<div class="esq-msg">Nada encontrado para “${e(B.q)}”.<br><small class="muted">Tente só o modelo (ex.: “gol”) ou o sistema (ex.: “injeção”).</small></div>`;
    return `<div class="esq-h"><h2>Resultados</h2><small>${plural(R0.length, 'item', 'itens')}${B.local ? ' · busca no aparelho' : ''}</small></div><div class="esq-lista">` + R0.map((r) => {
      if (r.tipo == 'esquema') { const x = esqm(r.esquema_id || r.id); if (x) return itEsq(x, { q: B.q }) }
      if (r.tipo == 'componente') return `<button type="button" class="esq-it" onclick="S.f={};go('esq',null,null,{vv:'${r.veiculo_id}',tab:'comp',cp:'${r.id}',cq:${e(JSON.stringify(B.q))}});esqBuscaLimpa();render()"><span class="esq-th esq-sgt">${e(r.sigla || '')}${r.sigla ? '' : ICON('esqfio')}</span><span class="esq-tx"><span class="esq-res-tipo">Componente</span><b>${e(r.titulo)}</b><small>${e(r.detalhe || '')}</small></span></button>`;
      const fus = r.tipo == 'fusivel' || r.tipo == 'rele';
      return `<button type="button" class="esq-it" onclick="esqBuscaLimpa();go('esq',null,null,{vv:'${r.veiculo_id}',tab:'fus',hl:'${r.id}'})"><span class="esq-th">${ICON(fus ? 'esqfus' : 'esq')}</span><span class="esq-tx"><span class="esq-res-tipo">${fus ? (r.tipo == 'rele' ? 'Relé' : 'Fusível') : 'Esquema'}</span><b>${e(r.titulo)}</b><small>${e(r.detalhe || '')}</small></span></button>`;
    }).join('') + '</div>';
  }
  function pintaBusca() { const el = $q('#esq-res'); if (el) { el.innerHTML = resBusca(); miniaturas() } const c = $q('#esq-corpo'); if (c) c.style.display = B.q.trim() ? 'none' : '' }

  /* ---------- tela principal ---------- */
  /* 2.57: um botão só ("Gerenciar") ao lado da busca, para o dono; as opções abrem numa janela de baixo */
  G.esqGer = function () {
    const vv = (S.f || {}).vv, nv = vv ? `{novo:1,vv:'${vv}'}` : '{novo:1}';
    esqCarrega('esqadm').catch(() => {});
    sheet('Gerenciar esquemas', `<div class="esq-gm esq-dono">
      <button type="button" class="pr" onclick="closeM();go('esqadm',null,null,${nv})">${ICON('esqup')}<span>+ Adicionar esquema<small>PDF, foto ou SVG de um carro</small></span></button>
      <button type="button" onclick="closeM();esqImpDaqui()">${ICON('esqfio')}<span>Importar pacote (.zip)<small>Manual com folhas, conectores e pinos</small></span></button>
      <button type="button" onclick="closeM();go('esqadm')">${ICON('esqger')}<span>Cadastro<small>Carros, esquemas, sistemas e fusíveis</small></span></button>
      ${typeof fimaEsqAbre == 'function' ? `<button type="button" onclick="closeM();fimaEsqAbre()">${ICON('esqoff')}<span>Exportar para o Fima<small>Esquemas, pinos e fusíveis no celular, sem internet</small></span></button>` : ''}</div>`);
  };
  G.esqImpDaqui = function () { if (typeof esqImp == 'function') return esqImp(); esqCarrega('esqadm').then(() => esqImp()).catch(() => go('esqadm')) };
  function topo(extra) {
    return head({ ico: 'esq', kick: 'Oficina', title: 'Esquemas Elétricos', c: PCOL.esq, sub: extra || '' });
  }
  function aviso() {
    if (C.velha) return `<div class="esq-msg" role="status" style="margin:0 0 12px">${ICON('esqok')} Sem internet: mostrando a cópia guardada no aparelho.</div>`;
    return '';
  }
  ESQ.V.esq = function () {
    if (!C.cat && !C.erro) { carregaCat(); return topo() + '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando os esquemas da oficina…</div>' }
    if (!C.cat && C.erro) return topo() + `<div class="esq-msg erro" role="alert">Não deu para carregar os esquemas. ${e(C.erro)}<div class="bar"><button type="button" class="pr esq-bt" onclick="ESQ.C.erro='';ESQ.carregaCat(1)">Tentar de novo</button></div></div>`;
    if (Date.now() - C.em > 60e3 && !C.velha) carregaCat();
    const f = S.f || {};
    /* veio do veículo do cliente ou da O.S. */
    let cli = '';
    if (f.cv && !f.vv && !f.lig) {
      const r = doCliente(f.cv);
      if (r.ok) { setTimeout(() => esqF('vv', r.ok), 0); return topo() + '<div class="card esq-load"><span class="esq-spin"></span>Abrindo o carro…</div>' }
      if (r.v) cli = `<div class="esq-msg" style="margin:0 0 12px"><b>${e(vlabel(r.v))}</b>${r.v.ano ? ' · ' + e(r.v.ano) : ''}<br>Este carro do cliente ainda não está ligado a um carro dos esquemas.${r.sug.length ? '<br><b>É algum destes?</b>' : (cat().veiculos.length ? '<br>Escolha o carro abaixo e toque em “Ligar ao carro do cliente”.' : '')}
        ${r.sug.length ? `<div class="esq-lista" style="margin-top:10px">${r.sug.map((x) => `<button type="button" class="esq-it" style="min-height:56px" onclick="esqLiga('${r.v.id}','${x.id}')">${selo(x)}<span class="esq-tx"><b>${e(vNome(x))}</b><small>${e(vSub(x))}</small></span></button>`).join('')}</div>` : ''}</div>`;
    }
    const vv = f.vv && veic(f.vv);
    /* carro aberto pela busca, pelo link ou pela O.S.: a cascata guarda a marca e o modelo dele */
    if (vv && (f.mo != vv.modelo_id || !f.ma)) { f.mo = vv.modelo_id; f.ma = modelo(vv.modelo_id).marca_id }
    const temCat = cat().esquemas.length || cat().veiculos.length;
    let corpo = '';
    if (!temCat) corpo = `<div class="esq-msg">${DONO() ? 'Nenhum esquema cadastrado ainda.<br>Toque em <b>Gerenciar</b> para cadastrar o primeiro carro e enviar o arquivo (PDF, foto ou SVG).<div class="bar"><button type="button" class="pr esq-bt" onclick="go(\'esqadm\')">Cadastrar o primeiro</button></div>' : 'Nenhum esquema cadastrado ainda.<br>Peça ao dono da oficina para enviar os esquemas no Cadastro.'}</div>`;
    else if (vv) corpo = telaCarro(vv, f);
    else corpo = inicio();
    const cfx = f.cv && vv ? confere(vh(f.cv), vv) : null;
    const conf = cfx && cfx.st != 'sem' ? `<div class="esq-dgt ${cfx.st}" style="margin:0 0 12px"><span class="tx"><small>${cfx.st == 'ok' ? '✓ ' : '⚠ '}${e(cfx.txt)}</small></span></div>` : '';
    const ligar = f.cv && vv && (vh(f.cv) || {}).esqv != vv.id ? `<div class="bar" style="margin:-4px 0 12px"><button type="button" class="pr esq-bt" onclick="esqLiga('${f.cv}','${vv.id}')">Ligar ao carro do cliente (${e(vlabel(vh(f.cv)))})</button></div>` : '';
    if (DONO()) esqCarrega('esqadm').catch(() => {});
    setTimeout(() => { miniaturas(); const i = $q('#esq-q'); if (i && B.q && i.value != B.q) i.value = B.q; pintaBusca(); cedoPdf() }, 0);
    /* com o carro escolhido, a cascata some (fica o cartão do carro com "Trocar") */
    const casc = '';
    return topo() + `<div class="esq-box">${aviso()}
      <div class="esq-brow"><div class="esq-busca">${ICON('search')}<input id="esq-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Carro, sistema, pino…" aria-label="Buscar esquemas: carro, sistema, pino ou relé" value="${e(B.q)}" oninput="esqBusca(this.value)"></div>${DONO() ? `<button type="button" class="esq-ger" id="esq-ger" aria-label="Gerenciar esquemas" onclick="esqGer()">${ICON('esqger')}<span>Gerenciar</span></button>` : ''}</div>
      <div id="esq-res" aria-live="polite"></div>
      <div id="esq-corpo">${cli}${casc}${conf}${ligar}${corpo}</div></div>`;
  };
  /* PDF aparece na lista: o leitor de PDF já carrega enquanto a pessoa escolhe (abre mais rápido) */
  let CEDO = 0;
  function cedoPdf() { if (CEDO || !cat().esquemas.some((x) => x.tipo == 'pdf')) return; CEDO = 1; const f = () => pdfjs().catch(() => { CEDO = 0 }); if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 800) }

  /* esquemas abertos por último (neste aparelho) */
  const KRE = () => 'esq_rec:' + OF;
  const recentes = () => { try { return JSON.parse(localStorage.getItem(KRE()) || '[]') } catch (x) { return [] } };
  const lembraRec = (id) => { try { localStorage.setItem(KRE(), JSON.stringify([id, ...recentes().filter((i) => i != id)].slice(0, 8))) } catch (x) {} };
  ESQ.recentes = recentes;
  /* 2.59: navegar por fabricante → modelo → ano (no lugar das caixas de seleção e da lista solta de carros) */
  const seloN = (n) => `<span class="esq-th esq-mca" style="--mc:${corM(n)}" aria-hidden="true">${e(siglaM(n))}</span>`;
  const faixa = (vs) => { const A = vs.flatMap((v) => [v.ano_inicio, v.ano_fim || v.ano_inicio]).filter(Boolean); return A.length ? (Math.min(...A) == Math.max(...A) ? String(Math.min(...A)) : Math.min(...A) + '–' + Math.max(...A)) : '' };
  function migalha(P) {
    return `<div class="esq-mig" role="navigation" aria-label="Caminho">${P.map(([t, js], i) => i < P.length - 1 ? `<button type="button" onclick="${js}">${e(t)}</button><span aria-hidden="true">›</span>` : `<b aria-current="page">${e(t)}</b>`).join('')}</div>`;
  }
  ESQ.migalha = migalha;
  function navega(f) {
    const C0 = cat(), cont = {}; C0.esquemas.forEach((x) => { cont[x.veiculo_id] = (cont[x.veiculo_id] || 0) + 1 });
    const nE = (vs) => vs.reduce((a, v) => a + (cont[v.id] || 0), 0);
    const vsMo = (mo) => C0.veiculos.filter((v) => v.modelo_id == mo);
    const chev = '<span class="esq-chev" aria-hidden="true"></span>';
    if (!f.ma || !marca(f.ma).id) {
      const M = C0.marcas.map((m) => { const mos = C0.modelos.filter((o) => o.marca_id == m.id), vs = mos.flatMap((o) => vsMo(o.id)); return { m, mos, vs, n: nE(vs) } }).filter((x) => x.vs.length)
        .sort((a, b) => (!a.n) - (!b.n) || natural(a.m.nome, b.m.nome));
      return `<div class="esq-h"><h2>Fabricantes</h2><small>${M.length}</small></div><div class="esq-fabs">${M.map(({ m, mos, n }) => `<button type="button" class="esq-fab${n ? '' : ' vazio'}" onclick="esqF('ma','${m.id}')">${seloN(m.nome)}<b>${e(m.nome)}</b><small>${plural(mos.length, 'modelo', 'modelos')} · ${plural(n, 'esquema', 'esquemas')}</small></button>`).join('') || '<div class="esq-msg">Nenhum carro cadastrado.</div>'}</div>`;
    }
    const mk = marca(f.ma), raiz = ['Fabricantes', "esqF('ma','')"];
    if (!f.mo || !modelo(f.mo).id) {
      const L = C0.modelos.filter((o) => o.marca_id == f.ma).map((o) => ({ o, vs: vsMo(o.id) })).filter((x) => x.vs.length).sort((a, b) => natural(a.o.nome, b.o.nome));
      return migalha([raiz, [mk.nome]]) + `<div class="esq-h"><h2>Modelos</h2><small>${L.length}</small></div><div class="esq-lista">${L.map(({ o, vs }) => { const n = nE(vs); return `<button type="button" class="esq-it${n ? '' : ' vazio'}" onclick="esqF('mo','${o.id}')">${seloN(mk.nome)}<span class="esq-tx"><b>${e(o.nome)}</b><small>${e([faixa(vs), vs.length > 1 ? vs.length + ' versões' : '', plural(n, 'esquema', 'esquemas')].filter(Boolean).join(' · '))}</small></span>${chev}</button>` }).join('')}</div>`;
    }
    const mo = modelo(f.mo); let vs = vsMo(f.mo);
    const anosL = [...new Set(vs.flatMap(vAnos))].sort((a, b) => b - a);
    if (f.ano) vs = vs.filter((v) => !v.ano_inicio || vAnos(v).includes(+f.ano));
    vs.sort((a, b) => (b.ano_inicio || 0) - (a.ano_inicio || 0) || natural([a.motor, a.versao].join(' '), [b.motor, b.versao].join(' ')));
    const chips = anosL.length > 1 ? `<div class="esq-chips esq-anos" role="group" aria-label="Ano"><button type="button" class="${f.ano ? '' : 'on'}" aria-pressed="${!f.ano}" onclick="esqF('ano','')">Todos os anos</button>${anosL.map((y) => `<button type="button" class="${+f.ano == y ? 'on' : ''}" aria-pressed="${+f.ano == y}" onclick="esqF('ano','${y}')">${y}</button>`).join('')}</div>` : '';
    return migalha([raiz, [mk.nome, "esqF('mo','')"], [mo.nome]]) + chips + `<div class="esq-h"><h2>Ano e versão</h2><small>${vs.length}</small></div><div class="esq-lista">${vs.map((v) => `<button type="button" class="esq-it${cont[v.id] ? '' : ' vazio'}" onclick="esqF('vv','${v.id}')">${seloN(mk.nome)}<span class="esq-tx"><b>${e(v.ano_inicio ? anos(v) : 'Ano não informado')}</b><small>${e([[v.motor, v.versao].filter(Boolean).join(' '), v.combustivel, plural(cont[v.id] || 0, 'esquema', 'esquemas')].filter(Boolean).join(' · '))}</small></span>${chev}</button>`).join('') || '<div class="esq-msg">Nenhuma versão neste ano.</div>'}</div>`;
  }
  function inicio() {
    const f = S.f || {}, E0 = cat().esquemas, ja = new Set();
    if (f.ma) return navega(f);
    const rec = recentes().map(esqm).filter(Boolean).slice(0, 3); rec.forEach((x) => ja.add(x.id));
    const fav = E0.filter((x) => C.fav.has(x.id) && !ja.has(x.id)); fav.forEach((x) => ja.add(x.id));
    const off = E0.filter((x) => C.off[x.id] && !ja.has(x.id));
    const sec = (t, L) => L.length ? `<div class="esq-h"><h2>${t}</h2><small>${L.length}</small></div><div class="esq-lista">${L.map((x) => itEsq(x)).join('')}</div>` : '';
    const dup = DONO() && ESQ.avisoDup ? ESQ.avisoDup() : '';
    return dup + navega(f) + sec('Recentes', rec) + sec('Favoritos', fav) + sec('Baixados no aparelho', off);
  }

  /* 2.67.0: oscilogramas de um motor (ex.: "GM 1.0/1.4/1.8/2.4 8V") aparecem nos carros da mesma marca com o mesmo motor */
  const MAL = (n) => { const x = nrm(n || '').trim(); return /^(gm|chevy|chevrolet)$/.test(x) ? 'chevrolet' : /^(vw|volks|volkswagen)$/.test(x) ? 'volkswagen' : /^(mb|mercedes|mercedes-benz)$/.test(x) ? 'mercedes-benz' : x };
  const cils = (t) => (String(t || '').match(/\d[.,]\d/g) || []).map((x) => x.replace(',', '.'));
  const valv = (t) => (String(t || '').match(/(\d+)\s*v\b/i) || [])[1] || '';
  function oscDe(v) {
    const sO = cat().sistemas.filter((s) => /oscilograma/i.test(s.nome || '')).map((s) => s.id); if (!sO.length || !v) return [];
    const mk = MAL(marca(modelo(v.modelo_id).marca_id).nome), c = cils(v.motor)[0], vv = valv(v.motor); if (!c) return [];
    return cat().esquemas.filter((x) => { if (!sO.includes(x.sistema_id) || x.veiculo_id == v.id) return false; const o = veic(x.veiculo_id); if (!o) return false;
      return MAL(marca(modelo(o.modelo_id).marca_id).nome) == mk && cils(o.motor).includes(c) && (!valv(o.motor) || vv == valv(o.motor)) }).sort((a, b) => natural(a.titulo, b.titulo));
  }
  ESQ.oscDe = oscDe;
  const oscHTML = (v) => { const R = oscDe(v); return R.length ? `<div class="esq-h esq-osch"><h2>Oscilogramas deste motor</h2><small>${plural(R.length, 'folha', 'folhas')}</small></div><div class="esq-lista">${R.map((x) => itEsq(x, null, false)).join('')}</div>` : '' };
  function telaCarro(v, f) {
    const tab = f.tab || 'esq', L = cat().esquemas.filter((x) => x.veiculo_id == v.id);
    const nf = (C.fus[v.id] || []).length, comArq = L.filter((x) => x.arquivo_path), falta = comArq.filter((x) => !C.off[x.id]).length;
    const ncp = compsDe(v.id).length, seg = [['esq', 'Esquemas', L.length], ...(ncp ? [['comp', 'Componentes', ncp]] : []), ['fus', 'Fusíveis', C.fus[v.id] ? nf : ''], ['cor', 'Cores', '']];
    const bx = !comArq.length ? '' : BXC == v.id ? `<button type="button" class="esq-ib" id="esq-bcarro" disabled aria-label="Baixando os esquemas deste carro"><span class="esq-spin" style="width:20px;height:20px"></span></button>`
      : `<button type="button" class="esq-ib${falta ? '' : ' ok'}" id="esq-bcarro" aria-label="${falta ? `Baixar ${plural(falta, 'esquema', 'esquemas')} deste carro para usar sem internet` : 'Todos os esquemas deste carro abrem sem internet'}" title="${falta ? 'Baixar o carro inteiro' : 'Tudo no aparelho'}" onclick="esqBaixaCarro('${v.id}')">${ICON(falta ? 'esqoff' : 'esqok')}</button>`;
    const mo = modelo(v.modelo_id), mk = marca(mo.marca_id), soUm = cat().veiculos.filter((x) => x.modelo_id == v.modelo_id).length == 1;
    let h = migalha([['Fabricantes', "S.f={...S.f,lig:1};esqF('ma','')"], [mk.nome || 'Marca', `S.f={...S.f,lig:1};esqF('ma','${mk.id}',1)`], ...(soUm ? [] : [[mo.nome || 'Modelo', `S.f={...S.f,lig:1};esqF('vv','')`]]), [soUm ? mo.nome : (v.ano_inicio ? anos(v) : [v.motor, v.versao].filter(Boolean).join(' ') || mo.nome)]]) +
      `<div class="esq-vcard">${selo(v)}<span class="sp"><b>${e(vNome(v))}</b><small>${e(vSub(v))}</small></span>${bx}</div>
      <div class="esq-seg${seg.length > 3 ? ' rola' : ''}" role="tablist">${seg.map(([k, l, n]) => `<button type="button" role="tab" class="${tab == k ? 'on' : ''}" aria-selected="${tab == k}" onclick="S.f={...S.f,tab:'${k}',cp:'',cq:''};render()">${l}${n !== '' ? `<small>${n}</small>` : ''}</button>`).join('')}</div>`;
    if (tab == 'fus') return h + telaFus(v, f);
    if (tab == 'cor') return h + legenda();
    if (tab == 'comp') return h + telaComp(v, f);
    if (!C.fus[v.id]) carregaFus(v.id, true);
    if (!L.length) return h + `<div class="esq-msg">Este carro ainda não tem esquema.${DONO() ? `<div class="bar"><button type="button" class="pr esq-bt" onclick="go('esqadm',null,null,{novo:1,vv:'${v.id}'})">Enviar esquema deste carro</button></div>` : ''}</div>` + oscHTML(v);
    const cs = {}; L.forEach((x) => { cs[x.sistema_id] = (cs[x.sistema_id] || 0) + 1 });
    const SS = cat().sistemas.filter((s) => cs[s.id]).sort(ordS);
    const sf = f.sis && cs[f.sis] ? f.sis : '';
    const LL = L.filter((x) => !sf || x.sistema_id == sf).sort((a, b) => ordS(sist(a.sistema_id), sist(b.sistema_id)) || natural(a.titulo, b.titulo));
    return h + (SS.length > 1 ? `<div class="esq-chips" role="group" aria-label="Sistema"><button type="button" class="${sf ? '' : 'on'}" aria-pressed="${!sf}" onclick="S.f={...S.f,sis:''};render()">Todos<small>${L.length}</small></button>${SS.map((s) => `<button type="button" class="${sf == s.id ? 'on' : ''}" aria-pressed="${sf == s.id}" onclick="S.f={...S.f,sis:'${s.id}'};render()">${e(s.nome)}<small>${cs[s.id]}</small></button>`).join('')}</div>` : '') +
      `<div class="esq-lista">${LL.map((x) => itEsq(x, null, true)).join('')}</div>` + (sf ? '' : oscHTML(v));
  }

  /* ---------- fusíveis e relés do carro ---------- */
  async function carregaFus(vid, quieto) {
    if (C.fus['_' + vid]) return; C.fus['_' + vid] = 1;
    try {
      if (!online()) throw new Error('offline');
      const L = await res(SB.from('esq_fusiveis').select('*').eq('veiculo_id', vid).eq('oficina_id', OF));
      C.fus[vid] = L || []; IDB.set(KU(vid), C.fus[vid]);
    } catch (x) { const g = await IDB.get(KU(vid)); if (g) C.fus[vid] = g; else if (!quieto) C.fus['!' + vid] = msgErro(x) }
    finally { delete C.fus['_' + vid]; if (!quieto || C.fus[vid]) redesenha() }
  }
  ESQ.carregaFus = carregaFus;
  /* ---------- 2.58: dados técnicos dos componentes (por carro) ---------- */
  const compsDe = (vid) => (cat().componentes || []).filter((c) => c.veiculo_id == vid).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || natural(a.nome, b.nome));
  ESQ.compsDe = compsDe;
  const PAL_FORA = new Set(['sensor', 'sensores', 'dados', 'tecnicos', 'componentes', 'pinos', 'pino', 'resistencia', 'valor', 'valores', 'interruptor', 'eletronico', 'eletronica', 'posicao', 'pressao', 'temperatura', 'sinal', 'motor', 'folha', 'esquema', 'completo', 'pelos', 'acionamento', 'comando']);
  const palavrasC = (t) => nrm(t || '').split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !PAL_FORA.has(w));
  /* componentes que aparecem nesta folha: pela sigla (CKP, MAP…) ou por palavra do nome (sonda, borboleta, embreagem…) */
  function compsRel(x) {
    const L = compsDe(x.veiculo_id); if (!L.length) return { rel: [], resto: [] };
    const t = x.titulo || '', tn = nrm(t);
    if ((x.tags || []).includes('item:completo') || /dados t[eé]cnicos|componentes/i.test(t)) return { rel: L, resto: [], todos: true };
    const sig = new Set((t.match(/\b[A-Z][A-Z0-9]{1,5}\b/g) || []));
    const tw = tn.split(/[^a-z0-9]+/).filter(Boolean);
    const casa = (c) => (c.sigla && sig.has(c.sigla)) || palavrasC(c.nome).some((w) => tw.some((p) => p.length >= 5 && (p.slice(0, Math.min(7, w.length, p.length)) == w.slice(0, Math.min(7, w.length, p.length)) || (p.length >= 7 && w.includes(p.slice(0, 7))) || (w.length >= 7 && p.includes(w.slice(0, 7))))));
    const rel = L.filter(casa); return { rel, resto: L.filter((c) => !rel.includes(c)) };
  }
  ESQ.compsRel = compsRel;
  const chaveC = (c) => nrm([c.nome, c.sigla, ...(c.notas || []), ...(c.tabelas || []).flatMap((t) => [t.titulo, ...(t.colunas || []), ...(t.linhas || []).flat()])].join(' '));
  /* palavras da busca que marcam linhas da tabela (sem as do carro) */
  function marcaLin(q, vid) { const v = veic(vid), car = new Set(nrm(v ? vNome(v) + ' ' + vSub(v) : '').split(/[^a-z0-9]+/)); return nrm(q || '').split(/[\s,;/]+/).filter((w) => w.length >= 3 && !car.has(w)) }
  const MEDI = '<i class="esq-mi" aria-hidden="true"></i>';
  function tabelaC(t, W) {
    const dois = (t.colunas || []).length == 2;
    const hl = (r) => W && W.length && W.some((w) => nrm(r.join(' ')).includes(w)) ? ' hl' : '';
    const mr = (r) => dataRef(refsLinha(t.colunas, r), [t.titulo, r[0]].filter(Boolean).join(' · '));
    const ic = (r) => refsLinha(t.colunas, r).length ? MEDI : '';
    if (dois) return `${t.titulo ? `<h4>${e(t.titulo)}</h4>` : ''}<div class="esq-kv" role="table">${t.linhas.map((r) => `<div class="esq-kvl${hl(r)}${ic(r) ? ' med' : ''}" role="row"${mr(r)}><span role="cell">${e(r[0])}</span><b role="cell">${e(r[1] || '—')}${ic(r)}</b></div>`).join('')}</div>`;
    return `${t.titulo ? `<h4>${e(t.titulo)}</h4>` : ''}<div class="esq-tbw"><table class="esq-tbc"><thead><tr>${(t.colunas || []).map((c) => `<th scope="col">${e(c)}</th>`).join('')}</tr></thead><tbody>${t.linhas.map((r) => `<tr class="${hl(r).trim()}${ic(r) ? ' med' : ''}"${mr(r)}>${(t.colunas || r).map((_, i) => `<td>${e(r[i] || '')}${i && faixaV(r[i]) ? MEDI : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function cardComp(c, aberto, W) {
    const nv = (c.tabelas || []).reduce((a, t) => a + (t.linhas || []).length, 0);
    const sx = c.sigla && c.nome.includes(c.sigla) ? c.nome : c.nome;
    const fo = c.folha && cat().esquemas.find((x) => x.veiculo_id == c.veiculo_id && (x.tags || []).includes('item:f' + String(c.folha).padStart(2, '0')));
    return `<details class="esq-cp" id="cp-${c.id}" data-k="${e(chaveC(c))}" ${aberto ? 'open' : ''}><summary>${c.sigla ? `<span class="sg">${e(c.sigla)}</span>` : `<span class="sg vz">${ICON('esqfio')}</span>`}<span class="nm">${e(sx)}</span><small>${plural(nv, 'valor', 'valores')}</small></summary>
      <div class="esq-cpb">${fusComp(c)}${(c.tabelas || []).map((t) => tabelaC(t, W)).join('')}${(c.notas || []).map((n) => `<p class="esq-cpn">${e(n)}</p>`).join('')}${(fo && S.v != 'esqv') || (DONO() && S.v != 'esqv') ? `<div class="esq-cpa">${fo && S.v != 'esqv' ? `<button type="button" class="sm esq-cpf" onclick="go('esqv','${fo.id}')">Ver na folha ${c.folha}</button>` : ''}${DONO() && S.v != 'esqv' ? `<button type="button" class="sm esq-cpf" onclick="esqCompEd('${c.veiculo_id}','${c.id}')">Editar</button>` : ''}</div>` : ''}</div></details>`;
  }
  ESQ.cardComp = cardComp;
  /* 2.61: o fusível que protege o circuito do componente, numa linha */
  function fusComp(c) {
    const gs = grDe(c); if (!gs.length) return ''; if (!C.fus[c.veiculo_id]) { if (!C.fus['_' + c.veiculo_id]) carregaFus(c.veiculo_id, true); return '' }
    const F = C.fus[c.veiculo_id].filter((f) => gs.some((g) => GR[g].r.test(nrm(f.circuito || '')))).slice(0, 2);
    return F.map((f) => `<p class="esq-dgf">${ICON('esqfus')}<span>Protegido por ${e(fusTxt(f).replace(/^Fusível /, 'fusível ').replace(/^Relé /, 'relé '))}${f.localizacao_caixa ? `<small>${e(f.localizacao_caixa)}</small>` : ''}</span></p>`).join('');
  }
  G.esqCompEd = (vid, id) => esqCarrega('esqadm').then(() => esqComp(vid, id)).catch(() => toast('Não deu para abrir o cadastro. Confira a internet.', 'erro'));
  function filtroC(n) { return n > 3 ? `<div class="esq-pfil">${ICON('search')}<input id="esq-cf" type="search" autocomplete="off" enterkeyhint="search" placeholder="Filtrar: MAP, sonda, 90 °C…" aria-label="Filtrar componentes" oninput="esqCF(this.value)"></div>` : '' }
  G.esqCF = function (q) {
    const W = nrm(q || '').split(/[\s,;/]+/).filter(Boolean); let n = 0;
    document.querySelectorAll('.esq-cp').forEach((d) => { const ok = W.every((w) => (d.dataset.k || '').includes(w)); d.hidden = !ok; if (ok) n++; if (W.length && ok) d.open = true });
    const m = $q('#esq-cfn'); if (m) { m.hidden = !W.length || n > 0; m.textContent = 'Nenhum componente para “' + q + '”.' }
  };
  /* aba "Componentes" do carro */
  function telaComp(v, f) {
    const L = compsDe(v.id), W = f.cq ? marcaLin(f.cq, v.id) : null;
    const novo = DONO() ? `<div class="bar" style="margin:12px 0 0"><button type="button" class="${L.length ? '' : 'pr '}esq-bt" onclick="esqCompEd('${v.id}')">+ Componente</button></div>` : '';
    if (!L.length) return '<div class="esq-msg">Este carro ainda não tem dados de componentes. Eles entram pelo pacote (.zip) com as folhas "Dados técnicos"' + (DONO() ? ' ou pelo botão abaixo.' : '.') + novo + '</div>';
    if (f.cp) setTimeout(() => { const d = $q('#cp-' + f.cp); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }) } }, 60);
    return filtroC(L.length) + `<div class="esq-cps">${L.map((c) => cardComp(c, c.id == f.cp || L.length <= 2, c.id == f.cp ? W : null)).join('')}</div><div class="esq-msg" id="esq-cfn" hidden></div>${novo}${L.length ? `<p class="muted esq-cpdica">Toque numa linha com ${MEDI} para comparar com a medida do multímetro.</p>` : ''}`;
  }
  /* aba "Componentes" do visualizador: os desta folha primeiro (abertos), depois os outros do carro */
  function painelComp(x) {
    const { rel, resto, todos } = compsRel(x), W = (S.f || {}).q ? marcaLin(S.f.q, x.veiculo_id) : null;
    if (!rel.length && !resto.length) return '<div class="esq-msg">Este carro ainda não tem dados de componentes.</div>';
    const n = rel.length + resto.length;
    return filtroC(n) + (todos ? `<div class="esq-cps">${rel.map((c) => cardComp(c, rel.length <= 3, W)).join('')}</div>`
      : (rel.length ? `<div class="esq-h" style="margin-top:0"><h2>Nesta folha</h2><small>${rel.length}</small></div><div class="esq-cps">${rel.map((c) => cardComp(c, rel.length <= 3, W)).join('')}</div>` : '<p class="muted" style="margin:0 0 10px">Nenhum componente desta folha tem dados técnicos.</p>') +
        (resto.length ? `<div class="esq-h"><h2>Outros do carro</h2><small>${resto.length}</small></div><div class="esq-cps">${resto.map((c) => cardComp(c, false, W)).join('')}</div>` : '')) + '<div class="esq-msg" id="esq-cfn" hidden></div>';
  }
  /* busca: componentes ficam no catálogo (funciona sem internet) */
  function buscaComp(q) {
    const W = [...new Set(nrm(q).split(/[\s,;/]+/).filter(Boolean))]; if (!W.length) return [];
    const out = [];
    (cat().componentes || []).forEach((c) => {
      const v = veic(c.veiculo_id), d = nrm(vNome(v) + ' ' + (v ? vSub(v) : '') + ' componente dados tecnicos ') + ' ' + chaveC(c);
      let sc = 0, ok = true; W.forEach((w) => { if (d.includes(w)) sc += c.sigla && nrm(c.sigla) == w ? 3 : 1; else { const s = w.length >= 3 ? simPal(w, d) : 0; if (s >= 0.5) sc += s; else ok = false } });
      if (ok) out.push({ tipo: 'componente', id: c.id, veiculo_id: c.veiculo_id, titulo: c.nome, sigla: c.sigla, detalhe: vNome(v), score: sc });
    });
    return out.sort((a, b) => b.score - a.score || natural(a.titulo, b.titulo)).slice(0, 8);
  }
  ESQ.buscaComp = buscaComp;

  /* ---------- 2.60: comparar a medida do multímetro com o valor da tabela ---------- */
  /* lê "4,5 a 5,5 V", "0,5–4,5 V", "< 1 Ω", "acima de 10 MΩ", "≈ 5 V", "2,5 kΩ ± 10%", "12 V"… */
  const UN = { mv: ['V', 1e-3], v: ['V', 1], vcc: ['V', 1], vdc: ['V', 1], 'mω': ['Ω', 1e-3], 'ω': ['Ω', 1], 'kω': ['Ω', 1e3], 'mω2': ['Ω', 1e6], ohm: ['Ω', 1], ohms: ['Ω', 1], kohm: ['Ω', 1e3], kohms: ['Ω', 1e3], mohm: ['Ω', 1e6], ma: ['A', 1e-3], a: ['A', 1], hz: ['Hz', 1], khz: ['Hz', 1e3], '%': ['%', 1], ms: ['ms', 1] };
  /* sem a flag "i": "A" (ampère) não pode casar com a preposição "a" */
  const RUN = '(mV|[Vv]\\s?(?:[Cc][Cc]|[Dd][Cc])|[Vv]|k\\s?[Ω\\u2126]|M\\s?[Ω\\u2126]|m\\s?[Ω\\u2126]|[Ω\\u2126]|[kK]\\s?[Oo]hms?|M\\s?[Oo]hms?|[Oo]hms?|mA|A|kHz|[Hh]z|%|ms)(?![a-zà-úA-Z])';
  const ci = (w) => w.replace(/[a-zà-ú]/g, (c) => '[' + c + c.toUpperCase() + ']');
  /* "1.200" é mil e duzentos; "1,5" e "1.5" são um e meio */
  const RNUM = '(\\d{1,3}(?:\\.\\d{3})+(?![.,]?\\d)|\\d+(?:[.,]\\d+)?)';
  const numBR = (t) => { t = String(t); return /^\d{1,3}(\.\d{3})+$/.test(t) ? +t.replace(/\./g, '') : +t.replace(',', '.') };
  function unid(u) {
    const k = String(u || '').replace(/\s/g, '').toLowerCase(); if (!k) return null;
    if (/^m(ω|ohms?)$/.test(k)) return u.replace(/\s/g, '')[0] == 'M' ? ['Ω', 1e6, 'MΩ'] : ['Ω', 1e-3, 'mΩ'];
    const x = UN[k]; if (!x) return null;
    const lab = { mv: 'mV', v: 'V', vcc: 'V', vdc: 'V', 'ω': 'Ω', 'kω': 'kΩ', ohm: 'Ω', ohms: 'Ω', kohm: 'kΩ', kohms: 'kΩ', ma: 'mA', a: 'A', hz: 'Hz', khz: 'kHz', '%': '%', ms: 'ms' }[k] || u;
    return [x[0], x[1], lab];
  }
  function faixaV(txt) {
    let t = String(txt || '').replace(/−/g, '-').replace(/\s+/g, ' ').trim(); if (!t || t.length > 120) return null;
    /* tira as condições: "a 20 °C", "(80 °C)", "@ 3000 rpm" */
    t = t.replace(/\(?\s*(?:a|em|@|com)?\s*-?\d+(?:[.,]\d+)?\s*°\s*C\s*\)?/gi, ' ').replace(/\(?\s*(?:a|em|@)?\s*\d+(?:[.,]\d+)?\s*rpm\s*\)?/gi, ' ').replace(/\s+/g, ' ').trim();
    const R = (re) => t.match(new RegExp(re));
    let m;
    /* faixa: 4,5 a 5,5 V · 0,5–4,5 V · 2 kΩ - 3 kΩ · entre 1 e 2 V */
    if ((m = R('(?:' + ci('entre') + '\\s+)?' + RNUM + '\\s*(?:' + RUN + ')?\\s*(?:a|at[eé]|-|–|—|~|e)\\s*' + RNUM + '\\s*' + RUN))) {
      const u2 = unid(m[4]), u1 = unid(m[2]) || u2; if (!u2 || u1[0] != u2[0]) return null;
      let a = numBR(m[1]) * u1[1], b = numBR(m[3]) * u2[1]; if (a > b) [a, b] = [b, a];
      return { tipo: 'faixa', min: a, max: b, u: u2[0], lab: u2[2], mult: u2[1] };
    }
    /* com tolerância: 5 V ± 0,5 V · 2,5 kΩ ± 10% */
    if ((m = R(RNUM + '\\s*' + RUN + '\\s*(?:±|\\+/-|\\+-)\\s*' + RNUM + '\\s*(?:' + RUN + ')?'))) {
      const u = unid(m[2]); if (!u) return null; const c = numBR(m[1]) * u[1];
      const tl = /%/.test(m[4] || '') ? Math.abs(c) * numBR(m[3]) / 100 : numBR(m[3]) * ((unid(m[4]) || u)[1]);
      return { tipo: 'tol', min: c - tl, max: c + tl, alvo: c, u: u[0], lab: u[2], mult: u[1] };
    }
    /* limite: < 1 Ω · abaixo de 0,2 V · máx. 1 Ω · até 1 Ω */
    if ((m = R('(?:<|≤|' + ci('menor') + ' (?:que|de)|' + ci('abaixo') + ' de|' + ci('menos') + ' de|' + '(?:' + ci('max') + '|' + ci('máx') + ')' + '(?:imo|\\.)?|' + '(?:' + ci('ate') + '|' + ci('até') + ')' + ')\\s*:?\\s*' + RNUM + '\\s*' + RUN))) { const u = unid(m[2]); if (!u) return null; return { tipo: 'max', min: -Infinity, max: numBR(m[1]) * u[1], u: u[0], lab: u[2], mult: u[1] } }
    if ((m = R('(?:>|≥|' + ci('maior') + ' (?:que|de)|' + ci('acima') + ' de|' + ci('mais') + ' de|' + '(?:' + ci('min') + '|' + ci('mín') + ')' + '(?:imo|\\.)?)\\s*:?\\s*' + RNUM + '\\s*' + RUN))) { const u = unid(m[2]); if (!u) return null; return { tipo: 'min', min: numBR(m[1]) * u[1], max: Infinity, u: u[0], lab: u[2], mult: u[1] } }
    /* valor só: 5 V · ≈ 12 V · cerca de 2,5 kΩ (aceita 10% para mais ou para menos) */
    if ((m = R('(?:^|[\\s≈~(:]|' + ci('aprox') + '\\.?|' + ci('cerca') + ' de)\\s*' + RNUM + '\\s*' + RUN))) {
      const u = unid(m[2]); if (!u) return null; const c = numBR(m[1]) * u[1], tl = c ? Math.abs(c) * 0.1 : 0.5 * u[1];
      return { tipo: 'alvo', min: c - tl, max: c + tl, alvo: c, u: u[0], lab: u[2], mult: u[1] };
    }
    return null;
  }
  ESQ.faixa = faixaV;
  const fmtN = (x, f) => { const v = x / f.mult, a = Math.abs(v); return (a >= 100 ? Math.round(v * 10) / 10 : a >= 10 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) };
  const fxTxt = (f) => f.tipo == 'max' ? 'até ' + fmtN(f.max, f) + ' ' + f.lab : f.tipo == 'min' ? 'acima de ' + fmtN(f.min, f) + ' ' + f.lab
    : f.tipo == 'faixa' ? fmtN(f.min, f) + ' a ' + fmtN(f.max, f) + ' ' + f.lab : fmtN(f.alvo, f) + ' ' + f.lab + ' (' + fmtN(f.min, f) + ' a ' + fmtN(f.max, f) + (f.tipo == 'alvo' ? ', 10% para mais ou menos' : '') + ')';
  /* o que foi digitado: "4,8", "2400 Ω", "2,4k", "480 mV" (sem unidade = a unidade da tabela) */
  function medido(txt, f) {
    const t = String(txt || '').replace(/−/g, '-').trim(); const m = t.match(new RegExp('^(-?\\d+(?:[.,]\\d+)?|-?[.,]\\d+)\\s*' + '(?:' + RUN.replace('(?![a-zà-úA-Z])', '') + ')?\\s*$'))
      || t.match(/^(-?\d+(?:[.,]\d+)?|-?[.,]\d+)\s*([kKM])\s*$/);
    if (!m) return null; const n = numBR(m[1].replace(/^(-?)[.,]/, '$10.')); if (!isFinite(n)) return null;
    if (m[2] && /^[kKM]$/.test(m[2])) return n * (m[2] == 'M' ? 1e6 : 1e3);
    if (m[2]) { const u = unid(m[2]); if (!u || u[0] != f.u) return NaN; return n * u[1] }
    return n * f.mult;
  }
  ESQ.medido = medido;
  function compara(f, x) {
    if (x == null) return null; if (isNaN(x)) return { r: 'un', t: 'Unidade diferente da tabela (' + f.lab + ').' };
    const larg = isFinite(f.max) && isFinite(f.min) ? f.max - f.min : Math.abs(isFinite(f.max) ? f.max : f.min) || 1;
    if (x < f.min) { const d = f.min - x; return { r: 'baixo', t: 'Abaixo do esperado', d: fmtN(d, f) + ' ' + f.lab + ' a menos que o mínimo' + (f.min && d / Math.abs(f.min) < 10 ? ' (' + Math.round((d / Math.abs(f.min)) * 100) + '%)' : '') } }
    if (x > f.max) { const d = x - f.max; return { r: 'alto', t: 'Acima do esperado', d: fmtN(d, f) + ' ' + f.lab + ' a mais que o máximo' + (f.max && d / Math.abs(f.max) < 10 ? ' (' + Math.round((d / Math.abs(f.max)) * 100) + '%)' : '') } }
    const perto = isFinite(f.max) && isFinite(f.min) && (x - f.min < larg * 0.05 || f.max - x < larg * 0.05);
    return { r: perto ? 'lim' : 'ok', t: perto ? 'Dentro, mas no limite' : 'Dentro do esperado', d: '' };
  }
  ESQ.compara = compara;
  const ESCALA = { V: 'Multímetro em tensão (V CC). Ponta preta no negativo da bateria ou no terra do módulo.', 'Ω': 'Multímetro em resistência (Ω): chave desligada e conector solto do módulo.', A: 'Multímetro em corrente (A), ligado em série com o circuito.', Hz: 'Multímetro em frequência (Hz), com o motor funcionando.', '%': 'Multímetro em ciclo de trabalho (%), com o componente sendo acionado.', ms: 'Tempo em milissegundos (osciloscópio ou multímetro com essa função).' };
  /* referências de uma linha da tabela: as células com unidade elétrica */
  const refsLinha = (cols, r) => r.map((v, i) => ({ lab: (cols && cols[i]) || '', txt: v, f: i ? faixaV(v) : null })).filter((x) => x.f);
  const dataRef = (refs, item) => refs.length ? ` data-med="${e(JSON.stringify({ i: item, r: refs.map((x) => [x.lab, x.txt]) }))}" tabindex="0"` : '';
  ESQ.dataRef = dataRef;
  const MED = { v: '' };
  G.esqMede = function (el) {
    let d; try { d = JSON.parse(el.dataset.med) } catch (z) { return }
    const R = d.r.map(([lab, txt]) => ({ lab, txt, f: faixaV(txt) })).filter((x) => x.f); if (!R.length) return;
    MED.R = R; MED.k = 0; MED.item = d.i; MED.d = d; MED.fc = null; MED.c = null; MED.scan = null; MED.scanDif = false;
    const H = d.dg ? histMed(d.dg.o, d.dg.t, d.k) : null;
    sheet('Comparar medida', `<div class="esq-med"><p class="it">${e(d.i || '')}</p>
      ${d.fio ? `<div class="fio"><span>Fio ${corFio(d.fio)}</span><span class="esq-seg2 sm" role="group" aria-label="A cor do fio confere no carro?"><button type="button" aria-pressed="false" onclick="esqMedeFio(1)">Confere</button><button type="button" aria-pressed="false" onclick="esqMedeFio(0)">Não confere</button></span></div><p class="muted fiod" id="esq-mfio">Antes de medir, confira a cor do fio no conector.</p>` : ''}
      ${R.length > 1 ? `<div class="esq-chips" role="group" aria-label="Valor de referência">${R.map((x, k) => `<button type="button" class="${k ? '' : 'on'}" aria-pressed="${!k}" onclick="esqMedeK(${k})">${e(x.lab || 'Valor ' + (k + 1))}</button>`).join('')}</div>` : ''}
      <div class="ref"><small>Valor da tabela</small><b id="esq-mref"></b><span id="esq-mfx"></span></div>
      <label class="in"><span>Medi no multímetro</span><span class="cx"><input id="esq-mval" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="Ex.: 4,8" oninput="esqMedeV(this.value)" onkeydown="if(event.key=='Enter'){event.preventDefault();this.blur()}"><span id="esq-mun"></span></span></label>
      <div id="esq-mres" class="res" role="status" aria-live="polite"></div>
      ${d.scan ? `<label class="in scan"><span>Scanner mostra (opcional)</span><span class="cx"><input id="esq-mscan" inputmode="decimal" autocomplete="off" placeholder="Tensão do sensor no scanner" oninput="esqMedeV(document.getElementById('esq-mval').value)"><span>V</span></span></label>` : ''}
      ${d.rm ? `<p class="hist">Neste modelo, deu certo com: <b class="ok">${e(d.rm)}</b></p>` : ''}
      ${H ? `<p class="hist">Última vez neste carro (${e(H.dia)}): <b class="${H.st == 'ok' || H.st == 'lim' ? 'ok' : 'fo'}">${e(H.v)}</b></p>` : ''}
      <p class="muted dica" id="esq-mdica"></p>
      ${d.dg ? `<div class="bar" style="margin-top:14px"><span class="sp"></span><button type="button" class="pr esq-bt" id="esq-msalva" onclick="esqMedeSalva()" disabled>Salvar no teste</button></div>` : ''}</div>`);
    esqMedeK(0); setTimeout(() => { const i = $q('#esq-mval'); if (i) i.focus() }, 80);
  };
  G.esqMedeK = function (k) {
    MED.k = k; const x = MED.R[k]; if (!x) return;
    document.querySelectorAll('.esq-med .esq-chips button').forEach((b, i) => { b.classList.toggle('on', i == k); b.setAttribute('aria-pressed', i == k) });
    $q('#esq-mref').textContent = x.txt; const dc = MED.d && MED.d.como; const fx = fxTxt(x.f); $q('#esq-mfx').textContent = nrm(fx).replace(/\s/g, '') == nrm(x.txt).replace(/\s/g, '') ? '' : 'Aceito: ' + fx; $q('#esq-mun').textContent = x.f.lab; $q('#esq-mdica').textContent = (dc ? dc + ' ' : '') + (dc ? '' : ESCALA[x.f.u] || '');
    esqMedeV(($q('#esq-mval') || {}).value || '');
  };
  G.esqMedeV = function (v) {
    const x = MED.R[MED.k], box = $q('#esq-mres'); if (!x || !box) return; MED.v = v;
    const sv = $q('#esq-msalva'); MED.c = null; if (sv) sv.disabled = true;
    if (!String(v).trim()) { box.className = 'res'; box.innerHTML = ''; return }
    const c = compara(x.f, medido(v, x.f));
    if (!c) { box.className = 'res un'; box.textContent = 'Digite só o número (ex.: 4,8 ou 2,4k).'; return }
    if (c.r != 'un') { MED.c = c; if (sv) sv.disabled = false }
    /* scanner × multímetro: o pino e o scanner deveriam mostrar a mesma tensão */
    const si = $q('#esq-mscan'), sc = si && String(si.value || '').trim() ? numBR(String(si.value).replace(',', '.').replace(/[^\d.]/g, '')) : null, xm = medido(v, x.f);
    MED.scan = null; MED.scanDif = false;
    if (sc != null && isFinite(sc) && isFinite(xm)) { MED.scan = sc; MED.scanDif = Math.abs(sc - xm) > Math.max(0.3, Math.abs(xm) * 0.1) }
    /* digitou em Ω com a tabela em kΩ (ou em mV com a tabela em V)? avisa */
    let alt = '';
    if ((c.r == 'baixo' || c.r == 'alto') && /^\s*[\d.,]+\s*$/.test(v) && x.f.mult != 1) { const b = numBR(v); const ok2 = compara(x.f, b); if (ok2 && (ok2.r == 'ok' || ok2.r == 'lim')) alt = 'Se a leitura foi em ' + x.f.u + ' (' + fmtN(b, { mult: 1 }) + ' ' + x.f.u + ' = ' + fmtN(b, x.f) + ' ' + x.f.lab + '), está dentro.' }
    box.className = 'res ' + c.r; box.innerHTML = `<b>${c.r == 'ok' ? '✓' : c.r == 'lim' ? '!' : c.r == 'un' ? '?' : '✗'} ${e(c.t)}</b>${c.d ? `<small>${e(c.d)}</small>` : ''}${alt ? `<small class="alt">${e(alt)}</small>` : ''}${MED.scanDif ? `<small class="alt">O scanner mostra ${String(MED.scan).replace('.', ',')} V e o pino ${e(v)}: o sinal se perde no fio ou na UCE.</small>` : ''}`;
  };
  G.esqMedeFio = function (k) {
    MED.fc = k; document.querySelectorAll('.esq-med .fio button').forEach((b, i) => { const on = (i == 0) == !!k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) });
    const t = $q('#esq-mfio'); if (t) { t.className = k ? 'muted fiod' : 'fiod aviso'; t.textContent = k ? 'Fio conferido.' : 'Cor diferente: pode ser outra versão ou chicote mexido. Confira se o esquema é deste carro antes de condenar a peça.' }
  };
  /* salva a medida no teste do Diagnóstico (fica no laudo) */
  G.esqMedeSalva = function () {
    const d = MED.d, x = MED.R[MED.k], c = MED.c; if (!d || !d.dg || !x || !c || !window.DG || !DG.esqMed) return;
    const v = String(MED.v || '').trim(), un = /[a-zA-ZΩ%]/.test(v) ? '' : ' ' + x.f.lab;
    const xn = medido(v, x.f);
    DG.esqMed(d.dg.t, { k: d.k || d.i, i: d.i, lab: x.lab, ref: x.txt, v: v + un, st: c.r, fio: d.fio || '', fc: MED.fc, em: Date.now(), pp: d.pp || '', n: isFinite(xn) ? xn : null, u: x.f.u, ...(MED.scan != null ? { scan: MED.scan, scanDif: MED.scanDif } : {}) });
    closeM(); toast(MED.fc === 0 ? 'Medida salva como inconclusiva: o fio não confere' : 'Medida salva no teste');
  };
  /* última medida do mesmo ponto neste carro (outras O.S.) */
  function histMed(oid, tid, k) {
    const o = typeof od == 'function' && od(oid); if (!o || !o.veh || !k) return null; let H = null;
    (db.orders || []).forEach((x) => { if (x.id == oid || x.veh != o.veh || !x.dg || !x.dg.t || !x.dg.t[tid]) return; (x.dg.t[tid].med || []).forEach((m) => { if (m.k == k && (!H || m.em > H.em)) H = m }) });
    return H ? { v: H.v, st: H.st, em: H.em, dia: new Date(H.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) } : null;
  }
  ESQ.histMed = histMed;

  /* =====================================================================
     2.61: PONTE COM O DIAGNÓSTICO
     Cada teste de sensor ou atuador procura, no esquema do carro do cliente,
     os componentes, os pinos e o fusível do circuito. O chassi confere se o esquema é deste carro.
     ===================================================================== */
  const GR = {
    map: { s: ['MAP'], r: /\bmap\b|pressao (absoluta )?(do |no )?coletor/, n: 'MAP' },
    maf: { s: ['MAF'], r: /\bmaf\b|massa de ar|fluxo de ar|medidor de ar/, n: 'MAF' },
    iat: { s: ['IAT', 'ACT'], r: /\biat\b|temperatura do ar/, n: 'Temperatura do ar' },
    ect: { s: ['ECT', 'CTS', 'WTS'], r: /\bect\b|\bcts\b|temperatura (do motor|da agua|do liquido|de arrefec)/, n: 'Temperatura do motor' },
    tps: { s: ['TPS', 'APP', 'ETC'], r: /\btps\b|borboleta|pedal do acelerador/, n: 'Borboleta' },
    o2: { s: ['O2', 'HO2S', 'LAMBDA', 'HEGO', 'UEGO'], r: /sonda|lambda|\bo2\b|ho2s/, n: 'Sonda lambda' },
    inj: { s: ['INJ'], r: /\bbicos?\b|injetor/, n: 'Bicos' },
    ign: { s: ['BOB'], r: /bobina/, n: 'Bobina' },
    ckp: { s: ['CKP'], r: /\bckp\b|sensor de rotacao|sinal de rotacao|roda fonica|virabrequim/, n: 'Rotação (CKP)' },
    cmp: { s: ['CMP'], r: /\bcmp\b|sensor de fase|sinal de fase|arvore de comando/, n: 'Fase (CMP)' },
    knock: { s: ['KS'], r: /detonac|\bks\b/, n: 'Detonação' },
    bomba: { s: [], r: /bomba de combust|bomba eletrica|rele da bomba|\bbomba\b/, n: 'Bomba' },
    canister: { s: ['EVAP'], r: /canister|purga/, n: 'Canister' },
    vent: { s: [], r: /ventoinha|eletroventilador|ventilador do radiador/, n: 'Ventoinha' },
    iac: { s: ['IAC'], r: /marcha lenta|motor de passo|\biac\b/, n: 'Marcha lenta' },
    ecu: { s: ['ECU', 'ECM', 'PCM'], r: /\becu\b|\becm\b|modulo de (injecao|controle do motor)|central (de injecao|eletronica)/, n: 'Módulo' },
    carga: { s: [], r: /alternador|bateria|recarga/, n: 'Carga' }
  };
  const TG = { map: ['map'], maf: ['maf'], ect: ['ect'], iatect: ['iat', 'ect'], tps: ['tps'], relearn: ['tps'], tbvis: ['tps'], o2: ['o2'], o2post: ['o2'], o2resp: ['o2'], o2heat: ['o2'], wbo2: ['o2'], idle: ['iac', 'tps'], iacpos: ['iac'], fan: ['vent'], pumpact: ['bomba'], pumpcur: ['bomba'], fpress: ['bomba'], fhold: ['bomba'], fflow: ['bomba'], ckpcmp: ['ckp', 'cmp'], rpmcrank: ['ckp'], ign: ['ign'], spark: ['ign'], swapcoil: ['ign'], injwave: ['inj'], injcur: ['inj'], injbal: ['inj'], noid: ['inj'], swapinj: ['inj'], injbench: ['inj'], knock: ['knock'], evap: ['canister'], ecugnd: ['ecu'], refgnd: ['map', 'tps', 'ect', 'iat', 'ckp', 'cmp', 'maf'], bat: ['carga'], ripple: ['carga'], misf: ['ign', 'inj'], res: ['map', 'ect', 'iat', 'tps', 'inj', 'ign', 'ckp', 'cmp', 'knock', 'o2'] };
  ESQ.TG = TG; ESQ.GR = GR;
  /* código de falha → grupo */
  const CODR = [[100, 104, 'maf'], [105, 109, 'map'], [110, 114, 'iat'], [115, 119, 'ect'], [120, 124, 'tps'], [125, 125, 'ect'], [128, 128, 'ect'], [130, 167, 'o2'], [200, 212, 'inj'], [220, 229, 'tps'], [230, 232, 'bomba'], [261, 296, 'inj'], [300, 312, 'ign'], [325, 334, 'knock'], [335, 339, 'ckp'], [340, 349, 'cmp'], [351, 362, 'ign'], [441, 459, 'canister'], [480, 486, 'vent'], [505, 509, 'iac'], [560, 563, 'carga'], [600, 606, 'ecu'], [620, 625, 'carga'], [641, 643, 'ecu'], [2100, 2119, 'tps'], [2135, 2135, 'tps'], [2195, 2198, 'o2'], [2300, 2330, 'ign']];
  function codGr(c) { c = String(c || '').toUpperCase().trim(); if (c[0] != 'P') return []; const n = parseInt(c.slice(1), 10); if (isNaN(n)) return []; const x = CODR.find(([a, b]) => n >= a && n <= b); return x ? [x[2]] : [] }
  ESQ.codGr = codGr;
  const grDe = (c) => Object.keys(GR).filter((g) => (c.sigla && GR[g].s.includes(String(c.sigla).toUpperCase())) || GR[g].r.test(nrm(c.nome || '')));
  /* pinos de todos os esquemas do carro (para o Diagnóstico) */
  C.pc = {};
  async function pinosCarro(vid) {
    if (C.pc[vid] || C.pc['_' + vid]) return; C.pc['_' + vid] = 1;
    const E = cat().esquemas.filter((x) => x.veiculo_id == vid).map((x) => x.id), K = 'esq:pc:' + OF + ':' + vid;
    try {
      if (!E.length) { C.pc[vid] = []; return }
      if (!online()) throw new Error('offline');
      const con = await res(SB.from('esq_conectores').select('*').in('esquema_id', E).eq('oficina_id', OF));
      const ids = (con || []).map((c) => c.id), pin = ids.length ? await res(SB.from('esq_pinos').select('*').in('conector_id', ids)) : [];
      const CN = {}; (con || []).forEach((c) => { CN[c.id] = c });
      C.pc[vid] = (pin || []).filter((p) => CN[p.conector_id]).map((p) => ({ ...p, con: CN[p.conector_id] })).sort((a, b) => natural(a.con.codigo + ' ' + a.numero, b.con.codigo + ' ' + b.numero));
      IDB.set(K, C.pc[vid]);
    } catch (x) {
      const g = await IDB.get(K); if (g) C.pc[vid] = g;
      else { const L = []; E.forEach((id) => { const d = C.det[id]; if (d) d.con.forEach((c) => (d.pin[c.id] || []).forEach((p) => L.push({ ...p, con: c }))) }); C.pc[vid] = L }
    } finally { delete C.pc['_' + vid]; if (S.v == 'diag' || S.v == 'order') render() }
  }
  ESQ.pinosCarro = pinosCarro;
  /* fusíveis para o Diagnóstico: carrega uma vez só (se falhar, não tenta de novo a cada tela) */
  function fusDg(vid) { if (C.fus[vid] || C.fus['_' + vid] || C.fus['?' + vid]) return; C.fus['?' + vid] = 1; carregaFus(vid, true).then(() => { if ((S.v == 'diag' || S.v == 'order') && C.fus[vid]) render() }) }
  /* o que o esquema do carro tem para estes grupos */
  function achaGr(vid, G0) {
    const gs = G0.filter((g) => GR[g]); if (!gs.length) return null;
    const so = (g) => g == 'ecu' ? /massa|negativ|aliment|positivo|\b15\b|\b30\b|\b31\b/ : null;
    const comps = compsDe(vid).filter((c) => grDe(c).some((g) => gs.includes(g)));
    const P = (C.pc[vid] || []).filter((p) => { const f = nrm(p.funcao || ''), cn = nrm((p.con.nome || '') + ' ' + (p.con.codigo || ''));
      return gs.some((g) => { const lim = so(g); if (GR[g].r.test(f)) return !lim || lim.test(f); return !lim && GR[g].r.test(cn) }) });
    const ref = G0.length > 3; /* refgnd: só referência e massa */
    const pins = ref ? P.filter((p) => /refer|\b5 ?v\b|massa|negativ/.test(nrm((p.funcao || '') + ' ' + (p.valor_esperado || '')))) : P;
    const fus = (C.fus[vid] || []).filter((f) => gs.some((g) => GR[g].r.test(nrm(f.circuito || ''))));
    return { gs, comps, pins, fus };
  }
  ESQ.achaGr = achaGr;
  /* 2.61.1: para onde "Abrir no esquema" leva: a folha que cita o sensor no título
     (ex.: "Folha 5 · … CKP e CTS"), depois o esquema dos pinos, depois o componente */
  const termoGr = (gs) => [...new Set(gs.flatMap((g) => GR[g].s.length ? GR[g].s : [GR[g].n]))].join(' ');
  /* títulos de folha que também valem para o grupo */
  const TIT = { ign: /ignicao/, carga: /partida|alternador|recarga/, vent: /arrefecimento|ventoinha/, inj: /injetores/ };
  function folhaDe(vid, gs) {
    const L = cat().esquemas.filter((x) => x.veiculo_id == vid && gs.some((g) => { const t = nrm((x.titulo || '') + ' ' + (x.descricao || '')); return GR[g].r.test(t) || (TIT[g] && TIT[g].test(t)) || GR[g].s.some((k) => new RegExp('\\b' + k.toLowerCase() + '\\b').test(t)) }));
    const comp = (x) => /complet|geral/.test(nrm(x.titulo || '')) || (x.tags || []).includes('item:completo');
    return L.sort((a, b) => comp(a) - comp(b) || natural(a.titulo, b.titulo))[0] || null;
  }
  function alvoDg(x, A, gs, o) {
    const ex = `,os:'${o.id}',cv:'${o.veh}'`, q = e(JSON.stringify(termoGr(gs)));
    const fo = folhaDe(x.id, gs); if (fo) return `go('esqv','${fo.id}',null,{q:${q},semGav:1${ex}})`;
    const p = A.pins[0]; if (p) return `go('esqv','${p.con.esquema_id}',null,{q:${q},semGav:1${ex}})`;
    if (A.comps[0]) return `go('esq',null,null,{vv:'${x.id}',tab:'comp',cp:'${A.comps[0].id}'${ex}})`;
    if (A.fus[0]) return `go('esq',null,null,{vv:'${x.id}',tab:'fus'${ex}})`;
    return `go('esq',null,null,{vv:'${x.id}'${ex}})`;
  }
  ESQ.folhaDe = folhaDe;
  const pinoK = (p) => 'p:' + (p.con.codigo || p.con.nome || '') + ':' + p.numero;
  const fusTxt = (f) => (f.tipo == 'rele' ? 'Relé ' : 'Fusível ') + (f.posicao || '') + (f.amperagem ? ' (' + String(f.amperagem).replace('.', ',') + ' A)' : '') + (f.caixa ? ' · ' + f.caixa : '');
  ESQ.fusTxt = fusTxt;
  const carroEsq = (o) => { const v = o && o.veh && vh(o.veh); return v && v.esqv && veic(v.esqv) ? veic(v.esqv) : null };
  /* bloco do teste no Diagnóstico: fechado mostra um resumo de uma linha */
  /* =====================================================================
     2.62: TESTE DO CIRCUITO PASSO A PASSO
     Papel de cada pino (alimentação, referência 5 V, massa, sinal, comando), valor esperado
     (o do esquema ou um genérico avisado), conclusão, referência compartilhada, fio de ponta a ponta,
     scanner × multímetro e o valor que deu certo neste modelo.
     ===================================================================== */
  function papelP(p) {
    const f = nrm((p.funcao || '') + ' ' + (p.valor_esperado || ''));
    if (/sinal|\bsig\b|saida/.test(f)) return 'sinal';
    if (/massa|negativ|terra|\bgnd\b|\b31\b/.test(f)) return 'massa';
    if (/\b5 ?v\b|referencia|\bvref\b|\bvcc\b/.test(f)) return 'ref';
    if (/aquec|comando|aciona|controle|pulso|\bpwm\b/.test(f)) return 'cmd';
    if (/alimenta|positivo|pos.chave|\b12 ?v\b|bateria|\b15\b|\b30\b|\+/.test(f)) return 'alim';
    return 'sinal';
  }
  ESQ.papelP = papelP;
  const PAP = { ref: ['Referência 5 V', 1], alim: ['Alimentação', 2], massa: ['Massa', 3], sinal: ['Sinal', 4], cmd: ['Comando', 5] };
  /* valor genérico quando o esquema não diz (aparece escrito "genérico") */
  const GEN = { ref: '4,5 a 5,5 V', alim: '11 a 14,5 V', massa: 'até 0,2 V' };
  const GENS = { map: '0,5 a 4,5 V', tps: '0,3 a 4,8 V', ect: '0,3 a 4,7 V', iat: '0,3 a 4,7 V', o2: '0,1 a 0,9 V' };
  const COMO = {
    ref: 'Chave ligada, conector ligado. Ponta vermelha no pino, preta no negativo da bateria.',
    alim: 'Chave ligada (ou motor girando), conector ligado. Ponta preta no negativo da bateria.',
    massa: 'Chave ligada. Ponta vermelha no pino de massa, preta no negativo da bateria: é a queda de tensão da massa.',
    sinal: 'Conector ligado, medindo por trás (sem furar o fio). Ponta preta na massa do sensor ou no negativo da bateria.',
    cmd: 'Use caneta de polaridade ou osciloscópio com o motor girando.',
    fio: 'Chave desligada. Solte o conector do sensor e o da UCE e meça o fio de uma ponta à outra.'
  };
  const SCANG = ['map', 'tps', 'ect', 'iat', 'o2', 'maf'];
  /* de/para escrito na função do pino: "Sinal CKP (−) → CKP 1" */
  function destinoP(p) { const m = String(p.funcao || '').match(/(?:→|->)\s*(.+?)\s+([A-Za-z]?\d+[A-Za-z]?|[A-Za-z])\s*$/); return m ? { con: m[1].trim(), pino: m[2] } : null }
  ESQ.destinoP = destinoP;
  /* passos do circuito para os pinos do teste */
  function passos(A, gs) {
    const ind = gs.includes('ckp') && A.pins.length && A.pins.every((p) => papelP(p) == 'sinal') && A.pins.length <= 3;
    return A.pins.map((p) => {
      const pp = papelP(p); let ref = p.valor_esperado && faixaV(p.valor_esperado) ? p.valor_esperado : '', gen = false;
      if (!ref && GEN[pp]) { ref = GEN[pp]; gen = true }
      if (!ref && pp == 'sinal') { const g = gs.find((x) => GENS[x]); if (g) { ref = GENS[g]; gen = true } else if (ind) { ref = '200 a 1.500 Ω'; gen = true } }
      const como = ind && pp == 'sinal' && /Ω/.test(ref) ? 'Chave desligada, conector do sensor solto: meça entre os dois pinos do sensor de rotação.' : COMO[pp];
      return { p, pp, ref, gen, como, k: pinoK(p), d: destinoP(p) };
    }).sort((a, b) => PAP[a.pp][1] - PAP[b.pp][1]);
  }
  /* pinos de referência ou massa que outros sensores também usam */
  function compartilha(vid, p, gs) {
    const L = C.pc[vid] || [], k = (x) => (x.con.codigo || x.con.nome || '') + ':' + x.numero, kk = k(p), outros = new Set();
    L.forEach((x) => { if (k(x) != kk) return; Object.keys(GR).forEach((g) => { if (!gs.includes(g) && GR[g].r.test(nrm(x.funcao || ''))) outros.add(g) }) });
    return [...outros];
  }
  ESQ.compartilha = compartilha;
  /* número da medida (para o "valor certo neste modelo") */
  const numMed = (m) => { if (m.n != null) return { n: m.n, u: m.u || '' }; const f = faixaV(m.ref); if (!f) return null; const x = medido(String(m.v).replace(/\s*[A-Za-zΩ%]+$/, '').trim(), f); return isFinite(x) ? { n: x, u: f.u, f } : null };
  function refModelo(vid, tid, k, oid) {
    const V = [];
    (db.orders || []).forEach((o) => { if (o.id == oid || !o.veh || !o.dg || !o.dg.t || !o.dg.t[tid]) return; const v = vh(o.veh); if (!v || v.esqv != vid) return;
      (o.dg.t[tid].med || []).forEach((m) => { if (m.k != k || !(m.st == 'ok' || m.st == 'lim') || m.fc === 0) return; const x = numMed(m); if (x) V.push(x) }) });
    if (!V.length) return null; const n = V.map((x) => x.n).sort((a, b) => a - b), u = V[0].u, mult = u == 'Ω' && n[0] >= 1000 ? 1e3 : 1, lab = mult == 1e3 ? 'kΩ' : u;
    const f = (x) => (Math.round((x / mult) * 100) / 100).toLocaleString('pt-BR'), med = n[Math.floor(n.length / 2)];
    return { txt: f(med) + ' ' + lab + (n.length > 1 ? ' (' + n.length + ' medidas, ' + f(n[0]) + ' a ' + f(n[n.length - 1]) + ')' : ' (1 medida)'), n: n.length };
  }
  ESQ.refModelo = refModelo;
  /* conclusão do circuito pelas medidas salvas */
  function conclui(P, M, vid, gs) {
    const st = (x) => { const m = M.find((z) => z.k == x.k); return !m ? null : m.fc === 0 ? 'inc' : m.st == 'ok' || m.st == 'lim' ? 'ok' : 'fo' };
    const por = (pp) => P.filter((x) => (pp == 'alim' ? x.pp == 'alim' || x.pp == 'ref' : x.pp == pp) && x.ref);
    const A = por('alim'), Ma = por('massa'), Si = por('sinal');
    const fo = (L) => L.find((x) => st(x) == 'fo'), ok = (L) => L.length && L.every((x) => st(x) == 'ok'), med = P.filter((x) => st(x)).length;
    if (!med) return null;
    const pin = (x) => (x.p.con.codigo || '') + ' ' + x.p.numero, scan = M.find((m) => m.scan != null && m.scanDif);
    const fios = P.filter((x) => x.d).length;
    let a;
    if (P.some((x) => st(x) == 'inc')) return { c: 'inc', t: 'Fio com cor diferente do esquema: confira se o esquema é deste carro antes de concluir.' };
    if ((a = fo(A))) { const o = compartilha(vid, a.p, gs).map((g) => GR[g].n); return { c: 'fo', t: `Sem alimentação certa no pino ${pin(a)}. Não troque o sensor: confira o fusível e o fio até a UCE${fios ? ' (fio de ponta a ponta, abaixo)' : ''}.${o.length ? ` Esse pino também alimenta: ${o.join(', ')}. Um curto num deles derruba a linha toda: solte um sensor por vez e veja se a tensão volta.` : ''}` } }
    if ((a = fo(Ma))) return { c: 'fo', t: `Massa ruim no pino ${pin(a)}. Confira o fio de massa até a UCE e as massas do motor e da bateria.` };
    if (scan) return { c: 'fo', t: `O pino mede ${scan.v} e o scanner mostra ${String(scan.scan).replace('.', ',')} V: o sinal se perde no caminho. Problema no fio do sinal ou na UCE, não no sensor.` };
    if ((a = fo(Si))) return ok(A) && ok(Ma) || (!A.length && !Ma.length) ? { c: 'fo', t: `Alimentação e massa boas, sinal fora no pino ${pin(a)}: o suspeito é o sensor.${fios ? ' Antes de trocar, meça o fio do sinal de ponta a ponta.' : ''}` } : { c: 'lim', t: `Sinal fora no pino ${pin(a)}. Meça ${[!ok(A) && A.length ? 'a alimentação' : '', !ok(Ma) && Ma.length ? 'a massa' : ''].filter(Boolean).join(' e ')} antes de condenar o sensor.` };
    const falta = P.filter((x) => x.ref && !st(x));
    if (!falta.length) return { c: 'ok', t: 'Circuito bom: tudo dentro do esperado. O defeito não está neste sensor nem no chicote dele.' };
    return { c: 'and', t: 'Até aqui, tudo dentro. Falta: ' + [...new Set(falta.map((x) => PAP[x.pp][0]))].join(', ') + '.' };
  }
  ESQ.conclui = conclui;
  ESQ.dgBloco = function (o, tid) {
    const G0 = TG[tid], x = G0 && carroEsq(o); if (!x) return '';
    if (!C.pc[x.id]) pinosCarro(x.id); fusDg(x.id);
    const A = achaGr(x.id, G0); if (!A || (!A.comps.length && !A.pins.length && !A.fus.length)) return '';
    const gs = G0.filter((g) => GR[g]), d = o.dg && o.dg.t && o.dg.t[tid] || {}, M = d.med || [], dg = { o: o.id, t: tid };
    const P = passos(A, gs).slice(0, 10), CL = conclui(P, M, x.id, gs);
    const chip = (m) => m ? marcaM(m) : '';
    const linP = P.map((s) => { const p = s.p, m = M.find((z) => z.k == s.k), ref = s.ref, fx = ref && faixaV(ref);
      const sh = (s.pp == 'ref' || s.pp == 'massa') ? compartilha(x.id, p, gs) : [], rm = fx ? refModelo(x.id, tid, s.k, o.id) : null;
      const att = fx ? ` data-med="${e(JSON.stringify({ i: (p.con.codigo || '') + ' · pino ' + p.numero + (p.funcao ? ' · ' + p.funcao : ''), r: [[s.gen ? 'Valor genérico' : 'Valor do esquema', ref]], dg, fio: p.cor_fio || '', k: s.k, como: s.como, pp: s.pp, scan: s.pp == 'sinal' && gs.some((g) => SCANG.includes(g)) && fx.u == 'V' ? 1 : 0, rm: rm && rm.txt }))}" tabindex="0"` : '';
      return `<div class="esq-dgr${fx ? ' med' : ''}"${att}><span class="pn">${e(p.con.codigo || '')}<b>${e(p.numero)}</b></span><span class="fn"><em class="esq-pp ${s.pp}">${PAP[s.pp][0]}</em>${e(p.funcao || '—')}<small>${corFio(p.cor_fio)}${ref ? ' · ' + e(ref) + (s.gen ? ' <i class="gen">genérico</i>' : '') : ''}${fx ? MEDI : ''}</small>${rm ? `<small class="rm">Neste modelo: ${e(rm.txt)}</small>` : ''}${sh.length ? `<small class="sh">Também ${s.pp == 'massa' ? 'é massa de' : 'alimenta'}: ${e(sh.map((g) => GR[g].n).join(', '))}</small>` : ''}</span>${chip(m)}</div>` }).join('');
    /* fio de ponta a ponta: só aparece quando o pacote diz para onde o fio vai */
    const F = P.filter((s) => s.d).map((s) => { const p = s.p, k = 'f:' + s.k, m = M.find((z) => z.k == k);
      return `<div class="esq-dgr med" data-med="${e(JSON.stringify({ i: 'Fio ' + (p.cor_fio || '') + ' · ' + (p.con.codigo || '') + ' ' + p.numero + ' → ' + s.d.con + ' ' + s.d.pino, r: [['Fio inteiro', 'menos de 1 Ω']], dg, fio: p.cor_fio || '', k, como: COMO.fio, pp: 'fio' }))}" tabindex="0"><span class="pn">${e(p.con.codigo || '')}<b>${e(p.numero)}</b></span><span class="fn">→ ${e(s.d.con)} pino ${e(s.d.pino)}<small>${corFio(p.cor_fio)} · menos de 1 Ω${MEDI}</small></span>${chip(m)}</div>` });
    const abreF = F.length && (CL && (CL.c == 'fo' || CL.c == 'lim') || M.some((m) => /^f:/.test(m.k)));
    const linC = A.comps.slice(0, 3).map((c) => (c.tabelas || []).flatMap((t) => (t.linhas || []).map((r) => {
      const R = refsLinha(t.colunas, r); if (!R.length) return ''; const k = 'c:' + (c.sigla || c.nome) + ':' + r[0], m = M.find((z) => z.k == k);
      return `<div class="esq-dgr med" data-med="${e(JSON.stringify({ i: (c.sigla || c.nome) + ' · ' + r[0], r: R.map((y) => [y.lab, y.txt]), dg, k }))}" tabindex="0"><span class="pn">${e(c.sigla || '')}</span><span class="fn">${e(r[0])}<small>${R.map((y) => e(y.txt)).join(' · ')}${MEDI}</small></span>${chip(m)}</div>` })).slice(0, 6).join('')).join('');
    const nP = A.pins.length, res = [A.comps.map((c) => c.sigla || c.nome).slice(0, 2).join(', '), nP ? plural(nP, 'pino', 'pinos') : '', A.fus[0] ? (A.fus[0].posicao || '') + (A.fus[0].amperagem ? ' ' + String(A.fus[0].amperagem).replace('.', ',') + ' A' : '') : ''].filter(Boolean).join(' · ');
    const nm = M.length, cc = CL ? CL.c : M.some((m) => m.fc === 0) ? 'inc' : M.some((m) => m.st == 'baixo' || m.st == 'alto') ? 'fo' : 'ok';
    const sumChip = nm ? `<span class="esq-dgm ${cc == 'and' ? 'ok' : cc == 'lim' ? 'inc' : cc}">${cc == 'inc' ? '?' : cc == 'fo' ? '✗' : cc == 'lim' ? '!' : '✓'} ${plural(nm, 'medida', 'medidas')}</span>` : '';
    const abre = alvoDg(x, A, gs, o), fo = folhaDe(x.id, gs);
    return `<details class="esq-dg"${(UI2.ab || {})[tid] ? ' open' : ''} ontoggle="esqDgAb('${tid}',this.open)"><summary><span class="esq-dgi" aria-hidden="true">${ICON('esqfio')}</span><span class="tx"><b>No esquema deste carro</b><small>${e(res)}</small></span>${sumChip}</summary>
      <div class="esq-dgb">${linP ? `<p class="esq-dgh">Teste do circuito</p>${linP}` : ''}
      ${CL ? `<div class="esq-dgc2 ${CL.c}" role="status">${e(CL.t)}</div>` : ''}
      ${F.length ? `<details class="esq-dgff"${abreF ? ' open' : ''}><summary>Fio de ponta a ponta (${F.length})</summary>${F.join('')}</details>` : ''}
      ${linC ? `<p class="esq-dgh">Valores do componente</p>${linC}` : ''}${nP > 10 ? `<p class="muted" style="font-size:14px;margin:6px 0 0">+${nP - 10} pinos no esquema.</p>` : ''}
      ${A.fus.slice(0, 2).map((f) => `<p class="esq-dgf">${ICON('esqfus')}<span>${e(fusTxt(f))}${f.circuito ? `<small>${e(f.circuito)}</small>` : ''}</span></p>`).join('')}
      ${linP || linC ? `<p class="muted esq-dgd">Toque na linha para medir e salvar no teste. A conclusão aparece conforme você mede.</p>` : ''}
      <button type="button" class="sm esq-dga" onclick="${abre}">${fo ? (/^folha\s*\d+/i.test(fo.titulo || '') ? 'Abrir a ' + e(fo.titulo.match(/^folha\s*\d+/i)[0].replace(/^f/, 'F')) : 'Abrir o esquema') : 'Abrir no esquema'}</button></div></details>`;
  };
  /* conclusão do circuito em texto (para o laudo) */
  ESQ.dgConcl = function (o, tid) { const G0 = TG[tid], x = G0 && carroEsq(o); if (!x) return ''; const A = achaGr(x.id, G0); if (!A) return ''; const gs = G0.filter((g) => GR[g]), d = o.dg && o.dg.t && o.dg.t[tid] || {}; const CL = conclui(passos(A, gs), d.med || [], x.id, gs); return CL && CL.c != 'and' ? CL.t : '' };
  ESQ.dgFusTxt = function (o) { const x = carroEsq(o), K = (o.dg || {}).fus || {}; if (!x) return []; return (C.fus[x.id] || []).filter((f) => K[f.id] != null).map((f) => fusTxt(f) + ': ' + (K[f.id] ? 'bom' : 'com problema')) };
  /* ---------- 2.62: topo — fusíveis e relés primeiro, e referência compartilhada ---------- */
  const SEMPEGA = ['gira-nao-pega', 'partida-frio', 'partida-quente', 'nao-gira', 'morre'];
  const FUSR = /injec|bomba|princip|\buce\b|\becu\b|modulo|ignic|bobina|\bbicos?\b|partida|arranque|motor de partida|alimentacao da/;
  function fusPrimeiro(o, x) {
    const d = o.dg || {}; if (!(d.sin || []).some((s) => SEMPEGA.includes(s))) return '';
    const F = (C.fus[x.id] || []).filter((f) => FUSR.test(nrm((f.circuito || '') + ' ' + (f.posicao || '')))).slice(0, 6); if (!F.length) return '';
    const K = d.fus || {}, n = F.filter((f) => K[f.id] != null).length, ruim = F.filter((f) => K[f.id] === 0);
    return `<details class="esq-dg esq-fp"${(UI2.ab || {})._fus || !n ? ' open' : ''} ontoggle="esqDgAb('_fus',this.open)"><summary><span class="esq-dgi" aria-hidden="true">${ICON('esqfus')}</span><span class="tx"><b>Antes de medir: fusíveis e relés</b><small>${ruim.length ? '✗ ' + e(ruim.map((f) => f.posicao).join(', ')) + ' com problema' : n + ' de ' + F.length + ' conferidos'}</small></span>${n == F.length && !ruim.length ? '<span class="esq-dgm ok">✓</span>' : ruim.length ? '<span class="esq-dgm fo">✗</span>' : ''}</summary><div class="esq-dgb">
      ${F.map((f) => `<div class="esq-fpr"><span class="fn"><b>${e(fusTxt(f))}</b>${f.circuito ? `<small>${e(f.circuito)}${f.localizacao_caixa ? ' · ' + e(f.localizacao_caixa) : ''}</small>` : ''}</span><span class="esq-seg2 sm" role="group" aria-label="${e(f.posicao || '')}"><button type="button" class="${K[f.id] === 1 ? 'on' : ''}" aria-pressed="${K[f.id] === 1}" onclick="DG.esqFus('${f.id}',1)">Bom</button><button type="button" class="${K[f.id] === 0 ? 'on fo' : ''}" aria-pressed="${K[f.id] === 0}" onclick="DG.esqFus('${f.id}',0)">Ruim</button></span></div>`).join('')}
      ${ruim.length ? `<div class="esq-dgc2 fo" role="status">Resolva ${e(ruim.map((f) => (f.tipo == 'rele' ? 'o relé ' : 'o fusível ') + f.posicao).join(' e '))} antes dos outros testes. Se o fusível queima de novo, há um curto no circuito: ${e(ruim.map((f) => f.circuito).filter(Boolean).join('; ') || 'veja o esquema')}.</div>` : `<p class="muted esq-dgd">Fusível: olhe o filamento e meça os dois lados com a chave ligada (12 V nos dois). Relé: ouça o clique ao ligar a chave.</p>`}</div></details>`;
  }
  /* dois testes fora que dividem o mesmo 5 V ou a mesma massa */
  function comum(o, x) {
    const d = o.dg || {}, T = d.t || {}, ruins = Object.keys(T).filter((t) => T[t] && T[t].r == 'falha' && TG[t]); if (ruins.length < 2) return '';
    const P = C.pc[x.id] || []; const key = (p) => (p.con.codigo || p.con.nome || '') + ':' + p.numero; const por = {};
    ruins.forEach((t) => { const gs = TG[t].filter((g) => GR[g]); P.forEach((p) => { const pp = papelP(p); if (pp != 'ref' && pp != 'massa' && pp != 'alim') return; if (!gs.some((g) => GR[g].r.test(nrm(p.funcao || '')))) return; (por[key(p)] = por[key(p)] || { p, pp, t: new Set() }).t.add(t) }) });
    const L = Object.values(por).filter((z) => z.t.size >= 2); if (!L.length) return '';
    const z = L[0], nomes = [...z.t].map((t) => (window.DG && DG.tn && DG.tn(t)) || t);
    return `<div class="esq-dgc2 fo esq-comum" role="alert"><b>${e(nomes.join(' e '))} fora:</b> os dois usam ${z.pp == 'massa' ? 'a massa' : z.pp == 'ref' ? 'o 5 V' : 'a alimentação'} do pino ${e(z.p.con.codigo || '')} ${e(z.p.numero)}${z.p.cor_fio ? ' (fio ' + e(z.p.cor_fio) + ')' : ''}. Confira essa linha primeiro, antes de trocar qualquer sensor.</div>`;
  }
  ESQ.dgExtra = function (o) { const x = carroEsq(o); if (!x) return ''; fusDg(x.id); if (!C.pc[x.id]) pinosCarro(x.id); return comum(o, x) + fusPrimeiro(o, x) };
  const UI2 = {}; G.esqDgAb = (t, v) => { (UI2.ab = UI2.ab || {})[t] = v };
  const marcaM = (m) => `<span class="esq-dgm ${m.fc === 0 ? 'inc' : m.st == 'ok' || m.st == 'lim' ? 'ok' : 'fo'}">${m.fc === 0 ? '?' : m.st == 'ok' || m.st == 'lim' ? '✓' : '✗'} ${e(m.v)}</span>`;
  /* chip no código de falha: P0105 → MAP do esquema, com o fusível */
  ESQ.dgCod = function (o, cod) {
    const x = carroEsq(o), gs = codGr(cod); if (!x || !gs.length) return '';
    if (!C.pc[x.id]) pinosCarro(x.id); fusDg(x.id);
    const A = achaGr(x.id, gs); if (!A || (!A.comps.length && !A.pins.length && !A.fus.length)) return '';
    const c = A.comps[0], p = A.pins[0], f = A.fus[0];
    const alvo = alvoDg(x, A, gs, o);
    return `<button type="button" class="esq-dgc" onclick="event.stopPropagation();${alvo}">${ICON('esqfio')}<span>${e(c ? (c.sigla || c.nome) : GR[gs[0]].n)}${p ? ' · ' + e(p.con.codigo || '') + ' pino ' + e(p.numero) : ''}${f ? ' · ' + e((f.posicao || '') + (f.amperagem ? ' ' + String(f.amperagem).replace('.', ',') + ' A' : '')) : ''}</span></button>`;
  };

  /* ---------- chassi: montadora (1º–3º) e ano-modelo (10º) ---------- */
  const WMI = { '9BW': 'volkswagen', '9BG': 'chevrolet', '9BD': 'fiat', '93Y': 'renault', '9BF': 'ford', '93H': 'honda', '9BR': 'toyota', '9BH': 'hyundai', '9BM': 'mercedes-benz', '936': 'peugeot', '935': 'citroen', '94D': 'nissan', '8AP': 'fiat', '8AF': 'ford', '8AG': 'chevrolet', '8AW': 'volkswagen', '8AD': 'peugeot', '8A1': 'renault', 'WVW': 'volkswagen', 'WV2': 'volkswagen', 'WAU': 'audi', 'WBA': 'bmw', 'ZFA': 'fiat', 'VF1': 'renault', 'VF3': 'peugeot', 'VF7': 'citroen', 'KMH': 'hyundai', '3VW': 'volkswagen', 'WDB': 'mercedes-benz', 'WDD': 'mercedes-benz' };
  const NOMEM = { volkswagen: 'Volkswagen', chevrolet: 'Chevrolet', fiat: 'Fiat', renault: 'Renault', ford: 'Ford', honda: 'Honda', toyota: 'Toyota', hyundai: 'Hyundai', 'mercedes-benz': 'Mercedes-Benz', peugeot: 'Peugeot', citroen: 'Citroën', nissan: 'Nissan', audi: 'Audi', bmw: 'BMW' };
  /* mesmo grupo: não acusa diferença (Audi feito com chassi VW, Peugeot e Citroën) */
  const GRUPO = { audi: 'volkswagen', seat: 'volkswagen', skoda: 'volkswagen', citroen: 'peugeot' };
  const APEL = { vw: 'volkswagen', volks: 'volkswagen', gm: 'chevrolet', chev: 'chevrolet', mb: 'mercedes-benz', mercedes: 'mercedes-benz', 'mercedes benz': 'mercedes-benz', citroen: 'citroen' };
  const marcaC = (n) => { const k = nrm(n || '').trim(); return APEL[k] || k };
  const grupoM = (m) => GRUPO[m] || m;
  const LETRAS = 'ABCDEFGHJKLMNPRSTVWXY';
  function anoVin(vin, anoCli) {
    const ch = vin[9]; let C2 = [];
    if (/[1-9]/.test(ch)) C2 = [2000 + +ch]; else { const i = LETRAS.indexOf(ch); if (i < 0) return null; C2 = [1980 + i, 2010 + i] }
    const lim = new Date().getFullYear() + 1; C2 = C2.filter((a) => a <= lim); if (!C2.length) return null;
    const ac = parseInt(anoCli) || 0; return ac ? C2.sort((a, b) => Math.abs(a - ac) - Math.abs(b - ac))[0] : C2[C2.length - 1];
  }
  function chassi(txt, anoCli) {
    const vin = String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!vin) return null;
    if (vin.length != 17 || /[IOQ]/.test(vin)) return { vin, ok: false };
    return { vin, ok: true, marca: WMI[vin.slice(0, 3)] || null, ano: anoVin(vin, anoCli) };
  }
  ESQ.chassi = chassi;
  const cil = (t) => { const m = String(t || '').match(/(\d)[.,](\d)/); return m ? m[1] + ',' + m[2] : '' };
  /* confere o carro do cliente com o carro do esquema */
  function confere(v, x) {
    if (!v || !x) return null; const mo = modelo(x.modelo_id), mk = marca(mo.marca_id), anos = vAnos(x), P = [];
    const faixa = x.ano_inicio ? x.ano_inicio + (x.ano_fim ? (x.ano_fim != x.ano_inicio ? '–' + x.ano_fim : '') : ' em diante') : '';
    const cm = cil(v.motor), xm = cil(x.motor); if (cm && xm && cm != xm) P.push('o motor do cadastro é ' + cm + ' e o do esquema é ' + xm);
    const ch = chassi(v.chassi, v.ano);
    if (!ch) { const a = parseInt(v.ano) || 0; if (a && x.ano_inicio && !anos.includes(a)) P.push('o ano do cadastro é ' + a + ' e o esquema é de ' + faixa); return P.length ? { st: 'aviso', txt: 'Confira: ' + P.join('; ') + '.' } : { st: 'sem', txt: 'Sem chassi no cadastro do carro para conferir.' } }
    if (!ch.ok) return { st: 'aviso', txt: 'O chassi do cadastro tem ' + ch.vin.length + ' caracteres' + (/[IOQ]/.test(ch.vin) ? ' e letras I, O ou Q' : '') + ': confira (são 17, sem I, O e Q).' + (P.length ? ' Confira também: ' + P.join('; ') + '.' : '') };
    const mx = marcaC(mk.nome); if (ch.marca && grupoM(ch.marca) != grupoM(mx)) P.push('o chassi é de ' + (NOMEM[ch.marca] || ch.marca) + ' e o esquema é de ' + (mk.nome || '?'));
    if (ch.ano && x.ano_inicio && !anos.includes(ch.ano)) P.push('o chassi indica ' + ch.ano + ' e o esquema é de ' + faixa);
    if (P.length) return { st: 'aviso', txt: 'Confira: ' + P.join('; ') + '.' };
    return { st: 'ok', txt: 'Conferido pelo chassi' + (ch.ano ? ' (' + (ch.marca ? (NOMEM[ch.marca] || '') + ' ' : '') + ch.ano + ')' : '') };
  }
  ESQ.confere = confere;
  /* linha no topo do Diagnóstico: qual esquema, se confere, ou sugestão para ligar */
  ESQ.dgTopo = function (o) {
    if (!o || !o.veh || !cat().veiculos.length) return ''; const D = doCliente(o.veh); if (!D.v) return '';
    if (D.ok) { const x = veic(D.ok), c = confere(D.v, x) || {};
      if (!C.pc[x.id]) pinosCarro(x.id);
      return `<div class="esq-dgt ${c.st || ''}"><span class="esq-dgi" aria-hidden="true">${ICON('esqfio')}</span><span class="tx"><b>${e(vNome(x))}${vSub(x) ? ' · ' + e(vSub(x)) : ''}</b><small>${c.st == 'ok' ? '✓ ' : c.st == 'aviso' ? '⚠ ' : ''}${e(c.txt || '')}</small></span><button type="button" class="sm" onclick="go('esq',null,null,{cv:'${o.veh}',os:'${o.id}'})">${c.st == 'aviso' ? 'Trocar' : 'Ver'}</button></div>` }
    const L = (D.sug || []).slice(0, 2); if (!L.length) return '';
    return `<div class="esq-dgt liga"><span class="esq-dgi" aria-hidden="true">${ICON('esqfio')}</span><span class="tx"><b>Ligar ao esquema?</b><small>Os testes passam a mostrar os pinos e os valores deste carro.</small></span>${L.map((x) => { const c = confere(D.v, x) || {}; return `<button type="button" class="sm" onclick="esqDgLiga('${o.veh}','${x.id}')">${e(vNome(x))}${vSub(x) ? ' ' + e(vSub(x)) : ''}${c.st == 'ok' ? ' ✓' : c.st == 'aviso' ? ' ⚠' : ''}</button>` }).join('')}</div>`;
  };
  G.esqDgLiga = function (cv, vid) {
    const v = vh(cv); if (!v || !v.id) return; const antes = v.esqv; v.esqv = vid; save(); render();
    const c = confere(v, veic(vid)); toast(c && c.st == 'aviso' ? c.txt : 'Ligado ao esquema ' + vNome(veic(vid)), c && c.st == 'aviso' ? 'erro' : '');
    if (typeof desfazCom == 'function') setTimeout(() => desfazCom('Carro ligado ao esquema', () => { if (antes) v.esqv = antes; else delete v.esqv; save(); render() }), c && c.st == 'aviso' ? 2500 : 0);
  };

  /* tocar na linha (ou Enter nela) abre a comparação */
  document.addEventListener('click', (ev) => { const el = ev.target.closest && ev.target.closest('[data-med]'); if (!el || ev.target.closest('a,button,input,summary')) return; esqMede(el) });
  document.addEventListener('keydown', (ev) => { if (ev.key != 'Enter' && ev.key != ' ') return; const el = ev.target.closest && ev.target.closest('[data-med]'); if (!el || el != ev.target) return; ev.preventDefault(); esqMede(el) });
  function telaFus(v, f) {
    const L = C.fus[v.id];
    if (!L) { if (C.fus['!' + v.id]) return `<div class="esq-msg erro" role="alert">Não deu para carregar os fusíveis. ${e(C.fus['!' + v.id])}<div class="bar"><button type="button" class="pr esq-bt" onclick="delete ESQ.C.fus['!${v.id}'];ESQ.carregaFus('${v.id}')">Tentar de novo</button></div></div>`; carregaFus(v.id); return '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando os fusíveis…</div>' }
    if (!L.length) return `<div class="esq-msg">Nenhum fusível ou relé cadastrado para este carro.${DONO() ? `<div class="bar"><button type="button" class="pr esq-bt" onclick="go('esqadm',null,null,{vv:'${v.id}',aba:'fus'})">Cadastrar fusíveis</button></div>` : ''}</div>`;
    const cx = {}; L.forEach((x) => { const k = x.caixa || 'Sem caixa'; (cx[k] = cx[k] || []).push(x) });
    if (f.hl) setTimeout(() => { const el = $q('#esqf-' + f.hl); if (el) el.scrollIntoView({ block: 'center' }) }, 50);
    return Object.keys(cx).sort(natural).map((k) => { const F = cx[k].sort((a, b) => natural(a.posicao, b.posicao)), loc = F.map((x) => x.localizacao_caixa).find(Boolean);
      return `<div class="esq-cx"><h3>${e(k)}</h3>${loc ? `<div class="muted" style="font-size:15px">${ICON('esqpin').replace('<svg', '<svg style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;vertical-align:-2px"')} ${e(loc)}</div>` : ''}
        ${F.map((x) => { const a = +x.amperagem || 0, cor = FCOR[a]; return `<div class="esq-fus${f.hl == x.id ? ' hl' : ''}" id="esqf-${x.id}"><span class="p">${e(x.posicao || '—')}</span><span>${x.tipo == 'rele' ? '<span class="esq-rl">Relé</span>' : ''}${e(x.circuito || 'Sem descrição')}</span><span class="a">${a ? `${cor ? `<i style="background:${cor}" title="Cor padrão do fusível de ${a} A"></i>` : ''}${String(a).replace('.', ',')} A` : ''}</span></div>` }).join('')}</div>` }).join('') +
      '<p class="muted" style="font-size:14px">A cor ao lado da amperagem é a cor padrão do fusível de lâmina. Confira sempre no carro.</p>';
  }

  /* ---------- legenda de cores ---------- */
  function legenda() {
    return `<div class="esq-leg">${Object.entries(CORES).map(([k, [n, c]]) => `<div><span class="esq-fio liso" style="--a:${c}"></span><b>${k}</b>${n}</div>`).join('')}</div>
      <div class="esq-h"><h2>Fio com listra</h2></div>
      <div class="esq-msg" style="border-style:solid">${corFio('VM/BR')} = vermelho com listra branca.<br><small class="muted">A primeira sigla é a cor do fio; a segunda, a cor da listra.</small></div>`;
  }
  ESQ.legenda = legenda;


  /* =====================================================================
     VISUALIZADOR (tela esqv): pinça, arrastar, tela cheia, páginas do PDF, brilho e modo noite
     ===================================================================== */
  const PDFDIR = 'lib/pdfjs-4.10.38/';
  let PDFJS = null, PDFW = null;
  const pdfjs = async () => {
    if (PDFJS) return PDFJS;
    const base = new URL(PDFDIR, location.href).href;
    const m = await import(base + 'pdf.mjs');
    m.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.mjs';
    /* um trabalhador só, criado com internet e reaproveitado (sem internet não daria para criar outro) */
    try { PDFW = new m.PDFWorker({ name: 'esquemas' }) } catch (z) {}
    return (PDFJS = m);
  };
  ESQ.pdfjs = pdfjs;
  ESQ.abrePdf = async (data) => { const P = await pdfjs(); return P.getDocument({ data, isEvalSupported: false, ...(PDFW && !PDFW.destroyed ? { worker: PDFW } : {}) }).promise };
  /* guarda na memória só os 3 últimos arquivos abertos */
  const lembra = (id, b) => { C.blob[id] = b; const k = Object.keys(C.blob); if (k.length > 3) delete C.blob[k[0]]; return b };
  /* 2.57: os 3 últimos arquivos abertos ficam guardados no aparelho (abrem na hora, até sem internet) */
  const KRA = () => 'esq_recarq:' + OF, KR2 = (id) => 'esq:rec:' + id;
  async function guardaRec(x, blob) {
    if (!blob || blob.size > 20 * 1048576 || C.off[x.id]) return;
    try {
      await IDB.set(KR2(x.id), { blob, path: x.arquivo_path, em: Date.now() });
      let L = []; try { L = JSON.parse(localStorage.getItem(KRA()) || '[]') } catch (z) {}
      L = [x.id, ...L.filter((i) => i != x.id)]; L.slice(3).forEach((i) => IDB.del(KR2(i)));
      localStorage.setItem(KRA(), JSON.stringify(L.slice(0, 3)));
    } catch (z) {}
  }
  async function arquivo(x) {
    if (C.blob[x.id]) return C.blob[x.id];
    const a = C.off[x.id] && (await IDB.get(KA(x.id)));
    if (a && a.blob) return lembra(x.id, a.blob);
    if (!x.arquivo_path) { const z = new Error('Este esquema ainda não tem arquivo.'); z.sem = 1; throw z }
    const r0 = await IDB.get(KR2(x.id)).catch(() => null);
    if (r0 && r0.blob && r0.path == x.arquivo_path) return lembra(x.id, r0.blob);
    if (!online()) { const z = new Error('Este esquema não foi baixado para usar sem internet.'); z.off = 1; throw z }
    const r = await fetch(await urlAss(x.arquivo_path, 600)); if (!r.ok) throw new Error('o arquivo não abriu (erro ' + r.status + ')');
    const b = await r.blob(); guardaRec(x, b);
    return lembra(x.id, b);
  }
  ESQ.arquivo = arquivo;

  let LS = {}; try { LS = JSON.parse(localStorage.getItem('esq_visor') || '{}') } catch (x) {}
  const VW = { id: null, pag: 1, n: 1, s: 1, tx: 0, ty: 0, cw: 0, ch: 0, q: 1, doc: null, el: null, nat: null, noite: !!LS.noite, br: LS.br || 1, anotar: false, erro: '', carregando: false, gen: 0, gav: false, alto: false, limpo: false, pre: null, hlFeito: false };
  ESQ.VW = VW;
  const guardaLS = () => { try { localStorage.setItem('esq_visor', JSON.stringify({ noite: VW.noite, br: VW.br })) } catch (x) {} };
  const filtro = () => (VW.noite ? 'invert(1) hue-rotate(180deg) ' : '') + (VW.br != 1 ? `brightness(${VW.br})` : '');
  const dpr = () => Math.min(3, window.devicePixelRatio || 1);
  const ZMAX = 10;

  function aplica() {
    const p = $q('#esq-pan'), st = $q('#esq-stage'); if (!p || !st) return;
    const W = st.clientWidth, H = st.clientHeight, w = VW.cw * VW.s, h = VW.ch * VW.s;
    VW.tx = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, VW.tx));
    VW.ty = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, VW.ty));
    p.style.transform = `translate(${VW.tx}px,${VW.ty}px) scale(${VW.s})`;
    p.style.setProperty('--is', 1 / VW.s);
    const fit = $q('#esq-bfit'); if (fit) fit.hidden = VW.s < 1.05;
  }
  function zoomEm(ns, px, py) {
    ns = Math.max(1, Math.min(ZMAX, ns)); const k = ns / VW.s;
    VW.tx = px - (px - VW.tx) * k; VW.ty = py - (py - VW.ty) * k; VW.s = ns; aplica(); nitido();
  }
  G.esqZoom = function (k) {
    const st = $q('#esq-stage'); if (!st) return;
    if (!k) { VW.s = 1; VW.tx = VW.ty = 0; aplica(); nitido(); return }
    zoomEm(VW.s * k, st.clientWidth / 2, st.clientHeight / 2);
  };

  /* tamanho base: a página cabe na largura (ou inteira, se for deitada e a tela também) */
  function medida(nw, nh) {
    const st = $q('#esq-stage'); const W = st.clientWidth || innerWidth, H = st.clientHeight || innerHeight;
    const k = nw / nh > W / H ? W / nw : Math.min(W / nw, (W > H ? H : H * 1.6) / nh);
    return { cw: Math.max(50, nw * k), ch: Math.max(50, nh * k), k: W + 'x' + H };
  }
  function base(nw, nh) { const m = medida(nw, nh); VW.cw = m.cw; VW.ch = m.ch }

  /* PDF: a página inteira na resolução da tela; com zoom, só o pedaço que aparece é redesenhado nítido (rápido em qualquer zoom) */
  async function pagina(n) {
    const pg = await VW.doc.getPage(n), v1 = pg.getViewport({ scale: 1 }), m = medida(v1.width, v1.height);
    let esc = (m.cw / v1.width) * dpr();
    const MAXPX = 16e6; if (v1.width * esc * v1.height * esc > MAXPX) esc = Math.sqrt(MAXPX / (v1.width * v1.height));
    const vp = pg.getViewport({ scale: esc }), cv = document.createElement('canvas');
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    cv.style.width = m.cw + 'px'; cv.style.height = m.ch + 'px';
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Página ' + n + ' do esquema');
    await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    return { cv, n, cw: m.cw, ch: m.ch, k: m.k, nat: [v1.width, v1.height] };
  }
  async function desenhaPdf() {
    const g = ++VW.gen, n = VW.pag, doc = VW.doc; let r;
    const st = $q('#esq-stage'), k = st ? st.clientWidth + 'x' + st.clientHeight : '';
    if (VW.pre && VW.pre.n == n && VW.pre.k == k && VW.pre.doc == doc) { r = VW.pre; VW.pre = null } else r = await pagina(n);
    if (g != VW.gen || doc != VW.doc) return;
    VW.cw = r.cw; VW.ch = r.ch; VW.nat = r.nat; VW.q = 1; VW.el = r.cv; limpaDet(); poe(r.cv); nitido();
    if (n == 1) miniLocal();
    /* a próxima página já fica pronta (troca de página sem espera) */
    const pre = () => { if (g != VW.gen || VW.pag >= VW.n) return; pagina(VW.pag + 1).then((p) => { if (g == VW.gen) VW.pre = { ...p, doc } }).catch(() => {}) };
    if ('requestIdleCallback' in window) requestIdleCallback(pre, { timeout: 1200 }); else setTimeout(pre, 400);
  }
  ESQ.desenhaPdf = desenhaPdf;
  let NT = 0, DT = null;
  function limpaDet() { clearTimeout(NT); try { if (DT) DT.cancel() } catch (z) {} DT = null; const b = $q('#esq-dt'); if (b) b.innerHTML = '' }
  function nitido() { clearTimeout(NT); if (!VW.doc) return; if (VW.s < 1.25) { limpaDet(); return } NT = setTimeout(detalhe, 160) }
  async function detalhe() {
    const box = $q('#esq-dt'), st = $q('#esq-stage'); if (!box || !st || !VW.doc || VW.s < 1.25 || !VW.cw) return;
    const W = st.clientWidth, H = st.clientHeight, s = VW.s, d = dpr(), g = VW.gen, pag = VW.pag;
    const x0 = Math.max(0, -VW.tx / s), y0 = Math.max(0, -VW.ty / s), x1 = Math.min(VW.cw, (W - VW.tx) / s), y1 = Math.min(VW.ch, (H - VW.ty) / s);
    if (x1 <= x0 || y1 <= y0) return;
    const pg = await VW.doc.getPage(pag); if (g != VW.gen || s != VW.s) return;
    const v1 = pg.getViewport({ scale: 1 }), k0 = VW.cw / v1.width;
    const cw = Math.ceil((x1 - x0) * s * d), ch = Math.ceil((y1 - y0) * s * d); if (cw * ch > 16e6) return;
    const vp = pg.getViewport({ scale: k0 * s * d, offsetX: -x0 * s * d, offsetY: -y0 * s * d });
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; cv.className = 'esq-det';
    Object.assign(cv.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px', filter: filtro() });
    try { if (DT) DT.cancel() } catch (z) {}
    const t = DT = pg.render({ canvasContext: cv.getContext('2d'), viewport: vp });
    try { await t.promise } catch (z) { return }
    if (t != DT || g != VW.gen || pag != VW.pag || s != VW.s) return;
    box.innerHTML = ''; box.appendChild(cv); VW.q = s;
  }
  /* PDF sem miniatura: guarda a da página 1 no aparelho (a lista fica com o desenho) */
  async function miniLocal() {
    const x = esqm(VW.id); if (!x || x.miniatura_path || C.thumb[x.id] || !VW.el) return;
    try {
      const w = 360, h = Math.round((VW.el.height * w) / VW.el.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(VW.el, 0, 0, w, h);
      const b = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.78)); if (!b) return;
      await IDB.set('esq:min:' + x.id, b); C.thumb[x.id] = URL.createObjectURL(b);
    } catch (z) {}
  }
  function poe(el) {
    const box = $q('#esq-pg'); if (!box) return;
    if (el.parentNode !== box) { box.innerHTML = ''; box.appendChild(el) }
    const pins = $q('#esq-pins'); if (pins) { pins.style.width = VW.cw + 'px'; pins.style.height = VW.ch + 'px' }
    el.style.filter = filtro(); aplica(); pinta();
    const ov = $q('#esq-over'); if (ov) ov.remove();
  }
  function poeImg(blob, x) {
    const im = new Image(); im.alt = x.titulo; im.decoding = 'async'; im.draggable = false;
    im.onload = () => {
      let nw = im.naturalWidth, nh = im.naturalHeight; if (!nw || !nh) { nw = 1200; nh = 900 }
      VW.nat = [nw, nh]; base(nw, nh); im.style.width = VW.cw + 'px'; im.style.height = VW.ch + 'px'; VW.el = im; poe(im);
    };
    im.onerror = () => falha('A imagem não abriu. O arquivo pode estar com defeito.');
    im.src = URL.createObjectURL(blob);
  }
  function falha(t, off) {
    VW.erro = t; const ov = $q('#esq-over'); if (!ov) return;
    ov.innerHTML = `<p style="margin:0;max-width:320px">${e(t)}</p>${off ? '<p style="margin:0;font-size:15px;opacity:.9">Conecte-se à internet e toque em <b>⋯ → Baixar para usar sem internet</b>.</p>' : ''}<div class="bar"><button type="button" class="pr esq-bt" onclick="ESQ.VW.id=null;render()">Tentar de novo</button></div>`;
  }
  /* estado do visualizador ao trocar de esquema */
  function novoVW(x) {
    if (VW.id == x.id) return;
    Object.assign(VW, { id: x.id, pag: 1, n: x.paginas || 1, s: 1, tx: 0, ty: 0, doc: null, el: null, nat: null, erro: '', anotar: false, q: 1, gav: false, alto: false, limpo: false, pre: null, hlFeito: false, pf: '' });
    VW.gen++; lembraRec(x.id);
  }
  async function monta() {
    const x = esqm(S.id), st = $q('#esq-stage'); if (!x || !st) return;
    novoVW(x);
    gestos(st); gaveta(); pgs();
    if (!C.det[x.id]) carregaDet(x.id); else abreHl();
    if (!C.nota[x.id]) carregaNotas(x.id);
    /* voltou para a tela (ex.: depois de abrir uma janela): reaproveita o desenho */
    if (VW.el) { if (VW.nat && !VW.doc) base(VW.nat[0], VW.nat[1]); poe(VW.el); nitido(); return }
    if (VW.carregando) return; VW.carregando = true;
    try {
      /* o leitor de PDF carrega junto com o arquivo (não um depois do outro) */
      const pj = x.tipo == 'pdf' ? pdfjs().catch(() => null) : null;
      const b = await arquivo(x);
      if (VW.id != x.id) return;
      if (x.tipo == 'pdf' || /pdf/.test(b.type)) {
        await pj; VW.doc = await ESQ.abrePdf(new Uint8Array(await b.arrayBuffer()));
        if (VW.id != x.id) return;
        VW.n = VW.doc.numPages; pgs(); await desenhaPdf();
      } else poeImg(b.type ? b : new Blob([b], { type: x.tipo == 'svg' ? 'image/svg+xml' : 'image/jpeg' }), x);
    } catch (z) { falha(z.sem || z.off ? z.message : 'Não deu para abrir o arquivo. ' + msgErro(z), z.off) }
    finally { VW.carregando = false }
  }
  function pgs() { const a = $q('#esq-pgs'), n = $q('#esq-pgn'); if (!a || !n) return; a.hidden = VW.n <= 1; n.textContent = VW.pag + ' / ' + VW.n }
  G.esqPag = function (d) { const p = Math.max(1, Math.min(VW.n, VW.pag + d)); if (p == VW.pag || !VW.doc) return; VW.pag = p; VW.s = 1; VW.tx = VW.ty = 0; pgs(); desenhaPdf() };
  const filtroTudo = () => { document.querySelectorAll('#esq-pg canvas,#esq-pg img,#esq-dt canvas').forEach((c) => { c.style.filter = filtro() }) };
  G.esqNoite = function () { VW.noite = !VW.noite; guardaLS(); filtroTudo(); const b = $q('#esq-bnoite'); if (b) { b.classList.toggle('on', VW.noite); b.setAttribute('aria-pressed', VW.noite) } const st = $q('#esq-stage'); if (st) st.classList.toggle('noite', VW.noite) };
  G.esqBrilho = function (v) { VW.br = Math.max(0.5, Math.min(1.6, (+v || 100) / 100)); guardaLS(); filtroTudo() };
  /* um toque no desenho esconde/mostra as barras (o desenho fica com a tela inteira) */
  G.esqLimpo = function (on) { VW.limpo = on === undefined ? !VW.limpo : !!on; const vw = $q('#esq-vw'); if (vw) vw.classList.toggle('limpo', VW.limpo) };
  /* tela cheia do aparelho (some a barra do celular) e deita a tela; no iPhone, esconde as barras */
  G.esqCheia = async function () {
    const vw = $q('#esq-vw'); if (!vw) return;
    if (document.fullscreenElement || vw.classList.contains('cheia')) { try { if (document.fullscreenElement) await document.exitFullscreen() } catch (x) {} vw.classList.remove('cheia'); esqLimpo(false); setTimeout(ajusta, 120); return }
    try { if (vw.requestFullscreen) { await vw.requestFullscreen({ navigationUI: 'hide' }); try { await screen.orientation.lock('landscape') } catch (x) {} } else { vw.classList.add('cheia'); esqLimpo(true) } }
    catch (x) { vw.classList.add('cheia'); esqLimpo(true) }
    setTimeout(ajusta, 150);
  };
  /* tamanho da área mudou (girou, gaveta, tela cheia): refaz o tamanho base; só redesenha se mudou de verdade */
  function ajusta() {
    if (S.v != 'esqv' || !VW.el || !VW.nat) return;
    const m = medida(VW.nat[0], VW.nat[1]);
    if (Math.abs(m.cw - VW.cw) < 1.5 && Math.abs(m.ch - VW.ch) < 1.5) { aplica(); nitido(); return }
    if (VW.doc) { VW.pre = null; desenhaPdf() }
    else { VW.cw = m.cw; VW.ch = m.ch; VW.el.style.width = VW.cw + 'px'; VW.el.style.height = VW.ch + 'px'; poe(VW.el) }
  }
  let RZ = 0; addEventListener('resize', () => { clearTimeout(RZ); RZ = setTimeout(ajusta, 200) });
  document.addEventListener('fullscreenchange', () => { const b = $q('#esq-bfull'); if (b) b.classList.toggle('on', !!document.fullscreenElement); setTimeout(ajusta, 150) });

  /* gestos: 1 dedo arrasta, 2 dedos dão zoom (pinça), toque duplo aproxima no ponto, 1 toque esconde as barras, roda do mouse dá zoom */
  function gestos(st) {
    if (st._esq) return; st._esq = 1;
    const P = new Map(); let ini = null, tap = { t: 0, x: 0, y: 0 }, mexeu = false, t0 = 0, TT = 0;
    const pos = (ev) => { const r = st.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top } };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    st.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('.esq-over button,.esq-mk')) return;
      try { st.setPointerCapture(ev.pointerId) } catch (z) {} P.set(ev.pointerId, pos(ev));
      if (P.size == 1) { mexeu = false; t0 = Date.now() }
      const L = [...P.values()]; ini = { s: VW.s, tx: VW.tx, ty: VW.ty, p: L.map((p) => ({ ...p })), d: L.length > 1 ? dist(L[0], L[1]) : 0 };
    });
    st.addEventListener('pointermove', (ev) => {
      if (!P.has(ev.pointerId) || !ini) return; P.set(ev.pointerId, pos(ev)); const L = [...P.values()];
      if (L.length == 1) { const dx = L[0].x - ini.p[0].x, dy = L[0].y - ini.p[0].y; if (Math.abs(dx) + Math.abs(dy) > 8) mexeu = true; if (!mexeu) return; VW.tx = ini.tx + dx; VW.ty = ini.ty + dy; aplica() }
      else if (L.length >= 2 && ini.d) {
        mexeu = true; const m0 = { x: (ini.p[0].x + ini.p[1].x) / 2, y: (ini.p[0].y + ini.p[1].y) / 2 }, m1 = { x: (L[0].x + L[1].x) / 2, y: (L[0].y + L[1].y) / 2 };
        const ns = Math.max(1, Math.min(ZMAX, ini.s * dist(L[0], L[1]) / ini.d)), k = ns / ini.s;
        VW.s = ns; VW.tx = m1.x - (m0.x - ini.tx) * k; VW.ty = m1.y - (m0.y - ini.ty) * k; aplica();
      }
    });
    const fim = (ev) => {
      if (!P.has(ev.pointerId)) return; const p = P.get(ev.pointerId); P.delete(ev.pointerId);
      if (P.size) { const L = [...P.values()]; ini = { s: VW.s, tx: VW.tx, ty: VW.ty, p: L.map((q) => ({ ...q })), d: 0 }; return }
      ini = null; nitido();
      if (mexeu || Date.now() - t0 > 450 || ev.type == 'pointercancel') return;
      /* toque */
      if (VW.anotar) { const cx = (p.x - VW.tx) / VW.s / VW.cw, cy = (p.y - VW.ty) / VW.s / VW.ch; if (cx >= 0 && cx <= 1 && cy >= 0 && cy <= 1) { G.esqAnotar(false); esqNotaNova(VW.id, +cx.toFixed(4), +cy.toFixed(4), VW.pag) } return }
      const ag = Date.now(); clearTimeout(TT);
      if (ag - tap.t < 320 && Math.hypot(p.x - tap.x, p.y - tap.y) < 30) { zoomEm(VW.s > 1.2 ? 1 : 2.5, p.x, p.y); tap.t = 0 }
      else { tap = { t: ag, x: p.x, y: p.y }; TT = setTimeout(() => { if (tap.t == ag) esqLimpo() }, 330) }
    };
    st.addEventListener('pointerup', fim); st.addEventListener('pointercancel', fim);
    st.addEventListener('wheel', (ev) => { ev.preventDefault(); const p = pos(ev); zoomEm(VW.s * (ev.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y) }, { passive: false });
  }

  /* gaveta de baixo (ou do lado, deitado): conectores, anotações e informações */
  G.esqGav = function (on) {
    VW.gav = on === undefined ? !VW.gav : !!on; if (!VW.gav) VW.alto = false;
    const vw = $q('#esq-vw'); if (vw) { vw.classList.toggle('gav', VW.gav); vw.classList.toggle('alto', VW.alto) }
    const b = $q('#esq-bpainel'); if (b) b.setAttribute('aria-expanded', VW.gav);
    if (VW.gav) esqLimpo(false);
    setTimeout(ajusta, 240);
  };
  G.esqGavAlto = function () { if (!VW.gav) return esqGav(true); VW.alto = !VW.alto; const vw = $q('#esq-vw'); if (vw) vw.classList.toggle('alto', VW.alto); setTimeout(ajusta, 240) };
  /* puxar a alça: para cima aumenta, para baixo diminui ou fecha */
  function gaveta() {
    const pg = $q('#esq-gav .pega'); if (!pg || pg._esq) return; pg._esq = 1;
    let y0 = null;
    pg.addEventListener('pointerdown', (ev) => { y0 = ev.clientY; try { pg.setPointerCapture(ev.pointerId) } catch (z) {} });
    pg.addEventListener('pointerup', (ev) => {
      if (y0 == null) return; const dy = ev.clientY - y0; y0 = null;
      if (Math.abs(dy) < 10) return; /* toque: o onclick cuida */
      ev.preventDefault(); pg._arr = Date.now();
      if (dy < 0) { if (!VW.alto) esqGavAlto() } else if (VW.alto) esqGavAlto(); else esqGav(false);
    });
    pg.addEventListener('click', (ev) => { if (pg._arr && Date.now() - pg._arr < 400) { ev.stopImmediatePropagation(); ev.preventDefault() } }, true);
  }

  /* volta: pelo histórico (mantém a busca e o filtro); se abriu direto pelo link, vai para a lista do carro */
  G.esqVolta = function () {
    const x = esqm(S.id); if (document.fullscreenElement) { try { document.exitFullscreen() } catch (z) {} }
    if (history.state && history.state.fm && history.length > 1) history.back(); else go('esq', null, null, x ? { vv: x.veiculo_id } : {});
  };
  /* saindo do visualizador: sai da tela cheia */
  const _go = go; G.go = go = function (v) { if (S.v == 'esqv' && v != 'esqv') { try { if (document.fullscreenElement) document.exitFullscreen() } catch (x) {} } return _go.apply(this, arguments) };
  /* modo foco: no visualizador somem o topo e a barra de baixo do app; o topo do módulo diz "Esquemas Elétricos" em todas as telas */
  const _rr = render; G.render = render = function () {
    const r = _rr.apply(this, arguments);
    try {
      document.body.classList.toggle('esq-foco', S.v == 'esqv' && !!$q('#esq-vw'));
      if (naTela()) { const bt = $q('#nav .brand .bt'); if (bt && !/Esquemas El/.test(bt.textContent)) { bt.classList.add('tt'); bt.innerHTML = '<b>Esquemas Elétricos</b><small>Oficina</small>' } }
    } catch (z) {}
    return r;
  };

  const nPinos = (id) => { const d = C.det[id]; return d ? d.con.reduce((a, c) => a + (d.pin[c.id] || []).length, 0) : 0 };
  ESQ.V.esqv = function () {
    if (!C.cat && !C.erro) { carregaCat(); return topo() + '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando…</div>' }
    const x = esqm(S.id);
    if (!x) return topo() + `<div class="esq-msg erro" role="alert">${C.erro ? 'Não deu para carregar. ' + e(C.erro) : 'Esquema não encontrado. Ele pode ter sido apagado.'}<div class="bar"><button type="button" class="pr esq-bt" onclick="go('esq')">Ver os esquemas</button></div></div>`;
    novoVW(x);
    const v = veic(x.veiculo_id), s = sist(x.sistema_id), f = S.f || {}, fav = C.fav.has(x.id), off = !!C.off[x.id];
    const o = f.os && typeof od == 'function' && od(f.os), anex = o && (o.esqs || []).some((a) => a && a.id == x.id);
    const np = nPinos(x.id), nn = (C.nota[x.id] || []).length, nc = C.det[x.id] ? C.det[x.id].con.length : 0, cr = compsRel(x), ncp = cr.rel.length + cr.resto.length;
    /* folha sem pinos mas com componentes: abre direto nos componentes */
    const vt = f.vt || (C.det[x.id] && !nc && ncp ? 'comp' : 'pin');
    setTimeout(monta, 0);
    const tabs = [['pin', 'Conectores', nc || ''], ...(ncp ? [['comp', 'Componentes', cr.todos ? ncp : cr.rel.length || '']] : []), ['not', 'Anotações', nn || ''], ['info', 'Sobre', '']];
    return `<div class="esq-vw${VW.gav ? ' gav' : ''}${VW.alto ? ' alto' : ''}${VW.limpo ? ' limpo' : ''}${BANC.on ? ' banc' : ''}" id="esq-vw" data-noptr role="region" aria-label="Visualizador do esquema">
      <div class="esq-area">
        <div class="esq-stage${VW.noite ? ' noite' : ''}" id="esq-stage" aria-label="Esquema: um toque esconde as barras, dois toques aproximam, dois dedos dão zoom e um arrasta">
          <div class="esq-pan" id="esq-pan"><div id="esq-pg"></div><div id="esq-dt"></div><div class="esq-pins" id="esq-pins"></div></div>
          <div class="esq-over" id="esq-over" role="status"><span class="esq-spin"></span>Abrindo o arquivo…</div>
          ${VW.anotar ? '<div class="esq-dica" id="esq-dica">Toque no ponto do esquema</div>' : ''}
        </div>
        <div class="esq-vbar top">
          <button type="button" class="esq-ib" aria-label="Voltar" onclick="esqVolta()">${ICON('osback')}</button>
          <div class="t"><b>${e(x.titulo)}</b><small>${off ? `<svg viewBox="0 0 24 24" id="esq-offok" role="img" aria-label="Disponível sem internet">${ICO.esqok}</svg>` : ''}<span>${e([s.nome, vNome(v)].filter(Boolean).join(' · '))}</span></small></div>
          <button type="button" class="esq-ib${fav ? ' fav' : ''}" id="esq-bfav" aria-pressed="${fav}" aria-label="${fav ? 'Tirar dos favoritos' : 'Favoritar'}" onclick="esqFav('${x.id}')">${ICON('esqstar')}</button>
          <button type="button" class="esq-ib" id="esq-bmais" aria-label="Mais opções: brilho, anotar, baixar" onclick="esqMais()">${ICON('esqdots')}</button>
        </div>
        ${o ? `<button type="button" class="esq-chip2 esq-osb${anex ? ' ok' : ''}" onclick="esqAnexa('${o.id}','${x.id}')">${anex ? 'Anexado à O.S. ' + e(o.num) + ' ✓' : 'Anexar à O.S. ' + e(o.num)}</button>` : ''}
        <button type="button" class="esq-chip2 esq-fit" id="esq-bfit" aria-label="Ajustar à tela" onclick="esqZoom(0)" ${VW.s >= 1.05 ? '' : 'hidden'}>${ICON('esqgira')}Ajustar</button>
        <div class="esq-vbar bot">
          <span class="esq-pg2" id="esq-pgs" hidden><button type="button" class="esq-ib" aria-label="Página anterior" onclick="esqPag(-1)">‹</button><span id="esq-pgn">${VW.pag} / ${VW.n}</span><button type="button" class="esq-ib" aria-label="Próxima página" onclick="esqPag(1)">›</button></span>
          <span class="sp"></span>
          <button type="button" class="esq-ib${VW.noite ? ' on' : ''}" id="esq-bnoite" aria-pressed="${VW.noite}" aria-label="Modo noite: inverter as cores" onclick="esqNoite()">${ICON('esqlua')}</button>
          <button type="button" class="esq-ib" id="esq-bfull" aria-label="Tela cheia" onclick="esqCheia()">${ICON('esqfull')}</button>
          <button type="button" class="esq-pbt" id="esq-bpainel" aria-expanded="${VW.gav}" aria-controls="esq-gav" aria-label="Conectores, pinos e anotações" onclick="esqGav()">${ICON('esqfio')}<span class="l">${!np && (x.tags || []).includes('oscilograma') ? 'Notas' : np || !ncp ? 'Pinos' : 'Dados'}</span>${np ? `<small>${np}</small>` : ncp && cr.rel.length ? `<small>${cr.rel.length}</small>` : ''}</button>
        </div>
      </div>
      <div class="esq-gav" id="esq-gav">
        <div class="esq-gav-h"><button type="button" class="pega" aria-label="Aumentar ou diminuir a gaveta" onclick="esqGavAlto()"></button>
          <div class="esq-seg${tabs.length > 3 ? ' rola' : ''}" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" class="${vt == k ? 'on' : ''}" aria-selected="${vt == k}" onclick="esqVT('${k}')">${l}${n !== '' ? `<small>${n}</small>` : ''}</button>`).join('')}</div>
          <button type="button" class="esq-ib" aria-label="Fechar a gaveta" onclick="esqGav(false)">${ICON('esqx')}</button></div>
        <div class="esq-gav-b" id="esq-painel">${painel(x, vt)}</div>
      </div>
    </div>`;
  };
  /* ⋯: o que se usa pouco fica aqui (brilho, zoom pelos botões, anotar, baixar, anexar, editar) */
  G.esqMais = function () {
    const x = esqm(VW.id || S.id); if (!x) return; const off = !!C.off[x.id], f = S.f || {}, o = f.os && typeof od == 'function' && od(f.os), anex = o && (o.esqs || []).some((a) => a && a.id == x.id);
    sheet('Opções do esquema', `<div class="esq-gm">
      <div class="esq-br">${ICON('esqsol')}<input type="range" min="50" max="160" step="5" value="${Math.round(VW.br * 100)}" oninput="esqBrilho(this.value)" aria-label="Brilho do esquema"></div>
      <div class="esq-zm"><button type="button" aria-label="Diminuir o zoom" onclick="esqZoom(1/1.6)">${ICON('esqmenos')}Menos zoom</button><button type="button" aria-label="Aumentar o zoom" onclick="esqZoom(1.6)">${ICON('esqmais')}Mais zoom</button></div>
      <button type="button" onclick="closeM();esqCheia()">${ICON('esqfull')}<span>Tela cheia<small>Deita a tela e esconde a barra do celular</small></span></button>
      <button type="button" id="esq-bbanc" class="${BANC.on ? 'on' : ''}" onclick="closeM();esqBancada()">${ICON('esqpin')}<span>${BANC.on ? 'Sair do modo bancada' : 'Modo bancada'}<small>Pinos e valores em letra grande, para medir com a mão ocupada</small></span></button>
      <button type="button" id="esq-banot" onclick="closeM();esqAnotar(true)">${ICON('esqpin')}<span>Marcar um ponto<small>Toque no esquema para prender uma anotação</small></span></button>
      <button type="button" onclick="closeM();esqNotaNova('${x.id}')">${ICON('esqnota')}<span>Nova anotação<small>Só você vê</small></span></button>
      <button type="button" id="esq-boff" class="${off ? 'on' : ''}" onclick="closeM();${off ? 'esqTira' : 'esqBaixa'}('${x.id}')">${ICON(off ? 'esqok' : 'esqoff')}<span>${off ? 'Já abre sem internet' : 'Baixar para usar sem internet'}<small>${off ? 'Tocar para tirar do aparelho' : 'Guarda o arquivo, os pinos e os fusíveis'}</small></span></button>
      ${o ? `<button type="button" onclick="closeM();esqAnexa('${o.id}','${x.id}')">${ICON('esqfio')}<span>${anex ? 'Tirar da O.S. ' + e(o.num) : 'Anexar à O.S. ' + e(o.num)}</span></button>` : ''}
      ${DONO() ? `<button type="button" onclick="closeM();go('esqadm',null,null,{ed:'${x.id}'})">${ICON('esqger')}<span>Editar no cadastro<small>Título, sistema, conectores e pinos</small></span></button>` : ''}
    </div>`);
  };
  G.esqBrilhoMostra = G.esqMais;
  /* 2.61: modo bancada: gaveta alta com letra grande; fica lembrado no aparelho */
  const BANC = { on: (() => { try { return localStorage.getItem('esq_banc') == '1' } catch (z) { return false } })() };
  ESQ.BANC = BANC;
  G.esqBancada = function (v) {
    BANC.on = v == null ? !BANC.on : !!v; try { localStorage.setItem('esq_banc', BANC.on ? '1' : '0') } catch (z) {}
    const w = $q('.esq-vw'); if (w) { w.classList.toggle('banc', BANC.on); if (BANC.on) { const f = S.f || {}; if (!w.classList.contains('gav')) esqVT(f.vt && f.vt != 'not' ? f.vt : 'pin'); if (!w.classList.contains('alto') && typeof esqGavAlto == 'function') esqGavAlto(true) } }
    toast(BANC.on ? 'Modo bancada: letra grande nos pinos' : 'Modo bancada desligado');
  };
  G.esqVT = function (k) {
    S.f = { ...S.f, vt: k }; try { history.replaceState({ ...(history.state || {}), s: { ...((history.state || {}).s || {}), f: S.f } }, '') } catch (z) {}
    document.querySelectorAll('#esq-gav .esq-seg button').forEach((b) => { const on = b.getAttribute('onclick').includes(`'${k}'`); b.classList.toggle('on', on); b.setAttribute('aria-selected', on) });
    const x = esqm(S.id), p = $q('#esq-painel'); if (x && p) { p.innerHTML = painel(x, k); p.scrollTop = 0 }
    if (!VW.gav) esqGav(true);
  };
  /* aberto pela busca ("relé bomba", "sonda"): abre a gaveta com os pinos que combinam destacados */
  function abreHl() {
    if (VW.hlFeito || S.v != 'esqv') return; const f = S.f || {}; if (!f.q) return; VW.hlFeito = true;
    setTimeout(() => { const el = $q('#esq-painel .esq-pr.hl'); if (!el || f.semGav) return; if ((f.vt || 'pin') != 'pin') esqVT('pin'); else esqGav(true); setTimeout(() => { const y = $q('#esq-painel .esq-pr.hl'); if (y) y.scrollIntoView({ block: 'center' }) }, 260) }, 0);
  }
  function painel(x, k) {
    if (k == 'not') return painelNotas(x);
    if (k == 'info') return painelInfo(x);
    if (k == 'comp') return painelComp(x);
    return painelPinos(x);
  }
  function repinta() {
    if (S.v != 'esqv') return; const x = esqm(S.id), p = $q('#esq-painel'); if (!x || !p) return;
    const nc = C.det[x.id] ? C.det[x.id].con.length : 0, nn = (C.nota[x.id] || []).length, cr = compsRel(x), ncp = cr.rel.length + cr.resto.length;
    /* folha sem pinos e com dados de componentes: a gaveta mostra os componentes */
    if (!(S.f || {}).vt && C.det[x.id] && !nc && ncp) { S.f = { ...S.f, vt: 'comp' }; render(); return }
    p.innerHTML = painel(x, (S.f || {}).vt || 'pin'); pinta();
    const np = nPinos(x.id), cnt = np || (ncp && !np ? cr.rel.length : 0), b = $q('#esq-bpainel');
    if (b) { const l = b.querySelector('.l'); if (l) l.textContent = !np && (x.tags || []).includes('oscilograma') ? 'Notas' : np || !ncp ? 'Pinos' : 'Dados'; let sm = b.querySelector('small'); if (cnt) { if (!sm) { sm = document.createElement('small'); b.appendChild(sm) } sm.textContent = cnt } else if (sm) sm.remove() }
    const N = { pin: nc, not: nn, comp: cr.todos ? ncp : cr.rel.length };
    document.querySelectorAll('#esq-gav .esq-seg button').forEach((t) => { const k = (t.getAttribute('onclick').match(/'(\w+)'/) || [])[1], n = N[k] || 0; let sm = t.querySelector('small'); if (n) { if (!sm) { sm = document.createElement('small'); t.appendChild(sm) } sm.textContent = n } else if (sm) sm.remove() });
    abreHl();
  }
  /* 2.56.0: apagar para trocar por um atualizado (dono) */
  const pacoteDe = (x) => ((x.tags || []).find((t) => /^pacote:/.test(t)) || '').slice(7);
  function botoesApagar(x) {
    const k = pacoteDe(x), n = k ? cat().esquemas.filter((y) => (y.tags || []).includes('pacote:' + k)).length : 0;
    return `<div class="bar" style="margin-top:12px"><button type="button" class="esq-bt" onclick="go('esqadm',null,null,{ed:'${x.id}'})">Editar no cadastro</button></div>
      <div class="esq-h"><h2>Apagar</h2></div><p class="muted" style="font-size:15px;margin:0 0 8px">Para trocar por um atualizado: apague e adicione o novo.${k ? ' Pacote importado de novo (revisão nova) também atualiza sozinho.' : ''}</p>
      <div class="bar"><button type="button" class="esq-bt" style="color:#B4472E" onclick="esqApaga('${x.id}')">Apagar este esquema</button>${n > 1 ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqApagaPac('${e(k)}')">Apagar o pacote inteiro (${n} esquemas)</button>` : ''}</div>`;
  }
  G.esqApaga = (id) => esqCarrega('esqadm').then(() => esqEsqDel(id)).catch(() => toast('Não deu para apagar agora. Confira a internet.', 'erro'));
  G.esqApagaPac = (k) => esqCarrega('esqadm').then(() => esqPacoteDel(k)).catch(() => toast('Não deu para apagar agora. Confira a internet.', 'erro'));
  ESQ.pacoteDe = pacoteDe;
  function painelInfo(x) {
    const v = veic(x.veiculo_id), s = sist(x.sistema_id);
    const L = [['Carro', vNome(v)], ['Anos', anos(v)], ['Combustível', v && v.combustivel], ['Sistema', s.nome], ['Arquivo', (TIPO[x.tipo] || 'Sem arquivo') + (x.tipo == 'pdf' ? ' · ' + plural(VW.id == x.id ? VW.n : x.paginas || 1, 'página', 'páginas') : '')], ['Etiquetas', (x.tags || []).filter((t) => !/^(pacote|item):/.test(t)).join(', ')], ['Descrição', x.descricao]].filter((r) => r[1]);
    return `<table class="esq-tab"><tbody>${L.map(([a, b]) => `<tr><th scope="row" style="width:34%">${a}</th><td style="white-space:pre-wrap;overflow-wrap:anywhere">${e(b)}</td></tr>`).join('')}</tbody></table>
      ${C.off[x.id] ? `<p class="muted" style="font-size:14px">Guardado no aparelho em ${e(new Date(C.off[x.id].em).toLocaleDateString('pt-BR'))}${C.off[x.id].tam ? ' · ' + (C.off[x.id].tam / 1048576).toFixed(1).replace('.', ',') + ' MB' : ''}.</p>` : ''}
      ${DONO() ? botoesApagar(x) : ''}`;
  }
  ESQ.monta = monta;

  /* =====================================================================
     CONECTORES E PINOS (etapa 5)
     ===================================================================== */
  async function carregaDet(id, quieto) {
    if (C.det['_' + id]) return; C.det['_' + id] = 1;
    try {
      if (!online()) throw new Error('offline');
      const con = await res(SB.from('esq_conectores').select('*').eq('esquema_id', id).eq('oficina_id', OF));
      const ids = (con || []).map((c) => c.id);
      const pin = ids.length ? await res(SB.from('esq_pinos').select('*').in('conector_id', ids)) : [];
      const P = {}; (pin || []).forEach((p) => { (P[p.conector_id] = P[p.conector_id] || []).push(p) });
      Object.values(P).forEach((L) => L.sort((a, b) => natural(a.numero, b.numero)));
      C.det[id] = { con: (con || []).sort((a, b) => natural(a.codigo, b.codigo)), pin: P };
      IDB.set(KD(id), C.det[id]);
    } catch (x) { const g = await IDB.get(KD(id)); if (g) C.det[id] = g; else C.det['!' + id] = msgErro(x) }
    finally { delete C.det['_' + id]; if (!quieto) { if (S.v == 'esqadm') redesenha(); else repinta() } }
  }
  ESQ.carregaDet = carregaDet;
  /* 2.57: pinos em tabela (Pino | Cor | Função · valor), com filtro; os que combinam com a busca ficam destacados */
  const palavras = (q) => nrm(q || '').split(/[\s,;/]+/).filter(Boolean);
  const corNomes = (t) => String(t || '').replace(/\*/g, '').split(/\s*[\/\-–+]\s*/).map((p) => { const k = sigla(p); return k ? k + ' ' + CORES[k][0] : p }).join(' ');
  const chaveP = (c, p) => nrm([p.numero, p.cor_fio, corNomes(p.cor_fio), p.funcao, p.valor_esperado, c.codigo, c.nome].join(' '));
  function combinaHl(c, p, W) { if (!W.length) return false; const k = nrm([p.funcao, p.valor_esperado].join(' ')); return W.some((w) => w.length >= 3 && !/^\d+$/.test(w) && k.includes(w)) }
  function painelPinos(x) {
    const d = C.det[x.id];
    if (!d) { if (C.det['!' + x.id]) return `<div class="esq-msg erro" role="alert">Não deu para carregar os conectores. ${e(C.det['!' + x.id])}<div class="bar"><button type="button" class="pr esq-bt" onclick="delete ESQ.C.det['!${x.id}'];ESQ.carregaDet('${x.id}')">Tentar de novo</button></div></div>`; return '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando os conectores…</div>' }
    if (!d.con.length) return `<div class="esq-msg">Nenhum conector cadastrado neste esquema.${DONO() ? `<div class="bar"><button type="button" class="pr esq-bt" onclick="go('esqadm',null,null,{ed:'${x.id}',aba:'con'})">Cadastrar conectores e pinos</button></div>` : ''}</div>`;
    const W = palavras((S.f || {}).q), tot = nPinos(x.id), fq = VW.pf || '';
    const lin = (c, p) => `<div class="esq-pr${combinaHl(c, p, W) ? ' hl' : ''}${p.valor_esperado && faixaV(p.valor_esperado) ? ' med' : ''}" role="row" data-k="${e(chaveP(c, p))}" data-n="${e(nrm(String(p.numero || '')))}"${p.valor_esperado && faixaV(p.valor_esperado) ? dataRef([{ lab: 'Valor esperado', txt: p.valor_esperado, f: 1 }], c.codigo + ' · pino ' + p.numero + (p.funcao ? ' · ' + p.funcao : '')) : ''}><span class="n" role="cell" aria-label="Pino ${e(p.numero)}">${e(p.numero)}</span><span class="c" role="cell">${corFio(p.cor_fio)}</span><span class="f" role="cell">${e(p.funcao || 'Função não informada')}${p.valor_esperado ? `<small>${e(p.valor_esperado)}${faixaV(p.valor_esperado) ? '<i class="esq-mi" aria-hidden="true"></i>' : ''}</small>` : ''}</span><span class="v" role="cell">${e(p.valor_esperado || '—')}</span></div>`;
    const h = (tot > 5 ? `<div class="esq-pfil">${ICON('search')}<input id="esq-pf" type="search" autocomplete="off" enterkeyhint="search" placeholder="Filtrar: pino 12, VD, sonda…" aria-label="Filtrar pinos por número, cor ou função" value="${e(fq)}" oninput="esqPF(this.value)"></div>` : '') +
      d.con.map((c) => { const P = d.pin[c.id] || [];
        return `<section class="esq-cn" data-c="${e(c.id)}"><h3><span class="c">${e(c.codigo)}</span><span class="nm">${e(c.nome || '')}</span><small>${plural(P.length, 'pino', 'pinos')}</small></h3>${c.localizacao ? `<div class="loc">${e(c.localizacao)}</div>` : ''}
          ${P.length ? `<div class="esq-pt" role="table" aria-label="Pinos do conector ${e(c.codigo)}"><div class="esq-pr hd" role="row"><span role="columnheader">Pino</span><span role="columnheader">Cor</span><span role="columnheader">Função</span><span class="v" role="columnheader">Valor esperado</span></div>${P.map((p) => lin(c, p)).join('')}</div>` : '<p class="muted" style="margin:6px 0 0">Nenhum pino cadastrado.</p>'}</section>` }).join('') +
      '<div class="esq-msg" id="esq-pfn" hidden></div>' +
      `<details style="margin-top:6px"><summary style="min-height:48px;display:flex;align-items:center;font-size:16px">Legenda das cores dos fios</summary>${legenda()}</details>`;
    if (fq) setTimeout(() => esqPF(fq), 0);
    return h;
  }
  /* filtro: cada palavra precisa aparecer; número sozinho (ou "pino 12") é o número do pino */
  G.esqPF = function (q) {
    VW.pf = q; const W = palavras(q).filter((w) => !/^pinos?$/.test(w)), box = $q('#esq-painel'); if (!box) return;
    let vis = 0;
    box.querySelectorAll('.esq-cn').forEach((sec) => {
      let n = 0;
      sec.querySelectorAll('.esq-pr:not(.hd)').forEach((r) => { const k = r.dataset.k || '', num = r.dataset.n || ''; const ok = W.every((w) => /^\d+$/.test(w) ? num == w : k.includes(w)); r.hidden = !ok; if (ok) n++ });
      sec.hidden = W.length > 0 && !n; vis += n;
    });
    const m = $q('#esq-pfn'); if (m) { m.hidden = !W.length || vis > 0; m.textContent = 'Nenhum pino para “' + q + '”.' }
  };

  /* =====================================================================
     ANOTAÇÕES PESSOAIS (presas a um ponto da página ou soltas)
     ===================================================================== */
  async function carregaNotas(id) {
    if (C.nota['_' + id]) return; C.nota['_' + id] = 1;
    try {
      if (!online()) throw new Error('offline');
      const L = await res(SB.from('esq_anotacoes').select('*').eq('esquema_id', id).eq('user_id', meu()));
      C.nota[id] = (L || []).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))); IDB.set(KN(id), C.nota[id]);
    } catch (x) { const g = await IDB.get(KN(id)); C.nota[id] = g || []; if (!g) C.nota['!' + id] = msgErro(x) }
    finally { delete C.nota['_' + id]; repinta() }
  }
  ESQ.carregaNotas = carregaNotas;
  const numNota = (id) => { const L = (C.nota[id] || []).filter((n) => n.x != null); return (n) => L.indexOf(n) + 1 };
  function pinta() {
    const box = $q('#esq-pins'); if (!box || !VW.id) return; const L = C.nota[VW.id] || [], nn = numNota(VW.id);
    box.innerHTML = L.filter((n) => n.x != null && (n.pagina || 1) == VW.pag).map((n) => `<button type="button" class="esq-mk" style="left:${n.x * 100}%;top:${n.y * 100}%" aria-label="Anotação ${nn(n)}: ${e(n.texto)}" onclick="esqNotaVer('${n.id}')"><span>${nn(n)}</span></button>`).join('');
  }
  function painelNotas(x) {
    const L = C.nota[x.id];
    if (!L) return '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando suas anotações…</div>';
    const nn = numNota(x.id);
    return `<p class="muted" style="font-size:15px;margin:0 0 8px">Só você vê as suas anotações. Para prender num ponto, toque no alfinete ${ICON('esqpin').replace('<svg', '<svg style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;vertical-align:-3px"')} e depois no esquema.</p>
      ${C.nota['!' + x.id] ? `<div class="esq-msg erro" role="alert" style="margin:0 0 8px">Não deu para buscar as anotações. ${e(C.nota['!' + x.id])}</div>` : ''}
      ${L.length ? L.map((n) => `<div class="esq-nota" id="esqn-${n.id}">${n.x != null ? `<span class="mk">${nn(n)}</span>` : `<span class="mk" style="background:var(--ln);color:inherit">✎</span>`}<div class="tx">${e(n.texto)}<small>${n.x != null ? 'Página ' + (n.pagina || 1) + ' · ' : ''}${e(new Date(n.created_at || Date.now()).toLocaleDateString('pt-BR'))}</small></div><button type="button" class="esq-ib" aria-label="Apagar anotação" onclick="esqNotaDel('${n.id}')">×</button></div>`).join('') : '<div class="esq-msg">Nenhuma anotação ainda.</div>'}
      <div class="bar" style="margin-top:10px"><button type="button" class="pr esq-bt" onclick="esqNotaNova('${x.id}')">+ Anotação</button><button type="button" class="esq-bt" onclick="esqAnotar(true)">${ICON('esqpin').replace('<svg', '<svg style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;vertical-align:-4px"')} Prender num ponto</button></div>`;
  }
  G.esqAnotar = function (on) {
    VW.anotar = on === undefined ? !VW.anotar : !!on;
    const b = $q('#esq-banot'); if (b) { b.classList.toggle('on', VW.anotar); b.setAttribute('aria-pressed', VW.anotar) }
    const st = $q('#esq-stage'); let d = $q('#esq-dica');
    if (VW.anotar && st && !d) { d = document.createElement('div'); d.className = 'esq-dica'; d.id = 'esq-dica'; d.textContent = 'Toque no ponto do esquema'; st.appendChild(d); esqLimpo(false) }
    if (!VW.anotar && d) d.remove();
  };
  G.esqNotaNova = function (id, x, y, pag) {
    const preso = x != null;
    sheet(preso ? 'Anotação neste ponto' : 'Nova anotação', `<form class="esq-form" onsubmit="event.preventDefault();esqNotaSalva('${id}',${preso ? x : 'null'},${preso ? y : 'null'},${preso ? pag : 'null'},this)">
      ${preso ? `<p class="muted" style="margin:0 0 8px;font-size:15px">Página ${pag}. Só você vê.</p>` : '<p class="muted" style="margin:0 0 8px;font-size:15px">Só você vê.</p>'}
      <label>Anotação<textarea name="t" required maxlength="2000" placeholder="Ex.: fio rompido perto do conector; medi 11,8 V aqui"></textarea></label>
      <div class="bar" style="margin-top:12px"><span class="sp"></span><button type="button" class="esq-bt" onclick="closeM()">Cancelar</button><button class="pr esq-bt">Salvar</button></div></form>`);
    setTimeout(() => { const t = $q('#modal textarea'); if (t) t.focus() }, 60);
  };
  G.esqNotaSalva = async function (id, x, y, pag, form) {
    const t = String(form.t.value || '').trim(); if (!t) return toast('Escreva a anotação');
    const b = form.querySelector('.pr'); b.disabled = true; b.textContent = 'Salvando…';
    try {
      if (!online()) throw new Error('offline');
      const r = await res(SB.from('esq_anotacoes').insert({ oficina_id: OF, esquema_id: id, pagina: pag, x, y, texto: t }).select().single());
      (C.nota[id] = C.nota[id] || []).push(r); IDB.set(KN(id), C.nota[id]); closeM(); toast('Anotação salva');
      if (S.v == 'esqv') { if ((S.f || {}).vt != 'not') esqVT('not'); else repinta(); pinta() }
    } catch (z) { b.disabled = false; b.textContent = 'Salvar'; toast(semNet(z) ? 'Sem internet: a anotação precisa de conexão para salvar.' : 'Erro ao salvar: ' + msgErro(z), 'erro') }
  };
  G.esqNotaVer = function (nid) {
    const L = C.nota[VW.id] || [], n = L.find((z) => z.id == nid); if (!n) return;
    sheet('Anotação ' + numNota(VW.id)(n), `<p style="font-size:17px;white-space:pre-wrap;overflow-wrap:anywhere">${e(n.texto)}</p><p class="muted">Página ${n.pagina || 1}</p><div class="bar"><button type="button" class="esq-bt" onclick="closeM();esqNotaDel('${n.id}')">Apagar</button><span class="sp"></span><button type="button" class="pr esq-bt" onclick="closeM()">Fechar</button></div>`);
  };
  /* apagar na hora com Desfazer (2.53): o Desfazer grava de novo a mesma anotação */
  G.esqNotaDel = async function (nid) {
    const id = VW.id || S.id, L = C.nota[id] || [], i = L.findIndex((n) => n.id == nid); if (i < 0) return; const n = L[i];
    try {
      if (!online()) throw new Error('offline');
      await res(SB.from('esq_anotacoes').delete().eq('id', nid));
      L.splice(i, 1); IDB.set(KN(id), L); repinta();
      if (typeof desfazCom == 'function') desfazCom('Anotação apagada', async () => { try { await res(SB.from('esq_anotacoes').insert({ id: n.id, oficina_id: n.oficina_id, esquema_id: n.esquema_id, pagina: n.pagina, x: n.x, y: n.y, texto: n.texto, created_at: n.created_at })); L.splice(Math.min(i, L.length), 0, n); IDB.set(KN(id), L); repinta() } catch (z) { toast('Não deu para desfazer: ' + msgErro(z), 'erro') } });
    } catch (z) { toast(semNet(z) ? 'Sem internet: para apagar a anotação precisa de conexão.' : 'Erro ao apagar: ' + msgErro(z), 'erro') }
  };

  /* =====================================================================
     FAVORITOS
     ===================================================================== */
  G.esqFav = async function (id) {
    const tinha = C.fav.has(id), b = $q('#esq-bfav');
    const liga = (on) => { if (on) C.fav.add(id); else C.fav.delete(id); if (b) { b.classList.toggle('fav', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Tirar dos favoritos' : 'Favoritar') } IDB.set(KF(), [...C.fav]) };
    liga(!tinha);
    try {
      if (!online()) throw new Error('offline');
      if (tinha) await res(SB.from('esq_favoritos').delete().eq('esquema_id', id).eq('user_id', meu()));
      else await res(SB.from('esq_favoritos').insert({ oficina_id: OF, esquema_id: id }));
      toast(tinha ? 'Tirado dos favoritos' : 'Nos favoritos');
    } catch (z) { liga(tinha); toast(semNet(z) ? 'Sem internet: favoritar precisa de conexão.' : 'Erro: ' + msgErro(z), 'erro') }
  };

  /* =====================================================================
     USAR SEM INTERNET: arquivo, miniatura, conectores, pinos, fusíveis e anotações no IndexedDB
     ===================================================================== */
  async function baixa(id) {
    const x = esqm(id); if (!x) return false;
    const blob = await arquivo(x);
    let min = null; if (x.miniatura_path) { try { min = await blobDe(x.miniatura_path, 300) } catch (z) {} }
    await carregaDet(id, true); await carregaNotas(id); C.fus['_' + x.veiculo_id] = 0; await carregaFus(x.veiculo_id, true);
    if (x.tipo == 'pdf') { try { await pdfjs(); await fetch(PDFDIR + 'pdf.worker.mjs') } catch (z) {} }
    await IDB.set(KA(id), { blob, min, tipo: x.tipo, em: Date.now() });
    C.off[id] = { em: Date.now(), tam: blob.size || 0 }; await IDB.set(KO(), C.off);
    IDB.del(KR2(id));
    IDB.set(KC(), { ...cat(), em: C.em });
    return true;
  }
  G.esqBaixa = async function (id) {
    if (!esqm(id)) return;
    if (!online()) return toast('Sem internet agora. Conecte-se para baixar.', 'erro');
    toast('Baixando para usar sem internet…');
    try { await baixa(id); toast('Pronto: este esquema abre sem internet') }
    catch (z) { toast('Não deu para baixar: ' + (z.sem ? z.message : msgErro(z)), 'erro') }
    if (naTela()) render();
  };
  /* 2.57: baixar o carro inteiro (todos os esquemas, pinos e fusíveis) de uma vez */
  let BXC = '';
  G.esqBaixaCarro = async function (vid) {
    const L = cat().esquemas.filter((x) => x.veiculo_id == vid && x.arquivo_path), F = L.filter((x) => !C.off[x.id]);
    if (!L.length || BXC) return;
    if (!F.length) return toast('Os ' + plural(L.length, 'esquema', 'esquemas') + ' deste carro já abrem sem internet');
    if (!online()) return toast('Sem internet agora. Conecte-se para baixar.', 'erro');
    BXC = vid; render(); let ok = 0;
    for (let i = 0; i < F.length; i++) { toast('Baixando ' + (i + 1) + ' de ' + F.length + '…'); try { if (await baixa(F[i].id)) ok++ } catch (z) {} }
    BXC = '';
    toast(ok == F.length ? 'Pronto: ' + plural(ok, 'esquema', 'esquemas') + ' deste carro abrem sem internet' : 'Baixados ' + ok + ' de ' + F.length + '. Toque de novo para tentar o resto.', ok == F.length ? '' : 'erro');
    if (naTela()) render();
  };
  G.esqTira = async function (id) {
    const x = esqm(id); if (!C.off[id]) return;
    const a = await IDB.get(KA(id)), antes = C.off[id];
    await IDB.del(KA(id)); delete C.off[id]; await IDB.set(KO(), C.off); render();
    if (typeof desfazCom == 'function') desfazCom('Tirado do aparelho' + (x ? ': ' + x.titulo : ''), async () => { if (a) await IDB.set(KA(id), a); C.off[id] = antes; await IDB.set(KO(), C.off); render() });
  };

  /* =====================================================================
     ANEXAR À O.S. (fica no JSON da oficina: o.esqs = [ids])
     ===================================================================== */
  /* guarda o título junto, para a O.S. mostrar o anexo sem precisar abrir o módulo */
  G.esqAnexa = function (oid, id) {
    const o = od(oid); if (!o) return; const L = o.esqs = Array.isArray(o.esqs) ? o.esqs : [];
    const i = L.findIndex((a) => (a && a.id) == id), x = esqm(id);
    const faz = () => { if (i >= 0) L.splice(i, 1); else L.push({ id, t: x ? x.titulo : 'Esquema', s: x ? sist(x.sistema_id).nome || '' : '' }); save(); render() };
    if (typeof desfazivel == 'function') desfazivel(faz, (i >= 0 ? 'Tirado da O.S. ' : 'Anexado à O.S. ') + o.num + (x ? ': ' + x.titulo : '')); else faz();
  };

  G.addEventListener('online', () => { if (C.velha) { C.velha = false; carregaCat(1) } });
})(window);
