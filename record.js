// Public track record: every pick, published before the game, with its result. Read-only, no login.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { savedCountry, helpFor } from "./countries.js";

// Uses the app's sign-in, so only signed-in users can see the record (the views refuse anonymous visitors).
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const { c: COUNTRY, z: TZ } = savedCountry();   // set in the app, My account
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x, d = 1) => x == null || !isFinite(x) ? "-" : (x > 0 ? "+" : "") + (x * 100).toFixed(d) + "%";
const units = x => (x > 0 ? "+" : "") + x.toFixed(2);
const day = t => new Date(t).toLocaleDateString("en-AU", { timeZone: TZ, day: "numeric", month: "short" });
const time = t => new Date(t).toLocaleString("en-AU", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const TIER = { GOOD_VALUE: "Good value", LEAN: "Lean", PICK: "Paper pick" };
const MKT = { h2h: "Head to head", totals: "Total points", spreads: "Line", player_points: "Player points" };

let rows = [], pbs = [], tier = "GOOD_VALUE", comp = "all", period = "all", phase = "all", shown = 30;

function filtered() {
  const since = period === "all" ? 0 : Date.now() - Number(period) * 864e5;
  return rows.filter(r => (phase === "all" || r.phase === phase) && (tier === "all" || r.tier === tier) && (comp === "all" || r.competition === comp) && new Date(r.start_time) >= since);
}

function stats(rs) {
  const s = rs.filter(r => r.result === "won" || r.result === "lost");
  const won = s.filter(r => r.result === "won").length;
  const exp = s.reduce((a, r) => a + Number(r.probability || 0), 0);
  const pl = rs.reduce((a, r) => a + Number(r.flat_pl || 0), 0);
  const clv = rs.filter(r => r.closing_price > 1).map(r => r.price / r.closing_price - 1);
  return { n: s.length, won, exp, pl, roi: s.length ? pl / s.length : null,
           clv: clv.length ? clv.reduce((a, b) => a + b, 0) / clv.length : null, beat: clv.length ? clv.filter(x => x > 0.0001).length / clv.length : null,
           same: clv.length ? clv.filter(x => Math.abs(x) <= 0.0001).length / clv.length : null, clvN: clv.length };
}

function chart(rs) {
  const xs = [...rs].filter(r => r.result === "won" || r.result === "lost").sort((a, b) => a.start_time.localeCompare(b.start_time));
  if (xs.length < 2) return `<div class="empty">The chart starts after two settled picks.</div>`;
  let run = 0; const v = [0, ...xs.map(r => (run += Number(r.flat_pl)))];
  const W = 700, H = 190, P = 34, mn = Math.min(0, ...v), mx = Math.max(0, ...v), sp = mx - mn || 1;
  const X = i => P + i / (v.length - 1) * (W - P - 8), Y = y => 10 + (mx - y) / sp * (H - 34);
  const d = v.map((y, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1)).join(" ");
  const col = run >= 0 ? "#34d399" : "#f87171";
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Profit in units over time">
    <line x1="${P}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#22304a" stroke-dasharray="4 4"/>
    <text x="0" y="${Y(mx) + 4}" fill="#8fa1bd" font-size="12">${units(mx)}</text><text x="0" y="${Y(mn) + 4}" fill="#8fa1bd" font-size="12">${units(mn)}</text>
    <text x="${P}" y="${H - 4}" fill="#8fa1bd" font-size="12">${day(xs[0].start_time)}</text><text x="${W}" y="${H - 4}" fill="#8fa1bd" font-size="12" text-anchor="end">${day(xs[xs.length - 1].start_time)}</text>
    <path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${X(v.length - 1)}" cy="${Y(run)}" r="4" fill="${col}"/></svg>
    <div class="muted small" style="margin-top:6px">Profit if $1 went on every pick shown, in units. Now <b class="${run >= 0 ? "won" : "lost"}">${units(run)}</b> after ${xs.length} picks.</div>`;
}

function pbCard() {
  const s = pbs.filter(p => p.result);
  if (!s.length) return `<div class="empty">No Power Ball has finished yet.</div>`;
  const won = s.filter(p => p.result === "won");
  const pl = s.reduce((a, p) => a + (p.result === "won" ? p.combined_price - 1 : -1), 0);
  const exp = s.reduce((a, p) => a + Number(p.true_prob || 0), 0);
  return `<div class="kpis"><div class="kpi"><span>Played</span><b>${s.length}</b></div><div class="kpi"><span>Won</span><b>${won.length}</b><i>expected ${exp.toFixed(2)}</i></div>
    <div class="kpi"><span>$1 each</span><b class="${pl >= 0 ? "won" : "lost"}">${units(pl)}</b></div><div class="kpi"><span>Average price</span><b>${(s.reduce((a, p) => a + Number(p.combined_price), 0) / s.length).toFixed(1)}</b></div></div>
    <div class="muted small" style="margin-top:8px">The daily long shot: 5 or 6 legs at about 20 to 30. It loses most days by design and is shown separately so it can't hide in the main numbers.</div>`;
}

// What actually happened: the player's box line for props, the final score otherwise.
const actual = {};
const n0 = v => v == null ? "-" : Number(v) % 1 ? Number(v).toFixed(1) : String(Number(v));
function actualLine(r) {
  const x = actual[r.rec_id]; if (!x) return "";
  let t;
  if (r.market === "player_points") {
    if (x.played === false) t = "Did not play";
    else if (x.points == null) return "";
    else {
      const over = Number(x.points) > Number(r.line);
      t = `<b>${n0(x.points)} pts</b> (${over ? "over" : "under"} ${n0(r.line)}) · ${n0(x.rebounds)} reb · ${n0(x.assists)} ast · ${n0(x.threes)} 3pm · ${n0(Math.round(x.minutes || 0))} min`;
    }
  } else if (x.home_score != null) {
    t = `Final: ${esc(r.home_team)} <b>${n0(x.home_score)}</b> - <b>${n0(x.away_score)}</b> ${esc(r.away_team)}`;
    if (r.market === "totals") t += ` · total ${n0(Number(x.home_score) + Number(x.away_score))}`;
  } else return "";
  return `<div class="g act">${t}</div>`;
}

function render() {
  const rs = filtered(), st = stats(rs);
  const comps = [...new Set(rows.map(r => r.competition))].sort();
  const first = rows.length ? rows.reduce((a, r) => r.published_at < a ? r.published_at : a, rows[0].published_at) : null;
  const chip = (attr, v, cur, t) => `<button class="${v === cur ? "on" : ""}" data-${attr}="${esc(v)}">${esc(t)}</button>`;
  const list = [...rs].sort((a, b) => b.start_time.localeCompare(a.start_time));
  $("#m").innerHTML = `<h1>Sports Edge track record</h1>
    <div class="muted">Every pick is published before the game starts and is never edited or deleted. Wins and losses both stay.${first ? ` Record starts ${esc(day(first))}.` : ""}</div>
    ${rows.some(r => r.phase === "live") ? `<div class="chips">${[["all", "Testing and live"], ["live", "Live only"], ["testing", "Testing only"]].map(([v, t]) => chip("phase", v, phase, t)).join("")}</div>`
      : `<div class="card" style="margin-top:14px;border-color:var(--gold)"><b style="color:var(--gold)">Testing phase.</b> <span class="muted">Every pick so far is from testing, while the models are tuned. The live record starts on the go-live date and is shown separately.</span></div>`}
    <div class="chips">${[["GOOD_VALUE", "Good value"], ["LEAN", "Lean"], ["PICK", "Paper picks"], ["all", "Everything"]].map(([v, t]) => chip("tier", v, tier, t)).join("")}</div>
    <div class="chips">${[["all", "All sports"], ...comps.map(c => [c, c])].map(([v, t]) => chip("comp", v, comp, t)).join("")}</div>
    <div class="chips">${[["all", "All time"], ["30", "30 days"], ["7", "7 days"]].map(([v, t]) => chip("period", v, period, t)).join("")}</div>
    <h2>Results</h2>
    <div class="kpis">
      <div class="kpi"><span>Settled picks</span><b>${st.n}</b></div>
      <div class="kpi"><span>Won</span><b>${st.won}</b><i>${st.n ? `${Math.round(st.won / st.n * 100)}%, expected ${st.exp.toFixed(1)}` : "-"}</i></div>
      <div class="kpi"><span>Return per $1</span><b class="${(st.roi || 0) >= 0 ? "won" : "lost"}">${pct(st.roi)}</b><i>${units(st.pl)} units</i></div>
      <div class="kpi"><span>Beat closing price</span><b>${st.beat == null ? "-" : Math.round(st.beat * 100) + "%"}</b><i>${st.clvN ? `${Math.round(st.same * 100)}% matched · average ${pct(st.clv)}` : "no closing prices yet"}</i></div></div>
    <div class="muted small" style="margin-top:8px">Beating the closing price is the best early sign of a real edge: it means the price we took was better than the market's final verdict. Results swing a lot over small numbers of picks.</div>
    <h2>Profit over time</h2><div class="card">${chart(rs)}</div>
    <h2>Power Ball</h2><div class="card">${pbCard()}</div>
    <h2>Every pick</h2><div class="card">${list.length ? list.slice(0, shown).map(r => `<div class="pick"><div style="min-width:0">
        <div class="sel">${esc(r.selection)}${r.line != null && r.market !== "h2h" ? " " + esc(r.market === "spreads" && r.line > 0 ? "+" + r.line : r.line) : ""}<span class="tag ${r.tier}">${esc(TIER[r.tier] || r.tier)}</span></div>
        <div class="g">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(MKT[r.market] || r.market)}</div>
        <div class="g">Published ${esc(time(r.published_at))}, game ${esc(time(r.start_time))}</div>${actualLine(r)}</div>
      <div class="r"><div><b>${Number(r.price).toFixed(2)}</b> <span class="muted small">fair ${r.fair_price ? Number(r.fair_price).toFixed(2) : "-"}</span></div>
        <div class="${esc(r.result)}" style="font-weight:700">${r.result === "won" ? "Won " + units(Number(r.flat_pl)) : r.result === "lost" ? "Lost −1.00" : "Void"}</div>
        ${r.closing_price ? `<div class="muted small">closed ${Number(r.closing_price).toFixed(2)}</div>` : ""}</div></div>`).join("")
        + (list.length > shown ? `<button class="btn ghost" id="more">Show more (${list.length - shown} left)</button>` : "")
      : `<div class="empty">No settled picks for this filter yet.</div>`}</div>
    <a class="btn ghost" href="./">Open the app</a>
    <footer><p>How it works: for each game we build a fair price from the sharpest bookmakers with their margin removed, then flag bookie prices that beat it. "Good value" means at least 3% better than fair. Lean is 0 to 3%. Paper picks are tracked but not recommended.</p>
      <p>This is information, not financial advice. Past results don't predict future results. Betting is for people 18 and over. Only bet what you can afford to lose.</p>
<p>Gambling help: ${(h => `${h.tel ? `${esc(h.n)} <a href="tel:${h.tel.replace(/[^0-9+]/g, "")}">${esc(h.tel)}</a> or ` : ""}<a href="${h.url}" rel="noopener">${esc(new URL(h.url).hostname.replace(/^www\./, ""))}</a>.${h.ex ? ` <a href="${h.ex[1]}" rel="noopener">${esc(h.ex[0])}</a>.` : ""}`)(helpFor(COUNTRY))}</p></footer>`;
  document.querySelectorAll("[data-tier]").forEach(b => b.onclick = () => { tier = b.dataset.tier; shown = 30; render(); });
  document.querySelectorAll("[data-comp]").forEach(b => b.onclick = () => { comp = b.dataset.comp; shown = 30; render(); });
  document.querySelectorAll("[data-phase]").forEach(b => b.onclick = () => { phase = b.dataset.phase; shown = 30; render(); });
  document.querySelectorAll("[data-period]").forEach(b => b.onclick = () => { period = b.dataset.period; shown = 30; render(); });
  const more = $("#more"); if (more) more.onclick = () => { shown += 50; render(); };
}

(async () => {
  const own = await sb.rpc("is_owner");
  if (own.error || own.data !== true) { $("#m").innerHTML = `<h1>Sports Edge track record</h1><div class="empty">This page is for the admin only. Sign in to the app as the admin, then open this page again.</div><a class="btn" href="./">Open the app</a>`; return; }
  const [r, p, a] = await Promise.all([
    sb.from("v_public_record").select("*").order("start_time", { ascending: false }).limit(5000),
    sb.from("v_public_powerball").select("*").order("published_at", { ascending: false }).limit(500),
    Promise.resolve(sb.from("v_rec_actuals").select("*").limit(5000)).then(x => x.error ? { data: [] } : x),
  ]);
  if (r.error) { $("#m").innerHTML = `<h1>Sports Edge track record</h1><div class="empty">The track record is private for now. Sign in to the app as the admin, then open this page again.</div><a class="btn" href="./">Open the app</a>`; return; }
  rows = r.data || []; pbs = (p.data || []);
  (a.data || []).forEach(x => { actual[x.rec_id] = x; });
  render();
})();
