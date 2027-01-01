// Fio-Mar Gestor: casos-aviso
// Manda para o celular do dono os avisos dos casos a distância (caso novo, mensagem, resposta, resultado, Pix, desistência)
// e para o celular do mecânico, quando ele pediu, os avisos do caso dele (aviso com para: 'mec').
// Chamada pelo agendador do banco (pg_cron), só quando há aviso na fila, com o cabeçalho x-segredo.
// Usa as mesmas chaves e os mesmos aparelhos dos avisos da agenda (push_cfg e push_subs). O texto vem pronto do banco.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const resp = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

type Alvo = { endpoint: string; p256dh: string; auth: string };
type Aviso = { id: number; oficina: string; caso: string; titulo: string; texto: string; para?: string; token?: string; subs?: Alvo[] };
type Sub = { endpoint: string; oficina_id: string; email: string; p256dh: string; auth: string };

let CFG: Record<string, string> | null = null;
async function cfg() {
  if (CFG) return CFG;
  const { data, error } = await sb.from("push_cfg").select("k,v");
  if (error) throw error;
  const c = Object.fromEntries((data || []).map((r) => [r.k, r.v]));
  webpush.setVapidDetails("https://deyckfiomar.github.io/fio-mar-gesto-/", c.vapid_pub, c.vapid_priv);
  return CFG = c;
}

async function manda() {
  const { data, error } = await sb.rpc("casos_avisos_pega");
  if (error) throw error;
  const A = (data || []) as Aviso[];
  if (!A.length) return { avisos: 0 };
  const ofs = [...new Set(A.map((a) => a.oficina))];
  const [s, d] = await Promise.all([
    sb.from("push_subs").select("endpoint,oficina_id,email,p256dh,auth").in("oficina_id", ofs),
    sb.from("oficina_membros").select("oficina_id,email").in("oficina_id", ofs).eq("papel", "dono"),
  ]);
  if (s.error || d.error) throw s.error || d.error; // fica na fila e tenta no próximo minuto
  const dono = new Set((d.data || []).map((x) => x.oficina_id + "|" + String(x.email).toLowerCase()));
  const feitos: number[] = [];
  let ok = 0;
  for (const a of A) {
    const mec = a.para == "mec";
    const alvo: Alvo[] = mec ? a.subs || [] : ((s.data || []) as Sub[]).filter((x) => x.oficina_id == a.oficina && dono.has(x.oficina_id + "|" + String(x.email).toLowerCase()));
    let foi = 0, passageiro = 0;
    for (const x of alvo) {
      try {
        await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, JSON.stringify({ title: a.titulo, body: a.texto, ...(mec ? { mec: a.token } : { caso: a.caso }), tag: "caso-" + a.caso }), { TTL: 86400, urgency: "high" });
        foi++;
      } catch (e) {
        const c = (e as { statusCode?: number }).statusCode;
        if (c == 404 || c == 410) await sb.from(mec ? "dist_push" : "push_subs").delete().eq("endpoint", x.endpoint); // celular desinstalou ou desligou
        else { passageiro++; console.log("falha no envio", c); }
      }
    }
    ok += foi;
    if (foi || !passageiro) feitos.push(a.id); // sem aparelho ligado também sai da fila: o caso continua no Gestor
  }
  if (feitos.length) { const r = await sb.rpc("casos_avisos_ok", { p_ids: feitos }); if (r.error) throw r.error; }
  return { avisos: A.length, enviados: ok };
}

Deno.serve(async (req) => {
  try {
    const c = await cfg(), seg = req.headers.get("x-segredo") || "";
    if (req.method != "POST" || !c.segredo || seg !== c.segredo) return resp({ erro: "não autorizado" }, 401);
    return resp(await manda());
  } catch (e) {
    console.log("erro", String((e as Error).message || e));
    return resp({ erro: "falha interna" }, 500);
  }
});
