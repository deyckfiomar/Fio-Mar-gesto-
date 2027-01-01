// Fio-Mar Gestor: aparelhos-aviso
// Avisa o dono quando um aparelho novo entra na conta dele: nos celulares com aviso ligado e no Telegram já vinculado.
// Chamada pelo agendador do banco (pg_cron), só quando há entrada nova, com o cabeçalho x-segredo.
// Usa as mesmas chaves dos outros avisos (push_cfg). O texto e os destinos vêm prontos do banco.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TG = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const resp = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

type Aviso = { id: string; titulo: string; texto: string; subs: { endpoint: string; p256dh: string; auth: string }[]; chats: string[] };

let CFG: Record<string, string> | null = null;
async function cfg() {
  if (CFG) return CFG;
  const { data, error } = await sb.from("push_cfg").select("k,v");
  if (error) throw error;
  const c = Object.fromEntries((data || []).map((r) => [r.k, r.v]));
  webpush.setVapidDetails("https://deyckfiomar.github.io/Fio-Mar-gesto-/", c.vapid_pub, c.vapid_priv);
  return CFG = c;
}

async function telegram(chat: string, text: string) {
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chat, text }), signal: AbortSignal.timeout(8000) });
  await r.body?.cancel();
  return r.status;
}

async function manda() {
  const { data, error } = await sb.rpc("apar_avisos_pega");
  if (error) throw error;
  const A = (data || []) as Aviso[], feitos: string[] = [];
  let ok = 0;
  for (const a of A) {
    let foi = 0, passageiro = 0;
    for (const x of a.subs) {
      try {
        await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, JSON.stringify({ title: a.titulo, body: a.texto, apar: 1, tag: "apar-" + a.id }), { TTL: 86400, urgency: "high" });
        foi++;
      } catch (e) {
        const c = (e as { statusCode?: number }).statusCode;
        if (c == 404 || c == 410) await sb.from("push_subs").delete().eq("endpoint", x.endpoint); // celular desinstalou ou desligou
        else { passageiro++; console.log("falha no envio", c); }
      }
    }
    if (TG) for (const c of a.chats) {
      try {
        const s = await telegram(c, a.titulo + "\n" + a.texto);
        if (s == 200) foi++; else if (s == 429 || s >= 500) passageiro++; else console.log("telegram", s);
      } catch (_) { passageiro++; console.log("telegram sem resposta"); } // sem o erro no registro: ele pode trazer o endereço com a chave do bot
    }
    ok += foi;
    if (foi || !passageiro) feitos.push(a.id); // sem destino também sai da fila: a entrada continua na tela do Gestor
  }
  if (feitos.length) { const r = await sb.rpc("apar_avisos_ok", { p_ids: feitos }); if (r.error) throw r.error; }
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
