// Fio-Mar Gestor — assistente pelo Telegram (IA Gemini com ferramentas)
// Recebe mensagens (texto ou áudio) do bot, entende o pedido e grava no sistema (wab_data), sempre após o "sim" do usuário.
// Segredos: TELEGRAM_BOT_TOKEN e GEMINI_API_KEY. Ativar o webhook: abrir a URL da função com ?setup=1
// Modelo: escolhido sozinho (o "flash" mais novo); para fixar, gravar tg_cfg.modelo
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

// deno-lint-ignore no-explicit-any
type Any = any;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const FN_URL = Deno.env.get("SUPABASE_URL") + "/functions/v1/assistente-telegram";

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
const tg = async (metodo: string, corpo: Record<string, unknown>) => {
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) });
    return await r.json().catch(() => ({}));
  } catch (e) { console.log("telegram", metodo, String(e)); return {}; }
};
async function envia(chat: number, texto: string) {
  const t = texto.trim() || "(sem resposta)";
  for (let i = 0; i < t.length; i += 4000) await tg("sendMessage", { chat_id: chat, text: t.slice(i, i + 4000) });
}

// ---------- utilidades de dados ----------
const uid = () => Math.random().toString(36).slice(2, 9);
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const agoraSP = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const so = (s: unknown) => String(s ?? "").replace(/[^0-9a-z]/gi, "").toUpperCase();
const dig = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const txt = (s: unknown, n = 300) => String(s ?? "").trim().slice(0, n);
const isData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isHora = (s: string) => /^\d{2}:\d{2}$/.test(s);
const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);

async function ler(of: string) {
  const { data, error } = await sb.from("wab_data").select("data,updated_at").eq("id", of).maybeSingle();
  if (error || !data) throw new Error("Não consegui ler os dados da oficina.");
  return data as { data: Any; updated_at: string };
}
// lê, altera e grava; se outra pessoa salvou no meio, lê de novo e repete
async function grava(of: string, muda: (d: Any) => Any) {
  for (let t = 0; t < 5; t++) {
    const atual = await ler(of);
    const d = structuredClone(atual.data);
    const res = muda(d);
    if (res && res.erro) return res;
    const { data, error } = await sb.from("wab_data").update({ data: d, updated_at: new Date().toISOString() }).eq("id", of).eq("updated_at", atual.updated_at).select("id");
    if (error) throw new Error("Falha ao salvar: " + error.message);
    if (data && data.length) return res;
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 700));
  }
  return { erro: "O sistema estava sendo salvo por outra pessoa. Tente de novo." };
}

const cliV = (d: Any, id: string) => (d.clients || []).find((c: Any) => c.id == id);
const vehV = (d: Any, id: string) => (d.vehicles || []).find((v: Any) => v.id == id);
const nomeCli = (d: Any, id: string) => txt(cliV(d, id)?.nome, 80) || "(sem cliente)";
const descVeh = (d: Any, id: string) => { const v = vehV(d, id); return v ? [txt(v.modelo, 60), v.placa].filter(Boolean).join(" ") : ""; };
const total = (x: Any) => (x.items || []).reduce((s: number, i: Any) => s + (+i.q || 0) * (+i.v || 0), 0) - (+x.desc || 0);

// ---------- ferramentas ----------
const TOOLS = [
  { name: "buscar_clientes", description: "Procura clientes por nome, telefone, placa ou modelo do veículo. Use sempre antes de cadastrar, agendar, dar entrada ou orçar, para achar o id do cliente e do veículo.", input_schema: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"] } },
  { name: "ver_agenda", description: "Lista os agendamentos entre duas datas (AAAA-MM-DD), no máximo 31 dias.", input_schema: { type: "object", properties: { de: { type: "string" }, ate: { type: "string" }, incluir_cancelados: { type: "boolean" } }, required: ["de", "ate"] } },
  { name: "listar_servicos", description: "Lista os serviços cadastrados na oficina, com preço e duração.", input_schema: { type: "object", properties: {} } },
  { name: "listar_os", description: "Lista ordens de serviço. Por padrão só as que não foram entregues. Pode filtrar por cliente, placa ou número.", input_schema: { type: "object", properties: { texto: { type: "string" }, incluir_entregues: { type: "boolean" } } } },
  { name: "listar_orcamentos", description: "Lista orçamentos, os mais recentes primeiro. Pode filtrar por cliente, placa ou número.", input_schema: { type: "object", properties: { texto: { type: "string" } } } },
  { name: "cadastrar_cliente", description: "Cadastra um cliente novo. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { nome: { type: "string" }, tel: { type: "string" }, doc: { type: "string", description: "CPF ou CNPJ" }, email: { type: "string" }, end: { type: "string", description: "rua" }, num: { type: "string" }, bairro: { type: "string" }, cidade: { type: "string" }, uf: { type: "string" }, cep: { type: "string" } }, required: ["nome"] } },
  { name: "cadastrar_veiculo", description: "Cadastra um veículo de um cliente. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { cliente_id: { type: "string" }, modelo: { type: "string", description: "marca e modelo, ex.: VW Gol 1.0" }, placa: { type: "string" }, ano: { type: "string" }, cor: { type: "string" }, km: { type: "string" }, motor: { type: "string" }, obs: { type: "string" } }, required: ["cliente_id", "modelo"] } },
  { name: "agendar", description: "Cria um agendamento. Confira a agenda do dia antes. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { cliente_id: { type: "string" }, veiculo_id: { type: "string" }, data: { type: "string", description: "AAAA-MM-DD" }, hora: { type: "string", description: "HH:MM" }, servico: { type: "string", description: "nome do serviço (de preferência igual ao cadastrado)" }, duracao_min: { type: "number" }, obs: { type: "string" }, forcar: { type: "boolean", description: "true para agendar mesmo com conflito de horário, se o usuário pediu" } }, required: ["cliente_id", "data", "hora"] } },
  { name: "alterar_agendamento", description: "Muda data, hora, serviço, observação ou status (Agendado, Confirmado, Concluído, Cancelado) de um agendamento. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { id: { type: "string" }, data: { type: "string" }, hora: { type: "string" }, servico: { type: "string" }, duracao_min: { type: "number" }, obs: { type: "string" }, status: { type: "string", enum: ["Agendado", "Confirmado", "Concluído", "Cancelado"] } }, required: ["id"] } },
  { name: "entrada_veiculo", description: "Dá entrada de um veículo na oficina abrindo uma O.S. (status Aberta). Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { cliente_id: { type: "string" }, veiculo_id: { type: "string" }, problema: { type: "string", description: "o que o cliente relatou" }, km: { type: "string" }, combustivel: { type: "string", description: "nível, ex.: 1/4, meio tanque" }, avarias: { type: "string", description: "riscos, amassados etc." }, agendamento_id: { type: "string" } }, required: ["cliente_id", "veiculo_id", "problema"] } },
  { name: "criar_orcamento", description: "Cria um orçamento (status Rascunho) com serviços e peças. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { cliente_id: { type: "string" }, veiculo_id: { type: "string" }, itens: { type: "array", items: { type: "object", properties: { tipo: { type: "string", enum: ["Serviço", "Peça"] }, descricao: { type: "string" }, qtd: { type: "number" }, valor_unit: { type: "number" } }, required: ["tipo", "descricao", "qtd", "valor_unit"] } }, desconto: { type: "number", description: "em reais" }, prazo: { type: "string" }, obs: { type: "string" } }, required: ["cliente_id", "itens"] } },
  { name: "alterar_os", description: "Muda o status (Aberta, Em andamento, Aguardando peças, Concluída, Entregue), o problema relatado ou o mecânico de uma O.S. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { numero: { type: "string", description: "número da O.S., ex.: 0073" }, status: { type: "string", enum: ["Aberta", "Em andamento", "Aguardando peças", "Concluída", "Entregue"] }, problema: { type: "string" }, mecanico: { type: "string" } }, required: ["numero"] } },
  { name: "adicionar_itens_os", description: "Adiciona serviços e peças a uma O.S. que ainda não foi entregue. Só depois da confirmação do usuário.", input_schema: { type: "object", properties: { numero: { type: "string" }, itens: { type: "array", items: { type: "object", properties: { tipo: { type: "string", enum: ["Serviço", "Peça"] }, descricao: { type: "string" }, qtd: { type: "number" }, valor_unit: { type: "number" } }, required: ["tipo", "descricao", "qtd", "valor_unit"] } } }, required: ["numero", "itens"] } },
  { name: "enviar_pdf", description: "Gera o PDF de um orçamento ou de uma O.S. e envia aqui no chat, para o usuário repassar ao cliente. Não precisa de confirmação.", input_schema: { type: "object", properties: { tipo: { type: "string", enum: ["orcamento", "os"] }, numero: { type: "string" } }, required: ["tipo", "numero"] } },
];

const ST_OS = ["Aberta", "Em andamento", "Aguardando peças", "Concluída", "Entregue"];
const numIgual = (a: unknown, b: unknown) => String(a ?? "").replace(/\D/g, "").replace(/^0+/, "") == String(b ?? "").replace(/\D/g, "").replace(/^0+/, "");
const itensDe = (l: Any[]) => l.slice(0, 60).map((i: Any) => ({ iid: uid(), t: i.tipo == "Peça" ? "Peça" : "Serviço", d: txt(i.descricao, 200), det: "", q: +i.qtd || 1, v: +(+i.valor_unit || 0).toFixed(2), ncm: "", ctrib: "" }));

async function executa(of: string, nome: string, a: Any, chat = 0): Promise<Any> {
  if (nome == "buscar_clientes") {
    const d = (await ler(of)).data, q = norm(a.texto), qp = so(a.texto), qd = dig(a.texto);
    if (!q) return { erro: "Diga um nome, telefone ou placa." };
    const vs = d.vehicles || [];
    const achou = (d.clients || []).filter((c: Any) => {
      if (norm(c.nome).includes(q)) return true;
      if (qd.length >= 4 && dig(c.tel).includes(qd)) return true;
      return vs.some((v: Any) => v.cli == c.id && ((qp.length >= 3 && so(v.placa).includes(qp)) || norm(v.modelo).includes(q)));
    }).slice(0, 10);
    return { clientes: achou.map((c: Any) => ({ id: c.id, nome: txt(c.nome, 80), tel: c.tel || "", cidade: c.cidade || "", veiculos: vs.filter((v: Any) => v.cli == c.id).map((v: Any) => ({ id: v.id, modelo: txt(v.modelo, 60), placa: v.placa || "", ano: v.ano || "", km: v.km || "" })) })), total: achou.length };
  }
  if (nome == "ver_agenda") {
    if (!isData(a.de) || !isData(a.ate)) return { erro: "Datas no formato AAAA-MM-DD." };
    const d = (await ler(of)).data;
    const l = (d.appts || []).filter((x: Any) => x.data >= a.de && x.data <= a.ate && (a.incluir_cancelados || x.status != "Cancelado"))
      .sort((x: Any, y: Any) => (x.data + x.hora).localeCompare(y.data + y.hora)).slice(0, 80);
    return { agendamentos: l.map((x: Any) => ({ id: x.id, data: x.data, hora: x.hora, dur: x.dur || 60, cliente: nomeCli(d, x.cli), cliente_id: x.cli, veiculo: descVeh(d, x.veh), servico: x.svc || "", obs: txt(x.obs, 120), status: x.status, os: x.os ? (d.orders || []).find((o: Any) => o.id == x.os)?.num : undefined })) };
  }
  if (nome == "listar_servicos") {
    const d = (await ler(of)).data;
    return { servicos: (d.svcs || []).map((s: Any) => ({ nome: txt(s.nome, 120), preco: +s.preco || 0, dur: +s.dur || 60 })) };
  }
  if (nome == "listar_os" || nome == "listar_orcamentos") {
    const d = (await ler(of)).data, q = norm(a.texto), qp = so(a.texto);
    const os = nome == "listar_os";
    const casa = (x: Any) => !q || norm(nomeCli(d, x.cli)).includes(q) || (qp.length >= 3 && so(vehV(d, x.veh)?.placa).includes(qp)) || String(os ? x.num : x.n).replace(/^0+/, "") == q.replace(/^0+/, "");
    let l = (os ? d.orders : d.quotes) || [];
    if (os && !a.incluir_entregues) l = l.filter((x: Any) => x.status != "Entregue");
    l = l.filter(casa).slice(-25).reverse();
    return { [os ? "ordens" : "orcamentos"]: l.map((x: Any) => ({ numero: os ? x.num : x.n, status: x.status, data: os ? x.aberta : x.data || x.env || "", cliente: nomeCli(d, x.cli), veiculo: descVeh(d, x.veh), problema: os ? txt(x.problema, 150) : txt(x.obs, 150), itens: (x.items || []).map((i: Any) => `${i.q}x ${txt(i.d, 60)} R$ ${(+i.v || 0).toFixed(2)}`), total: +total(x).toFixed(2) })) };
  }
  if (nome == "cadastrar_cliente") {
    const n = txt(a.nome, 120);
    if (!n) return { erro: "Falta o nome." };
    return grava(of, (d) => {
      d.clients = d.clients || [];
      const tel = dig(a.tel);
      const dup = d.clients.find((c: Any) => norm(c.nome) == norm(n) || (tel.length >= 8 && dig(c.tel) == tel));
      if (dup) return { erro: `Já existe cliente parecido: ${dup.nome} (id ${dup.id}). Confirme com o usuário se é o mesmo.` };
      const c = { id: uid(), nome: n, tel: txt(a.tel, 30), doc: txt(a.doc, 20), email: txt(a.email, 120), end: txt(a.end, 150), num: txt(a.num, 15), bairro: txt(a.bairro, 80), cidade: txt(a.cidade, 80), uf: txt(a.uf, 2).toUpperCase(), cep: txt(a.cep, 10), ie: "", ibge: "" };
      d.clients.push(c);
      return { ok: true, cliente_id: c.id, nome: c.nome };
    });
  }
  if (nome == "cadastrar_veiculo") {
    return grava(of, (d) => {
      if (!cliV(d, a.cliente_id)) return { erro: "Cliente não encontrado." };
      d.vehicles = d.vehicles || [];
      const p = so(a.placa);
      const dup = p && d.vehicles.find((v: Any) => so(v.placa) == p);
      if (dup) return { erro: `A placa ${a.placa} já está cadastrada (${dup.modelo}, cliente ${nomeCli(d, dup.cli)}).` };
      const v = { id: uid(), cli: a.cliente_id, modelo: txt(a.modelo, 80), placa: p, ano: txt(a.ano, 9), cor: txt(a.cor, 30), km: txt(a.km, 10), motor: txt(a.motor, 40), obs: txt(a.obs, 300) };
      d.vehicles.push(v);
      return { ok: true, veiculo_id: v.id, descricao: [v.modelo, v.placa].filter(Boolean).join(" ") };
    });
  }
  if (nome == "agendar") {
    if (!isData(a.data) || !isHora(a.hora)) return { erro: "Data AAAA-MM-DD e hora HH:MM." };
    return grava(of, (d) => {
      if (!cliV(d, a.cliente_id)) return { erro: "Cliente não encontrado." };
      if (a.veiculo_id && vehV(d, a.veiculo_id)?.cli != a.cliente_id) return { erro: "Esse veículo não é desse cliente." };
      const sv = (d.svcs || []).find((s: Any) => norm(s.nome) == norm(a.servico));
      const dur = +a.duracao_min || +sv?.dur || 60, ini = min(a.hora);
      const choque = (d.appts || []).filter((x: Any) => x.data == a.data && x.status != "Cancelado" && isHora(x.hora || "") && min(x.hora) < ini + dur && ini < min(x.hora) + (+x.dur || 60));
      if (choque.length && !a.forcar) return { erro: "Conflito de horário", conflitos: choque.map((x: Any) => `${x.hora} ${nomeCli(d, x.cli)} ${x.svc || ""}`.trim()) };
      d.appts = d.appts || [];
      const ap = { id: uid(), cli: a.cliente_id, veh: a.veiculo_id || "", data: a.data, hora: a.hora, dur, svc: sv ? sv.nome : txt(a.servico, 120), obs: txt(a.obs, 300), status: "Agendado" };
      d.appts.push(ap);
      return { ok: true, agendamento_id: ap.id, cliente: nomeCli(d, ap.cli), veiculo: descVeh(d, ap.veh), data: ap.data, hora: ap.hora, servico: ap.svc };
    });
  }
  if (nome == "alterar_agendamento") {
    if (a.data && !isData(a.data)) return { erro: "Data AAAA-MM-DD." };
    if (a.hora && !isHora(a.hora)) return { erro: "Hora HH:MM." };
    return grava(of, (d) => {
      const ap = (d.appts || []).find((x: Any) => x.id == a.id);
      if (!ap) return { erro: "Agendamento não encontrado." };
      if (a.data) ap.data = a.data;
      if (a.hora) ap.hora = a.hora;
      if (a.servico) { const sv = (d.svcs || []).find((s: Any) => norm(s.nome) == norm(a.servico)); ap.svc = sv ? sv.nome : txt(a.servico, 120); }
      if (a.duracao_min) ap.dur = +a.duracao_min;
      if (a.obs != null) ap.obs = txt(a.obs, 300);
      if (a.status) ap.status = a.status;
      return { ok: true, agendamento: { data: ap.data, hora: ap.hora, servico: ap.svc, status: ap.status, cliente: nomeCli(d, ap.cli) } };
    });
  }
  if (nome == "entrada_veiculo") {
    return grava(of, (d) => {
      if (!cliV(d, a.cliente_id)) return { erro: "Cliente não encontrado." };
      const v = vehV(d, a.veiculo_id);
      if (!v || v.cli != a.cliente_id) return { erro: "Veículo não encontrado para esse cliente. Cadastre o veículo primeiro." };
      d.orders = d.orders || [];
      const aberta = d.orders.find((o: Any) => o.veh == v.id && o.status != "Entregue");
      if (aberta) return { erro: `Esse veículo já tem a O.S. ${aberta.num} em aberto (${aberta.status}).` };
      const ap = a.agendamento_id ? (d.appts || []).find((x: Any) => x.id == a.agendamento_id) : null;
      if (ap && ap.os && d.orders.some((o: Any) => o.id == ap.os)) return { erro: "Esse agendamento já tem O.S." };
      const sv = ap ? (d.svcs || []).find((s: Any) => s.nome == ap.svc) : null;
      const seq = +d.seq || 1;
      const o: Any = { id: uid(), num: String(seq).padStart(4, "0"), cli: a.cliente_id, veh: v.id, problema: txt(a.problema, 1000), mec: "", status: "Aberta", items: sv ? [{ iid: uid(), t: "Serviço", d: sv.nome, det: "", q: 1, v: +sv.preco || 0, ...(sv.ctrib ? { ctrib: sv.ctrib } : {}) }] : [], desc: 0, ck: {}, laudo: { data: hoje() }, fotos: [], pags: [], horas: "", pecas: "", aberta: hoje(), km: txt(a.km, 10), comb: txt(a.combustivel, 30), avarias: txt(a.avarias, 500) };
      if (ap) { o.ag = ap.id; ap.os = o.id; }
      d.seq = seq + 1;
      if (a.km) v.km = txt(a.km, 10);
      d.orders.push(o);
      return { ok: true, os_numero: o.num, cliente: nomeCli(d, o.cli), veiculo: descVeh(d, o.veh) };
    });
  }
  if (nome == "criar_orcamento") {
    const itens = (Array.isArray(a.itens) ? a.itens : []).slice(0, 60);
    if (!itens.length) return { erro: "O orçamento precisa de pelo menos um item." };
    return grava(of, (d) => {
      if (!cliV(d, a.cliente_id)) return { erro: "Cliente não encontrado." };
      if (a.veiculo_id && vehV(d, a.veiculo_id)?.cli != a.cliente_id) return { erro: "Esse veículo não é desse cliente." };
      d.quotes = d.quotes || [];
      const n = +d.qseq || 1;
      const q: Any = { id: uid(), n, cli: a.cliente_id, veh: a.veiculo_id || "", items: itensDe(itens), desc: +(+a.desconto || 0).toFixed(2), prazo: txt(a.prazo, 60), obs: txt(a.obs, 1000), status: "Rascunho", data: hoje(), fotos: [] };
      d.qseq = n + 1;
      d.quotes.push(q);
      return { ok: true, orcamento_numero: n, total: +total(q).toFixed(2), cliente: nomeCli(d, q.cli), veiculo: descVeh(d, q.veh) };
    });
  }
  if (nome == "alterar_os") {
    if (a.status && !ST_OS.includes(a.status)) return { erro: "Status inválido." };
    return grava(of, (d) => {
      const o = (d.orders || []).find((x: Any) => numIgual(x.num, a.numero));
      if (!o) return { erro: `O.S. ${a.numero} não encontrada.` };
      if (a.status && a.status != o.status) {
        o.status = a.status; o.stAt = hoje();
        if (["Concluída", "Entregue"].includes(a.status)) { if (!o.conc) o.conc = hoje(); } else delete o.conc;
      }
      if (a.problema != null) o.problema = txt(a.problema, 1000);
      if (a.mecanico != null) o.mec = txt(a.mecanico, 80);
      const pago = (o.pags || []).reduce((s: number, p: Any) => s + (+p.valor || 0), 0), tot = total(o);
      return { ok: true, os: o.num, status: o.status, cliente: nomeCli(d, o.cli), veiculo: descVeh(d, o.veh), total: +tot.toFixed(2), falta_receber: +Math.max(0, tot - pago).toFixed(2) };
    });
  }
  if (nome == "adicionar_itens_os") {
    const itens = Array.isArray(a.itens) ? a.itens : [];
    if (!itens.length) return { erro: "Diga os itens." };
    return grava(of, (d) => {
      const o = (d.orders || []).find((x: Any) => numIgual(x.num, a.numero));
      if (!o) return { erro: `O.S. ${a.numero} não encontrada.` };
      if (o.status == "Entregue") return { erro: "Essa O.S. já foi entregue. Mude pelo app se precisar." };
      o.items = [...(o.items || []), ...itensDe(itens)];
      return { ok: true, os: o.num, itens: o.items.map((i: Any) => `${i.q}x ${txt(i.d, 60)} R$ ${(+i.v || 0).toFixed(2)}`), total: +total(o).toFixed(2) };
    });
  }
  if (nome == "enviar_pdf") {
    const d = (await ler(of)).data;
    const os = a.tipo == "os";
    const doc = os ? (d.orders || []).find((x: Any) => numIgual(x.num, a.numero)) : (d.quotes || []).find((x: Any) => numIgual(x.n, a.numero));
    if (!doc) return { erro: `${os ? "O.S." : "Orçamento"} ${a.numero} não encontrado.` };
    if (!chat) return { erro: "Sem chat para enviar." };
    const bytes = await pdfDoc(d, doc, os);
    const nomeArq = `${os ? "OS" : "Orcamento"}-${os ? doc.num : doc.n}-${so(nomeCli(d, doc.cli)).slice(0, 20) || "cliente"}.pdf`;
    const ok = await enviaArquivo(chat, bytes, nomeArq, `${os ? "O.S." : "Orçamento"} ${os ? doc.num : doc.n} - ${nomeCli(d, doc.cli)}`);
    return ok ? { ok: true, enviado: nomeArq, total: +total(doc).toFixed(2) } : { erro: "Não consegui enviar o PDF pelo Telegram." };
  }
  return { erro: "Ferramenta desconhecida." };
}

// ---------- PDF ----------
async function enviaArquivo(chat: number, bytes: Uint8Array, nome: string, legenda: string) {
  try {
    const f = new FormData();
    f.append("chat_id", String(chat));
    f.append("caption", legenda.slice(0, 1000));
    f.append("document", new Blob([bytes], { type: "application/pdf" }), nome);
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, { method: "POST", body: f, signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) console.log("sendDocument", JSON.stringify(j).slice(0, 300));
    return !!j.ok;
  } catch (e) { console.log("sendDocument", String(e)); return false; }
}
const brl = (v: number) => "R$ " + (+v || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const dataBR = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s || "") ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : (s || "");
// a fonte padrão do PDF só tem caracteres latinos: troca o que ela não conhece
const limpa = (s: unknown) => String(s ?? "").replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\x7e\xa0-\xff\n]/g, "");

async function pdfDoc(d: Any, doc: Any, os: boolean) {
  const c = d.cfg || {}, cli = cliV(d, doc.cli) || {}, v = vehV(d, doc.veh) || {};
  const pdf = await PDFDocument.create();
  const f = await pdf.embedFont(StandardFonts.Helvetica), fb = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pg = pdf.addPage([595, 842]);
  const M = 40, W = 595 - 2 * M, cinza = rgb(0.35, 0.38, 0.42), linha = rgb(0.82, 0.84, 0.87), azul = rgb(0.13, 0.27, 0.45);
  let y = 800;
  const t = (s: unknown, x: number, yy: number, o: Any = {}) => pg.drawText(limpa(s), { x, y: yy, size: o.size || 10, font: o.bold ? fb : f, color: o.color || rgb(0.1, 0.1, 0.12) });
  const larg = (s: unknown, size = 10, bold = false) => (bold ? fb : f).widthOfTextAtSize(limpa(s), size);
  const quebra = (s: unknown, max: number, size = 10) => {
    const out: string[] = [];
    for (const par of limpa(s).split("\n")) {
      let l = "";
      for (const w of par.split(/\s+/)) { const n = l ? l + " " + w : w; if (larg(n, size) > max && l) { out.push(l); l = w; } else l = n; }
      out.push(l);
    }
    return out;
  };
  const novaPag = (precisa: number) => { if (y - precisa < 60) { pg = pdf.addPage([595, 842]); y = 800; } };

  // cabeçalho com logo
  let xTxt = M;
  try {
    const lp = String(c.logo || "");
    if (lp.startsWith("sb:")) {
      const { data: blob } = await sb.storage.from("fotos").download(lp.slice(3));
      if (blob) {
        const b = new Uint8Array(await blob.arrayBuffer());
        const img = b[0] == 0x89 ? await pdf.embedPng(b) : await pdf.embedJpg(b);
        const h = 56, w = Math.min(120, img.width * h / img.height);
        pg.drawImage(img, { x: M, y: y - h + 12, width: w, height: w * img.height / img.width });
        xTxt = M + w + 14;
      }
    }
  } catch (e) { console.log("logo", String(e)); }
  t(c.nome || "Oficina", xTxt, y, { size: 16, bold: true, color: azul });
  const cab = [c.razao, c.cnpj ? "CNPJ " + c.cnpj : "", [c.end, c.cidade].filter(Boolean).join(" - "), [c.tel1, c.tel2, c.email].filter(Boolean).join("  |  ")].filter((x) => String(x || "").trim());
  cab.forEach((l, i) => t(l, xTxt, y - 15 - i * 12, { size: 9, color: cinza }));
  y -= 15 + cab.length * 12 + 18;
  pg.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 1.2, color: azul });
  y -= 24;

  const titulo = os ? `ORDEM DE SERVIÇO Nº ${doc.num}` : `ORÇAMENTO Nº ${doc.n}`;
  t(titulo, M, y, { size: 14, bold: true });
  const dt = "Data: " + dataBR(os ? doc.aberta : doc.data || doc.env || hoje());
  t(dt, M + W - larg(dt), y);
  if (os && doc.status) { y -= 14; t("Status: " + doc.status, M + W - larg("Status: " + doc.status), y, { color: cinza }); }
  y -= 26;

  // cliente e veículo
  const bloco = (rot: string, linhas: string[], x: number) => { let yy = y; t(rot, x, yy, { size: 8, bold: true, color: cinza }); yy -= 14; linhas.filter(Boolean).forEach((l) => { t(l, x, yy); yy -= 13; }); return yy; };
  const y1 = bloco("CLIENTE", [cli.nome, cli.tel ? "Tel: " + cli.tel : "", cli.doc ? "CPF/CNPJ: " + cli.doc : ""], M);
  const y2 = bloco("VEÍCULO", [txt(v.modelo, 50), [v.placa ? "Placa: " + v.placa : "", v.ano ? "Ano: " + v.ano : ""].filter(Boolean).join("   "), (doc.km || v.km) ? "Km: " + (doc.km || v.km) : ""], M + W / 2);
  y = Math.min(y1, y2) - 8;
  if (os && doc.problema) { quebra("Problema relatado: " + doc.problema, W).forEach((l) => { t(l, M, y); y -= 13; }); y -= 6; }

  // tabela de itens
  const cols = [M + 6, M + 62, M + W - 175, M + W - 110, M + W - 6];
  const cabTab = () => {
    pg.drawRectangle({ x: M, y: y - 6, width: W, height: 20, color: rgb(0.93, 0.95, 0.97) });
    t("TIPO", cols[0], y, { size: 8, bold: true }); t("DESCRIÇÃO", cols[1], y, { size: 8, bold: true });
    t("QTD", cols[2], y, { size: 8, bold: true }); t("UNIT.", cols[3], y, { size: 8, bold: true });
    t("TOTAL", cols[4] - larg("TOTAL", 8, true), y, { size: 8, bold: true }); y -= 22;
  };
  cabTab();
  for (const i of doc.items || []) {
    const ls = quebra(i.d + (i.det ? " - " + i.det : ""), cols[2] - cols[1] - 8, 9);
    novaPag(ls.length * 12 + 8); if (y == 800) cabTab();
    t(i.t == "Peça" ? "Peça" : "Serviço", cols[0], y, { size: 9, color: cinza });
    ls.forEach((l, k) => t(l, cols[1], y - k * 12, { size: 9 }));
    t(String(i.q), cols[2], y, { size: 9 }); t(brl(+i.v), cols[3], y, { size: 9 });
    const tt = brl((+i.q || 0) * (+i.v || 0)); t(tt, cols[4] - larg(tt, 9), y, { size: 9 });
    y -= ls.length * 12 + 6;
    pg.drawLine({ start: { x: M, y: y + 2 }, end: { x: M + W, y: y + 2 }, thickness: 0.5, color: linha });
    y -= 6;
  }
  if (!(doc.items || []).length) { t("(sem itens)", cols[1], y, { color: cinza }); y -= 18; }

  // totais
  novaPag(80);
  const sub = (doc.items || []).reduce((s: number, i: Any) => s + (+i.q || 0) * (+i.v || 0), 0), des = +doc.desc || 0;
  const linhaTot = (r: string, v2: string, bold = false, size = 10) => { t(r, M + W - 200, y, { bold, size }); t(v2, M + W - 6 - larg(v2, size, bold), y, { bold, size }); y -= size + 6; };
  y -= 4;
  if (des > 0) { linhaTot("Subtotal", brl(sub)); linhaTot("Desconto", "- " + brl(des)); }
  linhaTot("TOTAL", brl(sub - des), true, 13);
  if (os) {
    const pago = (doc.pags || []).reduce((s: number, p: Any) => s + (+p.valor || 0), 0);
    if (pago > 0.005) { linhaTot("Pago", brl(pago)); linhaTot("A receber", brl(Math.max(0, sub - des - pago)), true); }
  }
  y -= 10;

  // condições
  const cond: string[] = [];
  if (!os && doc.prazo) cond.push("Prazo: " + doc.prazo);
  if (!os && doc.obs) cond.push("Observações: " + doc.obs);
  if (c.pagto) cond.push("Formas de pagamento: " + c.pagto);
  if (c.pix) cond.push("PIX (" + (c.pixtipo || "chave") + "): " + c.pix + (c.pixnome ? " - " + c.pixnome : ""));
  if (c.garantia) cond.push("Garantia: " + c.garantia);
  if (!os) cond.push("Autorizo a execução dos serviços e peças descritos neste orçamento. Valores e prazo podem mudar se novos defeitos forem encontrados; nesse caso, um novo aceite será solicitado.");
  for (const cnd of cond) { const ls = quebra(cnd, W, 9); novaPag(ls.length * 12 + 6); ls.forEach((l) => { t(l, M, y, { size: 9, color: cinza }); y -= 12; }); y -= 4; }

  // assinatura
  novaPag(70); y -= 36;
  pg.drawLine({ start: { x: M + W / 2 - 120, y }, end: { x: M + W / 2 + 120, y }, thickness: 0.7, color: cinza });
  const ass = os ? "Assinatura do cliente" : "Aprovação do cliente";
  t(ass, M + W / 2 - larg(ass, 9) / 2, y - 12, { size: 9, color: cinza });
  return await pdf.save();
}

// ---------- resumo da manhã (sem IA) ----------
async function resumo(of: string) {
  const d = (await ler(of)).data, h = hoje();
  const ag = (d.appts || []).filter((x: Any) => x.data == h && x.status != "Cancelado").sort((a: Any, b: Any) => String(a.hora).localeCompare(String(b.hora)));
  const os = (d.orders || []).filter((o: Any) => o.status != "Entregue");
  const por = (s: string) => os.filter((o: Any) => o.status == s);
  const sem = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit" }).format(new Date());
  const L: string[] = [`Bom dia! Resumo de ${sem}`, ""];
  L.push(ag.length ? `Agenda de hoje (${ag.length}):` : "Agenda de hoje: nenhum agendamento.");
  ag.forEach((x: Any) => L.push(`- ${x.hora} ${nomeCli(d, x.cli)}${descVeh(d, x.veh) ? " - " + descVeh(d, x.veh) : ""}${x.svc ? " - " + txt(x.svc, 50) : ""} (${x.status})`));
  L.push("");
  L.push(`O.S. em aberto: ${os.length}`);
  ["Aberta", "Em andamento", "Aguardando peças"].forEach((s) => { const l = por(s); if (l.length) L.push(`- ${s}: ${l.length} (${l.slice(0, 6).map((o: Any) => o.num).join(", ")}${l.length > 6 ? "..." : ""})`); });
  const prontos = por("Concluída");
  if (prontos.length) {
    L.push("", `Prontos esperando retirada (${prontos.length}):`);
    prontos.slice(0, 10).forEach((o: Any) => L.push(`- O.S. ${o.num} ${nomeCli(d, o.cli)} - ${descVeh(d, o.veh)}${o.avisado ? "" : " (cliente ainda não avisado)"}`));
  }
  const receber = (d.orders || []).filter((o: Any) => o.status == "Entregue").map((o: Any) => ({ o, r: total(o) - (o.pags || []).reduce((s: number, p: Any) => s + (+p.valor || 0), 0) })).filter((x: Any) => x.r > 0.005);
  if (receber.length) L.push("", `Entregues com valor a receber: ${receber.length} (total ${brl(receber.reduce((s: number, x: Any) => s + x.r, 0))})`);
  const orc = (d.quotes || []).filter((q: Any) => q.status == "Rascunho" || q.status == "Aguardando");
  if (orc.length) L.push("", `Orçamentos esperando resposta: ${orc.length}`);
  return L.join("\n");
}

// ---------- instruções da IA ----------
const sistema = (oficina: string, usuario: string) => `Você é o assistente da oficina mecânica "${oficina}", dentro do sistema Fio-Mar Gestor. Quem fala com você pelo Telegram é ${usuario || "alguém da equipe"}.
Agora é ${agoraSP()} (horário de Brasília). Hoje é ${hoje()}.

Você executa tarefas no sistema usando as ferramentas: buscar clientes, ver agenda, listar O.S., serviços e orçamentos, cadastrar cliente e veículo, agendar e alterar agendamento, dar entrada de veículo (abrir O.S.), mudar status da O.S., adicionar serviços e peças na O.S., criar orçamento e enviar orçamento ou O.S. em PDF.

Como trabalhar:
- Sempre procure o cliente (buscar_clientes) antes de criar qualquer coisa, para não duplicar. Se houver mais de um parecido, pergunte qual é.
- Se o cliente ou o veículo não existir, ofereça cadastrar e peça só o que falta (nome e telefone para cliente; modelo e placa para veículo).
- Antes de agendar, veja a agenda do dia para não marcar em cima de outro horário.
- Em orçamentos, use o preço dos serviços cadastrados (listar_servicos) quando o serviço bater. Preço de peça: pergunte, nunca invente.
- Depois de criar um orçamento, ofereça mandar o PDF. Quando pedirem o PDF, use enviar_pdf (não precisa confirmar) e responda só uma linha curta, porque o arquivo já aparece no chat.
- Status da O.S.: Aberta, Em andamento, Aguardando peças, Concluída (carro pronto) e Entregue.
- Converta datas faladas ("amanhã", "quinta", "dia 10") para AAAA-MM-DD a partir de hoje.

CONFIRMAÇÃO OBRIGATÓRIA: antes de usar cadastrar_cliente, cadastrar_veiculo, agendar, alterar_agendamento, entrada_veiculo, alterar_os, adicionar_itens_os ou criar_orcamento, mostre um resumo curto do que vai gravar e pergunte "Confirma?". Só grave depois que o usuário responder sim (sim, ok, pode, confirma, manda...). Se ele pedir mudança, ajuste e confirme de novo. Várias ações do mesmo pedido podem ser confirmadas juntas num único resumo.

Você NÃO pode excluir nada, nem lançar pagamentos, nem mexer em finanças, estoque ou configurações. Se pedirem, diga que isso é feito pelo app.

Estilo: português do Brasil, mensagens curtas de celular, sem tabelas e sem markdown (nada de **, # ou crases). Use listas simples com hífen. Datas no formato dd/mm. Depois de gravar, confirme em uma ou duas linhas com o número da O.S. ou do orçamento quando houver.
Assuntos fora da oficina: responda que você só ajuda com o sistema da oficina.`;

// ---------- Gemini (Google) ----------
const GKEY = () => Deno.env.get("GEMINI_API_KEY") || "";
const GURL = "https://generativelanguage.googleapis.com/v1beta/";
const FUNCS = [{ functionDeclarations: TOOLS.map((t) => ({ name: t.name, description: t.description, ...(Object.keys(t.input_schema.properties).length ? { parameters: t.input_schema } : {}) })) }];

// lista de modelos gratuitos para tentar, do melhor para o mais leve (ou só o definido em tg_cfg.modelo).
// Se um estiver ocupado (503) ou no limite (429), passa para o próximo.
let MODELOS: string[] = [];
async function modelo(fixo?: string): Promise<string[]> {
  if (fixo) return [fixo];
  if (MODELOS.length) return MODELOS;
  const ver = (n: string) => +(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] || 0);
  try {
    const r = await fetch(GURL + "models?pageSize=200", { headers: { "x-goog-api-key": GKEY() }, signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    const nomes: string[] = (j.models || []).filter((m: Any) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m: Any) => String(m.name).replace("models/", ""));
    const flash = nomes.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => ver(b) - ver(a));
    const lite = nomes.filter((n) => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => ver(b) - ver(a));
    // alterna flash e flash-lite (o lite costuma estar menos congestionado no plano grátis)
    for (let i = 0; i < 3; i++) { if (flash[i]) MODELOS.push(flash[i]); if (lite[i]) MODELOS.push(lite[i]); }
    MODELOS = MODELOS.slice(0, 5);
  } catch (e) { console.log("lista de modelos falhou", String(e)); }
  if (!MODELOS.length) MODELOS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
  console.log("modelos", MODELOS.join(","));
  return MODELOS;
}

async function gemini(corpo: Record<string, unknown>, mods: string[]) {
  if (!GKEY()) throw new Error("Falta a chave GEMINI_API_KEY no Supabase.");
  let ultimo = 0;
  for (let rodada = 0; rodada < 2; rodada++) {
    if (rodada) await new Promise((ok) => setTimeout(ok, 2000));
    for (const mod of mods) {
      let r: Response;
      try { r = await fetch(`${GURL}models/${mod}:generateContent`, { method: "POST", headers: { "x-goog-api-key": GKEY(), "content-type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000) }); }
      catch (e) { console.log("gemini", mod, "sem resposta", String(e)); ultimo = 504; continue; }
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      console.log("gemini", mod, r.status, JSON.stringify(j).slice(0, 300));
      ultimo = r.status;
      if (r.status == 404) { MODELOS = MODELOS.filter((m) => m != mod); continue; } // modelo desativado pelo Google
      if (r.status == 429 || r.status >= 500) continue;
      throw new Error(r.status == 400 && /API key/i.test(JSON.stringify(j)) ? "Chave do Gemini inválida." : r.status == 403 ? "A chave do Gemini não tem permissão." : "A IA não respondeu (erro " + r.status + ").");
    }
  }
  throw new Error(ultimo == 429 ? "O limite gratuito do Gemini foi atingido. Espere um minuto e tente de novo." : "Os servidores do Gemini estão sobrecarregados agora. Tente de novo em alguns minutos.");
}

// transcreve áudio do Telegram (mensagem de voz)
async function transcreve(fileId: string, mod: string[]) {
  const f = await tg("getFile", { file_id: fileId });
  const p = f?.result?.file_path;
  if (!p || (f.result.file_size || 0) > 15_000_000) throw new Error("Áudio muito grande. Mande um áudio mais curto.");
  const b = new Uint8Array(await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${p}`, { signal: AbortSignal.timeout(20000) })).arrayBuffer());
  let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  const j = await gemini({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: "audio/ogg", data: btoa(s) } }, { text: "Transcreva este áudio em português do Brasil, exatamente como foi falado. Responda só com a transcrição." }] }] }, mod);
  return ((j.candidates?.[0]?.content?.parts) || []).filter((x: Any) => x.text && !x.thought).map((x: Any) => x.text).join(" ").trim();
}

async function historico(chat: number) {
  const { data } = await sb.from("tg_msgs").select("msg").eq("chat_id", chat).order("id", { ascending: false }).limit(40);
  const l = (data || []).map((r) => r.msg).reverse().filter((m: Any) => Array.isArray(m.parts));
  // começa sempre numa mensagem de texto do usuário, para não quebrar pares de ferramenta
  const i = l.findIndex((m: Any) => m.role == "user" && m.parts.some((p: Any) => typeof p.text == "string"));
  return i < 0 ? [] : l.slice(i);
}

async function conversa(chat: number, of: string, usuario: string, texto: string) {
  const [{ data: ofc }, { data: cfgs }] = await Promise.all([
    sb.from("oficinas").select("nome,status").eq("id", of).maybeSingle(),
    sb.from("tg_cfg").select("k,v"),
  ]);
  if (!ofc || ofc.status != "ativa") return envia(chat, "A oficina não está ativa no sistema.");
  const cfg = Object.fromEntries((cfgs || []).map((r) => [r.k, r.v]));
  const system = sistema(ofc.nome, usuario);
  const hist = await historico(chat);
  const mod = await modelo(cfg.modelo);
  const novas: Any[] = [{ role: "user", parts: [{ text: texto }] }];
  let resposta = "";
  for (let passo = 0; passo < 10; passo++) {
    tg("sendChatAction", { chat_id: chat, action: "typing" });
    const j = await gemini({ systemInstruction: { parts: [{ text: system }] }, contents: [...hist, ...novas], tools: FUNCS, generationConfig: { temperature: 0.3, maxOutputTokens: 2048 } }, mod);
    const c = j.candidates?.[0]?.content;
    if (!c || !Array.isArray(c.parts) || !c.parts.length) { resposta = "Não entendi. Pode explicar de outro jeito?"; console.log("vazio", JSON.stringify(j).slice(0, 300)); break; }
    novas.push({ role: "model", parts: c.parts });
    const usos = c.parts.filter((p: Any) => p.functionCall);
    resposta = c.parts.filter((p: Any) => typeof p.text == "string" && !p.thought).map((p: Any) => p.text).join("\n").trim();
    if (!usos.length) break;
    const res = [];
    for (const u of usos) {
      const fc = u.functionCall;
      let out;
      try { out = await executa(of, fc.name, fc.args || {}, chat); } catch (e) { out = { erro: String((e as Error).message || e) }; }
      console.log("ferramenta", fc.name, JSON.stringify(out).slice(0, 200));
      res.push({ functionResponse: { name: fc.name, ...(fc.id ? { id: fc.id } : {}), response: out } });
    }
    novas.push({ role: "user", parts: res });
    if (passo == 9) resposta = resposta || "Não consegui terminar. Pode repetir o pedido de outro jeito?";
  }
  // grava a conversa completa só no fim, para o histórico nunca ficar pela metade
  await sb.from("tg_msgs").insert(novas.map((m) => ({ chat_id: chat, msg: m })));
  await envia(chat, resposta.replace(/\*\*/g, ""));
}

async function processa(u: Any) {
  const m = u.message;
  if (!m || !m.chat || m.chat.type != "private") return;
  const chat = m.chat.id as number, texto = String(m.text || "").trim();
  const { data: us } = await sb.from("tg_usuarios").select("oficina_id,nome,ativo").eq("chat_id", chat).maybeSingle();

  const vinc = texto.match(/^\/(?:vincular|start)\s+(\S+)/i);
  if (vinc) {
    const { data: c } = await sb.from("tg_cfg").select("k,v").in("k", ["codigo", "oficina"]);
    const cf = Object.fromEntries((c || []).map((r) => [r.k, r.v]));
    if (!cf.codigo || vinc[1].toUpperCase() != String(cf.codigo).toUpperCase()) return envia(chat, "Código inválido.");
    const nome = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ");
    await sb.from("tg_usuarios").upsert({ chat_id: chat, oficina_id: cf.oficina, nome, ativo: true });
    return envia(chat, `Pronto, ${nome || "tudo certo"}! Agora é só pedir. Exemplos:\n- agenda o Gol do João pra quinta 9h, troca de óleo\n- cadastra o cliente Pedro Souza, 11 98888-7777\n- dá entrada no Corsa placa ABC1D23, barulho na suspensão, 85 mil km\n- faz um orçamento pro Pedro: diagnóstico com scanner e 4 velas a 35 cada\n- o que tem na agenda amanhã?\n- a O.S. 73 ficou pronta\n- manda o PDF do orçamento 45\n\n/resumo mostra o resumo do dia. Para começar uma conversa nova, mande /novo.`);
  }
  if (!us || !us.ativo) return envia(chat, "Este bot é do sistema Fio-Mar Gestor. Para usar, mande:\n/vincular SEU_CODIGO");
  if (/^\/(novo|limpar)/i.test(texto)) { await sb.from("tg_msgs").delete().eq("chat_id", chat); return envia(chat, "Conversa reiniciada. O que você precisa?"); }
  if (/^\/resumo/i.test(texto)) { try { return envia(chat, await resumo(us.oficina_id)); } catch (e) { return envia(chat, "Não consegui montar o resumo: " + String((e as Error).message || e)); } }
  if (/^\/start$/i.test(texto) || /^\/ajuda/i.test(texto)) return envia(chat, "Me peça em texto ou áudio o que precisa: agendar, cadastrar cliente ou veículo, dar entrada, fazer orçamento ou consultar agenda e O.S.\n/novo começa uma conversa nova.");
  let pedido = texto;
  try {
    const audio = m.voice || m.audio;
    if (!pedido && audio) {
      tg("sendChatAction", { chat_id: chat, action: "typing" });
      const { data: mc } = await sb.from("tg_cfg").select("v").eq("k", "modelo").maybeSingle();
      pedido = await transcreve(audio.file_id, await modelo(mc?.v));
      if (!pedido) return envia(chat, "Não consegui entender o áudio. Pode repetir?");
      await envia(chat, "🎤 " + pedido);
    }
    if (!pedido) return envia(chat, "Mande o pedido em texto ou áudio.");
    await conversa(chat, us.oficina_id, us.nome || "", pedido.slice(0, 3000));
  }
  catch (e) { console.log("erro", String((e as Error).message || e)); await envia(chat, "Deu um erro: " + String((e as Error).message || "falha") + "\nTente de novo."); }
}

Deno.serve(async (req) => {
  if (!TOKEN) return new Response("Falta o segredo TELEGRAM_BOT_TOKEN no Supabase.", { status: 200 });
  const segredo = await sha(TOKEN + ":fiomar");
  const url = new URL(req.url);
  if (req.method == "GET" && url.searchParams.get("setup") == "1") {
    const w = await tg("setWebhook", { url: FN_URL, secret_token: segredo, allowed_updates: ["message"], drop_pending_updates: true });
    await tg("setMyCommands", { commands: [{ command: "novo", description: "Começar uma conversa nova" }, { command: "resumo", description: "Resumo do dia (agenda e O.S.)" }, { command: "ajuda", description: "O que eu sei fazer" }] });
    const me = await tg("getMe", {});
    const { data: mc } = await sb.from("tg_cfg").select("v").eq("k", "modelo").maybeSingle();
    let ia = "";
    try { const mod = await modelo(mc?.v); const j = await gemini({ contents: [{ role: "user", parts: [{ text: "Responda só: ok" }] }] }, mod); ia = (j.modelVersion || mod[0]) + ": " + (j.candidates?.[0]?.content?.parts?.find((p: Any) => p.text && !p.thought)?.text || "").trim() + " | modelos: " + mod.join(", "); }
    catch (e) { ia = "ERRO: " + String((e as Error).message || e); }
    return new Response(JSON.stringify({ webhook: w, bot: me?.result?.username, gemini: ia }, null, 2), { headers: { "content-type": "application/json; charset=utf-8" } });
  }
  if (req.method == "POST" && url.searchParams.get("resumo") == "1") {
    const { data: sc } = await sb.from("tg_cfg").select("v").eq("k", "resumo_segredo").maybeSingle();
    if (!sc?.v || req.headers.get("x-segredo") != sc.v) return new Response("negado", { status: 403 });
    const { data: us } = await sb.from("tg_usuarios").select("chat_id,oficina_id").eq("ativo", true);
    const cache: Record<string, string> = {};
    for (const u of us || []) {
      try { cache[u.oficina_id] ??= await resumo(u.oficina_id); await envia(u.chat_id, cache[u.oficina_id]); } catch (e) { console.log("resumo", String(e)); }
    }
    return new Response("enviado para " + (us || []).length);
  }
  if (req.method != "POST" || req.headers.get("x-telegram-bot-api-secret-token") != segredo) return new Response("ok");
  const u = await req.json().catch(() => null);
  if (!u || typeof u.update_id != "number") return new Response("ok");
  const { error } = await sb.from("tg_vistos").insert({ update_id: u.update_id });
  if (error) return new Response("ok"); // já processado (Telegram reenviou)
  // processa direto (sem segundo plano, para não ser interrompido); se o Telegram reenviar, o tg_vistos barra
  console.log("mensagem", u.update_id, u.message?.voice ? "audio" : "texto");
  try { await processa(u); }
  catch (e) {
    console.log("falha", String(e));
    if (u.message?.chat?.id) await envia(u.message.chat.id, "Deu um erro inesperado. Tente de novo.");
  }
  return new Response("ok");
});
