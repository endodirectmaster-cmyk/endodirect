// gravar-diretriz — modos do banco de casos do OSCE (23/12/2026): "imagem" (Storage) e "caso" (tabela osce_casos).
// O caso entra SEMPRE como rascunho, inclusive quando troca o conteúdo de um caso já aprovado: conteúdo clínico novo
// volta para o professor aprovar. Caso idêntico ao gravado não muda nada (nem a aprovação).
// Entre usos a função fica no 410: TOKEN_SHA e PRAZO são trocados a cada ativação.
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";

const TOKEN_SHA = "__TOKEN_SHA__";
const PRAZO = __PRAZO__;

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
  if (typeof b?.token !== "string" || (await sha256(new TextEncoder().encode(b.token))) !== TOKEN_SHA) return new Response("auth", { status: 401 });

  if (b.modo === "imagem") {
    if (!/^[a-z0-9-]{3,80}-\d{1,2}-[0-9a-f]{8}\.jpg$/.test(String(b.nome))) return new Response("nome", { status: 400 });
    const bin = Uint8Array.from(atob(String(b.base64 || "")), (c) => c.charCodeAt(0));
    if (bin.length < 2000 || bin.length > 3_000_000 || bin[0] !== 0xff || bin[1] !== 0xd8) return new Response("jpeg", { status: 400 });
    const base = Deno.env.get("SUPABASE_URL")!, key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const r = await fetch(`${base}/storage/v1/object/endodirect-assets/osce/${b.nome}`, { method: "POST",
      headers: { Authorization: "Bearer " + key, apikey: key, "content-type": "image/jpeg", "cache-control": "31536000", "x-upsert": "true" }, body: bin });
    return j({ ok: r.ok, status: r.status, nome: b.nome, bytes: bin.length, sha256: await sha256(bin) }, r.ok ? 200 : 502);
  }

  if (b.modo === "caso") {
    const c = b.caso;
    if (!c || typeof c !== "object" || !Array.isArray(c.etapas) || !/^[a-z0-9-]{3,80}$/.test(String(c.id))) return new Response("caso", { status: 400 });
    const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
    const txt = JSON.stringify(c);
    try {
      const out = await sql.begin(async (tx: any) => {
        const [antes] = await tx`select status, (caso = ((${txt}::text)::jsonb)) as igual from public.osce_casos where id = ${c.id} for update`;
        if (antes?.igual) return { ok: true, id: c.id, situacao: "igual", status: antes.status };
        if (b.ensaio) return { ok: true, id: c.id, situacao: antes ? "trocaria" : "entraria", status: antes?.status ?? null };
        if (antes) {
          await tx`insert into public.endodirect_tarefa_cc_bkp (etapa, chave, antes, md5_antes, motivo)
                   select 'osce_caso', id, to_jsonb(o), md5(caso::text), 'antes de trocar o conteúdo do caso' from public.osce_casos o where id = ${c.id}`;
          await tx`update public.osce_casos set sub = ${c.sub}, tema = ${c.tema}, titulo = ${c.titulo}, caso = ((${txt}::text)::jsonb),
                   status = 'rascunho', aprovado_em = null, atualizado_em = now() where id = ${c.id}`;
        } else {
          await tx`insert into public.osce_casos (id, sub, tema, titulo, caso) values (${c.id}, ${c.sub}, ${c.tema}, ${c.titulo}, ((${txt}::text)::jsonb))`;
        }
        const [dep] = await tx`select jsonb_typeof(caso) as tipo, (caso = ((${txt}::text)::jsonb)) as igual, status, jsonb_array_length(caso->'etapas') as etapas from public.osce_casos where id = ${c.id}`;
        if (dep.tipo !== "object" || !dep.igual || Number(dep.etapas) !== c.etapas.length) throw new Error("conferencia");
        return { ok: true, id: c.id, situacao: antes ? "trocado" : "novo", status: dep.status, etapas: Number(dep.etapas) };
      });
      return j(out);
    } catch (e) { return j({ ok: false, id: c.id, erro: String((e as Error)?.message || e).slice(0, 300) }, 500); }
    finally { await sql.end(); }
  }
  return new Response("modo", { status: 400 });
});
