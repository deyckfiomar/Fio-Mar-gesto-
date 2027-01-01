// Fio-Mar Gestor: casos-midia
// Dá ao mecânico links de 15 minutos para as fotos e os vídeos do bate-papo do caso dele.
// Quem chama não tem login: vale o código secreto do caso (64 letras). O banco (casos_midia) confere
// se cada arquivo é mesmo daquele caso; o que não for simplesmente não volta.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "https://deyckfiomar.github.io", "Access-Control-Allow-Headers": "apikey, authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const resp = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const UU = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

Deno.serve(async (req) => {
  if (req.method == "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method != "POST") return resp({ erro: "método" }, 405);
  try {
    const t = await req.text();
    if (t.length > 2000) return resp({ erro: "dados" }, 400);
    let p: { t?: unknown; ids?: unknown };
    try { p = JSON.parse(t); } catch (_) { return resp({ erro: "dados" }, 400); }
    const ids = Array.isArray(p?.ids) ? p.ids.filter((x) => typeof x == "string" && UU.test(x)).slice(0, 20) : [];
    if (typeof p?.t != "string" || !/^[0-9a-f]{64}$/.test(p.t) || !ids.length) return resp({ erro: "dados" }, 400);
    const { data, error } = await sb.rpc("casos_midia", { p_token: p.t, p_ids: ids });
    if (error) throw error;
    const L = (data || []) as { id: string; bucket: string; path: string }[], r: Record<string, string> = {};
    for (const b of new Set(L.map((x) => x.bucket))) {
      const A = L.filter((x) => x.bucket == b);
      const s = await sb.storage.from(b).createSignedUrls(A.map((x) => x.path), 900);
      if (s.error) throw s.error;
      (s.data || []).forEach((x) => { const a = A.find((y) => y.path == x.path); if (a && x.signedUrl) r[a.id] = x.signedUrl; });
    }
    return resp(r);
  } catch (e) {
    console.log("erro", String((e as Error).message || e));
    return resp({ erro: "falha interna" }, 500);
  }
});
