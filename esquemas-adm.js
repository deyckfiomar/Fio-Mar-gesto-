/* Fio-Mar Gestor — esquemas-adm.js (2.54.0): cadastro do módulo Esquemas Elétricos (só o dono)
   Carros (marca, modelo, anos, motor), esquemas com arquivo (PDF, PNG, JPG ou SVG, até 25 MB),
   conectores e pinos, fusíveis e relés, sistemas próprios.
   O banco confere de novo (RLS): só o dono da oficina grava. Apagar acontece na hora, com Desfazer. */
(function (G) {
  'use strict';
  const $q = (s) => document.querySelector(s);
  const { cat, marca, modelo, veic, sist, esqm, anos, vNome, vSub, natural, res, online, msgErro, sheet, meu } = ESQ.q;
  const C = ESQ.C;
  const LIM = 25 * 1048576;
  const KC = () => 'esq:cat:' + OF;
  const salvaCat = () => { C.em = Date.now(); IDB.set(KC(), { ...cat(), em: C.em }) };
  const COMB = ['', 'Flex', 'Gasolina', 'Etanol', 'Diesel', 'GNV', 'Híbrido', 'Elétrico'];
  const AMP = [1, 2, 3, 4, 5, 7.5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 80, 100];
  const erroTxt = (z) => { const m = String((z && z.message) || z || ''); if (/row-level security|42501|permission/i.test(m)) return 'Só o dono da oficina pode cadastrar.'; if (/duplicate|23505/i.test(m)) return 'Já existe um cadastro igual.'; if (/exceeded|too large|size/i.test(m)) return 'Arquivo maior que 25 MB.'; if (/mime|not supported/i.test(m)) return 'Tipo de arquivo não aceito. Use PDF, PNG, JPG ou SVG.'; return msgErro(z) };
  const falhou = (z, o) => toast((o || 'Não salvou') + ': ' + erroTxt(z), 'erro');
  const precisaNet = () => { if (online()) return false; toast('Sem internet: o cadastro precisa de conexão.', 'erro'); return true };
  const tira = (L, id) => { const i = L.findIndex((x) => x.id == id); if (i >= 0) L.splice(i, 1); return i };
  const troca = (L, r) => { const i = L.findIndex((x) => x.id == r.id); if (i >= 0) L[i] = r; else L.push(r) };

  /* ---------- formulários ---------- */
  const campo = (n, l, v, o = {}) => `<label>${l}${o.area ? `<textarea name="${n}" ${o.req ? 'required' : ''} maxlength="${o.max || 2000}" ${o.ph ? `placeholder="${e(o.ph)}"` : ''}>${e(v == null ? '' : v)}</textarea>`
    : o.sel ? `<select name="${n}" ${o.req ? 'required' : ''}>${o.sel.map(([k, t]) => `<option value="${e(k)}" ${String(v == null ? '' : v) == String(k) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select>`
    : `<input name="${n}" value="${e(v == null ? '' : v)}" ${o.req ? 'required' : ''} ${o.im ? `inputmode="${o.im}"` : ''} ${o.list ? `list="${o.list}"` : ''} ${o.ph ? `placeholder="${e(o.ph)}"` : ''} autocomplete="off" maxlength="${o.max || 200}">`}</label>`;
  const lista = (id, L) => `<datalist id="${id}">${[...new Set(L.filter(Boolean))].sort(natural).map((x) => `<option value="${e(x)}">`).join('')}</datalist>`;
  const fsheet = (tit, corpo, acao, extra) => sheet(tit, `<form class="esq-form esq-af" novalidate onsubmit="event.preventDefault();${acao}(this,event.submitter)">${corpo}<div class="bar" style="margin-top:14px">${extra || ''}<span class="sp"></span><button type="button" class="esq-bt" onclick="closeM()">Cancelar</button><button class="pr esq-bt" value="ok">Salvar</button></div></form>`);
  const ocupa = (form, t) => { const b = [...form.querySelectorAll('button')].filter((x) => x.type != 'button'); b.forEach((x) => { x.disabled = true; x.dataset.t = x.dataset.t || x.textContent }); const p = form.querySelector('button.pr'); if (p) p.textContent = t || 'Salvando…'; return () => b.forEach((x) => { x.disabled = false; x.textContent = x.dataset.t }) };
  const txt = (f, n) => String((f[n] && f[n].value) || '').trim();
  const num = (f, n) => { const v = txt(f, n).replace(',', '.'); return v === '' ? null : +v };

  if (!$q('#esq-css-adm')) {
    const st = document.createElement('style'); st.id = 'esq-css-adm';
    st.textContent = `.esq-af label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:15px;margin:0 0 10px}
.esq-af input,.esq-af select,.esq-af textarea{min-height:48px;font-size:16px;width:100%}
.esq-af .dois{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.esq-af .dois label{margin:0 0 10px}
.esq-siglas{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 10px}
.esq-siglas button{min-height:44px;min-width:56px;padding:0 10px;display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:15px}
.esq-seg2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 10px}
.esq-seg2 button{min-height:48px;font-size:16px}.esq-seg2 button.on{background:#E67E22;color:#fff;border-color:#E67E22}
.esq-arq{border:2px dashed var(--ln);border-radius:14px;padding:14px;margin:0 0 12px;font-size:16px}
.esq-arq input[type=file]{margin-top:8px;min-height:48px;font-size:16px;width:100%}
.esq-row{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 0;border-top:1px solid var(--ln);font-size:16px}
.esq-row .tx{flex:1;min-width:0;overflow-wrap:anywhere}.esq-row small{display:block;opacity:.8;font-size:14px}
.esq-row .esq-bt{min-width:48px}
.esq-fila{flex-wrap:wrap}.esq-fila small.er{color:#C2412A;opacity:1}
.esq-fst{flex:none;font-size:13px;font-weight:800;padding:4px 10px;border-radius:12px;background:rgba(127,127,127,.15)}
.esq-fst.nv{background:rgba(230,126,34,.18);color:#E67E22}.esq-fst.ok{background:rgba(46,139,87,.18);color:#2E8B57}.esq-fst.er{background:rgba(194,65,42,.16);color:#C2412A}
.esq-dup{margin:0 0 10px}.esq-dup span{flex:1;min-width:0}.esq-dup .sm{min-height:44px}
.esq-prog{height:8px;border-radius:4px;background:var(--ln);overflow:hidden;margin:8px 0}.esq-prog i{display:block;height:100%;width:0;background:#E67E22;transition:width .3s}
@media (max-width:360px){.esq-af .dois{grid-template-columns:1fr}}`;
    document.head.appendChild(st);
  }

  /* ---------- tela do cadastro ---------- */
  const topo = (t, back) => head({ back: back || "go('esq')", kick: 'Esquemas Elétricos', title: t, c: PCOL.esq });
  ESQ.V.esqadm = function () {
    if (!DONO()) return topo('Cadastro') + '<div class="esq-msg" role="alert">Só o dono da oficina pode cadastrar esquemas.</div>';
    if (!C.cat && !C.erro) { ESQ.carregaCat(); return topo('Cadastro') + '<div class="card esq-load" role="status"><span class="esq-spin"></span>Carregando…</div>' }
    if (!C.cat) return topo('Cadastro') + `<div class="esq-msg erro" role="alert">Não deu para carregar. ${e(C.erro)}<div class="bar"><button type="button" class="pr esq-bt" onclick="ESQ.C.erro='';ESQ.carregaCat(1)">Tentar de novo</button></div></div>`;
    const f = S.f || {};
    if (C.velha) return topo('Cadastro') + '<div class="esq-msg" role="alert">Sem internet: o cadastro precisa de conexão. Você ainda pode ver os esquemas baixados.</div>';
    carregaImp().catch(() => {});
    if (f.imp) { if (!ESQ.telaImp) { carregaImp().then(() => { if (S.v == 'esqadm') render() }).catch(() => {}); return topo('Importar pacote') + '<div class="card esq-load"><span class="esq-spin"></span>Abrindo o importador…</div>' } return ESQ.telaImp(topo) }
    if (f.ed || f.novo) return telaEsq(f);
    if (f.car) return telaCarro(f);
    const aba = f.aba || 'esq';
    const seg = [['esq', 'Esquemas', cat().esquemas.length], ['car', 'Carros', cat().veiculos.length], ['sis', 'Sistemas', '']];
    let h = topo('Cadastro') + `<div class="esq-box"><div class="esq-seg" role="tablist">${seg.map(([k, l, n]) => `<button type="button" role="tab" class="${aba == k ? 'on' : ''}" aria-selected="${aba == k}" onclick="S.f={aba:'${k}'};render()">${l}${n !== '' ? ` (${n})` : ''}</button>`).join('')}</div>`;
    if (aba == 'car') h += abaCarros();
    else if (aba == 'sis') h += abaSis();
    else h += abaEsq();
    return h + '</div>';
  };

  function abaEsq() {
    const L = cat().esquemas.slice().sort((a, b) => natural(vNome(veic(a.veiculo_id)), vNome(veic(b.veiculo_id))) || natural(a.titulo, b.titulo));
    return `<div class="bar" style="margin:0 0 12px"><button type="button" class="pr esq-bt" onclick="go('esqadm',null,null,{novo:1})">+ Enviar esquema</button><button type="button" class="esq-bt" onclick="esqImp()">Importar pacote (.zip)</button></div>` +
      (L.length ? `<div class="esq-lista">${L.map((x) => `<button type="button" class="esq-it" onclick="go('esqadm',null,null,{ed:'${x.id}'})"><span class="esq-th" data-esqmin="${x.id}">${svgi('esq')}</span><span class="esq-tx"><b>${e(x.titulo)}</b><small>${e([sist(x.sistema_id).nome, vNome(veic(x.veiculo_id))].filter(Boolean).join(' · '))}</small>${x.arquivo_path ? '' : '<small style="color:#B4472E">Sem arquivo</small>'}</span></button>`).join('')}</div>`
        : '<div class="esq-msg">Nenhum esquema ainda. Cadastre o carro e envie o arquivo (PDF, foto ou SVG).</div>') + agendaMin();
  }
  const agendaMin = () => { setTimeout(() => { try { ESQ.miniaturas && ESQ.miniaturas() } catch (z) {} }, 0); return '' };
  function abaCarros() {
    const cont = {}; cat().esquemas.forEach((x) => { cont[x.veiculo_id] = (cont[x.veiculo_id] || 0) + 1 });
    const VS = cat().veiculos.slice().sort((a, b) => natural(vNome(a), vNome(b)));
    return `<div class="bar" style="margin:0 0 12px"><button type="button" class="pr esq-bt" onclick="esqCarro()">+ Carro</button>${VS.length > 1 || cat().marcas.length > 1 ? `<button type="button" class="esq-bt" onclick="esqJunta('${cat().marcas.length > 1 && !duplicados().V.length ? 'ma' : 'car'}')">Juntar duplicados</button>` : ''}</div>` + avisoDup() +
      (VS.length ? `<div class="esq-lista">${VS.map((v) => `<button type="button" class="esq-it" style="min-height:60px" onclick="go('esqadm',null,null,{car:'${v.id}'})"><span class="esq-th">${svgi('vehicles')}</span><span class="esq-tx"><b>${e(vNome(v))}</b><small>${e([vSub(v), plural(cont[v.id] || 0, 'esquema', 'esquemas')].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`
        : '<div class="esq-msg">Nenhum carro cadastrado.</div>');
  }
  function abaSis() {
    const S0 = cat().sistemas.slice().sort((a, b) => (a.ordem || 100) - (b.ordem || 100) || natural(a.nome, b.nome)), uso = {};
    cat().esquemas.forEach((x) => { uso[x.sistema_id] = (uso[x.sistema_id] || 0) + 1 });
    return `<p class="muted" style="font-size:15px;margin:0 0 10px">Os sistemas padrão valem para todas as oficinas. Você pode criar outros só para a sua.</p>
      <div class="bar" style="margin:0 0 12px"><button type="button" class="pr esq-bt" onclick="esqSis()">+ Sistema</button></div>` +
      S0.map((s) => `<div class="esq-row"><span class="tx"><b>${e(s.nome)}</b><small>${s.oficina_id ? 'Da oficina' : 'Padrão'} · ${plural(uso[s.id] || 0, 'esquema', 'esquemas')}</small></span>${s.oficina_id ? `<button type="button" class="esq-bt" onclick="esqSis('${s.id}')">Editar</button>` : ''}</div>`).join('');
  }

  /* ---------- importar pacote .zip (esquemas-imp.js, carregado junto com o cadastro) ---------- */
  let IMP = null;
  const carregaImp = () => IMP = IMP || new Promise((ok, no) => { if (ESQ.telaImp) return ok(); const s = document.createElement('script'); s.src = 'esquemas-imp.js?v=' + APP_VER; s.onload = ok; s.onerror = () => { IMP = null; no(new Error('não carregou')) }; document.head.appendChild(s) });
  /* o dono já deixa o importador carregado: o botão abre o seletor de arquivo na hora */
  if (DONO()) carregaImp().catch(() => {});
  G.esqImp = function () { if (typeof esqImpEscolhe == 'function') return esqImpEscolhe(); carregaImp().then(() => esqImpEscolhe()).catch(() => toast('Não deu para abrir o importador. Confira a internet.', 'erro')) };

  /* ---------- carro (marca → modelo → anos, motor, versão) ---------- */
  G.esqCarro = function (id, depois) {
    const v = id ? veic(id) : null, m = v ? modelo(v.modelo_id) : {}, mk = m.marca_id ? marca(m.marca_id) : {};
    ESQ._depoisCarro = depois || null;
    fsheet(v ? 'Editar carro' : 'Novo carro',
      `${lista('esq-dl-ma', cat().marcas.map((x) => x.nome))}${lista('esq-dl-mo', cat().modelos.map((x) => x.nome))}
      ${campo('ma', 'Marca', mk.nome, { req: 1, list: 'esq-dl-ma', ph: 'Ex.: Volkswagen' })}
      ${campo('mo', 'Modelo', m.nome, { req: 1, list: 'esq-dl-mo', ph: 'Ex.: Gol' })}
      <div class="dois">${campo('a1', 'Ano inicial', v && v.ano_inicio, { im: 'numeric', ph: 'Ex.: 2009', max: 4 })}${campo('a2', 'Ano final', v && v.ano_fim, { im: 'numeric', ph: 'Vazio = até hoje', max: 4 })}</div>
      <div class="dois">${campo('mt', 'Motor', v && v.motor, { ph: 'Ex.: 1.0 8V' })}${campo('cb', 'Combustível', v && v.combustivel, { sel: COMB.map((c) => [c, c || '—']) })}</div>
      ${campo('vs', 'Versão', v && v.versao, { ph: 'Ex.: LT, Trendline (opcional)' })}
      <input type="hidden" name="id" value="${e(id || '')}">`,
      'esqCarroSalva', v ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqCarroDel('${v.id}')">Apagar${(() => { const n = cat().esquemas.filter((x) => x.veiculo_id == v.id).length; return n ? ' (com ' + plural(n, 'esquema', 'esquemas') + ')' : '' })()}</button>` : '');
  };
  /* VW = Volkswagen, GM = Chevrolet…: a mesma marca não fica duplicada */
  const APELIDO = { vw: 'volkswagen', volks: 'volkswagen', gm: 'chevrolet', chevy: 'chevrolet', mb: 'mercedes-benz', mercedes: 'mercedes-benz' };
  const canon = (t) => { const n = nrm(t).trim(); return APELIDO[n] || n };
  async function achaMarca(nome) {
    const n = canon(nome); let x = cat().marcas.find((m) => canon(m.nome) == n);
    if (!x) { x = await res(SB.from('esq_marcas').insert({ oficina_id: OF, nome }).select().single()); cat().marcas.push(x) }
    return x;
  }
  async function achaModelo(ma, nome) {
    const n = nrm(nome); let x = cat().modelos.find((m) => m.marca_id == ma.id && nrm(m.nome) == n);
    if (!x) { x = await res(SB.from('esq_modelos').insert({ oficina_id: OF, marca_id: ma.id, nome }).select().single()); cat().modelos.push(x) }
    return x;
  }
  G.esqCarroSalva = async function (form) {
    const ma = txt(form, 'ma'), mo = txt(form, 'mo'), a1 = num(form, 'a1'), a2 = num(form, 'a2'), id = txt(form, 'id');
    if (!ma) { form.ma.focus(); return toast('Informe a marca') } if (!mo) { form.mo.focus(); return toast('Informe o modelo') }
    const ano = (a) => a == null || (Number.isInteger(a) && a >= 1950 && a <= 2100);
    if (!ano(a1) || !ano(a2)) return toast('Ano inválido. Use 4 números, ex.: 2012');
    if (a1 && a2 && a2 < a1) return toast('O ano final é antes do inicial');
    if (precisaNet()) return; const volta = ocupa(form);
    try {
      const M = await achaMarca(ma), MO = await achaModelo(M, mo);
      const row = { oficina_id: OF, modelo_id: MO.id, ano_inicio: a1, ano_fim: a2, motor: txt(form, 'mt') || null, combustivel: txt(form, 'cb') || null, versao: txt(form, 'vs') || null };
      const ant = id && veic(id);
      const r = id ? await res(SB.from('esq_veiculos').update(row).eq('id', id).select().single()) : await res(SB.from('esq_veiculos').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      troca(cat().veiculos, r); salvaCat();
      if (ant && ant.modelo_id != r.modelo_id) await limpaVazios(ant.modelo_id);
      closeM(1); toast(id ? 'Carro salvo' : 'Carro cadastrado: ' + vNome(r));
      const dp = ESQ._depoisCarro; ESQ._depoisCarro = null;
      if (dp) dp(r.id); else render();
    } catch (z) { volta(); falhou(z) }
  };
  /* modelo e marca sem carro nenhum saem do catálogo */
  async function limpaVazios(moid) {
    try {
      if (!cat().veiculos.some((v) => v.modelo_id == moid)) { const mo = modelo(moid); await res(SB.from('esq_modelos').delete().eq('id', moid)); tira(cat().modelos, moid);
        if (mo.marca_id && !cat().modelos.some((m) => m.marca_id == mo.marca_id)) { await res(SB.from('esq_marcas').delete().eq('id', mo.marca_id)); tira(cat().marcas, mo.marca_id) } }
      salvaCat();
    } catch (z) {}
  }
  /* 2.56.1: apaga o carro com tudo o que tem dentro (esquemas, conectores, pinos, fusíveis), com Desfazer */
  G.esqCarroDel = async function (id) {
    const v = veic(id); if (!v || precisaNet()) return;
    const nome = vNome(v), V0 = { ...v }, L = cat().esquemas.filter((x) => x.veiculo_id == id).map((x) => ({ ...x })), ids = L.map((x) => x.id);
    try {
      const con = ids.length ? await res(SB.from('esq_conectores').select('*').in('esquema_id', ids)) : [];
      const pin = con.length ? await res(SB.from('esq_pinos').select('*').in('conector_id', con.map((c) => c.id))) : [];
      const fav = ids.length ? await res(SB.from('esq_favoritos').select('*').in('esquema_id', ids)).catch(() => []) : [];
      const not = ids.length ? await res(SB.from('esq_anotacoes').select('*').in('esquema_id', ids)).catch(() => []) : [];
      const fus = await res(SB.from('esq_fusiveis').select('*').eq('veiculo_id', id));
      const cps = (cat().componentes || []).filter((c) => c.veiculo_id == id).map((c) => ({ ...c }));
      const mo = { ...modelo(v.modelo_id) }, ma = { ...marca(mo.marca_id) };
      await res(SB.from('esq_veiculos').delete().eq('id', id)); /* o banco apaga junto (cascade) */
      tira(cat().veiculos, id); delete C.fus[id]; IDB.del('esq:fus:' + id);
      if (cat().componentes) C.cat.componentes = cat().componentes.filter((c) => c.veiculo_id != id);
      const offs = {};
      for (const x of ids) { tira(cat().esquemas, x); C.fav.delete(x); delete C.det[x]; if (C.off[x]) { offs[x] = [C.off[x], await IDB.get('esq:arq:' + x)]; delete C.off[x]; IDB.del('esq:arq:' + x) } }
      IDB.set('esq:off:' + OF, C.off);
      await limpaVazios(v.modelo_id); closeM(1); S.f = { aba: 'car' }; if (S.v == 'esqadm') render(); else go('esqadm', null, null, { aba: 'car' });
      let volta = false; const arqs = L.flatMap((x) => [x.arquivo_path, x.miniatura_path]).filter(Boolean);
      const T = arqs.length ? setTimeout(() => { if (!volta) SB.storage.from('esquemas').remove(arqs).catch(() => {}) }, 9000) : 0;
      desfazCom('Carro apagado: ' + nome + (L.length ? ' (com ' + plural(L.length, 'esquema', 'esquemas') + ')' : ''), async () => {
        volta = true; clearTimeout(T);
        try {
          if (ma.id && !cat().marcas.some((x) => x.id == ma.id)) { await res(SB.from('esq_marcas').insert(ma)); cat().marcas.push(ma) }
          if (mo.id && !cat().modelos.some((x) => x.id == mo.id)) { await res(SB.from('esq_modelos').insert(mo)); cat().modelos.push(mo) }
          await res(SB.from('esq_veiculos').insert(V0)); cat().veiculos.push(V0);
          if (L.length) await res(SB.from('esq_esquemas').insert(L));
          if (con.length) await res(SB.from('esq_conectores').insert(con));
          for (let i = 0; i < pin.length; i += 200) await res(SB.from('esq_pinos').insert(pin.slice(i, i + 200)));
          if (fav && fav.length) await res(SB.from('esq_favoritos').insert(fav)).catch(() => {});
          if (not && not.length) await res(SB.from('esq_anotacoes').insert(not)).catch(() => {});
          if (fus.length) { await res(SB.from('esq_fusiveis').insert(fus)); C.fus[id] = fus }
          if (cps.length) { await res(SB.from('esq_componentes').insert(cps)); (C.cat.componentes = cat().componentes || []).push(...cps) }
          L.forEach((x) => cat().esquemas.push(x)); (fav || []).forEach((f) => { if (f.user_id == meu()) C.fav.add(f.esquema_id) });
          for (const x in offs) { C.off[x] = offs[x][0]; if (offs[x][1]) await IDB.set('esq:arq:' + x, offs[x][1]) } IDB.set('esq:off:' + OF, C.off);
          salvaCat(); render();
        } catch (z) { falhou(z, 'Não deu para desfazer') }
      });
    } catch (z) { falhou(z, 'Não apagou') }
  };


  /* =====================================================================
     2.60: COMPONENTES NO CADASTRO (criar, editar, apagar com Desfazer)
     Valores em texto, uma linha por valor: "Pino 1 | 5 V".
     "## Título" começa outra tabela; "Colunas: A | B | C" dá os nomes das colunas.
     ===================================================================== */
  const PADC = ['Item', 'Valor'];
  function tabTxt(T) {
    return (T || []).map((t, i) => {
      const L = [];
      if (t.titulo || i) L.push('## ' + (t.titulo || ''));
      const cs = t.colunas || PADC;
      if (cs.length != 2 || cs[0] != PADC[0] || cs[1] != PADC[1]) L.push('Colunas: ' + cs.join(' | '));
      (t.linhas || []).forEach((r) => L.push(r.map((x) => String(x == null ? '' : x).replace(/\|/g, '/')).join(' | ')));
      return L.join('\n');
    }).join('\n\n');
  }
  function txtTab(txt) {
    const T = []; let t = null;
    const novo = (tit) => { t = { titulo: tit || '', colunas: PADC.slice(), linhas: [] }; T.push(t) };
    String(txt || '').replace(/\r/g, '').split('\n').forEach((l0) => {
      const l = l0.trim(); if (!l) return;
      if (/^##/.test(l)) return novo(l.replace(/^#+\s*/, ''));
      if (!t) novo('');
      const m = l.match(/^colunas?\s*:\s*(.+)$/i); if (m && !t.linhas.length) { t.colunas = m[1].split('|').map((x) => x.trim()).filter(Boolean); return }
      let r = l.includes('|') ? l.split('|').map((x) => x.trim()) : (l.match(/^(.+?)\s*[:=]\s+(.+)$/) || l.match(/^(.+?)\s+[—–-]\s+(.+)$/) || [0, l, '']).slice(1, 3).map((x) => x.trim());
      const n = Math.max(t.colunas.length, 2); while (r.length < n) r.push(''); if (r.length > n && t.colunas.length == 2) r = [r[0], r.slice(1).join(' / ')];
      t.linhas.push(r.slice(0, Math.max(n, r.length)));
    });
    return T.filter((x) => x.linhas.length || x.titulo);
  }
  ESQ.tabTxt = tabTxt; ESQ.txtTab = txtTab;
  const compsCarro = (vid) => (cat().componentes || []).filter((c) => c.veiculo_id == vid);
  G.esqComp = function (vid, id) {
    const c = id ? compsCarro(vid).find((x) => x.id == id) : null, v = veic(vid); if (!v) return toast('Carro não encontrado');
    fsheet(c ? 'Editar componente' : 'Novo componente',
      `<p class="muted" style="margin:-4px 0 10px;font-size:15px">${e(vNome(v))}</p>
      ${c && c.pacote ? `<div class="esq-msg" style="margin:0 0 12px;border-style:solid;font-size:15px">Veio do pacote. Se você importar uma revisão nova desse pacote, os componentes dele são trocados pelos do pacote.</div>` : ''}
      <div class="dois">${campo('sg', 'Sigla', c && c.sigla, { ph: 'Ex.: MAP', max: 20 })}${campo('fo', 'Folha', c && c.folha, { im: 'numeric', ph: 'Opcional', max: 3 })}</div>
      ${campo('nm', 'Nome', c && c.nome, { req: 1, ph: 'Ex.: Sensor de pressão do coletor — MAP' })}
      <label>Valores<textarea name="tb" rows="8" maxlength="20000" spellcheck="false" placeholder="Pino 1 | Alimentação 5 V&#10;Pino 2 | Sinal 0,5 a 4,5 V&#10;Resistência | 2,5 kΩ a 20 °C" style="min-height:190px;font-family:ui-monospace,Menlo,monospace;font-size:15px">${e(c ? tabTxt(c.tabelas) : '')}</textarea></label>
      <p class="muted" style="margin:-4px 0 12px;font-size:14px">Uma linha por valor: <b>item | valor</b>. <b>## Título</b> começa outra tabela. <b>Colunas: A | B | C</b> para tabela com mais colunas.</p>
      ${campo('nt', 'Observações', c ? (c.notas || []).join('\n') : '', { area: 1, max: 4000, ph: 'Uma por linha (opcional)' })}
      <input type="hidden" name="vid" value="${e(vid)}"><input type="hidden" name="id" value="${e(id || '')}">`,
      'esqCompSalva', c ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqCompDel('${vid}','${c.id}')">Apagar</button>` : '');
  };
  G.esqCompSalva = async function (form) {
    const vid = txt(form, 'vid'), id = txt(form, 'id'), nm = txt(form, 'nm'), fo = num(form, 'fo');
    if (!nm) { form.nm.focus(); return toast('Informe o nome do componente') }
    if (fo != null && !(Number.isInteger(fo) && fo >= 0 && fo < 1000)) { form.fo.focus(); return toast('Folha: só o número, ex.: 13') }
    const tabelas = txtTab(form.tb.value);
    if (precisaNet()) return; const volta = ocupa(form);
    const CL = cat().componentes || (C.cat.componentes = []);
    const row = { oficina_id: OF, veiculo_id: vid, nome: nm.slice(0, 200), sigla: txt(form, 'sg').slice(0, 20) || null, folha: fo, tabelas, notas: String(form.nt.value || '').split('\n').map((x) => x.trim()).filter(Boolean) };
    if (!id) row.ordem = compsCarro(vid).reduce((a, x) => Math.max(a, (x.ordem || 0) + 1), 0);
    try {
      const r = id ? await res(SB.from('esq_componentes').update(row).eq('id', id).select().single()) : await res(SB.from('esq_componentes').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      troca(CL, r); salvaCat(); closeM(1); toast(id ? 'Componente salvo' : 'Componente cadastrado: ' + r.nome);
      if (S.v == 'esq') S.f = { ...S.f, tab: 'comp', cp: r.id }; render();
    } catch (z) { volta(); falhou(z) }
  };
  G.esqCompDel = async function (vid, id) {
    const CL = cat().componentes || [], x = CL.find((c) => c.id == id); if (!x || precisaNet()) return;
    try {
      await res(SB.from('esq_componentes').delete().eq('id', id)); const i = tira(CL, id); salvaCat(); closeM(1); render();
      desfazCom('Componente apagado: ' + x.nome, async () => { try { await res(SB.from('esq_componentes').insert(x)); CL.splice(Math.min(i, CL.length), 0, x); salvaCat(); render() } catch (z) { falhou(z, 'Não deu para desfazer') } });
    } catch (z) { falhou(z, 'Não apagou') }
  };

  /* =====================================================================
     2.60: JUNTAR MARCAS E CARROS DUPLICADOS (com Desfazer)
     ===================================================================== */
  /* sugestões: marcas com o mesmo nome por apelido (GM = Chevrolet) e carros iguais (mesmo modelo, motor e ano inicial) */
  function duplicados() {
    const M = [], vistos = {};
    cat().marcas.forEach((m) => { const k = canon(m.nome); (vistos[k] = vistos[k] || []).push(m) });
    Object.values(vistos).forEach((L) => { if (L.length > 1) M.push(L) });
    const V = [], vv = {};
    cat().veiculos.forEach((v) => { const mo = modelo(v.modelo_id), k = [canon(marca(mo.marca_id).nome || ''), nrm(mo.nome || ''), nrm(v.motor || '').replace(/\s+/g, ''), v.ano_inicio || ''].join('|'); (vv[k] = vv[k] || []).push(v) });
    Object.values(vv).forEach((L) => { if (L.length > 1) V.push(L) });
    return { M, V };
  }
  ESQ.duplicados = duplicados;
  const nEsq = (vid) => cat().esquemas.filter((x) => x.veiculo_id == vid).length;
  const nCarrosM = (mid) => cat().veiculos.filter((v) => modelo(v.modelo_id).marca_id == mid).length;
  /* a que fica: a com mais carros (ou esquemas) */
  /* fica o nome inteiro (Chevrolet, não GM); depois a com mais carros */
  const ficaM = (L) => L.slice().sort((a, b) => (nrm(b.nome).trim() == canon(b.nome)) - (nrm(a.nome).trim() == canon(a.nome)) || nCarrosM(b.id) - nCarrosM(a.id) || b.nome.length - a.nome.length)[0];
  const ficaV = (L) => L.slice().sort((a, b) => nEsq(b.id) - nEsq(a.id) || String(a.created_at || '').localeCompare(String(b.created_at || '')))[0];
  function avisoDup() {
    const { M, V } = duplicados(); const L = [];
    M.forEach((g) => { const f = ficaM(g); g.filter((x) => x != f).forEach((x) => L.push(`<div class="fbar esq-dup"><span><b>${e(x.nome)}</b> e <b>${e(f.nome)}</b> parecem a mesma marca.</span><button type="button" class="sm" onclick="esqJunta('ma','${x.id}','${f.id}')">Juntar</button></div>`)) });
    V.forEach((g) => { const f = ficaV(g); g.filter((x) => x != f).forEach((x) => L.push(`<div class="fbar esq-dup"><span><b>${e(vNome(x))}</b> está cadastrado ${g.length} vezes.</span><button type="button" class="sm" onclick="esqJunta('car','${x.id}','${f.id}')">Juntar</button></div>`)) });
    return L.slice(0, 4).join('');
  }
  ESQ.avisoDup = avisoDup;
  /* janela: escolher o que sai e onde entra */
  G.esqJunta = function (tipo, sai, fica) {
    tipo = tipo || 'ma';
    const ehM = tipo == 'ma', L = ehM ? cat().marcas.slice().sort((a, b) => natural(a.nome, b.nome)) : cat().veiculos.slice().sort((a, b) => natural(vNome(a), vNome(b)));
    const nm = (x) => ehM ? x.nome + ' (' + plural(nCarrosM(x.id), 'carro', 'carros') + ')' : vNome(x) + (vSub(x) ? ' · ' + vSub(x) : '') + ' (' + plural(nEsq(x.id), 'esquema', 'esquemas') + ')';
    if (L.length < 2) return toast(ehM ? 'Só há uma marca cadastrada.' : 'Só há um carro cadastrado.');
    const a = sai || L[0].id, b = fica || (L.find((x) => x.id != a) || {}).id;
    const op = (sel) => L.map((x) => `<option value="${x.id}" ${x.id == sel ? 'selected' : ''}>${e(nm(x))}</option>`).join('');
    fsheet(ehM ? 'Juntar marcas' : 'Juntar carros',
      `<div class="esq-seg2" role="group" aria-label="O que juntar"><button type="button" class="${ehM ? 'on' : ''}" aria-pressed="${ehM}" onclick="closeM(1);esqJunta('ma')">Marcas</button><button type="button" class="${ehM ? '' : 'on'}" aria-pressed="${!ehM}" onclick="closeM(1);esqJunta('car')">Carros</button></div>
      <label>${ehM ? 'Esta marca sai' : 'Este carro sai'}<select name="a" onchange="esqJuntaVe(this.form)">${op(a)}</select></label>
      <label>${ehM ? 'e tudo entra em' : 'e tudo entra em'}<select name="b" onchange="esqJuntaVe(this.form)">${op(b)}</select></label>
      <div class="esq-msg" id="esq-jres" style="border-style:solid;font-size:15px"></div>
      <input type="hidden" name="t" value="${tipo}">`, 'esqJuntaVai');
    const f = $q('#modal form'); if (f) { const bt = f.querySelector('button.pr'); if (bt) bt.textContent = 'Juntar'; esqJuntaVe(f) }
  };
  G.esqJuntaVe = function (f) {
    const ehM = f.t.value == 'ma', a = f.a.value, b = f.b.value, box = $q('#esq-jres'), bt = f.querySelector('button.pr'); if (!box) return;
    if (a == b) { box.textContent = 'Escolha dois diferentes.'; if (bt) bt.disabled = true; return } if (bt) bt.disabled = false;
    if (ehM) { const mos = cat().modelos.filter((m) => m.marca_id == a), nv = nCarrosM(a);
      box.innerHTML = `${plural(mos.length, 'modelo', 'modelos')} e ${plural(nv, 'carro', 'carros')} de <b>${e(marca(a).nome)}</b> passam para <b>${e(marca(b).nome)}</b>. Modelos com o mesmo nome viram um só. A marca <b>${e(marca(a).nome)}</b> sai da lista.` }
    else { const ne = nEsq(a), nc = compsCarro(a).length;
      box.innerHTML = `${plural(ne, 'esquema', 'esquemas')}${nc ? ', ' + plural(nc, 'componente', 'componentes') : ''} e os fusíveis de <b>${e(vNome(veic(a)))}</b> passam para <b>${e(vNome(veic(b)))}</b> (${e(vSub(veic(b)) || 'sem ano')}). Favoritos e anotações continuam. O carro repetido sai da lista.` }
  };
  G.esqJuntaVai = async function (form) {
    const t = form.t.value, a = form.a.value, b = form.b.value; if (!a || !b || a == b) return toast('Escolha dois diferentes');
    if (precisaNet()) return; const volta = ocupa(form, 'Juntando…');
    try { if (t == 'ma') await juntaMarca(a, b); else await juntaCarro(a, b) } catch (z) { volta(); falhou(z, 'Não juntou') }
  };
  async function juntaMarca(aid, bid) {
    const A = { ...marca(aid) }, B = marca(bid); if (!A.id || !B.id) throw new Error('Marca não encontrada');
    const movM = [], movV = [], tirM = [];
    for (const mo of cat().modelos.filter((m) => m.marca_id == aid)) {
      const igual = cat().modelos.find((m) => m.marca_id == bid && nrm(m.nome) == nrm(mo.nome));
      if (igual) {
        const vs = cat().veiculos.filter((v) => v.modelo_id == mo.id);
        if (vs.length) { await res(SB.from('esq_veiculos').update({ modelo_id: igual.id }).in('id', vs.map((v) => v.id))); vs.forEach((v) => { movV.push([v.id, mo.id]); v.modelo_id = igual.id }) }
        await res(SB.from('esq_modelos').delete().eq('id', mo.id)); tirM.push({ ...mo }); tira(cat().modelos, mo.id);
      } else { await res(SB.from('esq_modelos').update({ marca_id: bid }).eq('id', mo.id)); movM.push(mo.id); mo.marca_id = bid }
    }
    await res(SB.from('esq_marcas').delete().eq('id', aid)); tira(cat().marcas, aid); salvaCat(); closeM(1);
    if (S.v == 'esq' && S.f && S.f.ma == aid) S.f = { ...S.f, ma: bid };
    render();
    desfazCom(A.nome + ' juntou com ' + B.nome, async () => {
      try {
        await res(SB.from('esq_marcas').insert(A)); cat().marcas.push(A);
        if (tirM.length) { await res(SB.from('esq_modelos').insert(tirM)); cat().modelos.push(...tirM) }
        if (movM.length) { await res(SB.from('esq_modelos').update({ marca_id: aid }).in('id', movM)); movM.forEach((id) => { modelo(id).marca_id = aid }) }
        for (const [vid, mid] of movV) { await res(SB.from('esq_veiculos').update({ modelo_id: mid }).eq('id', vid)); const v = veic(vid); if (v) v.modelo_id = mid }
        salvaCat(); render();
      } catch (z) { falhou(z, 'Não deu para desfazer') }
    });
  }
  async function juntaCarro(aid, bid) {
    const A = { ...veic(aid) }, B = veic(bid); if (!A.id || !B) throw new Error('Carro não encontrado');
    const E = cat().esquemas.filter((x) => x.veiculo_id == aid).map((x) => x.id), K = compsCarro(aid).map((x) => x.id);
    const F = (await res(SB.from('esq_fusiveis').select('id').eq('veiculo_id', aid))).map((x) => x.id);
    if (E.length) await res(SB.from('esq_esquemas').update({ veiculo_id: bid }).in('id', E));
    if (F.length) await res(SB.from('esq_fusiveis').update({ veiculo_id: bid }).in('id', F));
    if (K.length) await res(SB.from('esq_componentes').update({ veiculo_id: bid }).in('id', K));
    await res(SB.from('esq_veiculos').delete().eq('id', aid));
    E.forEach((id) => { const x = esqm(id); if (x) x.veiculo_id = bid }); (cat().componentes || []).forEach((c) => { if (K.includes(c.id)) c.veiculo_id = bid });
    tira(cat().veiculos, aid); delete C.fus[aid]; delete C.fus[bid]; IDB.del('esq:fus:' + aid); IDB.del('esq:fus:' + bid);
    /* carros dos clientes ligados ao que saiu passam para o que ficou */
    const cli = (db.vehicles || []).filter((v) => v.esqv == aid); cli.forEach((v) => { v.esqv = bid }); if (cli.length) save();
    const mo = { ...modelo(A.modelo_id) }, mk0 = { ...marca(mo.marca_id) };
    await limpaVazios(A.modelo_id); salvaCat(); closeM(1);
    if (S.v == 'esqadm' && S.f && S.f.car == aid) S.f = { ...S.f, car: bid };
    if (S.v == 'esq' && S.f && S.f.vv == aid) S.f = { ...S.f, vv: bid };
    render();
    desfazCom(vNome(A) + ' juntou com o outro igual', async () => {
      try {
        const MO = cat().modelos.find((m) => m.id == A.modelo_id);
        if (!MO) { if (mk0.id && !cat().marcas.some((m) => m.id == mk0.id)) { await res(SB.from('esq_marcas').insert(mk0)); cat().marcas.push(mk0) } await res(SB.from('esq_modelos').insert(mo)); cat().modelos.push(mo) }
        await res(SB.from('esq_veiculos').insert(A)); cat().veiculos.push(A);
        if (E.length) await res(SB.from('esq_esquemas').update({ veiculo_id: aid }).in('id', E));
        if (F.length) await res(SB.from('esq_fusiveis').update({ veiculo_id: aid }).in('id', F));
        if (K.length) await res(SB.from('esq_componentes').update({ veiculo_id: aid }).in('id', K));
        E.forEach((id) => { const x = esqm(id); if (x) x.veiculo_id = aid }); (cat().componentes || []).forEach((c) => { if (K.includes(c.id)) c.veiculo_id = aid });
        delete C.fus[aid]; delete C.fus[bid]; IDB.del('esq:fus:' + aid); IDB.del('esq:fus:' + bid);
        cli.forEach((v) => { v.esqv = aid }); if (cli.length) save();
        salvaCat(); render();
      } catch (z) { falhou(z, 'Não deu para desfazer') }
    });
  }

  /* ---------- página do carro: dados e fusíveis/relés ---------- */
  function telaCarro(f) {
    const v = veic(f.car); if (!v) return topo('Carro', "go('esqadm',null,null,{aba:'car'})") + '<div class="esq-msg">Carro não encontrado.</div>';
    const L = C.fus[v.id];
    if (!L) ESQ.carregaFus(v.id);
    const cx = {}; (L || []).forEach((x) => { const k = x.caixa || 'Sem caixa'; (cx[k] = cx[k] || []).push(x) });
    const ne = cat().esquemas.filter((x) => x.veiculo_id == v.id).length;
    return topo(e(vNome(v)), "go('esqadm',null,null,{aba:'car'})") + `<div class="esq-box">
      <div class="esq-vcard">${svgi('vehicles')}<span style="flex:1"><b>${e(vNome(v))}</b><small>${e(vSub(v))}</small></span><button type="button" class="esq-bt" onclick="esqCarro('${v.id}')">Editar</button></div>
      <div class="bar" style="margin:0 0 6px"><button type="button" class="esq-bt" onclick="go('esqadm',null,null,{novo:1,vv:'${v.id}'})">+ Esquema deste carro</button><button type="button" class="esq-bt" onclick="go('esq',null,null,{vv:'${v.id}'})">Ver ${plural(ne, 'esquema', 'esquemas')}</button></div>
      <div class="bar" style="margin:0 0 6px"><button type="button" class="esq-bt" style="color:#B4472E" onclick="esqCarroDel('${v.id}')">Apagar este carro${ne ? ' com ' + plural(ne, 'esquema', 'esquemas') : ''}</button></div>
      <div class="esq-h"><h2>Componentes</h2><small>${compsCarro(v.id).length}</small></div>
      <div class="bar" style="margin:0 0 10px"><button type="button" class="pr esq-bt" onclick="esqComp('${v.id}')">+ Componente</button></div>
      ${compsCarro(v.id).length ? compsCarro(v.id).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || natural(a.nome, b.nome)).map((c) => `<div class="esq-row"><span class="tx"><b>${c.sigla ? e(c.sigla) + ' · ' : ''}${e(c.nome)}</b><small>${plural((c.tabelas || []).reduce((n, t) => n + (t.linhas || []).length, 0), 'valor', 'valores')}${c.pacote ? ' · do pacote' : ''}</small></span><button type="button" class="esq-bt" onclick="esqComp('${v.id}','${c.id}')">Editar</button></div>`).join('') : '<div class="esq-msg">Nenhum componente. Eles entram pelo pacote (.zip) ou pelo botão acima.</div>'}
      <div class="esq-h"><h2>Fusíveis e relés</h2><small>${L ? L.length : ''}</small></div>
      <div class="bar" style="margin:0 0 10px"><button type="button" class="pr esq-bt" onclick="esqFus('${v.id}')">+ Fusível ou relé</button></div>
      ${!L ? '<div class="card esq-load"><span class="esq-spin"></span>Carregando…</div>' : !L.length ? '<div class="esq-msg">Nenhum fusível ou relé cadastrado.</div>' :
        Object.keys(cx).sort(natural).map((k) => `<div class="esq-cx"><h3>${e(k)}</h3>${cx[k].map((x) => x.localizacao_caixa).find(Boolean) ? `<div class="muted" style="font-size:15px">${e(cx[k].map((x) => x.localizacao_caixa).find(Boolean))}</div>` : ''}${cx[k].sort((a, b) => natural(a.posicao, b.posicao)).map((x) => `<div class="esq-row"><span class="tx"><b>${e(x.posicao || '—')}</b> ${x.tipo == 'rele' ? '<span class="esq-rl">Relé</span>' : ''}${e(x.circuito || '')}<small>${x.amperagem ? String(x.amperagem).replace('.', ',') + ' A' : ''}</small></span><button type="button" class="esq-bt" onclick="esqFus('${v.id}','${x.id}')">Editar</button></div>`).join('')}</div>`).join('')}
    </div>`;
  }
  G.esqFus = function (vid, id, pre) {
    const x = id ? (C.fus[vid] || []).find((z) => z.id == id) : null, p = pre || {}, tipo = x ? x.tipo : p.tipo || 'fusivel';
    const caixas = (C.fus[vid] || []).map((z) => z.caixa), locs = (C.fus[vid] || []).map((z) => z.localizacao_caixa);
    const amp = x ? x.amperagem : null;
    fsheet(x ? 'Editar ' + (tipo == 'rele' ? 'relé' : 'fusível') : 'Fusível ou relé',
      `${lista('esq-dl-cx', caixas)}${lista('esq-dl-lc', locs)}
      <div class="esq-seg2" role="group" aria-label="Tipo"><button type="button" class="${tipo == 'fusivel' ? 'on' : ''}" aria-pressed="${tipo == 'fusivel'}" onclick="esqFusTipo(this,'fusivel')">Fusível</button><button type="button" class="${tipo == 'rele' ? 'on' : ''}" aria-pressed="${tipo == 'rele'}" onclick="esqFusTipo(this,'rele')">Relé</button></div>
      <input type="hidden" name="tp" value="${tipo}">
      <div class="dois">${campo('cx', 'Caixa', x ? x.caixa : p.cx, { list: 'esq-dl-cx', ph: 'Ex.: Caixa do motor' })}${campo('po', 'Posição', x ? x.posicao : '', { ph: 'Ex.: F7, R3', req: 1, max: 20 })}</div>
      ${campo('lc', 'Onde fica a caixa', x ? x.localizacao_caixa : p.lc, { list: 'esq-dl-lc', ph: 'Ex.: ao lado da bateria' })}
      <label class="esq-amp" ${tipo == 'rele' ? 'hidden' : ''}>Amperagem<select name="am"><option value="">—</option>${AMP.map((a) => `<option value="${a}" ${+amp == a ? 'selected' : ''}>${String(a).replace('.', ',')} A</option>`).join('')}${amp && !AMP.includes(+amp) ? `<option value="${amp}" selected>${amp} A</option>` : ''}</select></label>
      ${campo('ci', 'Circuito protegido / comandado', x ? x.circuito : '', { ph: 'Ex.: bomba de combustível' })}
      <input type="hidden" name="vid" value="${vid}"><input type="hidden" name="id" value="${e(id || '')}">`,
      'esqFusSalva', (x ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqFusDel('${vid}','${x.id}')">Apagar</button>` : `<button class="esq-bt" value="mais">Salvar e outro</button>`));
  };
  G.esqFusTipo = function (b, t) { const f = b.closest('form'); f.tp.value = t; b.parentNode.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x == b); x.setAttribute('aria-pressed', x == b) }); const a = f.querySelector('.esq-amp'); if (a) a.hidden = t == 'rele' };
  G.esqFusSalva = async function (form, sub) {
    const vid = txt(form, 'vid'), id = txt(form, 'id'), po = txt(form, 'po');
    if (!po) { form.po.focus(); return toast('Informe a posição (ex.: F7)') }
    if (precisaNet()) return; const volta = ocupa(form);
    const row = { oficina_id: OF, veiculo_id: vid, tipo: txt(form, 'tp') == 'rele' ? 'rele' : 'fusivel', caixa: txt(form, 'cx') || null, localizacao_caixa: txt(form, 'lc') || null, posicao: po, amperagem: txt(form, 'tp') == 'rele' ? null : num(form, 'am'), circuito: txt(form, 'ci') || null };
    try {
      const r = id ? await res(SB.from('esq_fusiveis').update(row).eq('id', id).select().single()) : await res(SB.from('esq_fusiveis').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      const L = C.fus[vid] = C.fus[vid] || []; troca(L, r); IDB.set('esq:fus:' + vid, L);
      toast((r.tipo == 'rele' ? 'Relé ' : 'Fusível ') + r.posicao + ' salvo');
      if (sub && sub.value == 'mais') { closeM(1); render(); esqFus(vid, null, { tipo: r.tipo, cx: r.caixa, lc: r.localizacao_caixa }); setTimeout(() => { const i = $q('#modal [name=po]'); if (i) i.focus() }, 60) }
      else { closeM(1); render() }
    } catch (z) { volta(); falhou(z) }
  };
  G.esqFusDel = async function (vid, id) {
    const L = C.fus[vid] || [], x = L.find((z) => z.id == id); if (!x || precisaNet()) return;
    try {
      await res(SB.from('esq_fusiveis').delete().eq('id', id)); const i = tira(L, id); IDB.set('esq:fus:' + vid, L); closeM(1); render();
      desfazCom((x.tipo == 'rele' ? 'Relé ' : 'Fusível ') + (x.posicao || '') + ' apagado', async () => { try { await res(SB.from('esq_fusiveis').insert(x)); L.splice(Math.min(i, L.length), 0, x); IDB.set('esq:fus:' + vid, L); render() } catch (z) { falhou(z, 'Não deu para desfazer') } });
    } catch (z) { falhou(z, 'Não apagou') }
  };

  /* ---------- sistemas da oficina ---------- */
  G.esqSis = function (id) {
    const s = id ? sist(id) : null;
    fsheet(s ? 'Editar sistema' : 'Novo sistema', campo('nm', 'Nome do sistema', s && s.nome, { req: 1, ph: 'Ex.: Tração 4x4' }) + `<input type="hidden" name="id" value="${e(id || '')}">`,
      'esqSisSalva', s ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqSisDel('${s.id}')">Apagar</button>` : '');
  };
  G.esqSisSalva = async function (form) {
    const nm = txt(form, 'nm'), id = txt(form, 'id'); if (!nm) return toast('Informe o nome');
    if (cat().sistemas.some((s) => s.id != id && nrm(s.nome) == nrm(nm))) return toast('Já existe um sistema com esse nome');
    if (precisaNet()) return; const volta = ocupa(form);
    try {
      const r = id ? await res(SB.from('esq_sistemas').update({ nome: nm }).eq('id', id).select().single()) : await res(SB.from('esq_sistemas').insert({ oficina_id: OF, nome: nm, ordem: 500 }).select().single());
      if (!r) throw new Error('row-level security');
      troca(cat().sistemas, r); salvaCat(); closeM(1); render(); toast('Sistema salvo');
    } catch (z) { volta(); falhou(z) }
  };
  G.esqSisDel = async function (id) {
    const s = sist(id), n = cat().esquemas.filter((x) => x.sistema_id == id).length;
    if (n) return toast('Este sistema tem ' + plural(n, 'esquema', 'esquemas') + '. Mude os esquemas de sistema antes.', 'erro');
    if (precisaNet()) return;
    try { await res(SB.from('esq_sistemas').delete().eq('id', id)); tira(cat().sistemas, id); salvaCat(); closeM(1); render();
      desfazCom('Sistema apagado: ' + s.nome, async () => { try { await res(SB.from('esq_sistemas').insert(s)); cat().sistemas.push(s); salvaCat(); render() } catch (z) { falhou(z, 'Não deu para desfazer') } });
    } catch (z) { falhou(z, 'Não apagou') }
  };

  /* ---------- esquema: dados, arquivo, conectores e pinos ---------- */
  const TIPOS = { 'application/pdf': ['pdf', 'pdf'], 'image/png': ['imagem', 'png'], 'image/jpeg': ['imagem', 'jpg'], 'image/svg+xml': ['svg', 'svg'] };
  const EXT = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml' };
  const tipoDe = (file) => { const t = TIPOS[file.type] ? file.type : EXT[String(file.name || '').split('.').pop().toLowerCase()]; return t ? { mime: t, tipo: TIPOS[t][0], ext: TIPOS[t][1] } : null };
  ESQ.tipoDe = tipoDe;
  function telaEsq(f) {
    const x = f.ed ? esqm(f.ed) : null;
    if (f.ed && !x) return topo('Esquema', "go('esqadm')") + '<div class="esq-msg">Esquema não encontrado.</div>';
    const vv = x ? x.veiculo_id : f.vv || '', VS = cat().veiculos.slice().sort((a, b) => natural(vNome(a), vNome(b)));
    const SS = cat().sistemas.slice().sort((a, b) => (a.ordem || 100) - (b.ordem || 100) || natural(a.nome, b.nome));
    const aba = f.aba || 'dados';
    const corpo = !x || aba == 'dados' ? `<form class="esq-form esq-af" id="esq-fe" novalidate onsubmit="event.preventDefault();esqEsqSalva(this)">
        <label>Carro<select name="vv" required onchange="if(this.value=='+'){this.value='${e(vv)}';esqCarro(null,esqCarroNoForm)}"><option value="">Escolha o carro</option>${VS.map((v) => `<option value="${v.id}" ${vv == v.id ? 'selected' : ''}>${e(vNome(v) + (v.ano_inicio ? ' (' + anos(v) + ')' : ''))}</option>`).join('')}<option value="+">+ Cadastrar carro novo…</option></select></label>
        ${campo('si', 'Sistema', x ? x.sistema_id : (f.si || ''), { req: 1, sel: [['', 'Escolha o sistema'], ...SS.map((s) => [s.id, s.nome])] })}
        ${campo('ti', 'Título', x && x.titulo, { req: 1, ph: 'Ex.: Injeção eletrônica completa' })}
        ${campo('de', 'Descrição (opcional)', x && x.descricao, { area: 1, ph: 'Ex.: de onde veio, observações' })}
        ${campo('tg', 'Etiquetas (separe por vírgula)', x && (x.tags || []).join(', '), { ph: 'Ex.: bico, sonda, bomba' })}
        <div class="esq-arq"><b>Arquivo</b><br>${x && x.arquivo_path ? `<span>Atual: ${e({ pdf: 'PDF', imagem: 'Imagem', svg: 'SVG' }[x.tipo] || 'arquivo')}${x.tipo == 'pdf' ? ' · ' + plural(x.paginas || 1, 'página', 'páginas') : ''}. Escolha outro só se quiser trocar.</span>` : '<span>PDF, foto (PNG ou JPG) ou SVG, até 25 MB. Pode tirar foto de um esquema em papel.</span>'}
          <input type="file" name="arq" accept=".pdf,.png,.jpg,.jpeg,.svg,application/pdf,image/png,image/jpeg,image/svg+xml" aria-label="Arquivo do esquema" onchange="esqArqVer(this)"><div id="esq-arqinfo" class="muted" style="font-size:15px;margin-top:6px"></div><div class="esq-prog" id="esq-prog" hidden><i></i></div></div>
        <div class="bar">${x ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqEsqDel('${x.id}')">Apagar esquema</button>${ESQ.pacoteDe(x) && cat().esquemas.filter((y) => (y.tags || []).includes('pacote:' + ESQ.pacoteDe(x))).length > 1 ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqPacoteDel('${e(ESQ.pacoteDe(x))}')">Apagar o pacote inteiro</button>` : ''}` : ''}<span class="sp"></span><button class="pr esq-bt">${x ? 'Salvar' : 'Salvar e enviar'}</button></div>
      </form>` : painelCon(x);
    return topo(x ? 'Editar esquema' : 'Enviar esquema', x ? "go('esqadm')" : (f.vv ? `go('esqadm',null,null,{car:'${f.vv}'})` : "go('esqadm')")) + `<div class="esq-box">
      ${x ? `<div class="esq-seg" role="tablist" style="grid-template-columns:1fr 1fr">${[['dados', 'Dados e arquivo'], ['con', 'Conectores e pinos']].map(([k, l]) => `<button type="button" role="tab" class="${aba == k ? 'on' : ''}" aria-selected="${aba == k}" onclick="S.f={...S.f,aba:'${k}'};render()">${l}</button>`).join('')}</div>
        <div class="bar" style="margin:0 0 10px"><button type="button" class="esq-bt" onclick="go('esqv','${x.id}')">Abrir o esquema</button></div>` : ''}
      ${corpo}</div>`;
  }
  /* carro novo cadastrado no meio do formulário: entra na lista sem apagar o que já foi digitado */
  G.esqCarroNoForm = function (id) {
    const sel = $q('#esq-fe [name=vv]'), v = veic(id); if (!sel || !v) return render();
    const o = new Option(vNome(v) + (v.ano_inicio ? ' (' + anos(v) + ')' : ''), id, true, true); sel.insertBefore(o, sel.lastElementChild); sel.value = id; S.f = { ...S.f, vv: id };
  };
  G.esqArqVer = function (inp) {
    const fl = inp.files && inp.files[0], info = $q('#esq-arqinfo'); if (!info) return;
    if (!fl) { info.textContent = ''; return }
    const t = tipoDe(fl), mb = (fl.size / 1048576).toFixed(1).replace('.', ',');
    info.innerHTML = !t ? '<b style="color:#B4472E">Tipo não aceito. Use PDF, PNG, JPG ou SVG.</b>' : fl.size > LIM ? `<b style="color:#B4472E">Arquivo com ${mb} MB: o limite é 25 MB.</b>` : `${e(fl.name)} · ${mb} MB`;
    const ti = inp.form && inp.form.ti; if (ti && !ti.value.trim() && t) ti.value = String(fl.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);
  };
  const prog = (p) => { const b = $q('#esq-prog'); if (!b) return; b.hidden = p == null; const i = b.querySelector('i'); if (i) i.style.width = Math.round((p || 0) * 100) + '%' };
  /* miniatura (JPG pequeno) e número de páginas */
  async function preparaMin(blob, t) {
    const larg = 360, cv = document.createElement('canvas'); let paginas = 1;
    if (t.tipo == 'pdf') {
      const doc = await ESQ.abrePdf(new Uint8Array(await blob.arrayBuffer()));
      paginas = doc.numPages; const pg = await doc.getPage(1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: larg / v1.width });
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; try { doc.destroy() } catch (z) {}
    } else {
      const u = URL.createObjectURL(blob); try {
        const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A imagem não abriu. O arquivo pode estar com defeito.')); i.src = u });
        const nw = im.naturalWidth || 1200, nh = im.naturalHeight || 900; cv.width = larg; cv.height = Math.round((nh * larg) / nw);
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
      } finally { URL.revokeObjectURL(u) }
    }
    const min = await new Promise((ok) => cv.toBlob((b) => ok(b), 'image/jpeg', 0.78));
    return { min, paginas };
  }
  ESQ.preparaMin = preparaMin;
  ESQ.adm = { achaMarca, achaModelo, salvaCat };
  G.esqEsqSalva = async function (form) {
    const f = S.f || {}, x = f.ed ? esqm(f.ed) : null;
    const vv = form.vv.value, si = form.si.value, ti = txt(form, 'ti'), fl = form.arq.files && form.arq.files[0];
    if (!vv || vv == '+') { form.vv.focus(); return toast('Escolha o carro') }
    if (!si) { form.si.focus(); return toast('Escolha o sistema') }
    if (!ti) { form.ti.focus(); return toast('Escreva o título') }
    const t = fl ? tipoDe(fl) : null;
    if (fl && !t) return toast('Tipo de arquivo não aceito. Use PDF, PNG, JPG ou SVG.', 'erro');
    if (fl && fl.size > LIM) return toast('O arquivo passa de 25 MB. Diminua ou divida o PDF.', 'erro');
    if (!x && !fl) { form.arq.focus(); return toast('Escolha o arquivo do esquema') }
    if (precisaNet()) return; const volta = ocupa(form);
    const row = { oficina_id: OF, veiculo_id: vv, sistema_id: si, titulo: ti, descricao: txt(form, 'de') || null, tags: txt(form, 'tg').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30) };
    let r = x;
    try {
      r = x ? await res(SB.from('esq_esquemas').update(row).eq('id', x.id).select().single()) : await res(SB.from('esq_esquemas').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      troca(cat().esquemas, r); salvaCat();
      if (fl) {
        const b = form.querySelector('button.pr'); if (b) b.textContent = 'Preparando o arquivo…'; prog(0.15);
        let mi = null; try { mi = await preparaMin(fl, t) } catch (z) { if (t.tipo != 'pdf') throw z; throw new Error('O PDF não abriu. Ele pode estar com senha ou com defeito.') }
        if (b) b.textContent = 'Enviando…'; prog(0.35);
        const marca2 = Date.now().toString(36), arq = `${OF}/${r.id}-${marca2}.${t.ext}`, minp = `${OF}/${r.id}-${marca2}-min.jpg`;
        const st = SB.storage.from('esquemas');
        const up1 = await st.upload(arq, fl, { contentType: t.mime, upsert: true, cacheControl: '3600' }); if (up1.error) throw up1.error; prog(0.8);
        let mp = null; if (mi && mi.min) { const up2 = await st.upload(minp, mi.min, { contentType: 'image/jpeg', upsert: true, cacheControl: '3600' }); if (!up2.error) mp = minp }
        const velhos = [r.arquivo_path, r.miniatura_path].filter(Boolean);
        r = await res(SB.from('esq_esquemas').update({ arquivo_path: arq, miniatura_path: mp, tipo: t.tipo, paginas: (mi && mi.paginas) || 1 }).eq('id', r.id).select().single());
        troca(cat().esquemas, r); salvaCat(); prog(1);
        if (velhos.length) st.remove(velhos).catch(() => {});
        /* o arquivo mudou: a cópia antiga deste aparelho sai */
        delete C.blob[r.id]; delete C.thumb[r.id]; if (C.off[r.id]) { delete C.off[r.id]; IDB.del('esq:arq:' + r.id); IDB.set('esq:off:' + OF, C.off) }
        if (ESQ.VW.id == r.id) ESQ.VW.id = null;
      }
      toast(x ? 'Esquema salvo' : 'Esquema enviado');
      go('esqadm', null, null, { ed: r.id, aba: x ? 'dados' : 'con' });
    } catch (z) {
      volta(); prog(null); falhou(z, x || !r ? 'Não salvou' : 'O esquema foi salvo, mas o arquivo não subiu');
      if (!x && r && r.id) { S.f = { ed: r.id }; render() }
    }
  };
  G.esqEsqDel = async function (id) {
    const x = esqm(id); if (!x || precisaNet()) return;
    try {
      const con = await res(SB.from('esq_conectores').select('*').eq('esquema_id', id));
      const pin = con.length ? await res(SB.from('esq_pinos').select('*').in('conector_id', con.map((c) => c.id))) : [];
      const fav = await res(SB.from('esq_favoritos').select('*').eq('esquema_id', id)).catch(() => []);
      const not = await res(SB.from('esq_anotacoes').select('*').eq('esquema_id', id)).catch(() => []);
      await res(SB.from('esq_esquemas').delete().eq('id', id)); const i = tira(cat().esquemas, id); salvaCat();
      const offA = C.off[id] ? await IDB.get('esq:arq:' + id) : null, offI = C.off[id];
      if (C.off[id]) { delete C.off[id]; IDB.del('esq:arq:' + id); IDB.set('esq:off:' + OF, C.off) }
      C.fav.delete(id);
      /* o arquivo só sai do servidor depois do tempo do Desfazer */
      let volta = false; const T = setTimeout(() => { if (!volta) SB.storage.from('esquemas').remove([x.arquivo_path, x.miniatura_path].filter(Boolean)).catch(() => {}) }, 9000);
      go('esqadm');
      desfazCom('Esquema apagado: ' + x.titulo, async () => {
        volta = true; clearTimeout(T);
        try {
          await res(SB.from('esq_esquemas').insert({ ...x }));
          if (con.length) await res(SB.from('esq_conectores').insert(con)); if (pin.length) await res(SB.from('esq_pinos').insert(pin));
          if (fav && fav.length) await res(SB.from('esq_favoritos').insert(fav)).catch(() => {}); if (not && not.length) await res(SB.from('esq_anotacoes').insert(not)).catch(() => {});
          cat().esquemas.splice(Math.min(i, cat().esquemas.length), 0, x); salvaCat(); if ((fav || []).some((z) => z.user_id == meu())) C.fav.add(id);
          if (offA) { await IDB.set('esq:arq:' + id, offA); C.off[id] = offI; IDB.set('esq:off:' + OF, C.off) }
          render();
        } catch (z) { falhou(z, 'Não deu para desfazer') }
      });
    } catch (z) { falhou(z, 'Não apagou') }
  };

  /* 2.56.0: apagar um pacote inteiro (esquemas, conectores, pinos e os fusíveis do carro), com Desfazer */
  G.esqPacoteDel = async function (chave) {
    const tag = 'pacote:' + chave, L = cat().esquemas.filter((x) => (x.tags || []).includes(tag)).map((x) => ({ ...x }));
    if (!L.length || precisaNet()) return;
    const vid = L[0].veiculo_id, ids = L.map((x) => x.id);
    try {
      const con = await res(SB.from('esq_conectores').select('*').in('esquema_id', ids));
      const pin = con.length ? await res(SB.from('esq_pinos').select('*').in('conector_id', con.map((c) => c.id))) : [];
      const fav = await res(SB.from('esq_favoritos').select('*').in('esquema_id', ids)).catch(() => []);
      const not = await res(SB.from('esq_anotacoes').select('*').in('esquema_id', ids)).catch(() => []);
      const fus = await res(SB.from('esq_fusiveis').select('*').eq('veiculo_id', vid));
      const cps = (cat().componentes || []).filter((c) => c.veiculo_id == vid && c.pacote == chave).map((c) => ({ ...c }));
      await res(SB.from('esq_esquemas').delete().in('id', ids));
      if (fus.length) await res(SB.from('esq_fusiveis').delete().eq('veiculo_id', vid));
      if (cps.length) { await res(SB.from('esq_componentes').delete().eq('veiculo_id', vid).eq('pacote', chave)); C.cat.componentes = cat().componentes.filter((c) => !(c.veiculo_id == vid && c.pacote == chave)) }
      const offs = {};
      for (const id of ids) { tira(cat().esquemas, id); C.fav.delete(id); delete C.det[id]; if (C.off[id]) { offs[id] = [C.off[id], await IDB.get('esq:arq:' + id)]; delete C.off[id]; IDB.del('esq:arq:' + id) } }
      delete C.fus[vid]; IDB.del('esq:fus:' + vid); IDB.set('esq:off:' + OF, C.off); salvaCat();
      let volta = false; const arqs = L.flatMap((x) => [x.arquivo_path, x.miniatura_path]).filter(Boolean);
      const T = setTimeout(() => { if (!volta) SB.storage.from('esquemas').remove(arqs).catch(() => {}) }, 9000);
      go('esqadm');
      desfazCom('Pacote apagado: ' + [plural(L.length, 'esquema', 'esquemas'), fus.length ? plural(fus.length, 'fusível/relé', 'fusíveis/relés') : '', cps.length ? plural(cps.length, 'componente', 'componentes') : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1'), async () => {
        volta = true; clearTimeout(T);
        try {
          await res(SB.from('esq_esquemas').insert(L));
          if (con.length) await res(SB.from('esq_conectores').insert(con));
          for (let i = 0; i < pin.length; i += 200) await res(SB.from('esq_pinos').insert(pin.slice(i, i + 200)));
          if (fav && fav.length) await res(SB.from('esq_favoritos').insert(fav)).catch(() => {});
          if (not && not.length) await res(SB.from('esq_anotacoes').insert(not)).catch(() => {});
          if (fus.length) { await res(SB.from('esq_fusiveis').insert(fus)); C.fus[vid] = fus }
          if (cps.length) { await res(SB.from('esq_componentes').insert(cps)); (C.cat.componentes = cat().componentes || []).push(...cps) }
          L.forEach((x) => cat().esquemas.push(x)); (fav || []).forEach((f) => { if (f.user_id == meu()) C.fav.add(f.esquema_id) });
          for (const id in offs) { C.off[id] = offs[id][0]; if (offs[id][1]) await IDB.set('esq:arq:' + id, offs[id][1]) } IDB.set('esq:off:' + OF, C.off);
          salvaCat(); render();
        } catch (z) { falhou(z, 'Não deu para desfazer') }
      });
    } catch (z) { falhou(z, 'Não apagou') }
  };

  /* conectores e pinos */
  function painelCon(x) {
    const d = C.det[x.id];
    if (!d) { ESQ.carregaDet(x.id); return '<div class="card esq-load"><span class="esq-spin"></span>Carregando…</div>' }
    return `<div class="bar" style="margin:0 0 10px"><button type="button" class="pr esq-bt" onclick="esqCon('${x.id}')">+ Conector</button></div>` +
      (d.con.length ? d.con.map((c) => { const P = d.pin[c.id] || [];
        return `<div class="esq-con"><div style="display:flex;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><h3>${e(c.codigo)}${c.nome ? ' · ' + e(c.nome) : ''}</h3>${c.localizacao ? `<div class="esq-loc">${e(c.localizacao)}</div>` : ''}</div><button type="button" class="esq-bt" onclick="esqCon('${x.id}','${c.id}')">Editar</button></div>
          ${P.map((p) => `<div class="esq-row"><span class="esq-pino" style="border:0;padding:0;grid-template-columns:52px 1fr;flex:1"><span class="n">${e(p.numero)}</span><span>${ESQ.q.corFio(p.cor_fio)}</span><span class="f">${e(p.funcao || '—')}</span><span class="v">${e(p.valor_esperado || '')}</span></span><button type="button" class="esq-bt" onclick="esqPino('${x.id}','${c.id}','${p.id}')">Editar</button></div>`).join('')}
          <div class="bar" style="margin-top:8px"><button type="button" class="esq-bt" onclick="esqPino('${x.id}','${c.id}')">+ Pino</button></div></div>` }).join('')
        : '<div class="esq-msg">Nenhum conector ainda. Cadastre o conector (ex.: C1, conector do módulo) e depois os pinos.</div>');
  }
  G.esqCon = function (eid, cid) {
    const d = C.det[eid] || { con: [] }, c = cid ? d.con.find((z) => z.id == cid) : null;
    fsheet(c ? 'Editar conector' : 'Novo conector', `${campo('co', 'Código', c && c.codigo, { req: 1, ph: 'Ex.: C1, X12', max: 40 })}${campo('nm', 'Nome', c && c.nome, { ph: 'Ex.: conector do módulo de injeção' })}${campo('lc', 'Onde fica', c && c.localizacao, { ph: 'Ex.: atrás da bateria' })}<input type="hidden" name="eid" value="${eid}"><input type="hidden" name="id" value="${e(cid || '')}">`,
      'esqConSalva', c ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqConDel('${eid}','${c.id}')">Apagar</button>` : '');
  };
  G.esqConSalva = async function (form) {
    const eid = txt(form, 'eid'), id = txt(form, 'id'), co = txt(form, 'co'); if (!co) { form.co.focus(); return toast('Informe o código do conector') }
    if (precisaNet()) return; const volta = ocupa(form);
    const row = { oficina_id: OF, esquema_id: eid, codigo: co, nome: txt(form, 'nm') || null, localizacao: txt(form, 'lc') || null };
    try {
      const r = id ? await res(SB.from('esq_conectores').update(row).eq('id', id).select().single()) : await res(SB.from('esq_conectores').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      const d = C.det[eid] = C.det[eid] || { con: [], pin: {} }; troca(d.con, r); d.con.sort((a, b) => natural(a.codigo, b.codigo)); IDB.set('esq:det:' + eid, d);
      closeM(1); render(); toast('Conector ' + r.codigo + ' salvo'); if (!id) setTimeout(() => esqPino(eid, r.id), 120);
    } catch (z) { volta(); falhou(z) }
  };
  G.esqConDel = async function (eid, cid) {
    const d = C.det[eid], c = d && d.con.find((z) => z.id == cid); if (!c || precisaNet()) return; const P = (d.pin[cid] || []).slice();
    try {
      await res(SB.from('esq_conectores').delete().eq('id', cid)); const i = tira(d.con, cid); delete d.pin[cid]; IDB.set('esq:det:' + eid, d); closeM(1); render();
      desfazCom('Conector ' + c.codigo + ' apagado' + (P.length ? ' (com ' + plural(P.length, 'pino', 'pinos') + ')' : ''), async () => { try { await res(SB.from('esq_conectores').insert(c)); if (P.length) await res(SB.from('esq_pinos').insert(P)); d.con.splice(Math.min(i, d.con.length), 0, c); d.pin[cid] = P; IDB.set('esq:det:' + eid, d); render() } catch (z) { falhou(z, 'Não deu para desfazer') } });
    } catch (z) { falhou(z, 'Não apagou') }
  };
  const proxNum = (L) => { const ns = L.map((p) => parseInt(p.numero)).filter((n) => !isNaN(n)); return ns.length ? String(Math.max(...ns) + 1) : '1' };
  G.esqPino = function (eid, cid, pid) {
    const d = C.det[eid] || { pin: {} }, L = d.pin[cid] || [], p = pid ? L.find((z) => z.id == pid) : null, c = (d.con || []).find((z) => z.id == cid) || {};
    fsheet((p ? 'Editar pino' : 'Novo pino') + (c.codigo ? ' · ' + e(c.codigo) : ''), `
      <div class="dois">${campo('nu', 'Número do pino', p ? p.numero : proxNum(L), { req: 1, im: 'numeric', max: 10 })}${campo('cf', 'Cor do fio', p && p.cor_fio, { ph: 'Ex.: VM/BR', max: 20 })}</div>
      <div class="esq-siglas" role="group" aria-label="Escolher a cor">${Object.keys(ESQ.q.CORES).map((k) => `<button type="button" onclick="esqSigla(this,'${k}')" aria-label="${ESQ.q.CORES[k][0]}"><span class="esq-fio liso" style="--a:${ESQ.q.CORES[k][1]};width:18px"></span>${k}</button>`).join('')}<button type="button" onclick="esqSigla(this,'/')" aria-label="Listra">/ listra</button><button type="button" onclick="esqSigla(this,'')" aria-label="Limpar a cor">Limpar</button></div>
      ${campo('fu', 'Função', p && p.funcao, { ph: 'Ex.: alimentação 12V pós-chave' })}
      ${campo('ve', 'Valor esperado', p && p.valor_esperado, { ph: 'Ex.: 12 V com a chave ligada; 600 a 1.200 Ω' })}
      <input type="hidden" name="eid" value="${eid}"><input type="hidden" name="cid" value="${cid}"><input type="hidden" name="id" value="${e(pid || '')}">`,
      'esqPinoSalva', p ? `<button type="button" class="esq-bt" style="color:#B4472E" onclick="esqPinoDel('${eid}','${cid}','${p.id}')">Apagar</button>` : `<button class="esq-bt" value="mais">Salvar e próximo</button>`);
  };
  /* toca as siglas para montar a cor: VM, depois "/", depois BR = VM/BR */
  G.esqSigla = function (b, k) { const i = b.closest('form').cf; if (!k) i.value = ''; else if (k == '/') { if (i.value && !i.value.includes('/')) i.value += '/' } else i.value = /\/$/.test(i.value) ? i.value + k : k; i.dispatchEvent(new Event('input', { bubbles: true })) };
  G.esqPinoSalva = async function (form, sub) {
    const eid = txt(form, 'eid'), cid = txt(form, 'cid'), id = txt(form, 'id'), nu = txt(form, 'nu'); if (!nu) { form.nu.focus(); return toast('Informe o número do pino') }
    const d = C.det[eid] = C.det[eid] || { con: [], pin: {} }, L = d.pin[cid] = d.pin[cid] || [];
    if (L.some((p) => p.id != id && String(p.numero).trim().toLowerCase() == nu.toLowerCase())) { form.nu.focus(); return toast('Já existe o pino ' + nu + ' neste conector') }
    if (precisaNet()) return; const volta = ocupa(form);
    const row = { oficina_id: OF, conector_id: cid, numero: nu, cor_fio: txt(form, 'cf').toUpperCase() || null, funcao: txt(form, 'fu') || null, valor_esperado: txt(form, 've') || null };
    try {
      const r = id ? await res(SB.from('esq_pinos').update(row).eq('id', id).select().single()) : await res(SB.from('esq_pinos').insert(row).select().single());
      if (!r) throw new Error('row-level security');
      troca(L, r); L.sort((a, b) => natural(a.numero, b.numero)); IDB.set('esq:det:' + eid, d); toast('Pino ' + r.numero + ' salvo');
      closeM(1); render(); if (sub && sub.value == 'mais') { esqPino(eid, cid); setTimeout(() => { const i = $q('#modal [name=cf]'); if (i) i.focus() }, 60) }
    } catch (z) { volta(); falhou(z) }
  };
  G.esqPinoDel = async function (eid, cid, pid) {
    const d = C.det[eid], L = d && d.pin[cid], p = L && L.find((z) => z.id == pid); if (!p || precisaNet()) return;
    try { await res(SB.from('esq_pinos').delete().eq('id', pid)); const i = tira(L, pid); IDB.set('esq:det:' + eid, d); closeM(1); render();
      desfazCom('Pino ' + p.numero + ' apagado', async () => { try { await res(SB.from('esq_pinos').insert(p)); L.splice(Math.min(i, L.length), 0, p); IDB.set('esq:det:' + eid, d); render() } catch (z) { falhou(z, 'Não deu para desfazer') } });
    } catch (z) { falhou(z, 'Não apagou') }
  };
})(window);
