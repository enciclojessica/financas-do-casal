const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const clean = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const num = (s: string) => parseFloat(s.replace(/\./g, "").replace(",", "."));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { url } = await req.json();
    const u = new URL(String(url));
    if (!/(^|\.)fazenda\.sp\.gov\.br$/.test(u.hostname) && !/(^|\.)sefaz\.[a-z]{2}\.gov\.br$/.test(u.hostname)) {
      return new Response(JSON.stringify({ error: "Esse QR code não é de nota fiscal." }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    }
    const r = await fetch(u.toString(), { headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36", "Accept-Language": "pt-BR" } });
    const html = await r.text();
    let total = NaN;
    const m1 = html.match(/Valor a pagar R\$:?\s*<\/label>\s*<span[^>]*>\s*([\d.,]+)/i) || html.match(/class="[^"]*totalNumb[^"]*txtMax[^"]*"[^>]*>\s*([\d.,]+)/i) || html.match(/Valor total R\$:?\s*<\/label>\s*<span[^>]*>\s*([\d.,]+)/i) || html.match(/Valor a pagar[^<]*<\/[^>]+>\s*<[^>]+>\s*([\d.,]+)/i);
    if (m1) total = num(m1[1]);
    let store = "";
    const m2 = html.match(/id="u20"[^>]*>([\s\S]*?)<\/div>/i) || html.match(/class="txtTopo"[^>]*>([\s\S]*?)<\/div>/i);
    if (m2) store = clean(m2[1]);
    let date = "";
    const m3 = html.match(/Emiss[ãa]o:\s*<\/strong>\s*(\d{2})\/(\d{2})\/(\d{4})/i) || html.match(/(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}:\d{2}/);
    if (m3) date = `${m3[3]}-${m3[2]}-${m3[1]}`;
    const items = [...html.matchAll(/class="txtTit2?"[^>]*>([^<]+)</g)].map((x) => clean(x[1])).slice(0, 40);
    if (!(total > 0)) console.log("nfce-falhou", r.status, u.hostname + u.pathname, html.length, clean(html).slice(0, 600));
    if (!(total > 0)) return new Response(JSON.stringify({ error: "Não consegui ler o valor da nota no site da SEFAZ.", status: r.status }), { status: 422, headers: { ...cors, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ total, store, date, items }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Não consegui consultar a nota: " + String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
