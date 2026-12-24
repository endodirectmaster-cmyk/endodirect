// gravar-diretriz, modo de carga (23/12/2026). "linha": guarda um JSON na tabela de espera endodirect_carga_espera
// (RLS ligado, sem policy). "imagem": sobe um JPEG ao Storage. Nada aqui toca no payload nem em osce_casos:
// a gravação de verdade é feita depois, por SQL, com backup, guarda e conferência.
// Entre usos a função fica no 410: TOKEN_SHA e PRAZO são trocados a cada ativação.
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";
const TOKEN_SHA = "__TOKEN_SHA__";
const PRAZO = __PRAZO__;
const enc = new TextEncoder();
async function sha256(b: Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", b);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
Deno.serve(async (req) => {
  if (Date.now() > PRAZO) return new Response("gone", { status: 410 });
  if (req.method !== "POST") return new Response("method", { status: 405 });
  let b: any;
  try { b = await req.json(); } catch { return new Response("json", { status: 400 }); }
  if (typeof b?.token !== "string" || (await sha256(enc.encode(b.token))) !== TOKEN_SHA) return new Response("auth", { status: 401 });
  if (b.modo === "imagem") {
    if (!/^[a-z0-9-]{3,80}-\d{1,2}-[0-9a-f]{8}\.jpg$/.test(String(b.nome))) return new Response("nome", { status: 400 });
    const bin = Uint8Array.from(atob(String(b.base64 || "")), (c) => c.charCodeAt(0));
    if (bin.length < 2000 || bin.length > 3_000_000 || bin[0] !== 0xff || bin[1] !== 0xd8) return new Response("jpeg", { status: 400 });
    const base = Deno.env.get("SUPABASE_URL")!, key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const r = await fetch(`${base}/storage/v1/object/endodirect-assets/osce/${b.nome}`, { method: "POST",
      headers: { Authorization: "Bearer " + key, apikey: key, "content-type": "image/jpeg", "cache-control": "31536000", "x-upsert": "true" }, body: bin });
    return j({ ok: r.ok, status: r.status, nome: b.nome, bytes: bin.length, sha256: await sha256(bin) }, r.ok ? 200 : 502);
  }
  if (b.modo === "linha") {
    if (!/^[a-z0-9-]{3,60}$/.test(String(b.lote)) || !/^[a-z0-9-]{1,90}$/.test(String(b.chave)) || typeof b.texto !== "string") return new Response("linha", { status: 400 });
    if ((await sha256(enc.encode(b.texto))) !== b.sha) return new Response("sha", { status: 400 });
    const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
    try {
      const [r] = await sql`insert into public.endodirect_carga_espera (lote, chave, dado, sha) values (${b.lote}, ${b.chave}, ((${b.texto}::text)::jsonb), ${b.sha})
        on conflict (lote, chave) do update set dado = excluded.dado, sha = excluded.sha, em = now()
        returning jsonb_typeof(dado) as tipo, md5(dado::text) as md5, length(dado::text) as n, (dado = ((${b.texto}::text)::jsonb)) as igual`;
      if (r.tipo !== "object" || !r.igual) throw new Error("conferencia " + r.tipo);
      return j({ ok: true, chave: b.chave, md5: r.md5, n: Number(r.n) });
    } catch (e) { return j({ ok: false, chave: b.chave, erro: String((e as Error)?.message || e).slice(0, 300) }, 500); }
    finally { await sql.end(); }
  }
  return new Response("modo", { status: 400 });
});
