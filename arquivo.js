/* 2.67.0: Arquivo de O.S. antigas.
   O.S. entregues e pagas há mais de ARQ_DIAS dias (e os orçamentos ligados a elas) saem da linha principal
   da oficina e vão para a linha "<oficina>:arq". O app abre só com a linha principal (mais leve) e carrega o
   arquivo logo depois, em segundo plano. Depois disso tudo continua igual: histórico do carro, finanças e busca
   enxergam as O.S. antigas.

   Como funciona:
   - a O.S. arquivada fica no db com o campo "arq" = marca (hash) do conteúdo dela no momento em que foi arquivada;
   - ao salvar, O.S. com "arq" igual à marca não vão para a linha principal (ficam no arquivo);
   - se alguém mexer numa O.S. arquivada, a marca deixa de bater e ela volta sozinha para a linha principal;
   - só o dono grava o arquivo. Primeiro grava o arquivo, depois tira da linha principal (nada se perde no meio);
   - o arquivo nunca perde O.S. por ausência no db: só sai o que voltou para a linha principal ou foi excluído. */
(function (G) {
  const ARQ_DIAS = 60, KS = ['orders', 'quotes'];
  const A = G.ARQ = { ok: false, carregando: false, erro: false, v: null, b: { orders: [], quotes: [] }, del: new Set(), manut: false };
  const RA = () => OF + ':arq';
  /* marca do conteúdo (sem o próprio campo arq) */
  function hq(x) {
    const s = JS({ ...x, arq: undefined }); let h1 = 0x811c9dc5, h2 = 5381;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = (Math.imul(h2, 33) + c) | 0 }
    return 'a' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)
  }
  G.arqHash = hq;
  const vazio = () => ({ orders: [], quotes: [] });
  const norm = raw => { const r = raw && typeof raw == 'object' ? raw : {}, s = splitDb(cleanDb({ orders: cp(r.orders || []), quotes: cp(r.quotes || []) })).s; return { orders: s.orders || [], quotes: s.quotes || [] } };
  const ehArq = x => !!(x && x.arq && x.arq === hq(x));

  /* tira do pedaço da linha principal as O.S. arquivadas sem mudança. Devolve o que é do arquivo e os ids da principal */
  function tira(s) {
    const part = vazio(), ids = { orders: new Set(), quotes: new Set() }, vel = { orders: new Set(), quotes: new Set() };
    KS.forEach(k => { if (!Array.isArray(s[k])) return; s[k] = s[k].filter(x => { if (x && x.arq) { if (x.arq === hq(x)) { part[k].push(x); return false } delete x.arq; vel[k].add(String(x.id)) } ids[k].add(String(x.id)); return true }) });
    /* a que foi mexida já não é do arquivo: tira a marca velha também no aparelho */
    KS.forEach(k => { if (vel[k].size && db && db[k]) db[k].forEach(x => { if (x.arq && vel[k].has(String(x.id))) delete x.arq }) });
    return { part, ids }
  }
  G.arqTira = s => tira(s);

  /* plano de gravação do arquivo: "antes" (só acrescenta) vai antes da linha principal; "depois" (tira o que voltou ou foi excluído) vai depois */
  G.arqSepara = function (s) {
    const { part, ids } = tira(s);
    if (!DONO() || !A.ok) return null;
    const base = A.b, antes = {}, depois = {};
    KS.forEach(k => { const m = new Map(base[k].map(x => [String(x.id), x])); part[k].forEach(x => m.set(String(x.id), x)); antes[k] = [...m.values()] });
    KS.forEach(k => { const pid = new Set(part[k].map(x => String(x.id))); depois[k] = antes[k].filter(x => { const i = String(x.id); return pid.has(i) || (!ids[k].has(i) && !A.del.has(k + ':' + i)) }) });
    return { antes: JS(antes) !== JS(base) ? antes : null, depois: JS(depois) !== JS(antes) ? depois : null }
  };

  /* grava a linha do arquivo (só o dono). true = gravou */
  G.arqGrava = async function (data) {
    const row = { data, updated_at: new Date().toISOString() }; let r;
    try { r = A.v ? await SB.from('wab_data').update(row).eq('id', RA()).eq('updated_at', A.v).select('updated_at') : await SB.from('wab_data').insert({ id: RA(), ...row }).select('updated_at') } catch (x) { r = { error: { message: x && x.message || 'sem conexão' } } }
    if (r.error || !(r.data && r.data.length)) {
      /* outro aparelho do dono mexeu no arquivo: recarrega e tenta de novo depois */
      if (!r.error || /duplicate|23505/i.test((r.error.code || '') + r.error.message)) { await carrega(1); }
      return false
    }
    A.v = r.data[0].updated_at || row.updated_at; A.b = cp(data);
    KS.forEach(k => { const t = new Set(data[k].map(x => k + ':' + x.id)); [...A.del].forEach(d => { if (d.startsWith(k + ':') && !t.has(d)) A.del.delete(d) }) });
    return true
  };

  /* põe no db as O.S. do arquivo que não estão nele (a da linha principal sempre vale mais) */
  function mescla() {
    if (!A.ok || !db) return 0; let n = 0; const add = vazio();
    KS.forEach(k => { db[k] = db[k] || []; const tem = new Set(db[k].map(x => String(x.id))); A.b[k].forEach(x => { if (!tem.has(String(x.id)) && !A.del.has(k + ':' + x.id)) { add[k].push(cp(x)); n++ } }) });
    if (!n) return 0;
    if (DONO() && RS.p && RS.p.b) joinDb(add, cp(RS.p.b));
    KS.forEach(k => { if (add[k].length) db[k] = add[k].concat(db[k]) });
    return n
  }
  G.arqMescla = mescla;

  async function carrega(forca) {
    if (!SB || !OF || A.carregando) return; A.carregando = true; const of = OF;
    try {
      if (A.ok && !forca) { const c = await SB.from('wab_data').select('updated_at').eq('id', RA()).maybeSingle(); if (!c.error && (c.data ? c.data.updated_at : null) === A.v) { A.carregando = false; return } }
      const r = await SB.from('wab_data').select('data,updated_at').eq('id', RA()).maybeSingle();
      if (r.error) throw r.error;
      if (of !== OF) return;
      A.v = r.data ? r.data.updated_at : null; A.b = norm(r.data && r.data.data); A.ok = true; A.erro = false;
      /* tira do db as cópias arquivadas antigas que não estão mais no arquivo nem foram mexidas */
      const tem = {}; KS.forEach(k => tem[k] = new Set(A.b[k].map(x => String(x.id))));
      /* (menos as que ainda estão na linha principal da nuvem: arquivadas agora, esperando gravar) */
      KS.forEach(k => { const pri = new Set(((RS.s && RS.s.b && RS.s.b[k]) || []).map(y => String(y.id))); if (db[k]) db[k] = db[k].filter(x => !(x.arq && !tem[k].has(String(x.id)) && !pri.has(String(x.id)) && ehArqS(x, k))) });
      const n = mescla();
      if (DONO() && !A.manut) { A.manut = true; manut() }
      if (n && !DIRTY && !$('#modal').innerHTML && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) render(1);
      else if (n && ['orders', 'quotes'].includes(S.v)) render(1);
    } catch (x) { A.erro = true; if (S.v == 'orders' && S.f && S.f.st == 'arq') render(1) }
    finally { A.carregando = false }
  }
  /* a marca é do formato da linha da equipe (sem custo); compara nesse formato */
  function ehArqS(x, k) { const s = splitDb({ [k]: [x] }).s; return ehArq(s[k][0]) }
  G.arqCarrega = carrega;
  /* espera o arquivo (backup, por exemplo). Sem internet devolve false */
  G.arqPronto = async function () { if (A.ok) return true; for (let i = 0; i < 50 && A.carregando; i++)await new Promise(r => setTimeout(r, 100)); if (!A.ok) await carrega(); return A.ok };

  /* depois de cada pull: devolve as arquivadas ao db e, se preciso, carrega o arquivo em segundo plano */
  G.arqPos = function () {
    if (!OF) return;
    if (A.of !== OF) { A.of = OF; A.ok = false; A.v = null; A.b = vazio(); A.del.clear(); A.manut = false; A.erro = false }
    mescla();
    const vai = () => carrega();
    if (typeof requestIdleCallback == 'function') requestIdleCallback(vai, { timeout: 1500 }); else setTimeout(vai, 600)
  };

  /* exclusão de uma O.S./orçamento que está no arquivo */
  G.arqExclui = function (k, id) { A.del.add(k + ':' + id) };

  /* arquiva as O.S. entregues, pagas e paradas há mais de ARQ_DIAS dias (só o dono, uma vez por abertura) */
  function dias(d) { const t = Date.parse(today() + 'T12:00:00'), x = Date.parse(String(d || '').slice(0, 10) + 'T12:00:00'); return isNaN(x) ? 0 : Math.round((t - x) / 864e5) }
  G.arqCandidatas = function () {
    const nf = typeof NF == 'function' ? NF() : [];
    return (db.orders || []).filter(o => !(o.arq && ehArqS(o, 'orders')) && o.status == 'Entregue' && oTot(o) - paid(o) < 0.01 && dias(o.stAt || o.conc || o.aberta) >= ARQ_DIAS &&
      !nf.some(n => n.os == o.id && ['processando', 'pendente', 'enviando'].includes(n.status)))
  };
  function manut() {
    if (!DONO() || !A.ok || SEMDADOS || CONF) return 0;
    const os = G.arqCandidatas(); if (!os.length) return 0;
    const ids = new Set(os.map(o => String(o.id)).concat(A.b.orders.map(o => String(o.id))));
    const qs = (db.quotes || []).filter(q => !(q.arq && ehArqS(q, 'quotes')) && q.os && ids.has(String(q.os)) && q.status != 'Rascunho' && q.status != 'Aguardando');
    /* usa a forma "limpa" (a mesma que volta da nuvem), senão a marca não bate depois de abrir de novo */
    const lim = cleanDb({ orders: os.map(x => { const y = cp(x); delete y.arq; return y }), quotes: qs.map(x => { const y = cp(x); delete y.arq; return y }) });
    iids(lim); const sf = splitDb({ orders: cp(lim.orders), quotes: cp(lim.quotes) }).s;
    KS.forEach(k => { const L = k == 'orders' ? os : qs; L.forEach((x, i) => { const n = lim[k][i]; n.arq = hq(sf[k][i]); const j = db[k].indexOf(x); if (j >= 0) db[k][j] = n }) });
    save(); return os.length
  }
  G.arqManut = manut;

  /* lista do arquivo (O.S.) */
  G.arqLista = () => (db.orders || []).filter(o => o.arq);
  G.arqDias = ARQ_DIAS;
  /* o app pode ter carregado a oficina antes deste arquivo chegar */
  if (typeof OF != 'undefined' && OF && typeof SES != 'undefined' && SES && !SEMOF) setTimeout(() => G.arqPos(), 0);
})(window);
