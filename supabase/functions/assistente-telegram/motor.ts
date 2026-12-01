// Motor de PDF: roda o código do próprio app (index.html + scripts) num ambiente isolado
// e captura o PDF pelo mecanismo CAP que o app já usa para mandar PDF no WhatsApp.
// O app não tem acesso à rede, a timers repetidos nem ao globalThis do servidor: tudo vem do objeto W.
// deno-lint-ignore-file no-explicit-any

const GERA = `
;return {
  async gera(dados, fotos, tipo, ref) {
    const msgs = [];
    toast = (m) => { msgs.push(String(m)); };
    render = () => {}; // sem tela: o app às vezes redesenha depois de salvar
    db = cleanDb(JSON.parse(JSON.stringify(dados))); PAPEL = 'dono';
    for (const k in fotos) FD[k] = fotos[k];
    CAP = {};
    let r = null;
    try {
      if (tipo == 'orcamento') { S.q = db.quotes.find((x) => x.id == ref); await genPDF(S.q); }
      else if (tipo == 'pedido') { await genPed((db.peds || []).find((x) => x.id == ref)); }
      else {
        const o = db.orders.find((x) => x.id == ref);
        if (tipo == 'os') await genOS(o);
        else if (tipo == 'recibo') await genRecibo(o);
        else if (tipo == 'laudo') await genLaudo(o);
        else if (tipo == 'checklist') await genChecklist(o);
        else if (tipo == 'diagnostico') {
          if (!window.DG || !window.DG.pdf) throw new Error('o diagnóstico não carregou');
          await window.DG.pdf(o.id);
        }
        else throw new Error('tipo desconhecido');
      }
    } finally { r = CAP; CAP = null; }
    return { blob: r && r.blob, nome: r && r.name, msgs };
  }
};`;

export function montaApp(parseHTML: any, html: string, fontes: [string, string][]) {
  const { document } = parseHTML(html.replace(/<script[\s\S]*?<\/script>/g, ""));
  const noop = () => {};
  const store = () => {
    const m: Record<string, string> = {};
    return { getItem: (k: string) => (k in m ? m[k] : null), setItem: (k: string, v: unknown) => { m[k] = String(v); }, removeItem: (k: string) => { delete m[k]; }, clear: noop, key: () => null, length: 0 };
  };
  const obs = class { observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } };
  const W: Record<string, any> = {
    localStorage: store(), sessionStorage: store(),
    navigator: { userAgent: "servidor", language: "pt-BR", onLine: true, clipboard: {}, vibrate: noop, serviceWorker: { addEventListener: noop, register: async () => ({}), ready: new Promise(noop), controller: null } },
    location: { href: "https://app/", hash: "", search: "", pathname: "/", origin: "https://app", reload: noop, replace: noop, assign: noop },
    history: { pushState: noop, replaceState: noop, back: noop, state: null },
    matchMedia: () => ({ matches: false, addEventListener: noop, addListener: noop, removeEventListener: noop, removeListener: noop }),
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
    setInterval: () => 0, clearInterval: noop, requestAnimationFrame: (f: () => void) => setTimeout(f, 0), cancelAnimationFrame: noop, requestIdleCallback: (f: () => void) => setTimeout(f, 0),
    alert: noop, confirm: () => false, prompt: () => null, open: () => null, print: noop, scrollTo: noop,
    fetch: () => Promise.reject(new Error("sem rede no gerador de PDF")), XMLHttpRequest: undefined, WebSocket: undefined, indexedDB: undefined, caches: undefined, Notification: undefined,
    MutationObserver: obs, ResizeObserver: obs, IntersectionObserver: obs,
    getComputedStyle: () => ({ getPropertyValue: () => "" }), screen: { width: 400, height: 800 }, innerWidth: 400, innerHeight: 800, devicePixelRatio: 2,
    FileReader: class {
      result: string | null = null; onload: any = null; onloadend: any = null; onerror: any = null;
      readAsDataURL(b: Blob) {
        b.arrayBuffer().then((a) => {
          const u = new Uint8Array(a); let s = "";
          for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
          this.result = "data:" + (b.type || "application/octet-stream") + ";base64," + btoa(s);
          this.onload && this.onload({ target: this }); this.onloadend && this.onloadend({ target: this });
        }, (e) => this.onerror && this.onerror(e));
      }
    },
    Image: class {}, performance: { now: () => Date.now() },
    atob, btoa, TextEncoder, TextDecoder, Blob, URL, console, setTimeout, clearTimeout, queueMicrotask, structuredClone,
    Event: class {}, CustomEvent: class {}, HTMLElement: class {}, Element: class {}, Node: class {},
    // horário de Brasília (UTC-3) para as datas que o app calcula
    Date: (() => { const D = class extends Date {}; (D.prototype as any).getTimezoneOffset = () => 180; return D; })(),
  };
  W.document = document;
  // como no navegador: nome solto que não foi declarado (ex.: bootFim) é procurado na "janela" W,
  // e atribuição a nome não declarado vira propriedade da janela. O globalThis do servidor nunca é alterado.
  // Dentro do "with", uma chamada solta usa a janela como "this"; no Deno, funções nativas
  // (setTimeout, btoa, ...) recusam isso ("Illegal invocation"). Por isso elas saem já presas ao globalThis.
  const real = globalThis as any, presas = new Map<any, any>();
  const prende = (k: string, v: any) => {
    // só funções do próprio servidor (as do app e os substitutos daqui ficam como estão); construtores (Date, Blob...) também
    if (typeof v != "function" || !/^[a-z]/.test(k) || v !== real[k]) return v;
    let b = presas.get(v);
    if (!b) { b = v.bind(real); presas.set(v, b); }
    return b;
  };
  const janela = new Proxy(W, {
    has: (_t, k) => typeof k == "string",
    get: (t, k) => {
      if (typeof k != "string") return undefined;
      return prende(k, k in t ? t[k] : real[k]);
    },
    set: (t, k, v) => { t[k as string] = v; return true; },
  });
  for (const k of Object.keys(W)) W[k] = prende(k, W[k]);
  // window, self, globalThis... apontam para a janela (com o mesmo filtro), como no navegador
  W.window = janela; W.self = janela; W.globalThis = janela; W.top = janela; W.parent = janela;
  const corpo = fontes.map(([n, c]) => `\n;/* ==== ${n} ==== */\n` + c).join("\n");
  const fn = new Function("__janela__", "with (__janela__) {\n" + corpo + GERA + "\n}");
  return fn.call(janela, janela) as { gera: (dados: any, fotos: Record<string, string>, tipo: string, ref: string) => Promise<{ blob?: Blob; nome?: string; msgs: string[] }> };
}

// lista dos scripts do app na ordem do index.html (só os do próprio app; bibliotecas externas ficam de fora)
export function scriptsDoApp(html: string) {
  const out: { inline?: string; src?: string }[] = [];
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    const src = (m[1].match(/src="([^"]+)"/) || [])[1];
    if (src) { if (!/^https?:/.test(src)) out.push({ src: src.split("?")[0] }); }
    else out.push({ inline: m[2] });
  }
  return out;
}
