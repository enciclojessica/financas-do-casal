import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let cfg: Record<string, string> | null = null;
async function conf() {
  if (!cfg) {
    const { data, error } = await sb.rpc("push_config");
    if (error) throw error;
    cfg = data;
    webpush.setVapidDetails("https://financas-do-casal-eta.vercel.app", cfg!.vapid_public, cfg!.vapid_private);
  }
  return cfg!;
}
const brl = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const dim = (y: number, m: number) => new Date(y, m, 0).getDate();

async function send(userIds: string[], title: string, body: string, tag: string) {
  if (!userIds.length) return 0;
  const { data: subs } = await sb.from("push_subs").select("*").in("user_id", userIds);
  let n = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, tag }));
      n++;
    } catch (e) {
      const code = (e as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) await sb.from("push_subs").delete().eq("id", s.id);
    }
  }
  return n;
}

async function onTx(id: string) {
  const { data: t } = await sb.from("transactions").select("*").eq("id", id).single();
  if (!t) return 0;
  const { data: ms } = await sb.from("members").select("*").eq("household_id", t.household_id);
  const { data: hh } = await sb.from("households").select("alert_over").eq("id", t.household_id).single();
  const actor = t.created_by || t.paid_by;
  const who = ms?.find((m) => m.user_id === actor)?.display_name || "Alguém";
  let cat = "";
  if (t.category_id) {
    const { data: c } = await sb.from("categories").select("name,icon").eq("id", t.category_id).single();
    if (c) cat = `${c.icon} ${c.name}`;
  }
  const total = t.inst_total ? +t.amount * t.inst_total : +t.amount;
  const lim = hh?.alert_over ? +hh.alert_over : 0;
  const over = t.kind === "despesa" && lim > 0 && total >= lim;
  let odd = 0;
  if (t.kind === "despesa" && t.category_id && total >= 50) {
    const since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    const { data: past } = await sb.from("transactions").select("amount,inst_total").eq("category_id", t.category_id).eq("kind", "despesa").is("bill_id", null).neq("id", t.id).gte("occurred_on", since).limit(200);
    const vals = (past || []).map((x) => x.inst_total ? +x.amount * x.inst_total : +x.amount);
    if (vals.length >= 3) { const avg = vals.reduce((a, v) => a + v, 0) / vals.length; if (total >= 2 * avg) odd = total / avg; }
  }
  const to = (ms || []).filter((m) => m.user_id !== actor && (m.notify === "todos" || (m.notify === "combinado" && (over || odd)))).map((m) => m.user_id);
  const title = t.kind === "receita" ? `${who} lançou uma entrada` : over ? `${who} passou do combinado` : odd ? `Gasto fora do padrão` : `${who} lançou um gasto`;
  const body = `${odd && !over ? `${who} lançou ` : ""}${brl(total)}${t.inst_total ? ` em ${t.inst_total}x` : ""}${cat ? ` em ${cat}` : ""}${t.description ? `: ${t.description}` : ""}${over ? `. Combinado: avisar acima de ${brl(lim)}.` : ""}${odd ? `. É ${odd >= 2.95 ? Math.round(odd) + " vezes o normal" : "o dobro do normal"} nessa categoria.` : ""}`;
  let n = await send(to, title, body, "tx-" + id);
  if (t.card_id && t.kind === "despesa") {
    const { data: c } = await sb.from("cards").select("*").eq("id", t.card_id).single();
    const cap = c?.monthly_cap ? +c.monthly_cap : 0;
    if (cap > 0) {
      const m0 = t.occurred_on.slice(0, 8) + "01";
      const [y, m] = m0.split("-").map(Number);
      const next = m === 12 ? ymd(y + 1, 1, 1) : ymd(y, m + 1, 1);
      const { data: ft } = await sb.from("transactions").select("amount").eq("card_id", t.card_id).gte("occurred_on", m0).lt("occurred_on", next);
      const sum = (ft || []).reduce((a, x) => a + +x.amount, 0);
      const before = sum - +t.amount;
      const all = (ms || []).filter((x) => x.notify !== "nada").map((x) => x.user_id);
      if (sum > cap && before <= cap) n += await send(all, `Fatura do ${c.name} passou do teto`, `Já soma ${brl(sum)}. O teto combinado é ${brl(cap)}.`, "cap-" + t.card_id + m0);
      else if (sum >= cap * 0.8 && before < cap * 0.8) n += await send(all, `Fatura do ${c.name} chegando no teto`, `Já soma ${brl(sum)} de ${brl(cap)}. Ainda cabe ${brl(cap - sum)}.`, "cap80-" + t.card_id + m0);
    }
  }
  return n;
}

async function daily() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
  const days = [d0, d1].map((d) => ({ y: d.getFullYear(), m: d.getMonth() + 1, s: ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()) }));
  const { data: hhs } = await sb.from("households").select("id");
  let sent = 0;
  for (const h of hhs || []) {
    const { data: ms } = await sb.from("members").select("*").eq("household_id", h.id);
    const to = (ms || []).filter((m) => m.notify !== "nada").map((m) => m.user_id);
    if (!to.length) continue;
    const lines: string[] = [];
    const { data: bills } = await sb.from("bills").select("*").eq("household_id", h.id);
    for (const [i, dd] of days.entries()) {
      const mStart = ymd(dd.y, dd.m, 1);
      for (const b of bills || []) {
        const [sy, sm] = b.start_month.split("-").map(Number);
        const idx = (dd.y - sy) * 12 + (dd.m - sm);
        if (idx < 0 || !b.active || b.card_id || (b.kind === "parcelada" && idx >= b.installments) || (b.kind === "anual" && idx % 12 !== 0)) continue;
        if (ymd(dd.y, dd.m, Math.min(b.due_day, dim(dd.y, dd.m))) !== dd.s) continue;
        const { count } = await sb.from("transactions").select("id", { count: "exact", head: true }).eq("bill_id", b.id).eq("bill_month", mStart);
        if (!count) lines.push(`${b.name} (${brl(b.amount)}) vence ${i ? "amanhã" : "hoje"}`);
      }
      const { data: cards } = await sb.from("cards").select("*").eq("household_id", h.id).eq("active", true);
      for (const c of cards || []) {
        if (ymd(dd.y, dd.m, Math.min(c.due_day, dim(dd.y, dd.m))) !== dd.s) continue;
        const next = dd.m === 12 ? ymd(dd.y + 1, 1, 1) : ymd(dd.y, dd.m + 1, 1);
        const { data: tx } = await sb.from("transactions").select("amount").eq("card_id", c.id).gte("occurred_on", mStart).lt("occurred_on", next);
        const tot = (tx || []).reduce((a, t) => a + +t.amount, 0);
        if (!tot) continue;
        const { count } = await sb.from("card_payments").select("id", { count: "exact", head: true }).eq("card_id", c.id).eq("month", mStart);
        if (!count) lines.push(`Fatura ${c.name} (${brl(tot)}) vence ${i ? "amanhã" : "hoje"}`);
      }
    }
    if (lines.length) sent += await send(to, lines.length === 1 ? "Conta vencendo" : `${lines.length} contas vencendo`, lines.join(". ") + ".", "venc-" + days[0].s);
    if (d0.getDate() === 1) {
      const pm = d0.getMonth() === 0 ? 11 : d0.getMonth() - 1;
      sent += await send(to, `Como foi ${MONTHS[pm]}`, "A retrospectiva do mês está pronta no app.", "retro-" + days[0].s);
    }
  }
  return sent;
}

async function onComment(id: string) {
  const { data: c } = await sb.from("tx_comments").select("*").eq("id", id).single();
  if (!c) return 0;
  const { data: t } = await sb.from("transactions").select("amount,description,kind").eq("id", c.tx_id).single();
  const { data: ms } = await sb.from("members").select("*").eq("household_id", c.household_id);
  const who = ms?.find((m) => m.user_id === c.user_id)?.display_name || "Alguém";
  const to = (ms || []).filter((m) => m.user_id !== c.user_id && m.notify !== "nada").map((m) => m.user_id);
  const about = t ? `${t.description || (t.kind === "receita" ? "entrada" : "gasto")} de ${brl(+t.amount)}` : "um lançamento";
  return await send(to, `${who} comentou`, `“${c.body}” em ${about}`, "c-" + c.tx_id);
}

async function remind() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const since = new Date(Date.now() - (now.getHours() * 60 + now.getMinutes()) * 60000).toISOString();
  const { data: hhs } = await sb.from("households").select("id");
  let sent = 0;
  for (const h of hhs || []) {
    const { count } = await sb.from("transactions").select("id", { count: "exact", head: true }).eq("household_id", h.id).gte("created_at", since).is("bill_id", null).is("income_id", null);
    if (count) continue;
    const { data: ms } = await sb.from("members").select("*").eq("household_id", h.id);
    const to = (ms || []).filter((m) => m.remind !== false && m.notify !== "nada").map((m) => m.user_id);
    sent += await send(to, "Esqueceram de lançar algo hoje?", "Ninguém lançou nada hoje. Se teve gasto, leva um minuto: escreva rápido, tipo \"mercado 50 va\".", "lembrete");
  }
  return sent;
}

async function hourly() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const dow = now.getDay(), hr = now.getHours();
  const { data: hhs } = await sb.from("households").select("id,week_day,week_hour");
  let sent = 0;
  for (const h of hhs || []) {
    const { data: ms } = await sb.from("members").select("*").eq("household_id", h.id);
    const base = (ms || []).filter((m) => m.notify !== "nada");
    if (h.week_day === dow && h.week_hour === hr) sent += await send(base.map((m) => m.user_id), "Hora do nosso momento", "10 minutos juntas para olhar a semana. Abram o app e toquem em Começar.", "momento");
    if (dow === 0 && hr === 20) {
      const to = base.filter((m) => m.weekly !== false).map((m) => m.user_id);
      if (!to.length) continue;
      const z = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
      const s6 = new Date(now); s6.setDate(s6.getDate() - 6); const d6 = ymd(s6.getFullYear(), s6.getMonth() + 1, s6.getDate());
      const { data: tx } = await sb.from("transactions").select("amount,wallet,purchased_on,occurred_on,bill_id,inst_n").eq("household_id", h.id).eq("kind", "despesa").or(`occurred_on.gte.${d6},purchased_on.gte.${d6}`);
      // vale o dia em que o gasto foi feito, não o dia em que foi lançado
      const feito = (t: any) => t.purchased_on || t.occurred_on;
      const out = (tx || []).filter((t) => !t.bill_id && (!t.inst_n || t.inst_n === 1) && feito(t) >= d6 && feito(t) <= z).reduce((s, t) => s + +t.amount, 0);
      const { data: bills } = await sb.from("bills").select("*").eq("household_id", h.id).eq("active", true).is("card_id", null);
      const n1 = new Date(now); n1.setDate(n1.getDate() + 1); const n7 = new Date(now); n7.setDate(n7.getDate() + 7);
      let due = 0, dueN = 0;
      for (let d = new Date(n1); d <= n7; d.setDate(d.getDate() + 1)) {
        const y = d.getFullYear(), m = d.getMonth() + 1;
        for (const b of bills || []) {
          const [sy, sm] = b.start_month.split("-").map(Number); const idx = (y - sy) * 12 + (m - sm);
          if (idx < 0 || (b.kind === "parcelada" && idx >= b.installments) || (b.kind === "anual" && idx % 12 !== 0)) continue;
          if (Math.min(b.due_day, dim(y, m)) === d.getDate()) { due += +b.amount; dueN++; }
        }
      }
      sent += await send(to, "Resumo da semana", `Nos últimos 7 dias saíram ${brl(out)}.${dueN ? ` Na próxima semana vencem ${dueN} conta${dueN > 1 ? "s" : ""}, ${brl(due)} no total.` : " Nenhuma conta vence na próxima semana."}`, "domingo-" + z);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  try {
    const c = await conf();
    if (req.headers.get("x-hook") !== c.hook) return new Response("no", { status: 401 });
    const body = await req.json();
    const n = body.type === "tx" ? await onTx(body.id) : body.type === "daily" ? await daily() : body.type === "comment" ? await onComment(body.id) : body.type === "lembrete" ? await remind() : body.type === "hourly" ? await hourly() : body.type === "test" ? await send([body.user], "Avisos ligados", "É assim que os avisos do A Duas vão aparecer.", "test") : 0;
    return new Response(JSON.stringify({ sent: n }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
