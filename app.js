import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { BOOKIES, countryName, zonesOf, zoneName, helpFor, helpLine, covered, findCountries, defaultZone, savedCountry, checked } from "./countries.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = s => document.querySelector(s);
const app = $("#app");
// The country and time zone chosen in My account. Every time, day, week and month in the app uses TZ. The engine's own
// schedule stays on Sydney time (SYD): see RUNS.
const SYD = "Australia/Sydney";
let { c: COUNTRY, z: TZ } = savedCountry();
const setCountry = (c, z) => { ({ c: COUNTRY, z: TZ } = checked(c, z)); try { localStorage.setItem("country", JSON.stringify({ c: COUNTRY, z: TZ })); } catch (e) {} };
const helpText = () => `${helpLine(COUNTRY)}. Only bet what you can afford to lose.`;
let tab = "today";
let data = {};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = v => (v == null ? "-" : (v < 0 ? "-$" : "$") + Math.abs(Number(v)).toFixed(2));
const pct = v => (v == null ? "-" : (v > 0 ? "+" : "") + (Number(v) * 100).toFixed(1) + "%");
const odds = v => (v == null ? "-" : Number(v).toFixed(2));
// Within about a day and a half: "Sat 4:00 am". Further away or in the past: "Sat 26 Dec 4:00 am", so a game next
// Saturday can't be read as last Saturday (his question 22/12 about the Christmas Day Knicks v Spurs game).
const when = t => new Date(t).toLocaleString("en-AU", Math.abs(new Date(t) - Date.now()) < 36 * 36e5
  ? { timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit" }
  : { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const whenD = t => new Date(t).toLocaleString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = t => new Date(t).toLocaleDateString("en-AU", { timeZone: TZ, day: "numeric", month: "short" });
const TIER = { GOOD_VALUE: "GOOD VALUE", LEAN: "CLOSE CALL", PICK: "BELOW FAIR", WATCH: "CHECK PRICE", NO_BET: "NO EDGE" };
// Player markets: the box score stat and its short word (same list as STATS in the engine's props.py).
const PSTAT = { player_points: ["pts", "pts"], player_rebounds: ["reb", "reb"], player_assists: ["ast", "ast"], player_threes: ["thr", "threes"] };
const lineTxt = r => r.line == null ? "" : (r.market === "spreads" && r.line > 0 ? " +" : " ") + r.line + (r.market in PSTAT ? " " + PSTAT[r.market][1] : "");
// Sport icons: one monoline set (24px grid, 1.8 stroke) so they match the tab bar instead of mixed emoji.
const SVG = d => `<svg class="si" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SI = {
  ball: SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.2 2.9 3.2 9.9 0 12.8M18.4 5.6c-3.2 2.9-3.2 9.9 0 12.8"/>'),
  soccer: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 7.5V3.2M15.8 10.3l4.3-1.4M14.3 14.7l2.6 3.7M9.7 14.7l-2.6 3.7M8.2 10.3L3.9 8.9"/>'),
  gridiron: SVG('<path d="M4.5 19.5c-1.6-5.4 1.1-11.9 6.4-14.1 2.9-1.2 5.9-1.2 8.6-.4 1.6 5.4-1.1 11.9-6.4 14.1-2.9 1.2-5.9 1.2-8.6.4z"/><path d="M8.5 15.5l7-7M10 11.5l2.5 2.5M12 9.5l2.5 2.5"/>'),
  oval: SVG('<ellipse cx="12" cy="12" rx="9.5" ry="6" transform="rotate(-35 12 12)"/><path d="M7.5 16.5l9-9"/>'),
  flag: SVG('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  all: SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>'),
};
const ICON = { NBA: SI.ball, NBL: SI.ball, EPL: SI.soccer, NFL: SI.gridiron, NRL: SI.oval, AFL: SI.oval, Racing: SI.flag, Mixed: SI.all, Other: SI.all };
const ico = c => `<span class="ico">${ICON[c] || SI.all}</span>`;
// Team badges: three-letter code on a soft circle in the team's colour. No logos (they're trademarks), so no licensing risk.
const TEAMS = {
  "NBA|atlanta hawks": ["ATL", "#e03a3e"],
  "NBA|boston celtics": ["BOS", "#2e9e5b"],
  "NBA|brooklyn nets": ["BKN", "#a7a9ac"],
  "NBA|charlotte hornets": ["CHA", "#00a3b4"],
  "NBA|chicago bulls": ["CHI", "#ce1141"],
  "NBA|cleveland cavaliers": ["CLE", "#b8124c"],
  "NBA|dallas mavericks": ["DAL", "#2f7fd0"],
  "NBA|denver nuggets": ["DEN", "#fec524"],
  "NBA|detroit pistons": ["DET", "#c8102e"],
  "NBA|golden state warriors": ["GSW", "#ffc72c"],
  "NBA|houston rockets": ["HOU", "#ce1141"],
  "NBA|indiana pacers": ["IND", "#fdbb30"],
  "NBA|la clippers": ["LAC", "#e0384a"],
  "NBA|los angeles clippers": ["LAC", "#e0384a"],
  "NBA|los angeles lakers": ["LAL", "#fdb927"],
  "NBA|memphis grizzlies": ["MEM", "#7d97c9"],
  "NBA|miami heat": ["MIA", "#d0103a"],
  "NBA|milwaukee bucks": ["MIL", "#3e9b55"],
  "NBA|minnesota timberwolves": ["MIN", "#78be20"],
  "NBA|new orleans pelicans": ["NOP", "#b4975a"],
  "NBA|new york knicks": ["NYK", "#f58426"],
  "NBA|oklahoma city thunder": ["OKC", "#2b9be0"],
  "NBA|orlando magic": ["ORL", "#2b8fd6"],
  "NBA|philadelphia 76ers": ["PHI", "#2f86d1"],
  "NBA|phoenix suns": ["PHX", "#e56020"],
  "NBA|portland trail blazers": ["POR", "#e03a3e"],
  "NBA|sacramento kings": ["SAC", "#8a5bc2"],
  "NBA|san antonio spurs": ["SAS", "#c4ced4"],
  "NBA|toronto raptors": ["TOR", "#ce1141"],
  "NBA|utah jazz": ["UTA", "#9b7fd4"],
  "NBA|washington wizards": ["WAS", "#e31837"],
  "NBL|adelaide 36ers": ["ADL", "#d52b3c"],
  "NBL|brisbane bullets": ["BRI", "#e35205"],
  "NBL|cairns taipans": ["CNS", "#f58220"],
  "NBL|illawarra hawks": ["ILL", "#d52b3c"],
  "NBL|melbourne united": ["MEL", "#3a7bd5"],
  "NBL|new zealand breakers": ["NZB", "#b0b7c3"],
  "NBL|perth wildcats": ["PER", "#e31837"],
  "NBL|south east melbourne phoenix": ["SEM", "#e2231a"],
  "NBL|s.e. melbourne phoenix": ["SEM", "#e2231a"],
  "NBL|sydney kings": ["SYD", "#8a5bc2"],
  "NBL|tasmania jackjumpers": ["TAS", "#2ea36a"],
  "EPL|arsenal": ["ARS", "#ef0107"],
  "EPL|aston villa": ["AVL", "#95bfe5"],
  "EPL|bournemouth": ["BOU", "#da291c"],
  "EPL|afc bournemouth": ["BOU", "#da291c"],
  "EPL|brentford": ["BRE", "#e30613"],
  "EPL|brighton and hove albion": ["BHA", "#3a7bd5"],
  "EPL|burnley": ["BUR", "#9b2a5e"],
  "EPL|chelsea": ["CHE", "#3a6fd8"],
  "EPL|coventry city": ["COV", "#5bb5e6"],
  "EPL|crystal palace": ["CRY", "#3a6fd8"],
  "EPL|everton": ["EVE", "#3a5fc8"],
  "EPL|fulham": ["FUL", "#cfcfcf"],
  "EPL|ipswich town": ["IPS", "#3a6fd8"],
  "EPL|leeds united": ["LEE", "#ffcd00"],
  "EPL|leicester city": ["LEI", "#3a5fc8"],
  "EPL|liverpool": ["LIV", "#c8102e"],
  "EPL|manchester city": ["MCI", "#6cabdd"],
  "EPL|manchester united": ["MUN", "#da291c"],
  "EPL|middlesbrough": ["MID", "#e21a23"],
  "EPL|newcastle united": ["NEW", "#bdbdbd"],
  "EPL|norwich city": ["NOR", "#fff200"],
  "EPL|nottingham forest": ["NFO", "#dd0000"],
  "EPL|sheffield united": ["SHU", "#ee2737"],
  "EPL|southampton": ["SOU", "#d71920"],
  "EPL|sunderland": ["SUN", "#eb172b"],
  "EPL|tottenham hotspur": ["TOT", "#d9d9d9"],
  "EPL|west bromwich albion": ["WBA", "#5a6fc8"],
  "EPL|west ham united": ["WHU", "#a3304b"],
  "EPL|wolverhampton wanderers": ["WOL", "#fdb913"],
  "NFL|arizona cardinals": ["ARI", "#c0304f"],
  "NFL|atlanta falcons": ["ATL", "#c8303f"],
  "NFL|baltimore ravens": ["BAL", "#7a5cc4"],
  "NFL|buffalo bills": ["BUF", "#3d6fd8"],
  "NFL|carolina panthers": ["CAR", "#0085ca"],
  "NFL|chicago bears": ["CHI", "#e0632a"],
  "NFL|cincinnati bengals": ["CIN", "#fb4f14"],
  "NFL|cleveland browns": ["CLE", "#ff3c00"],
  "NFL|dallas cowboys": ["DAL", "#869397"],
  "NFL|denver broncos": ["DEN", "#fb4f14"],
  "NFL|detroit lions": ["DET", "#0076b6"],
  "NFL|green bay packers": ["GB", "#ffb612"],
  "NFL|houston texans": ["HOU", "#c8303f"],
  "NFL|indianapolis colts": ["IND", "#3a6fd8"],
  "NFL|jacksonville jaguars": ["JAX", "#d7a22a"],
  "NFL|kansas city chiefs": ["KC", "#e31837"],
  "NFL|las vegas raiders": ["LV", "#a5acaf"],
  "NFL|los angeles chargers": ["LAC", "#0080c6"],
  "NFL|los angeles rams": ["LAR", "#ffa300"],
  "NFL|miami dolphins": ["MIA", "#00a3ad"],
  "NFL|minnesota vikings": ["MIN", "#8a63c9"],
  "NFL|new england patriots": ["NE", "#c60c30"],
  "NFL|new orleans saints": ["NO", "#d3bc8d"],
  "NFL|new york giants": ["NYG", "#3a6fd8"],
  "NFL|new york jets": ["NYJ", "#18a66b"],
  "NFL|philadelphia eagles": ["PHI", "#2f8f86"],
  "NFL|pittsburgh steelers": ["PIT", "#ffb612"],
  "NFL|san francisco 49ers": ["SF", "#c83232"],
  "NFL|seattle seahawks": ["SEA", "#69be28"],
  "NFL|tampa bay buccaneers": ["TB", "#d50a0a"],
  "NFL|tennessee titans": ["TEN", "#4b92db"],
  "NFL|washington commanders": ["WAS", "#a33c3c"]
};
const teamOf = (comp, name) => {
  const n = String(name || "").toLowerCase().trim(), c = comp === "NBA" || comp === "NBL" || comp === "EPL" || comp === "NFL" ? comp : null;
  if (!n) return null;
  if (c && TEAMS[c + "|" + n]) return TEAMS[c + "|" + n];
  const k = Object.keys(TEAMS).find(k => k.split("|")[1] === n);
  return k ? TEAMS[k] : null;
};
const badge = ([code, col]) => `<span class="ico tb" style="--tc:${col}">${code}</span>`;
// The icon for a pick or leg: the team's badge when the selection is a team, otherwise the sport icon.
const pico = r => { const t = r && (r.market === "h2h" || r.market === "spreads" || !r.market) ? teamOf(r.competition, r.selection) : null; return t ? badge(t) : ico(r.competition); };
const ALL_BOOKS = Object.assign({}, ...Object.values(BOOKIES));   // every country's, so past bets keep their bookie's name
const BOOKS = Object.fromEntries(Object.entries(ALL_BOOKS).map(([k, [n]]) => [k, n]));
const localBooks = (c = COUNTRY) => Object.keys(BOOKIES[c] || {});
// The account to use when nothing else says which one: one from his country, Sportsbet if he has it.
const mainAcct = () => { const xs = ((full && full.accts) || []).map(a => a.account), mine = xs.filter(b => localBooks().includes(b)), ys = mine.length ? mine : xs;
  return !ys.length || ys.includes("sportsbet") ? "sportsbet" : ys[0]; };
const bookName = b => BOOKS[b || "sportsbet"] || b;
// Bookies with a logo file in books/. The logo stands in for the written name; the name stays as the image's alt text
// (screen readers) and replaces the image if the file is missing or doesn't load. To add one: save books/<key>.png, list it here and in sw.js.
const BOOK_LOGO = new Set(["sportsbet", "pointsbetau", "ladbrokes_au", "neds", "tab", "unibet", "betr_au"]);
const bookTag = b => { b = b || "sportsbet"; const n = esc(bookName(b));
  return BOOK_LOGO.has(b) ? `<img class="bklogo" src="books/${b}.png" alt="${n}" title="${n}" width="22" height="22" onerror="this.replaceWith(this.alt)">` : n; };
const recBook = r => (r && r.inputs && r.inputs.book) || "sportsbet";
// Prices at each of his active accounts, best first (older picks only know one price).
const recPrices = r => {
  const p = (r && r.inputs && r.inputs.prices) || { [recBook(r)]: r.sportsbet_price };
  const mine = new Set((data.accts || []).map(a => a.account));
  return Object.entries(p).filter(([b]) => mine.has(b)).sort((a, b) => b[1] - a[1]);
};
const priceAt = (r, b) => { const p = r.inputs && r.inputs.prices; return p ? (p[b] ?? null) : (recBook(r) === b ? r.sportsbet_price : null); };
// A bonus bet's stake is bookmaker credit, not cash.
const cashStake = b => (data.bonusOf && data.bonusOf[b.bet_id]) ? 0 : Number(b.stake);
const BOOK_COL = { sportsbet: "#1d6ef0", pointsbetau: "#e3263b", ladbrokes_au: "#d9262c", neds: "#f47b20", tab: "#00a651", unibet: "#14805e", betr_au: "#7c3aed", playup: "#0ea5e9" };
const bookCol = b => BOOK_COL[b] || "#8fa1bd";
// Each bookie's own site. On iPhone this opens their app if it's installed. We never sign in for him.
const BOOK_URL = Object.fromEntries(Object.entries(ALL_BOOKS).map(([k, [, host]]) => [k, `https://${host}/`]));
// From the home-screen app, iPhone opens links in a sheet on top of the app; x-safari-https opens Safari itself (iOS 17+),
// so he can switch between the app and the bookie. Falls back to a new tab elsewhere.
const IOS_APP = navigator.standalone === true;
const bookHref = b => IOS_APP ? BOOK_URL[b].replace(/^https:/, "x-safari-https:") : BOOK_URL[b];
const bookLink = (b, txt) => BOOK_URL[b] ? `<a class="openbk" href="${bookHref(b)}" target="_blank" rel="noopener">${esc(txt || "Open " + bookName(b))} ↗</a>` : "";
// Win chance ring.
const ring = p => { if (p == null || isNaN(p)) return ""; const r = 19, c = 2 * Math.PI * r, col = p >= 0.6 ? "var(--good)" : p >= 0.4 ? "var(--lean)" : "var(--pick)";
  return `<div class="ring" title="Win chance"><svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" stroke="#22304a" stroke-width="5" fill="none"/>
    <circle class="fg" cx="23" cy="23" r="${r}" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}" data-off="${(c * (1 - p)).toFixed(1)}"/></svg><b>${Math.round(p * 100)}%</b></div>`; };
// "Tips in 2h 10m" for a start time.
const tipIn = t => { const m = Math.round((new Date(t) - Date.now()) / 60000); if (m <= 0) return `<span class="tip"><span class="dot"></span>Started</span>`;
  const txt = m < 60 ? `${m}m` : m < 60 * 24 ? `${Math.floor(m / 60)}h ${m % 60}m` : when(t);
  return `<span class="tip${m <= 90 ? " soon" : ""}"><span class="dot"></span>${m < 60 * 24 ? "Starts in " + txt : txt}</span>`; };
// Small SVG line for a series of numbers.
function sparkline(vals, w = 120, h = 40) {
  if (vals.length < 2) return "";
  const mn = Math.min(0, ...vals), mx = Math.max(0, ...vals), sp = mx - mn || 1;
  const pts = vals.map((v, i) => [i / (vals.length - 1) * w, h - 3 - (v - mn) / sp * (h - 6)]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const up = vals[vals.length - 1] >= 0, col = up ? "#34d399" : "#f87171";
  return `<svg class="spark" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${w} ${h} L0 ${h} Z" fill="url(#sg)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
const mkt = m => ({ h2h: "Head to head", spreads: "Line", totals: "Total points", player_points: "Player points", player_rebounds: "Player rebounds", player_assists: "Player assists", player_threes: "Player threes" }[m] || m);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded) { reloaded = true; reloadApp(); } });
}
// An installed iPhone app is resumed, not reopened, so it can sit on old code for days. Compare this code's version
// with the one on the site when he pulls to refresh or comes back to the app, and reload when they differ.
const APP_V = "edge-v154";   // same as CACHE in sw.js: change both (the smoke test checks)
const sheetOpen = () => $("#sheetbg").style.display === "flex";
// Never reload over an open sheet: he may be halfway through logging a bet.
function reloadApp() { if (sheetOpen()) setTimeout(reloadApp, 1000); else location.reload(); }
// True when a new version was found and is loading. auto: at most one try per version, in case the site is still publishing.
async function updateApp(auto) {
  let v = null;
  try {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 5000);
    v = ((await (await fetch("sw.js", { cache: "no-store", signal: ac.signal })).text()).match(/CACHE = "([^"]+)"/) || [])[1];
    clearTimeout(tm);
  } catch (e) { return false; }   // offline: keep what's running
  const num = x => Number(x.replace(/\D/g, ""));
  if (!v || num(v) <= num(APP_V) || (auto && (sheetOpen() || sessionStorage.getItem("triedV") === v))) return false;
  sessionStorage.setItem("triedV", v);
  toast("New version found. Updating the app…");
  try { const g = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (g) g.update().catch(() => {}); } catch (e) { /* the reload below still gets it */ }
  setTimeout(reloadApp, 1500);
  return true;
}

// Stake styles: [multiplier on the engine's quarter-Kelly stake, cap as a share of balance]. Same as the engine's config.
let pendingAlert = location.hash.startsWith("#alert=") ? location.hash : null;   // a phone alert opened the app
// A small grey note beside a heading saying how often that part changes.
const cad = t => `<span class="cad">${t}</span>`;
const MIN_STAKE = 0.5;   // the bookies' smallest bet
let limitLeft = Infinity; // loss limit left this month if every open cash bet lost
// Suggested stake: at least the bookie minimum, never more than what's left of the loss limit (0 when under the minimum).
const capStake = (x, left = limitLeft) => { const v = Math.min(Math.max(MIN_STAKE, x), Math.floor(left * 100 + 1e-6) / 100); return v >= MIN_STAKE ? v : 0; };
let spareRoom = Infinity;   // what's left of the loss limit after the Good value stakes on Today
// Good value stakes share what's left of the loss limit, best value first, so together they never go over it (26/12).
// Only picks that show a stake take a share: not ones already bet, hidden, started, or waiting on a price or news check.
function shareRoom() {
  const now = Date.now(), hid = hiddenRecs(); spareRoom = limitLeft;
  full.today.filter(r => r.fullStake > 0).sort((a, b) => b.ev - a.ev).forEach(r => {
    if (full.soloOf[r.rec_id] || hid[r.rec_id] !== undefined || !legReady(r) || new Date(r.start_time).getTime() <= now) { r.suggested_stake = capStake(r.fullStake); return; }
    r.suggested_stake = capStake(r.fullStake, spareRoom); spareRoom -= r.suggested_stake; });
}
const noRoom = () => limitLeft < MIN_STAKE;   // the loss limit is used up, or would be if the open bets lost: suggest no cash bets
const STYLES = { aggressive: [1, .20], standard: [.5, .10], cautious: [.25, .05] };
const TABS = ["today", "bets", "results", "account", "record"];
let isAdmin = false;   // the owner sees the Admin tab: the whole system's record and the go-live tests
let slideDir = "", counted = false;
// The sides of bets saved on this phone, kept until the game starts, so a saved pick leaves Today at once
// (even before the database answers) and a later scan's copy of it doesn't come back.
const sideKey = x => `${x.event_id}|${x.market}|${x.selection}`;
// An open bet (single, or any leg of a multi) on the other side of this pick, or null (his choice 24/12, after the app
// suggested the Knicks while the Spurs were in his multi). The other team in the same game counts whether it's head to
// head or a line; over against under counts for the same total or the same player. The engine has the same rule (engine/clash.py).
const clashSide = x => { const m = x.market || "h2h", s = String(x.selection || "").trim();   // Power Ball legs come without a market
  if (m === "h2h" || m === "spreads") return ["team", s];
  const k = s.match(/^(.*?)\s*(over|under)$/i); return k ? [m + "|" + k[1].toLowerCase(), k[2].toLowerCase()] : null; };
const sameGame = (a, b) => a.event_id && b.event_id ? a.event_id === b.event_id : a.home_team === b.home_team && a.away_team === b.away_team && +new Date(a.start_time) === +new Date(b.start_time);
function clashOf(r) {
  const a = r && clashSide(r); if (!a) return null;
  return ((full && full.openLegs) || []).find(l => { const b = !l.void_reason && sameGame(l, r) && clashSide(l); return b && b[0] === a[0] && b[1] !== a[1]; }) || null;
}
// Two open legs that can't both win. Lines matter: Knicks +8 and Spurs to win can both come in, so can Over 210 and Under 220.
function cantBothWin(a, b) {
  const x = clashSide(a), y = clashSide(b); if (!x || !y || a.void_reason || b.void_reason || !sameGame(a, b) || x[0] !== y[0] || x[1] === y[1]) return false;
  if (x[0] === "team") return Number(a.line || 0) + Number(b.line || 0) <= 0;
  const [over, under] = x[1] === "over" ? [a, b] : [b, a]; return Number(over.line) >= Number(under.line);
}
// The best the open bets can do: { back } = cash paid out, { win } = that less the cash staked, { split } = some can't win together,
// so only the better-paying side counts, { dead } = bets with a leg that has already lost: they pay nothing.
// A bonus bet stakes no cash and pays its winnings only. A void leg's price comes off a multi.
function bestCase(bets) {
  const legs = {}; ((full && full.openLegs) || []).forEach(l => (legs[l.bet_id] = legs[l.bet_id] || []).push(l));
  const st = {}; bets.forEach(b => { st[b.bet_id] = (legs[b.bet_id] || []).map(legState); });
  const isDead = b => st[b.bet_id].some(x => x.st === "lost"), alive = bets.filter(b => !isDead(b));
  const price = b => (legs[b.bet_id] || []).reduce((p, l, i) => st[b.bet_id][i].st === "void" && l.price > 1 ? Math.max(1, p / Number(l.price)) : p, Number(b.price));
  const pays = b => Number(b.stake) * (price(b) - (data.bonusOf && data.bonusOf[b.bet_id] ? 1 : 0));
  const against = (a, b) => (legs[a.bet_id] || []).some(x => (legs[b.bet_id] || []).some(y => cantBothWin(x, y)));
  const hit = alive.filter(b => alive.some(c => c !== b && against(b, c))), free = alive.filter(b => !hit.includes(b));
  const best = xs => { if (!xs.length) return 0; const [b, ...rest] = xs, ok = rest.filter(c => !against(b, c));
    const take = pays(b) + best(ok); return ok.length === rest.length ? take : Math.max(take, best(rest)); };
  const back = free.reduce((t, b) => t + pays(b), 0) + best(hit);
  return { back, win: back - bets.reduce((t, b) => t + cashStake(b), 0), split: hit.length > 0, dead: bets.length - alive.length };
}
const clashBet = l => { const b = ((full && full.open) || []).find(x => x.bet_id === l.bet_id), n = ((full && full.openLegs) || []).filter(x => x.bet_id === l.bet_id).length;
  return `${l.selection}${lineTxt(l)}${b && b.bet_type === "powerball" ? " in your Power Ball" : n > 1 ? ` in your ${n}-leg multi` : ""}${b ? ` (${money(b.stake)})` : ""}`; };
const clashNote = r => { const l = clashOf(r); return l ? `<div class="game lost" data-clash style="margin-top:6px">Goes against your open bet: ${esc(clashBet(l))}.</div>` : ""; };
function justPlaced() {
  let h = {}; try { h = JSON.parse(localStorage.getItem("justPlaced") || "{}"); } catch (e) {}
  const now = Date.now(), out = {};
  for (const [k, v] of Object.entries(h)) if (new Date(v.until).getTime() > now) out[k] = v;
  return out;
}
// After logging a bet: mark it placed straight away, close the sheet, then fetch fresh data. Stay on the same tab.
async function savedGo(bid, recs = [], type = "single") {
  recs = recs.filter(Boolean);
  if (full && recs.length) {
    if (type === "single") { const h = justPlaced(); recs.forEach(r => { h[sideKey(r)] = { bet: bid, until: r.start_time }; });
      localStorage.setItem("justPlaced", JSON.stringify(h)); }
    recs.forEach(r => { full.betOf[r.rec_id] = bid; if (type === "single") full.soloOf[r.rec_id] = bid; });
  }
  closeSheet(); render();
  toast(`Saved as ${bid}. It's in My bets.`);
  await load();
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  if (b.dataset.tab === tab) { app.scrollTo({ top: 0, behavior: "smooth" }); return; }
  slideDir = TABS.indexOf(b.dataset.tab) > TABS.indexOf(tab) ? "l" : "r";
  tab = b.dataset.tab; app.scrollTo(0, 0);
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("on", x === b));
  render();
});
$("#sheetbg").onclick = e => { if (e.target.id === "sheetbg") closeSheet(); };

// ---------- sign in ----------
async function start() {
  if (SUPABASE_KEY.startsWith("PASTE")) { app.innerHTML = `<div class="empty">App not configured yet.</div>`; return; }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return signInScreen();
  const { data: ok, error } = await sb.rpc("claim_owner");
  if (error || !ok) { app.innerHTML = `<div class="empty">This account can't see Sports Edge.<br><br><button class="ghost" id="out">Sign out</button></div>`;
    $("#out").onclick = signOut; return; }
  $("#nav").hidden = false;
  await load();
}

function newPasswordSheet() {
  openSheet(`<div class="sel">Choose a new password</div><label>New password (8+ characters)</label><input id="np" type="password" autocomplete="new-password">
    <button class="primary" id="npsave" style="margin-top:12px">Save password</button><div class="err" id="nperr"></div>`);
  $("#npsave").onclick = async () => {
    const pw = $("#np").value;
    if (pw.length < 8) return ($("#nperr").textContent = "At least 8 characters.");
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) return ($("#nperr").textContent = error.message);
    closeSheet(); toast("Password saved. Save it in iPhone Passwords too.");
  };
}
// Sign out on this phone even if the server can't be reached, then show the sign-in screen straight away.
async function signOut() {
  try { await sb.auth.signOut({ scope: "local" }); } catch (e) {}
  Object.keys(localStorage).filter(k => k.startsWith("sb-")).forEach(k => localStorage.removeItem(k));
  try { closeSheet(); } catch (e) {}
  full = null; app.scrollTo(0, 0);
  const m = $("#mini"); if (m) { m.classList.remove("show"); $("#minibal").textContent = ""; }
  signInScreen();
}
function signInScreen(msg = "") {
  $("#nav").hidden = true;
  app.innerHTML = `<div class="signin"><div class="sihead">${LOGO(72)}<h1><span>Sports Edge</span></h1>
    <div class="muted">Bet only when the price is wrong.</div></div>
    <div class="card"><label>Email</label><input id="em" type="email" autocomplete="username" inputmode="email">
    <label>Password</label><input id="pw" type="password" autocomplete="current-password">
    <button class="primary" id="si">Sign in</button>
    <button class="ghost" style="width:100%;margin-top:8px" id="fp">Forgot password?</button>
    <div class="err" id="er">${esc(msg)}</div></div>
    <div class="muted" style="text-align:center;font-size:12px;margin-top:14px">Invite only while in testing. 18+. ${esc(helpLine(COUNTRY))}.</div></div>`;
  const creds = () => ({ email: $("#em").value.trim(), password: $("#pw").value });
  const filled = () => { const c = creds(); if (!c.email || c.password.length < 8) { $("#er").textContent = "Type your email and a password of at least 8 characters first."; return false; } return true; };
  $("#si").onclick = async () => {
    if (!filled()) return;
    const { error } = await sb.auth.signInWithPassword(creds());
    if (error) return ($("#er").textContent = error.message);
    // The reset link can be handled before the listener above exists, so also check the address.
const fromReset = /type=recovery/.test(location.hash + location.search);
start().then(() => { if (fromReset) { history.replaceState(null, "", location.pathname); newPasswordSheet(); } });
  };
  $("#fp").onclick = async () => {
    const email = $("#em").value.trim();
    if (!email) { $("#er").textContent = "Type your email first, then tap Forgot password."; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    $("#er").textContent = error ? error.message : "If that email has an account, a reset link is on its way.";
    $("#er").style.color = error ? "" : "var(--good)";
  };
}

// ---------- data ----------
let P = {};   // settings from the database (v_prefs)
const hiddenSports = () => (P.sports_hidden || "").split(",").map(x => x.trim()).filter(Boolean);
const onBreak = () => P.break_until && new Date(P.break_until) > new Date();

// Alert history (the bell): the phone alerts of the last 14 days, newest first. The badge counts ones not yet seen here.
const newAlerts = () => { const seen = localStorage.getItem("alertsSeen") || "";
  return ((full && full.alerts) || []).filter(a => a.sent_at > seen).length; };
// focus: an alert opened from a phone banner whose item has gone; it's highlighted with the reason.
function alertsSheet(focus) {
  const xs = (full && full.alerts) || [];
  if (xs.length) localStorage.setItem("alertsSeen", xs[0].sent_at);
  const isF = a => focus && a.kind === focus.kind && String(a.ref) === String(focus.ref);
  openSheet(`<div class="row"><div class="sel">Alerts</div><button class="ghost small" style="width:auto;margin:0" id="alno">Done</button></div>
    <div class="muted" style="margin:4px 0 10px;font-size:13px">Every alert sent to your phone in the last 14 days. Tap one to go to it.</div>
    ${xs.length ? xs.map((a, i) => { const live = alertLive(a), why = live ? "" : alertGone(a);
      return `<div class="setrow alrow${isF(a) ? " alfocus" : ""}${live ? " live" : ""}" data-ali="${i}"${live ? ` data-alk="${esc(a.kind)}"` : ""}><div style="min-width:0"><div>${esc(a.title)}</div><div class="game">${esc(a.body)}</div><div class="game">${esc(when(a.sent_at))}${why ? " · " + esc(why) : ""}</div></div>
      ${live ? `<span class="algo">Show ›</span>` : ""}</div>`; }).join("")
      : `<div class="empty">No alerts yet.</div>`}`);
  $("#alno").onclick = () => { closeSheet(); render(); };
  $("#sheet").querySelectorAll(".alrow.live").forEach(row => row.onclick = () => { const a = xs[Number(row.dataset.ali)]; closeSheet(); goAlert(a); });
  const f = $("#sheet .alfocus"); if (f) setTimeout(() => f.scrollIntoView({ block: "center", behavior: "smooth" }), 150);
}
// Why an alert's item isn't on screen any more (shown in the bell).
function alertGone(a) {
  const k = a.kind;
  if (k === "good_value") { const r = alertRec(a); return r && data.soloOf[r.rec_id] ? "placed, it's in My bets" : "gone: the price moved or the game started"; }
  if (k === "powerball") return data.pb.some(r => data.betOf[r.rec_id]) ? "placed, it's in My bets" : "gone: a newer Power Ball replaced it or the games started";
  if (k === "funpick") { const r = alertedPick(a, data.today); return r && data.betOf[r.rec_id] ? "placed, it's in My bets" : "gone: the price moved or the game started"; }
  if (k === "news_leg") return "that bet has settled";
  return "";
}
// The bet a "Check your bet" alert is about: its words start with the bet's id ("BET-20261223-03: ...").
const alertBet = a => (String(a.body || a.ref).match(/^(BET-[\w-]+)/) || [])[1];
// Where an alert points, while it's still current. An alert's ref is the pick key (game|market|side|line), or a rec_id for older ones.
const pickKeyOf = r => `${r.event_id}|${r.market}|${r.selection}|${r.line == null ? "" : String(Number(r.line))}`;
const sideOf = k => String(k).split("|").slice(0, 3).join("|");
function alertRec(a) {
  const xs = data.today || [];
  return xs.find(r => String(r.rec_id) === String(a.ref) || pickKeyOf(r) === a.ref)
    || (String(a.ref).includes("|") ? xs.find(r => sideOf(pickKeyOf(r)) === sideOf(a.ref)) : null);
}
function alertLive(a) {
  const k = a.kind;
  if (k === "good_value") { const r = alertRec(a); return !!r && !data.soloOf[r.rec_id]; }
  if (k === "powerball") return data.pb.length > 0 && !data.pb.some(r => data.betOf[r.rec_id]) && Date.now() - new Date(a.sent_at || 0).getTime() < 36 * 36e5;
  if (k === "funpick") { const r = overUnder(); return !!r && alertedPick(a, [r]) === r; }
  if (k === "news_leg") return data.open.some(b => b.bet_id === alertBet(a));
  return k === "settled" || k === "quiet" || k === "weekly" || (k === "health" && isAdmin);
}
function goTab(t) { const b = $(`#nav [data-tab=${t}]`); sport = "all"; if (tab !== t && b) b.click(); else render(); }
function goAlert(a) {
  // A tapped phone alert only carries its kind and ref: get its words from the alert history.
  a = (full.alerts || []).find(x => x.kind === a.kind && String(x.ref) === String(a.ref)) || a;
  const k = a.kind;
  const find = sel => typeof sel === "string" ? app.querySelector(sel) : sel();
  const scrollTo = (sel, open) => { setTimeout(() => { const c = find(sel);
    if (c) { if (open && c.classList.contains("card")) c.classList.add("open"); c.scrollIntoView({ behavior: "smooth", block: "center" });
      c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); } }, 120);
    // Check again once things settle: if a refresh redrew the page, open it and bring it back into view.
    setTimeout(() => { const c = find(sel); if (!c) return; if (open && c.classList.contains("card")) c.classList.add("open");
      const r = c.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 70) c.scrollIntoView({ behavior: "smooth", block: "center" }); }, 900); };
  if (k === "good_value") {
    const r = alertRec(a);
    if (!r) return alertsSheet(a);
    if (data.soloOf[r.rec_id]) { goTab("bets"); return toast("You've already placed this one. It's in My bets."); }
    noStakeOpen = true; goTab("today");
    return scrollTo(`.card[data-rec="${r.rec_id}"]`, true);
  }
  if (k === "powerball" || k === "funpick") {
    if (k === "powerball" && data.pb.some(r => data.betOf[r.rec_id])) { goTab("bets"); return toast("You've placed today's Power Ball. It's in My bets."); }
    if (!alertLive(a)) return alertsSheet(a);
    if (k === "funpick") { goTab("today"); return scrollTo("#ou"); }
    funOpen = true; goTab("today");
    return scrollTo(() => { const b = $("#placepb") || $("#pbnoroom"); return b && b.closest(".card"); });
  }
  if (k === "news_leg") {   // late news on an open bet: go to that bet
    if (!alertLive(a)) return alertsSheet(a);
    goTab("bets"); return scrollTo(`.card[data-open="${alertBet(a)}"]`);
  }
  if (k === "settled") {   // open the drop-down that holds the bet, then go to it
    const b = data.results.find(x => x.bet_id === a.ref);
    if (b) { if (!inPeriod(b.settled_at)) period = "all"; setOpen[setBy() + setKey(b.settled_at)[0]] = true; }
    goTab("results"); return scrollTo(`tr[data-bet="${String(a.ref).replace(/"/g, "")}"]`, true);
  }
  if (k === "weekly") { weeklyOpen = true; period = "week"; goTab("results"); return scrollTo("#weekly"); }
  if (k === "health" && isAdmin) return goTab("record");
  goTab("today");
}
// Tapping a phone alert opens the app at #alert=kind:ref (or sends it to the open app).
function alertFromUrl(url) {
  const m = String(url || "").match(/#alert=([^&]+)/); if (!m) return false;
  const v = decodeURIComponent(m[1]), i = v.indexOf(":");
  if (i < 0) return false;
  history.replaceState(null, "", location.pathname + location.search);
  goAlert({ kind: v.slice(0, i), ref: v.slice(i + 1) });
  return true;
}
// iPhone can drop the service worker's message to a sleeping app, so the worker also leaves the alert's link in a cache.
// The app takes it (once) when it wakes or loads.
const STASH = "alert-stash";
async function takeStash() {
  if (!("caches" in window)) return null;
  try {
    const c = await caches.open(STASH), r = await c.match("./__alert");
    if (!r) return null;
    await c.delete("./__alert");
    const d = await r.json();
    return d && d.url && Date.now() - d.t < 15 * 60000 ? d.url : null;
  } catch (e) { return null; }
}
// One way in for a tapped alert, whichever signal arrives first (message, stash on wake, or the link itself).
// The same alert is acted on once, and only after fresh data has loaded, so a later refresh can't undo it.
let lastAlert = { u: "", t: 0 };
async function handleAlert(u) {
  if (!u || (u === lastAlert.u && Date.now() - lastAlert.t < 15000)) return;
  lastAlert = { u, t: Date.now() };
  if (!full) { pendingAlert = u; return; }
  await load();
  alertFromUrl(u);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", async e => {
  if (e.data && e.data.type === "alert") { await takeStash(); handleAlert(e.data.url); }
});

// Coming back to the app (from a phone alert, or after a while): fetch fresh data, so picks from alerts are there.
let lastLoad = 0;
// iPhone often shows the app before the worker has stored the tapped alert, so look a few times over ~3 seconds.
const waitStash = async () => { for (const ms of [0, 300, 700, 1200]) { if (ms) await new Promise(r => setTimeout(r, ms)); const u = await takeStash(); if (u) return u; } return null; };
// Fallback when no link arrives at all: an alert sent in the last 20 minutes that hasn't been seen here.
// One such alert: go to it. More than one: open the bell. Opening the app by hand soon after an alert does the same, which is fine.
let wokeAt = Date.now();
function recentAlertFallback() {
  if (!full || Date.now() - wokeAt > 30000 || Date.now() - lastAlert.t < 30000) return;
  wokeAt = 0;
  const seen = localStorage.getItem("alertsSeen") || "", since = new Date(Date.now() - 20 * 60000).toISOString();
  const xs = (full.alerts || []).filter(a => a.sent_at > seen && a.sent_at > since);
  if (!xs.length) return;
  localStorage.setItem("alertsSeen", full.alerts[0].sent_at);
  lastAlert = { u: "fallback", t: Date.now() };
  if (xs.length === 1 && alertLive(xs[0])) goAlert(xs[0]); else alertsSheet(xs.length === 1 ? xs[0] : undefined);
}
// Today stays right while it's left open: a price that passes 2 hours, a game that starts or a check that's due redraws it
// (keeping the scroll and any open card). In between, only the "35 min ago" on each price moves.
const todaySig = () => full.today.map(r => `${r.rec_id}:${new Date(r.start_time) > Date.now() ? Math.floor(priceAge(r)) : "x"}:${new Date(r.start_time) - Date.now() > 30 * 6e4}`).join() + nextCheckTxt() + sydToday() + onBreak();
let drawnSig = "";
setInterval(() => {
  if (!full || tab !== "today" || document.visibilityState !== "visible" || sheetOpen() || !app.querySelector(".ans,.brk") || app.querySelector(".swipe.on")) return;
  if (todaySig() === drawnSig) { app.querySelectorAll("[data-ago]").forEach(e => { e.textContent = ago(Number(e.dataset.ago)); }); return; }
  const y = app.scrollTop, open = [...app.querySelectorAll(".card.pc.open")].map(c => c.dataset.rec);
  render();
  app.querySelectorAll(".card.pc").forEach(c => { if (open.includes(c.dataset.rec)) c.classList.add("open"); });
  app.scrollTop = y;
}, 30000);
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible") return;
  wokeAt = Date.now();
  const u = await waitStash();
  if (u) return handleAlert(u);
  updateApp(true);   // on its own, so a slow check never holds up the picks
  if (!full) return;
  if (Date.now() - lastLoad > 20000) await load();
  recentAlertFallback();
});
// Loads run one at a time: a refresh asked for during another runs once, right after it (so saves still see fresh data).
// Two refreshes at once used to re-render after an alert had opened its item.
let loading = null, queued = null;
function load() {
  if (loading) return queued || (queued = loading.catch(() => {}).then(() => { queued = null; return load(); }));
  loading = loadNow().finally(() => { loading = null; });
  return loading;
}
async function loadNow() {
  lastLoad = Date.now();
  const nowIso = new Date().toISOString();
  const q = await Promise.all([
    sb.from("v_bankroll").select("*").maybeSingle(),
    sb.from("v_latest_run").select("*").maybeSingle(),
    sb.from("v_today").select("*").or("tier.neq.NO_BET,market.eq.totals").gt("start_time", nowIso).order("ev", { ascending: false }),
    sb.from("v_powerball").select("*").order("start_time"),
    sb.from("v_open_bets").select("*").order("placed_at", { ascending: false }),
    sb.from("v_bet_results").select("*").order("settled_at", { ascending: false }).limit(200),
    sb.from("v_scoreboard").select("*"),
    sb.from("bet_legs").select("rec_id, bet_id").not("rec_id", "is", null),
    sb.from("v_limit").select("*").maybeSingle(),
    sb.from("v_bet_comp").select("*"),
    sb.from("v_account_balance").select("*").order("account"),
    sb.from("v_bet_account").select("*"),
    sb.from("v_scoreboard_comp").select("*"),
    Promise.resolve(sb.from("v_rec_record").select("*").order("start_time", { ascending: false }).limit(1500)).then(r => r.error ? { data: [] } : r),
    sb.from("v_open_legs").select("*").order("start_time"),
    Promise.resolve(sb.from("v_shadow").select("*").limit(3000)).then(r => r.error ? { data: [] } : r),
    sb.from("v_prefs").select("*").maybeSingle(),
    sb.from("v_health").select("*").maybeSingle(),
    sb.from("v_credits").select("*").maybeSingle(),
    sb.rpc("is_owner"),
    Promise.resolve(sb.from("v_bet_clv").select("*")).then(r => r.error ? { data: [] } : r),   // optional: never blocks loading
    Promise.resolve(sb.from("v_bonus_open").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_challenge").select("*")).then(r => r.error ? { data: null } : r),
    Promise.resolve(sb.from("v_learner").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_coverage").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_evening_test").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_alerts").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_bet_legs").select("*").order("start_time")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_news_flags").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("bet_return_events").select("*")).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_rec_actuals").select("*").order("rec_id", { ascending: false }).limit(1500)).then(r => r.error ? { data: [] } : r),
    Promise.resolve(sb.from("v_bet_source").select("*")).then(r => r.error ? { data: [] } : r),   // optional: labels are left off until the database has them
  ]);
  // Only the money core blanks the app. Any other section that fails (e.g. a slow query) loads empty and says so in place.
  const QN = ["bankroll", "run", "today", "powerball", "open", "results", "scoreboard", "legs", "limit", "comps", "accounts", "betAccts", "scoreComp", "record", "openLegs", "shadow", "prefs", "health", "credits", "owner"];
  const SINGLE = new Set(["bankroll", "run", "limit", "prefs", "health", "credits"]), CORE = new Set(["bankroll", "open", "results", "betAccts"]);
  const failed = [];
  QN.forEach((n, i) => { if (q[i].error && !CORE.has(n)) { failed.push(n); q[i] = { data: SINGLE.has(n) ? null : n === "owner" ? false : [] }; } });
  const err = q.find(r => r.error);
  // A failed refresh keeps what's on screen; only a first load with nothing to show says so (with a retry).
  if (err) {
    if (full) { toast("Couldn't refresh just now. Showing the last update."); return; }
    app.innerHTML = `<div class="empty">Couldn't load your data. Check your connection and try again.<div class="muted" style="font-size:12px;margin-top:6px">${esc(err.error.message)}</div><button class="primary" style="margin-top:12px" id="retry">Try again</button></div>`;
    const rt = $("#retry"); if (rt) rt.onclick = () => load();
    return;
  }
  const [bank, run, today, pb, open, results, score, legs, limit, comps, accts, betAccts, scoreComp, record, openLegs, shadow, prefs, health, credits, owner, betClv, bonusHeld, chal, learner, coverage, evening, alerts, betLegs, news, betRet, recAct, betSrc] = q.map(r => r.data);
  const acctOf = {}, bonusOf = {}; betAccts.forEach(a => { acctOf[a.bet_id] = a.account; bonusOf[a.bet_id] = !!a.bonus; });
  const compOf = {}; comps.forEach(c => { compOf[c.bet_id] = c.competition; });
  const betOf = {};
  legs.forEach(l => { betOf[l.rec_id] = l.bet_id; });
  // Bets typed in by hand have no linked legs: match today's picks to them by player or team name (and Over/Under side).
  const linked = new Set(legs.map(l => l.bet_id));
  const typed = open.filter(b => !linked.has(b.bet_id) && b.notes).map(b => ({ id: b.bet_id, t: " " + b.notes.toLowerCase().replace(/[^a-z0-9.]+/g, " ") + " " }));
  if (typed.length) for (const r of today) {
    if (betOf[r.rec_id]) continue;
    const m = r.selection.match(/^(.*?)\s+(Over|Under)$/);
    const name = (m ? m[1] : r.selection).toLowerCase().replace(/[^a-z0-9.]+/g, " ").trim().split(" ").pop();
    if (!name || name.length < 4 || ["over", "under"].includes(name)) continue;
    const side = m ? m[2].toLowerCase() : null;
    const hit = typed.find(b => b.t.includes(" " + name + " ") && (!side || !/ (over|under) /.test(b.t) || b.t.includes(" " + side + " ")));
    if (hit) betOf[r.rec_id] = hit.id;
  }
  // A later scan gives the same pick a new id: treat it as placed if an open bet already has that game, market and side.
  const openSide = {}; (openLegs || []).forEach(l => { openSide[sideKey(l)] = l.bet_id; });
  for (const r of today) if (!betOf[r.rec_id] && openSide[sideKey(r)]) betOf[r.rec_id] = openSide[sideKey(r)];
  // Singles he has bet: those picks stop showing as singles (GV cards, fun pick, bonus singles). Multis can still use the leg.
  const typeOf = {}; [...open, ...results].forEach(b => { typeOf[b.bet_id] = b.bet_type; });
  const soloSide = {}; (openLegs || []).forEach(l => { if (typeOf[l.bet_id] === "single") soloSide[sideKey(l)] = l.bet_id; });
  const jp = justPlaced();
  const soloOf = {};
  for (const r of today) {
    const b = betOf[r.rec_id];
    if ((b && (typeOf[b] === "single" || !typeOf[b])) || soloSide[sideKey(r)] || jp[sideKey(r)]) soloOf[r.rec_id] = b || soloSide[sideKey(r)] || "just placed";
    if (!betOf[r.rec_id] && jp[sideKey(r)]) betOf[r.rec_id] = "just placed";
  }
  P = Object.assign({ alert_good_value: "on", alert_powerball: "on", alert_settled: "on", alert_health: "on", stake_style: "standard", sports_hidden: "", break_until: null }, prefs || {});
  if (prefs) setCountry(prefs.country, prefs.time_zone);
  const hidden = hiddenSports();
  // Stake style scales every suggested stake and caps it at a share of the balance. Hidden sports drop out of picks and the Power Ball.
  const [mult, cap] = STYLES[P.stake_style] || STYLES.standard;
  const capAmt = (bank ? Number(bank.balance) : 0) * cap;
  // No stake bigger than what's left of the monthly loss limit if every open cash bet lost.
  limitLeft = limit && limit.reached === true ? 0 : limit && limit.limit_amount != null ? Number(limit.limit_amount) - Number(limit.used || 0)
    - open.filter(b => !bonusOf[b.bet_id]).reduce((t, b) => t + Number(b.stake || 0), 0) : Infinity;
  const todayP = today.filter(r => !hidden.includes(r.competition)).map(r => r.suggested_stake > 0
    ? { ...r, fullStake: Math.round(Math.min(r.suggested_stake * mult, capAmt) * 100) / 100 } : r);   // shareRoom sets suggested_stake from it
  // The latest scan's Power Ball; if that scan skipped a sport and built none, the newest one from the last day
  // that still has a leg to come (his report 23/12: the 6 AM NBL-only scan left Today with no Power Ball).
  let pbRun = pb.length ? pb.filter(r => r.run_id === (run && run.run_id)) : [];
  if (!pbRun.length && pb.length) {
    const t0 = Date.now(), gs = [...new Set(pb.map(r => r.group_id))]
      .map(g => pb.filter(r => r.group_id === g))
      .filter(ls => t0 - new Date(ls[0].created_at) < 24 * 36e5 && ls.some(l => new Date(l.start_time) > t0))
      .sort((a, b) => new Date(b[0].created_at) - new Date(a[0].created_at));
    pbRun = gs[0] || [];
  }
  const latestPb = pbRun.some(l => hidden.includes(l.competition)) ? [] : pbRun;
  isAdmin = owner === true;
  $("#nav [data-tab=record]").hidden = !isAdmin;
  if (!isAdmin && tab === "record") tab = "today";
  const legsOf = {}; (betLegs || []).forEach(l => (legsOf[l.bet_id] = legsOf[l.bet_id] || []).push(l));
  const newsRec = {}, newsLeg = {};   // late news (ESPN injury list) after our price: worst level wins
  const rank = { out: 3, team: 2, doubt: 1 };
  (news || []).forEach(f => { const m = f.rec_id != null ? newsRec : newsLeg, k = f.rec_id != null ? f.rec_id : f.leg_id;
    if (!m[k] || rank[f.level] > rank[m[k].level]) m[k] = f; });
  const betReturn = {}; (betRet || []).forEach(e => { (betReturn[e.bet_id] = betReturn[e.bet_id] || {})[e.kind] = true; });
  const actOf = {}; (recAct || []).forEach(x => { actOf[x.rec_id] = x; });
  const srcOf = {}; (betSrc || []).forEach(x => { srcOf[x.bet_id] = x; });
  full = { srcOf, actOf, betReturn, newsRec, newsLeg, legsOf, alerts: alerts || [], evening: evening || [], coverage: coverage || [], learner: learner || [], chal, betClv: betClv || [], bonusHeld: bonusHeld || [], bank, run, today: todayP, health, credits, pb: latestPb, open, results, score, betOf, limit, compOf, accts, acctOf, bonusOf, scoreComp, record, openLegs: openLegs || [], shadow: shadow || [], soloOf, failed };
  const firstRun = !localStorage.getItem("introSeen");
  if (!firstRun) celebrate(results);   // no confetti over the intro
  refreshLive();
  render();
  if (firstRun) introSheet(0);
  else if (pendingAlert) { const u = pendingAlert; pendingAlert = null; lastAlert = { u, t: Date.now() }; setTimeout(() => alertFromUrl(u)); }
  else if (wokeAt && Date.now() - wokeAt < 30000) waitStash().then(u => { if (u) handleAlert(u); else recentAlertFallback(); });
}

function header() {
  const bal = data.bank ? data.bank.balance : null;
  const m = new Date().toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" });
  const monthPl = data.results.filter(r => new Date(r.settled_at).toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" }) === m)
    .reduce((s, r) => s + Number(r.profit || 0), 0);
  const openStake = data.open.reduce((s, b) => s + cashStake(b), 0);
  const top = data.open.length ? bestCase(data.open) : null;
  // Profit over the last 30 days, one point per settled bet, for the trend line.
  const since = Date.now() - 30 * 864e5; let run = 0;
  const trend = [0, ...[...full.results].filter(r => new Date(r.settled_at) >= since).sort((a, b) => a.settled_at.localeCompare(b.settled_at)).map(r => (run += Number(r.profit || 0)))];
  const L = data.limit; let bar = "";
  if (L && L.limit_amount != null) {
    const lim = Number(L.limit_amount), used = Number(L.used), u = lim > 0 ? Math.min(1, used / lim) : 1;
    const col = limitHit() ? "var(--bad)" : u >= 0.7 ? "var(--gold)" : "var(--good)";
    bar = `<div class="limitbar" id="limit" title="Monthly loss limit"><div style="width:${Math.max(2, u * 100).toFixed(0)}%;background:${col}"></div></div>
      <div class="sub" style="font-size:12px;color:var(--muted);margin-top:4px">${esc(limitText(L))}</div>`;
  }
  const compact = tab === "today";   // Today opens with the answer, so the balance is one line and there's no sport filter
  return `<header class="top" id="top"><div class="brand"><h1>${LOGO(26)}<span>Sports Edge</span></h1><div style="display:flex;gap:12px;align-items:center"><a href="#" id="about" style="color:var(--lean);font-size:13px">How it works</a><button id="bell" class="gear bell" aria-label="Alerts"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>${newAlerts() ? `<i>${newAlerts()}</i>` : ""}</button><button id="settings" class="gear" aria-label="Settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div></div>
    ${compact ? moneyLine(bal, monthPl) : `<div class="hero"><div><div class="k">${data.accts.length > 1 ? "Total balance" : "Balance"}</div><div class="big" data-count="${bal ?? ""}">${money(bal)}</div></div>${sparkline(trend)}</div>
    <div class="chips"><span class="chip">This month${sport !== "all" ? " · " + esc(sport) : ""} <b class="${monthPl >= 0 ? "won" : "lost"}">${monthPl > 0 ? "+" : ""}${money(monthPl)}</b></span><span class="chip">In play${sport !== "all" ? " · " + esc(sport) : ""} <b>${money(openStake)}</b></span>${top ? `<span class="chip" id="couldwin">Could win <b class="${top.win >= 0 ? "won" : "lost"}">${top.win > 0 ? "+" : ""}${money(top.win)}</b></span><span class="chip" id="totalback">Total back <b>${money(top.back)}</b></span>` : ""}${(full.bonusHeld || []).length ? `<span class="chip">Bonus <b style="color:var(--lean)">${money(full.bonusHeld.reduce((x, c) => x + Number(c.amount), 0))}</b></span>` : ""}
      <span class="chip">${data.run ? "Prices " + esc(when(data.run.ran_at)) : "No engine run yet"}</span></div>
    ${top ? `<div class="sub" id="bestcase" style="font-size:12px;color:var(--muted);margin-top:6px">${top.dead === data.open.length ? "None of your open bets can win now." : (top.split ? "Best case. Some of your bets can't win together, so only the better-paying side is counted." : data.open.length - top.dead > 1 ? `Best case, if ${top.dead ? "the other" : "all"} ${data.open.length - top.dead} open bets win.` : top.dead ? "If the other open bet wins." : "If your open bet wins.") + (top.dead ? ` ${top.dead} ${top.dead > 1 ? "bets have" : "bet has"} already lost a leg, so ${top.dead > 1 ? "they pay" : "it pays"} nothing.` : "")}</div>` : ""}`}${bar}</header>
  ${tab === "account" || compact ? "" : `<div class="sports">`}${tab === "account" || compact ? "" : [["all", "All"], ...sportList().map(x => [x, x === "Mixed" ? "Mixed multis" : x])].map(([v, t]) => `<button data-sport="${esc(v)}" class="${v === sport ? "on" : ""}">${v === "all" ? SI.all : (ICON[v] || SI.all)}${esc(t)}</button>`).join("") + "</div>"}`;
}

function moneyLine(bal, monthPl) {
  const bonus = (full.bonusHeld || []).reduce((x, c) => x + Number(c.amount), 0);
  return `<div class="mline"><span>Balance <b>${money(bal)}</b></span><span>Month <b class="${monthPl >= 0 ? "won" : "lost"}">${monthPl > 0 ? "+" : ""}${money(monthPl)}</b></span>
    ${bonus ? `<span>Bonus <b>${money(bonus)}</b></span>` : ""}</div>`;
}
// Loss limit wording. The limit counts from the month's best point (at least $0), so winnings are protected. Suggestions stop
// at peak less the limit. Once that's reached they stay off until the 1st, even if a win brings the month back above it
// (his choice 26/12; `reached` from v_limit, migration 056).
const plus = v => (v > 0 ? "+" : "") + money(v);
function limitNow(L) {
  const lim = Number(L.limit_amount), used = Number(L.used), peak = Number(L.peak_pl || 0);
  return { lim, used, peak, pl: L.month_pl != null ? Number(L.month_pl) : peak - used, stop: peak - lim, left: Math.max(0, lim - used), hit: L.reached === true || used >= lim, back: used < lim };
}
function limitText(L, short) {
  const n = limitNow(L);
  if (n.hit) return `Loss limit reached: you're at ${plus(n.pl)} this month${n.back ? ". You dropped to your stop point earlier" : n.used > n.lim ? `, ${money(n.used - n.lim)} past the stop point of ${plus(n.stop)}` : ", which is your stop point"}`;
  return (short ? "" : "Loss limit: ") + `${money(n.left)} left. You're at ${plus(n.pl)} this month and suggestions stop at ${plus(n.stop)}`;
}
// The limit in My account: where he is, where suggestions stop, and what the open bets could change (his ask 26/12).
function limitCard(L) {
  const n = limitNow(L), u = n.lim > 0 ? Math.min(1, n.used / n.lim) : 1, open = full.open || [];
  const col = n.hit ? "var(--bad)" : u >= 0.7 ? "var(--gold)" : "var(--good)", cls = v => v >= 0 ? "won" : "lost";
  let bets = "";
  if (open.length) {
    const t = bestCase(open), low = n.pl - open.reduce((x, b) => x + cashStake(b), 0), high = n.pl + t.win, dead = t.dead === open.length;
    const row = (k, v) => `<div class="row"><div class="k">${k}</div><b class="${cls(v)}">${plus(v)}</b></div>`;
    bets = `<div class="limopen" id="limopen"><div>Your ${open.length === 1 ? "open bet doesn't" : `${open.length} open bets don't`} count yet</div>
      <div class="game">Only settled bets move these numbers. This is where your month could end up once ${open.length === 1 ? "it settles" : "they settle"}:</div>
      ${dead ? "" : row(open.length === 1 ? "If it wins" : t.dead || t.split ? "Best case" : "If they all win", high)}${row(open.length === 1 ? "If it loses" : "If they all lose", low)}
      <div class="game">${dead ? `${open.length === 1 ? "It has" : "They have"} already lost a leg, so ${open.length === 1 ? "it" : "they"} can't win. ` : `${t.dead ? `${t.dead} ${t.dead === 1 ? "has" : "have"} already lost a leg, so the best case counts ${t.dead === 1 ? "it" : "them"} as lost. ` : ""}${t.split ? "Some can't win together, so the best case counts only the better-paying side. " : ""}Wins aren't certain, so don't count on them. `}${n.hit ? "Suggestions stay off until the 1st either way." : low <= n.stop ? `If ${open.length === 1 ? "it loses" : "they all lose"}, you'd reach the limit.` : ""}</div></div>`;
  }
  return `<div class="limcard" id="limcard"><div class="setrow"><div><div>Monthly loss limit: ${money(n.lim)}</div><div class="game${n.hit ? " lost" : ""}">${n.hit ? "Reached. No suggestions until the 1st." : `${money(n.left)} left before suggestions stop.`}</div></div><button class="ghost small" style="width:auto;margin:0" id="alimit">Change</button></div>
    <div class="limitbar" style="height:8px;margin-top:2px;cursor:default"><div style="width:${Math.max(2, u * 100).toFixed(0)}%;background:${col}"></div></div>
    <div class="grid3"><div><span>You're at</span><b class="${cls(n.pl)}">${plus(n.pl)}</b></div><div><span>Stop point</span><b>${plus(n.stop)}</b></div><div><span>Best this month</span><b>${plus(n.peak)}</b></div></div>
    <div class="game" style="margin-top:8px">${n.peak > 0 ? `The stop point is ${money(n.lim)} below your best result this month, so it protects winnings too.` : `The stop point is ${money(n.lim)} below $0, where the month started. It moves up if you get ahead.`}${n.hit && n.back ? " You reached it earlier this month, so suggestions stay off even though you're above it now." : ""}</div>
    ${L.pending_limit != null ? `<div class="game" id="limnext" style="margin-top:6px">Your limit changes to ${money(L.pending_limit)} on ${esc(day(L.pending_from))}.</div>` : ""}${bets}</div>`;
}

function limitSheet() {
  const cur = data.limit ? Number(data.limit.limit_amount) : 100;
  openSheet(`<div class="sel">Monthly loss limit</div>
    <div class="muted">The app stops suggesting bets once you drop this much below your best result this month (which starts at $0 on the 1st). So if you are up $400 with a $100 limit, it stops at up $300. Lowering it applies now. Raising it applies from the 1st of next month, so it can't be lifted after a bad run.</div>
    <div class="muted" style="margin-top:8px">Once you reach it, suggestions stay off until the 1st, even if a later win brings you back. The same goes if you lower it to less than you've already dropped.${data.limit && data.limit.pending_limit != null ? ` Your limit already changes to ${money(data.limit.pending_limit)} on ${esc(day(data.limit.pending_from))}.` : ""}</div>
    <label>Limit ($ per month)</label><input id="la" inputmode="decimal" value="${cur}">
    <button class="primary" id="lgo">Save</button><button class="ghost" style="width:100%;margin-top:8px" id="lno">Cancel</button><div class="err" id="lerr"></div>`);
  $("#lno").onclick = closeSheet;
  $("#lgo").onclick = async () => {
    const v = parseFloat($("#la").value); if (!(v >= 0)) return ($("#lerr").textContent = "Enter an amount.");
    const { data: when, error } = await sb.rpc("set_loss_limit", { p_amount: v });
    if (error) return ($("#lerr").textContent = error.message);
    closeSheet(); await load(); toast(when === "now" ? "Limit saved" : `New limit starts ${when}`);
  };
}

// One sport menu filters every tab. Balance and the monthly limit stay account-wide.
let full = null;
function sportList() {
  const f = full;
  const main = ["NBA", "NBL", "EPL", "NFL", "NRL", "AFL"];   // always listed, even out of season
  const seen = [...f.today.map(r => r.competition), ...Object.values(f.compOf), ...f.scoreComp.map(x => x.competition)].filter(Boolean);
  return [...main, ...[...new Set(seen)].filter(x => !main.includes(x)).sort()];
}
function applySport(f) {
  if (sport === "all") return f;
  const ofBet = b => (f.compOf[b.bet_id] || "Other") === sport;
  const tiers = {};
  f.scoreComp.filter(x => x.competition === sport).forEach(x => {
    const t = tiers[x.tier] || (tiers[x.tier] = { tier: x.tier, settled: 0, flat_pl: 0, w: 0, c: 0, cn: 0 });
    t.settled += Number(x.settled); t.flat_pl += Number(x.flat_pl);
    if (x.win_rate != null) t.w += Number(x.win_rate) * Number(x.settled);
    if (x.avg_clv != null) { t.c += Number(x.avg_clv) * Number(x.settled); t.cn += Number(x.settled); }
  });
  const score = Object.values(tiers).map(t => ({ tier: t.tier, settled: t.settled, flat_pl: t.flat_pl,
    win_rate: t.settled ? t.w / t.settled : null, avg_clv: t.cn ? t.c / t.cn : null }));
  return { ...f, today: f.today.filter(r => r.competition === sport), record: f.record.filter(r => r.competition === sport),
    pb: f.pb.some(l => l.competition === sport) ? f.pb : [],
    open: f.open.filter(ofBet), results: f.results.filter(ofBet), score };
}

function render() {
  if (!full) return;
  // Once a game starts its picks leave every list (the page can stay open for hours).
  const now = Date.now();
  full.today = full.today.filter(r => new Date(r.start_time).getTime() > now);
  shareRoom();
  if (tab === "today" || (sport !== "all" && !sportList().includes(sport))) sport = "all";   // Today has no sport filter
  data = applySport(full);
  const body = { today: renderToday, bets: renderBets, record: renderRecord, results: renderResults, account: renderAccount }[tab]();
  const LBL = { today: "today's picks", powerball: "Power Ball", limit: "loss limit", record: "record", openLegs: "live legs", run: "last price scan", scoreboard: "scoreboard", accounts: "accounts" };
  const miss = (full.failed || []).map(n => LBL[n] || n);
  const failNote = miss.length ? `<div class="card" style="border-color:var(--gold)"><div class="muted">Couldn't load ${esc(miss.join(", "))} just now. Everything else is up to date. Pull down to try again.</div></div>` : "";
  app.innerHTML = header() + `<main class="${slideDir ? "slide-" + slideDir : ""}">${failNote}${tab === "today" ? countryNote() : ""}${body}<div class="help">${esc(helpText())}</div></main>`;
  slideDir = ""; if (tab === "today") drawnSig = todaySig();
  app.querySelectorAll("main .card").forEach((c, i) => c.style.setProperty("--i", Math.min(i, 10)));
  // Count the balance up once per load, not on every tab change.
  const big = app.querySelector(".hero .big");
  if (big && big.dataset.count !== "" && !counted) { counted = true;
    const target = Number(big.dataset.count), t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3);
      big.textContent = money(target * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); }
  requestAnimationFrame(() => app.querySelectorAll(".ring circle.fg").forEach(c => c.style.strokeDashoffset = c.dataset.off));
  app.querySelectorAll("[data-sport]").forEach(b => b.onclick = () => { sport = b.dataset.sport; render(); });
  const mb = $("#minibal"); if (mb) mb.textContent = data.bank ? money(data.bank.balance) : "";
  onScroll();
  app.querySelectorAll("[data-place]").forEach(b => b.onclick = () => placeSheet(b.dataset.place));
  app.querySelectorAll("[data-chal]").forEach(b => b.onclick = () => { const ids = b.dataset.chal.split(",");
    chalSheet(ids, b.dataset.book, Number(b.dataset.stake), !!b.dataset.bonuschal, Number(b.dataset.run), Number(b.dataset.step)); });
  app.querySelectorAll(".card.pc").forEach(c => c.addEventListener("click", e => {
    const hit = e.target.closest("button,a,summary,input,select,label,details");
    if (hit && c.contains(hit)) return;   // a control inside the card (cards can sit inside a closed/open <details> section)
    if (Math.abs(parseFloat((c.style.transform || "").replace(/[^-\d.]/g, "")) || 0) > 4) return;   // was a swipe
    c.classList.toggle("open"); }));
  const dismiss = (card, id) => { card.style.animation = "none"; card.style.transition = "transform .25s, opacity .25s"; card.style.transform = "translateX(-110%)"; card.style.opacity = "0"; if (card.parentElement.classList.contains("swipe")) card.parentElement.classList.add("on");
    hideRec(id); setTimeout(() => { render(); toast("Hidden. Show it again at the bottom of Today."); }, 260); };
  app.querySelectorAll("[data-dismiss]").forEach(b => b.onclick = () => dismiss(b.closest(".card"), b.dataset.dismiss));
  const unhide = $("#unhide"); if (unhide) unhide.onclick = () => { localStorage.removeItem(HKEY); render(); };
  // Swipe (finger) or drag (mouse) a pick card left to hide it. The card follows the finger over a red "Hide" strip;
  // past a quarter of its width, or a quick flick, it goes. Touch uses touch events so a sideways swipe can stop the page scrolling.
  if (tab === "today") app.querySelectorAll(".card[data-rec]").forEach(c => {
    const w = document.createElement("div"); w.className = "swipe"; c.before(w); w.appendChild(c);
    let x0 = null, y0 = null, t0 = 0, dx = 0, lock = null;   // lock: null until decided, then "x" or "y"
    const start = (x, y) => { x0 = x; y0 = y; t0 = performance.now(); dx = 0; lock = null; c.style.transition = ""; };
    const move = (x, y) => {
      if (x0 == null) return false;
      dx = x - x0; const dy = y - y0;
      if (!lock && Math.hypot(dx, dy) > 8) lock = Math.abs(dx) > Math.abs(dy) * 0.8 ? "x" : "y";
      if (lock !== "x") return false;
      w.classList.add("on"); c.style.animation = "none"; c.style.transform = `translateX(${Math.min(0, dx)}px)`;
      return true;
    };
    const end = () => {
      if (x0 == null) return; x0 = null;
      if (lock !== "x") return;
      const speed = -dx / Math.max(1, performance.now() - t0);   // px per ms, leftward
      if (dx < -c.offsetWidth * 0.25 || (dx < -40 && speed > 0.5)) dismiss(c, c.dataset.rec);
      else { c.style.transition = "transform .2s"; c.style.transform = ""; setTimeout(() => w.classList.remove("on"), 200); }
    };
    const onBtn = e => e.target.closest("button,a,summary,input,select,label");
    c.addEventListener("touchstart", e => { if (e.touches.length === 1 && !onBtn(e)) start(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    c.addEventListener("touchmove", e => { if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
    c.addEventListener("touchend", end); c.addEventListener("touchcancel", end);
    c.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.button > 0 || onBtn(e)) return; start(e.clientX, e.clientY);
      const mm = ev => { if (move(ev.clientX, ev.clientY)) { ev.preventDefault(); document.body.style.userSelect = "none"; } };
      const mu = () => { document.removeEventListener("pointermove", mm); document.removeEventListener("pointerup", mu); document.body.style.userSelect = ""; end(); };
      document.addEventListener("pointermove", mm); document.addEventListener("pointerup", mu); });
  });
  app.querySelectorAll("[data-bonus]").forEach(b => b.onclick = () => placeSheet(b.dataset.bonus, { from: "app", bonus: true, book: b.dataset.book }));
  app.querySelectorAll("details.setg").forEach(d => d.ontoggle = () => { setOpen[d.dataset.gk] = d.open; });
  app.querySelectorAll("[data-src]").forEach(b => b.onclick = e => { e.stopPropagation(); srcSheet(b.dataset.src); });
  app.querySelectorAll("[data-settle]").forEach(b => b.onclick = () => settleSheet(b.dataset.settle));
  app.querySelectorAll("[data-betret]").forEach(b => b.onclick = () => { const x = data.results.find(r => r.bet_id === b.dataset.betret);
    if (x) bonusSheet(true, data.acctOf[x.bet_id] || mainAcct(), { amount: Number(x.stake), note: "Bet return " + x.bet_id, betId: x.bet_id }); });
  const pbBtn = $("#placepb"); if (pbBtn) pbBtn.onclick = () => placeSheet("pb", { from: "app" });
  app.querySelectorAll("[data-fun]").forEach(b => b.onclick = () => placeSheet(b.dataset.fun, { from: "app", stake: 3 }));
  app.querySelectorAll("[data-ou]").forEach(b => b.onclick = () => placeSheet(b.dataset.ou, { from: "app", stake: Number(b.dataset.stake) }));
  app.querySelectorAll("[data-bonuspb]").forEach(b => b.onclick = () => placeSheet("pb", { from: "app", bonus: true }));
  const an = app.querySelector("details.an"); if (an) an.ontoggle = () => { anOpen = an.open; };
  const fs = app.querySelector("details.funsec:not(.ressec):not(.nostk)"); if (fs) fs.ontoggle = () => { funOpen = fs.open; };
  const rsx = app.querySelector("details.ressec"); if (rsx) rsx.ontoggle = () => { resOpen = rsx.open; };
  app.querySelectorAll("details[data-bs]").forEach(d => d.ontoggle = () => { betOpenState[d.dataset.bs] = d.open; });
  const anm = $("#anmore"); if (anm) anm.onclick = () => { anShown += 10; anOpen = true; render(); };
  app.querySelectorAll("[data-bday]").forEach(b => b.onclick = () => { bday = b.dataset.bday; render(); });
  app.querySelectorAll("details.bonusd").forEach(d => d.ontoggle = () => { bopen[d.dataset.bk] = d.open;
  });
  const ns = app.querySelector("details.nostk"); if (ns) ns.ontoggle = () => { noStakeOpen = ns.open; };
  const fld = app.querySelector("details.funlist"); if (fld) fld.ontoggle = () => { funListOpen = fld.open; };
  const gm = $("#gvmulti");
  if (gm) { const ids = () => [...gvTicked].filter(id => app.querySelector(`.gvtick[value="${id}"]`));
    const upd = () => { const xs = ids().map(id => data.today.find(r => String(r.rec_id) === id)).filter(Boolean), n = xs.length;
      const same = new Set(xs.map(r => r.event_id)).size < n;
      gm.disabled = n < 2;
      gm.textContent = n < 2 ? "Tick 2 or more Good value picks for a multi" : same ? `Make a ${n}-leg same game multi` : `Make a ${n}-leg multi`; };
    app.querySelectorAll(".gvtick").forEach(c => c.onchange = () => { c.checked ? gvTicked.add(c.value) : gvTicked.delete(c.value); upd(); });
    upd();
    gm.onclick = () => { const xs = ids(); if (xs.length < 2) return;
      // A multi of good value legs: stake no more than the smallest leg's own stake.
      const st = Math.min(...xs.map(id => Number((data.today.find(r => String(r.rec_id) === id) || {}).suggested_stake) || 0));
      gvTicked.clear(); placeSheet(xs[0], { from: "build", legs: xs.slice(1), stake: capStake(Math.max(MIN_STAKE, st)) || undefined }); }; }
  const fm = $("#funmulti");
  if (fm) { const boxes = [...app.querySelectorAll(".funtick")], all = $("#funall"), recOf = c => data.today.find(r => String(r.rec_id) === c.value);
    const upd = () => { const n = boxes.filter(c => c.checked).length;
      fm.disabled = n < 2; fm.className = n < 2 ? "ghost" : "primary"; fm.style.marginTop = "0";
      fm.textContent = n < 2 ? "Tick 2 or more for a multi" : `See your ${n}-leg multi`;
      all.textContent = n === boxes.length ? "Untick all" : "Tick all"; };
    const tick = (c, on) => { c.checked = on; const r = recOf(c); if (r) funTicked[on ? "add" : "delete"](sideKey(r)); };
    boxes.forEach(c => c.onchange = () => { tick(c, c.checked); upd(); });
    all.onclick = () => { const on = !boxes.every(c => c.checked); boxes.forEach(c => tick(c, on)); upd(); };
    upd();
    fm.onclick = () => multiSheet(boxes.filter(c => c.checked).map(recOf).filter(Boolean)); }
  app.querySelectorAll("[data-vmulti],[data-fmulti],[data-tmulti]").forEach(b => { const ids = (b.dataset.vmulti || b.dataset.fmulti || b.dataset.tmulti).split(",");
    b.onclick = () => placeSheet(ids[0], { from: "app", book: b.dataset.book, legs: ids.slice(1), stake: Number(b.dataset.stake), kind: b.dataset.vmulti ? "value multi" : b.dataset.tmulti ? "totals multi" : "fun multi" }); });
  app.querySelectorAll("[data-vmhide]").forEach(b => b.onclick = () => {
    const h = hiddenVM(); h[b.dataset.vmhide] = b.dataset.until || null; localStorage.setItem(VMKEY, JSON.stringify(h)); render(); toast("Value multi hidden"); });
  const vms = $("#vmshow"); if (vms) vms.onclick = () => { localStorage.removeItem(VMKEY); render(); };
  app.querySelectorAll("[data-bonusmulti]").forEach(b => { const ids = b.dataset.bonusmulti.split(",");
    b.onclick = () => placeSheet(ids[0], { from: "app", bonus: true, book: b.dataset.book, legs: ids.slice(1) }); });
  const sbt = $("#seebets"); if (sbt) sbt.onclick = () => goTab("bets");
  const other = $("#other"); if (other) other.onclick = () => pickSheet();
  ["mkmulti", "mkmulti2"].forEach(id => { const b = $("#" + id); if (b) b.onclick = () => pickSheet({ multi: true }); });
  app.querySelectorAll("[data-bal]").forEach(b => b.onclick = () => balanceSheet(b.dataset.bal));
  const addA = $("#addacct"); if (addA) addA.onclick = addAccountSheet;
  const on = (id, fn) => { const el = $("#" + id); if (el) el.onclick = fn; };
on("alimit", limitSheet); on("asettings", settingsSheet); on("acountry", () => countrySheet()); on("cnote", () => localBooks().length ? addAccountSheet() : countrySheet()); app.querySelectorAll("main [data-break]").forEach(b => b.onclick = () => breakSheet(Number(b.dataset.break)));
  on("achpw", newPasswordSheet); on("asout", signOut);
  app.querySelectorAll("main [data-brm]").forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap to confirm"; return; }
    const { error } = await sb.rpc("close_bonus", { p_bonus_id: Number(b.dataset.brm), p_kind: "removed", p_bet_id: null });
    if (error) return toast(error.message);
    await load(); });
  app.querySelectorAll("[data-bacct]").forEach(b => b.onclick = () => bonusSheet(false, b.dataset.bacct));
  app.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => removeAccountSheet(b.dataset.rm));
  app.querySelectorAll("[data-period]").forEach(b => b.onclick = () => { period = b.dataset.period; render(); });
  const wk = $("#weekly"); if (wk) wk.ontoggle = () => { weeklyOpen = wk.open; };
  const wl = $("#wklearn"); if (wl) wl.onclick = e => { e.preventDefault(); goTab("record"); };
  app.querySelectorAll("[data-rtier]").forEach(b => b.onclick = () => { rtier = b.dataset.rtier; render(); });
  const ab = $("#about"); if (ab) ab.onclick = e => { e.preventDefault(); aboutSheet(); };
  const st = $("#settings"); if (st) st.onclick = settingsSheet;
  const bl = $("#bell"); if (bl) bl.onclick = () => alertsSheet();
  const hb = $("#gosettings"); if (hb) hb.onclick = settingsSheet;
  const lm = $("#limit"); if (lm) lm.onclick = limitSheet;
  const al = $("#alerts"); if (al) al.onclick = e => { e.preventDefault(); enableAlerts(); };
  const so = $("#signout"); if (so) so.onclick = signOut;
  const rf = $("#refresh"); if (rf) rf.onclick = async () => {
    rf.textContent = "Refreshing…"; rf.disabled = true;
    if (await updateApp()) return;
    await load();
    toast(`Up to date. Prices update at ${runTxt(6)}, player points at ${runTxt(10)}, and each sport again shortly before its first game.`);
  };
}

// Plain-words stake guidance for a good value pick: how much of the balance, and single or multi.
function stakeAdvice(r) {
  const bal = data.bank ? Number(data.bank.balance) : 0;
  const st = Number(r.suggested_stake) || 0;
  if (!bal || !st || priceAge(r) >= 2) return "";
  const share = st / bal;
  const props = r.market === "player_points";
  return `<div class="muted" style="margin-top:8px">Bet it as a single: ${money(st)} is ${(share * 100).toFixed(1)}% of your ${money(bal)}. ${props
    ? "Player points are a new model, so keep it at this stake or less."
    : share >= 0.1 ? "That's the top of the range because the edge is big. Don't go above it." : "Small edge, small stake. That's how it should be."}
    A multi multiplies the bookie's margin, so only join good value legs from different games, and stake no more than the smallest leg's amount.</div>`;
}

// "Why this pick": plain-words reasons built only from what the engine stored with the pick.
const SHARP = { pinnacle: "Pinnacle", betfair_ex_au: "Betfair", betfair_ex_uk: "Betfair", betfair_ex_eu: "Betfair", matchbook: "Matchbook" };
const bkName = b => SHARP[b] || BOOKS[b] || String(b).replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
function whyThis(r) {
  const I = r.inputs || {}, out = [];
  const used = Object.keys(I.books || {});
  const sharp = [...new Set(used.filter(b => SHARP[b]).map(bkName))];
  if (r.fair_price) out.push(`The fair price of ${odds(r.fair_price)} comes from ${sharp.length && sharp.length === used.length ? `${sharp.join(" and ")}, the sharpest markets,` : `${used.length ? used.length + " other bookmakers" : "other bookmakers"}${sharp.length ? `, weighted towards ${sharp.join(" and ")}, the sharpest markets,` : ""}`} with their margin taken out. That puts the true chance at about ${Math.round(r.probability * 100)}%.`);
  const prices = recPrices(r);
  if (prices.length) {
    const [bb, bp] = prices[0];
    if (r.ev > 0) out.push(`${bookName(bb)} pays ${odds(bp)}, ${pct(r.ev)} above fair. On average a $1 bet like this returns about ${money(1 + r.ev)}, though any single bet still loses about ${Math.round((1 - r.probability) * 100)}% of the time.`);
    else out.push(`The best price, ${odds(bp)} at ${bookName(bb)}, is below fair, so this is tracked for the record but not recommended. It would be worth a bet at ${odds(r.worth_it_at)} or more.`);
    if (prices.length > 1) out.push(`Prices range from ${odds(prices[prices.length - 1][1])} to ${odds(bp)} across your bookmakers. Always take the best one.`);
  }
  if (r.market === "player_points" && I.mu_market != null) {
    out.push(`The market expects about ${Number(I.mu_market).toFixed(1)} points from ${esc(I.player || "him")}${I.sigma ? `, give or take ${Number(I.sigma).toFixed(1)}` : ""}.${I.mu_stats != null ? ` His recent form says ${Number(I.mu_stats).toFixed(1)}${I.proj_min ? ` in about ${Math.round(I.proj_min)} minutes` : ""}${I.games ? ` (last ${I.games} games)` : ""}.` : ""}`);
    if (I.status) out.push(`Injury report: ${esc(I.status)}. Check he's playing before you bet.`);
  }
  if (I.model_detail && I.model_detail.margin != null) {
    const d = I.model_detail;
    out.push(`Our ${esc(r.competition)} model has it ${esc(r.home_team)} ${Math.round(d.home_pts ?? d.home_goals ?? 0)}, ${esc(r.away_team)} ${Math.round(d.away_pts ?? d.away_goals ?? 0)}: ${Math.round(I.p_model * 100)}% for this pick. The fair price still comes from the sharp market.`);
  }
  if (!out.length) return "";
  return `<details class="why"><summary>Why this pick</summary><ul>${out.map(x => `<li>${x}</li>`).join("")}</ul></details>`;
}

// The call on each card in plain words: bet (how much, where, down to what price) or don't, and why.
const priceAge = r => r.created_at ? (Date.now() - new Date(r.created_at).getTime()) / 36e5 : 0;
function callOf(r) {
  const per = Math.round(Math.abs(r.ev) * 100), wins = Math.round(r.probability * 100);
  if (r.tier === "LEAN") return `<div class="verdict"><b>NO BET</b> · close to fair: about break-even over time. Wins about ${wins} in 100, but the price only just pays for that.</div>`;
  if (r.tier === "PICK") return `<div class="verdict no"><b>DON'T BET</b> · below fair: the bookie has the edge (about -${per}c per $1). Wins about ${wins} in 100, but the price is too short for that chance.</div>`;
  if (r.tier === "WATCH") return `<div class="verdict"><b>CHECK FIRST</b> · the bookie price and our fair price are too far apart. One of them is wrong, often the sharp price we compare against.</div>`;
  return "";
}
// Late news beats the numbers: the price was set before this news, so don't trust its stake.
function newsCall(f, r) {
  const head = f.level === "out" ? "PLAYER OUT" : f.level === "doubt" ? "CHECK FIRST · player doubtful" : "CHECK FIRST · late news";
  const tail = f.level === "out" ? "This prop is off: the bookie usually voids it if he doesn't play." : `Our price was set before this news. Only bet if the price has${r.worth_it_at ? ` stayed at ${odds(r.worth_it_at)} or better and` : ""} you've checked the news.`;
  return `<div class="verdict no"><b>${head}</b> · ${esc(f.note)} <span class="game">${esc(ago(f.reported_at))}</span><div style="margin-top:4px">${tail}</div></div>`;
}
const ago = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : day(t); };
// How old a pick's price is, for the card footer.
function ageTxt(t) {
  const m = (Date.now() - new Date(t).getTime()) / 6e4;
  if (!(m >= 0)) return "";
  return m < 60 ? `price ${Math.max(1, Math.round(m))} min old` : m < 1440 ? `price ${Math.floor(m / 60)} h old` : `price from ${esc(day(t))}`;
}
// Under every price he could bet at (his ask 24/12): when we checked it, and to confirm it with the bookie. Oldest price for a multi.
// From 2 hours old (the age at which a Good value card says to wait) it turns into a warning.
const PRICE_LINE = "Prices are from our last check and can change. Confirm them with the bookie before you bet.";
function priceNote(legs, book) {
  const ts = legs.filter(r => r.created_at).map(r => +new Date(r.created_at)), many = legs.length > 1, who = book ? esc(bookName(book)) : "the bookie";
  if (!ts.length) return `<div class="game pnote">${PRICE_LINE}</div>`;
  const t = Math.min(...ts), h = Math.floor((Date.now() - t) / 36e5);
  return h < 2 ? `<div class="game pnote">${many ? "Prices" : "Price"} checked ${esc(when(t))} (<span data-ago="${t}">${ago(t)}</span>). ${many ? "They" : "It"} may have changed, so confirm with ${who} before you bet.</div>`
    : `<div class="game lost pnote">${many ? "Oldest price here is" : "Price is"} ${h} h old (checked ${esc(when(t))}). Confirm ${many ? "each leg" : "it"} with ${who} before you bet. A big move usually means news.</div>`;
}
// Warning above Good value when recent value picks haven't beaten the sharp closing price (honest closes only:
// captured within 45 minutes of the start). Needs 30 of the last 50 such picks before it says anything.
function clvWarn() {
  const xs = (full.record || []).filter(r => r.tier === "GOOD_VALUE" && r.close_prob > 0 && r.close_gap_min != null && Number(r.close_gap_min) <= 45).slice(0, 50);
  if (xs.length < 30) return "";
  const m = xs.reduce((a, r) => a + (r.price * r.close_prob - 1), 0) / xs.length;
  return m > 0 ? "" : `<div class="card warnb"><b>Recent value picks aren't beating the closing price</b> (last ${xs.length}: ${pct(m)}). The edge may not be real right now. Consider smaller stakes or skipping.</div>`;
}
const funTicked = new Set();   // fun picks ticked for a multi, by side, so a new scan's copy stays ticked
const gvTicked = new Set();   // Good value cards ticked for a multi (until saved)
function recCard(r, withButton) {
  const prices = recPrices(r);
  const [bb, bp] = prices[0] || [recBook(r), r.sportsbet_price];
  const logged = data.betOf[r.rec_id];
  // Closed: what the pick is, the price and where, fair price, stake or "worth it at", edge and win chance. Tap for the rest.
  return `<div class="card pc" data-rec="${r.rec_id}"><div class="row"><div style="min-width:0"><div class="sel">${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}</div>
    <div class="game">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(mkt(r.market))}</div></div><span class="tag ${r.tier}">${TIER[r.tier] || r.tier}</span></div>
    <div class="pick-main">${ring(r.probability)}<span class="pill">${odds(bp)}</span>
      <div class="kv">${bookTag(bb)}<b>Fair ${odds(r.fair_price)}</b></div>
      <span class="badge ${r.ev >= 0 ? "up" : "down"}" style="margin-left:auto">${pct(r.ev)}</span></div>
    ${(full.newsRec || {})[r.rec_id] ? newsCall(full.newsRec[r.rec_id], r) : callOf(r)}
    <div class="row pcfoot">${tipIn(r.start_time)}<span class="age">${r.created_at ? ageTxt(r.created_at) : ""}</span><span class="more-t">Details</span></div>
    <div class="more">
      <div class="books">${(prices.length ? prices : [[bb, bp]]).map(([b, p], i) =>
        `<span class="book${i === 0 && prices.length > 1 ? " best" : ""}">${BOOK_LOGO.has(b) ? "" : `<i style="background:${bookCol(b)}"></i>`}${bookTag(b)} <b>${odds(p)}</b></span>`).join("")}</div>
      <div class="muted" style="margin-top:8px;font-size:13px">Worth it at ${odds(r.worth_it_at)} or better.</div>
      ${ourP(r) != null ? `<div class="ours"><span>Market <b>${Math.round(r.probability * 100)}%</b></span><span>Our model <b class="${ourP(r) >= r.probability ? "won" : "lost"}">${Math.round(ourP(r) * 100)}%</b></span></div>` : ""}
      ${r.tier !== "WATCH" ? whyThis(r) : ""}
      ${r.tier === "WATCH" ? `<div class="muted" style="margin-top:8px">The bookie price is far from our fair price. Either a bookie price or the sharp price (Pinnacle or Betfair) we compare against is wrong. Don't bet it.</div>` : ""}
      ${withButton && !logged ? `<div class="acts"><button class="ghost" data-place="${r.rec_id}">I placed this bet</button><button class="ghost" data-dismiss="${r.rec_id}">Hide</button></div>` : ""}
    </div>
    ${withButton && logged ? `<div class="muted" style="margin-top:8px">You've logged this one.</div>` : ""}</div>`;
}

// Best uses of the bonus bets he holds: only at the bookmaker that holds them (a bonus can't move between bookies),
// ranked by "keeps" = win chance x winnings per $1 of bonus. Singles 2.50 to 8.00, the best 2 or 3 leg multi from
// different games (4.00 to 15.00), and the Power Ball when it's priced there.
const sydDate = t => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
function bonusWindow(t) {
  const d = sydDate(t), today = sydToday();
  const tom = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  if (bday === "today") return d === today;
  if (bday === "tomorrow") return d === tom;
  return new Date(t).getTime() < Date.now() + 7 * 864e5;
}
function bonusPicks(placed, book) {
  const ok = r => r.tier !== "WATCH" && !placed(r) && !clashOf(r) && r.probability > 0 && bonusWindow(r.start_time);
  const singles = [];
  for (const r of data.today) {
    if (!ok(r)) continue;
    const p = priceAt(r, book);
    if (p >= 2.5 && p <= 8) singles.push({ r, book, p, keep: r.probability * (p - 1) });
  }
  singles.sort((x, y) => y.keep - x.keep).splice(3);
  // Multi: legs whose price is closest to fair (highest win chance x price), one per game.
  // Multi legs can reuse a pick he has already bet as a single.
  const okLeg = r => r.tier !== "WATCH" && !clashOf(r) && r.probability > 0 && bonusWindow(r.start_time);
  const legs = data.today.filter(okLeg).map(r => ({ r, p: priceAt(r, book) })).filter(x => x.p >= 1.25 && x.p <= 4)
    .sort((a, b) => b.r.probability * b.p - a.r.probability * a.p).slice(0, 18);
  let best = null;
  const tryM = ls => {
    if (new Set(ls.map(x => x.r.event_id)).size < ls.length) return;
    const p = ls.reduce((a, x) => a * x.p, 1), prob = ls.reduce((a, x) => a * x.r.probability, 1);
    if (p < 4 || p > 15) return;
    const keep = prob * (p - 1);
    if (!best || keep > best.keep) best = { multi: ls.map(x => x.r), book, p, prob, keep };
  };
  for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
    tryM([legs[i], legs[j]]);
    for (let k = j + 1; k < legs.length; k++) tryM([legs[i], legs[j], legs[k]]);
  }
  const out = [...singles];
  if (best) out.push(best);
  const x = data.pb[0];
  if (x && !data.pb.some(clashOf) && (x.book || "sportsbet") === book && !data.pb.some(r => data.betOf[r.rec_id]) && x.true_prob > 0 && bonusWindow(x.start_time))
    out.push({ pb: true, book, p: Number(x.combined_price), prob: Number(x.true_prob), keep: x.true_prob * (x.combined_price - 1) });
  return out.sort((a, b) => b.keep - a.keep);
}
let bday = "week", resOpen = false, funOpen = false, noStakeOpen = false, funListOpen = false, weeklyOpen = false, pbOpen = false;
// Today's fun picks: chosen once per day (his time zone) and kept, so placing one doesn't bring up a new one.
// Up to 5 of the closest-to-fair bets priced 1.50 to 3.50 in the next 30 hours. Matched to the latest scan by game, market and side.
function funList() {
  const day = sydToday(), src = (full && full.today) || [], now = Date.now(), until = now + 30 * 36e5;
  let st = {}; try { st = JSON.parse(localStorage.getItem("funList") || "{}"); } catch (e) {}
  if (st.day !== day || !(st.keys || []).length) {
    const xs = src.filter(r => (r.tier === "LEAN" || r.tier === "PICK") && r.sportsbet_price >= 1.5 && r.sportsbet_price <= 3.5 && r.probability > 0
        && new Date(r.start_time).getTime() > now && new Date(r.start_time).getTime() < until && !full.soloOf[r.rec_id] && !clashOf(r) && !hiddenSports().includes(r.competition))
      .sort((a, b) => (b.probability - a.probability) || (b.ev - a.ev));
    const keys = [], games = new Set();
    for (const r of xs) { if (keys.length >= 5) break; if (games.has(gameOf(r))) continue; games.add(gameOf(r)); keys.push(sideKey(r)); }
    st = { day, keys };
    if (keys.length) localStorage.setItem("funList", JSON.stringify(st));
  }
  // Once every pick on the list is placed or started, later scans can add fresh ones.
  const fresh = () => src.filter(r => (r.tier === "LEAN" || r.tier === "PICK") && r.sportsbet_price >= 1.5 && r.sportsbet_price <= 3.5 && r.probability > 0
      && new Date(r.start_time).getTime() > now && new Date(r.start_time).getTime() < until && !full.soloOf[r.rec_id] && !data.betOf[r.rec_id] && !clashOf(r) && !(full.newsRec || {})[r.rec_id] && !hiddenSports().includes(r.competition))
    .sort((a, b) => (b.probability - a.probability) || (b.ev - a.ev));
  let changed = false;
  const liveKeys = st.keys.filter(k => src.some(r => sideKey(r) === k && new Date(r.start_time).getTime() > now && (data.betOf[r.rec_id] || !clashOf(r))));
  if (liveKeys.every(k => src.some(r => sideKey(r) === k && data.betOf[r.rec_id]))) {
    const games = new Set(src.filter(r => st.keys.includes(sideKey(r))).map(gameOf));
    for (const r of fresh()) { if (liveKeys.length >= 5) break; const g = gameOf(r); if (games.has(g)) continue; games.add(g); st.keys.push(sideKey(r)); liveKeys.push(sideKey(r)); changed = true; }
  }
  if (changed) localStorage.setItem("funList", JSON.stringify(st));
  const ids = new Set((data.today || []).map(r => r.rec_id));
  // A pick with late news after our price (a key player out) is dropped: the price it was chosen on is gone.
  const rows = st.keys.map(k => src.filter(r => sideKey(r) === k && new Date(r.start_time).getTime() > now && ids.has(r.rec_id) && (data.betOf[r.rec_id] || (!(full.newsRec || {})[r.rec_id] && !clashOf(r)))).sort((a, b) => b.rec_id - a.rec_id)[0]).filter(Boolean);
  // One pick per game, never two sides that work against each other (his report 23/12): a placed pick keeps its game,
  // otherwise the best win chance does.
  const seen = new Set(rows.filter(r => data.betOf[r.rec_id]).map(gameOf));
  return rows.filter(r => { if (data.betOf[r.rec_id]) return true; const g = gameOf(r); if (seen.has(g)) return false; seen.add(g); return true; });
}
const bopen = {};
const sydToday = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
function expiryTxt(d) {
  if (!d) return "No expiry entered";
  const n = Math.round((Date.parse(d) - Date.parse(sydToday())) / 864e5);
  const on = new Date(d + "T12:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
  return n <= 0 ? "Expires today" : n === 1 ? "Expires tomorrow" : `Expires in ${n} days (${on})`;
}

function renderBonus(placed) {
  const held = data.bonusHeld || [];
  if (!held.length) return "";
  const books = [...new Set(held.map(c => c.account))];
  let h = `<h2>Best uses for your bonus bets${cad("Updates after each price scan")}</h2><div class="muted" style="margin:-2px 0 8px;font-size:13px">Tap to see suggestions at the bookmaker that holds the bonus. A bonus bet pays the winnings only. "Keeps" is roughly what each $1 of bonus is worth on average: higher is better.</div>`;
  for (const b of books) {
    const cs = held.filter(c => c.account === b), tot = cs.reduce((a, c) => a + Number(c.amount), 0);
    const exp = cs.map(c => c.expires_on).filter(Boolean).sort()[0];
    const soon = exp && (Date.parse(exp) - Date.parse(sydToday())) / 864e5 <= 2;
    const picks = bonusPicks(placed, b);
    const card = x => {
      const nums = (pr, win) => `<div class="nums"><div><span>${bookTag(b)}</span> <b>${odds(pr)}</b></div><div><span>Win chance</span> <b>${win}</b></div><div><span>Keeps</span> <b>${Math.round(x.keep * 100)}c</b></div></div>`;
      if (x.pb) return `<div class="card pb"><div class="row"><div class="sel">Power Ball, ${data.pb.length}-leg multi</div><span class="tag POWERBALL">POWER BALL</span></div>
        ${nums(x.p, "1 in " + Math.round(1 / x.prob))}${priceNote(data.pb, b)}<button class="ghost" style="width:100%;margin-top:12px" data-bonuspb>I placed the Power Ball as a bonus bet</button></div>`;
      if (x.multi) return `<div class="card"><div class="row"><div class="sel">${x.multi.length}-leg multi</div><span class="tag">MULTI</span></div>
        <div style="margin-top:8px">${x.multi.map(l => `<div class="leg"><div>${pico(l)}${esc(l.selection)}${esc(lineTxt(l))}<div class="game">${esc(l.competition)} · ${esc(l.home_team)} v ${esc(l.away_team)} · ${esc(when(l.start_time))}</div></div><b>${odds(priceAt(l, b))}</b></div>`).join("")}</div>
        ${nums(x.p, Math.round(x.prob * 100) + "%")}<div class="muted" style="margin-top:6px">Place all legs in one multi at ${esc(bookName(b))}. It may price the multi a little differently: use the price it shows.</div>${priceNote(x.multi, b)}
        <button class="ghost" style="width:100%;margin-top:12px" data-bonusmulti="${x.multi.map(l => l.rec_id).join(",")}" data-book="${esc(b)}">I placed this multi as a bonus bet</button></div>`;
      return `<div class="card"><div class="row"><div><div class="sel">${pico(x.r)}${esc(x.r.selection)}${esc(lineTxt(x.r))}</div>
        <div class="game">${esc(x.r.competition)} · ${esc(x.r.home_team)} v ${esc(x.r.away_team)} · ${esc(when(x.r.start_time))}</div><div class="game">${esc(mkt(x.r.market))}</div></div></div>
        ${nums(x.p, Math.round(x.r.probability * 100) + "%")}${priceNote([x.r], b)}<button class="ghost" style="width:100%;margin-top:12px" data-bonus="${x.r.rec_id}" data-book="${esc(b)}">I placed this as a bonus bet</button></div>`;
    };
    h += `<details class="bonusd" data-bk="${esc(b)}"${bopen[b] ? " open" : ""}><summary class="card" style="list-style:none;cursor:pointer"><div class="row"><div><div class="sel">${bookTag(b)}: ${cs.length} bonus bet${cs.length === 1 ? "" : "s"}, ${money(tot)}</div>
      <div class="game${soon ? " lost" : ""}">${esc(expiryTxt(exp))}</div></div><span class="muted" style="white-space:nowrap">${picks.length} pick${picks.length === 1 ? "" : "s"}</span></div></summary>
      <div class="segc" style="margin:8px 0">${[["today", "Today"], ["tomorrow", "Tomorrow"], ["week", "Next 7 days"]].map(([v, t]) => `<button class="${bday === v ? "on" : ""}" data-bday="${v}">${t}</button>`).join("")}</div>
      ${picks.length ? picks.map(card).join("") : `<div class="card muted">Nothing at ${esc(bookName(b))} for ${bday === "week" ? "the next 7 days" : bday} yet. Try another day, or check after the next update.</div>`}</details>`;
  }
  return h;
}

// Our own models' chance for a pick: team models (p_model) or the NBA points model (p_blend).
const ourP = r => { const I = r.inputs || {}; const v = I.p_model ?? I.p_blend; return v == null ? null : Number(v); };
let anShown = 8;
function analysisReasons(r) {
  const I = r.inputs || {}, d = I.model_detail || {};
  if (r.market === "player_points") {
    const bits = [];
    if (I.mu_stats != null) bits.push(`Recent form: about ${Number(I.mu_stats).toFixed(1)} points${I.proj_min ? ` in ${Math.round(I.proj_min)} minutes` : ""}${I.ppm ? ` (${Number(I.ppm).toFixed(2)} a minute)` : ""}${I.games ? ` over the last ${I.games} games` : ""}.`);
    if (I.mu_market != null) bits.push(`The market expects ${Number(I.mu_market).toFixed(1)}. The line is ${r.line}.`);
    if (I.status) bits.push(`Injury report: ${esc(I.status)}.`);
    return bits;
  }
  if (d.home_pts != null) return [`Expected score: ${esc(r.home_team)} ${Math.round(d.home_pts)}, ${esc(r.away_team)} ${Math.round(d.away_pts)} (margin ${d.margin > 0 ? "+" : ""}${Number(d.margin).toFixed(1)}, total ${Math.round(d.total)}).`, "Built from each team's attack, defence and home advantage over recent seasons."];
  if (d.home_goals != null) return [`Expected goals: ${esc(r.home_team)} ${Number(d.home_goals).toFixed(1)}, ${esc(r.away_team)} ${Number(d.away_goals).toFixed(1)}.`,
    `Our chances: home ${Math.round(d.p_home * 100)}%, draw ${Math.round(d.p_draw * 100)}%, away ${Math.round(d.p_away * 100)}%.`];
  return [];
}
function analysisPicks() {
  // One line per game and market: the side our model likes most compared with the market.
  const best = {};
  for (const r of data.today) {
    const p = ourP(r); if (p == null || r.tier === "WATCH" || !(r.probability > 0)) continue;
    const k = r.event_id + "|" + r.market + "|" + (r.market === "player_points" ? r.selection.replace(/ (Over|Under)$/, "") : "");
    const d = p - r.probability;
    if (!best[k] || d > best[k].d) best[k] = { r, p, d };
  }
  return Object.values(best).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
}
// Picks to offer first when building a multi: Good value only, games not started yet.
function recommended() {
  const now = new Date(), seen = new Set(), out = [];
  const add = (r, why) => { if (r && !seen.has(String(r.rec_id)) && new Date(r.start_time) > now) { seen.add(String(r.rec_id)); out.push({ r, why }); } };
  data.today.filter(r => r.tier === "GOOD_VALUE" && priceAge(r) < 2).sort((a, b) => b.ev - a.ev).forEach(r => add(r, "Good value"));
  // Only Good value is recommended. Our analysis picks are research (Admin) until a model is proven (his call 20/12:
  // Today shows only what to bet); they can still be found with the search.
  return out;
}
const multiBtn = id => recommended().length >= 2 ? `<button class="ghost" style="width:100%;margin-top:4px" id="${id}">Build a multi from these</button>` : "";
function renderAnalysis(placed) {
  const xs = analysisPicks();
  if (!xs.length) return "";
  const rec = MODELS.map(([c, name, f]) => ({ c, name, ...modelStats(full.shadow.filter(f)) })).filter(m => xs.some(x => MODELS.find(z => z[0] === m.c)[2](x.r)));
  const card = ({ r, p, d }) => {
    const [bb, bp] = recPrices(r)[0] || [recBook(r), r.sportsbet_price];
    const val = p * bp - 1;
    return `<div class="card" data-rec="${r.rec_id}"><div class="row"><div style="min-width:0"><div class="sel">${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}</div>
      <div class="game">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))}</div></div>
      <span class="badge up" style="white-space:nowrap">+${Math.round(d * 100)} pts</span></div>
      <div class="ours"><span>Market <b>${Math.round(r.probability * 100)}%</b></span><span>Our model <b class="won">${Math.round(p * 100)}%</b></span><span>${bookTag(bb)} <b>${odds(bp)}</b></span></div>
      <ul class="anr">${analysisReasons(r).map(t => `<li>${t}</li>`).join("")}<li>If our model is right, ${odds(bp)} is ${val >= 0 ? `${pct(val)} value` : `still ${pct(val)} below fair`}.</li></ul>
      <div class="verdict"><b>NO BET</b> · our own model, not proven yet. ${r.tier === "GOOD_VALUE" ? "It's also a Good value pick above: bet it from there." : "The market is usually right when we disagree."}</div>
      ${placed(r) ? `<div class="muted" style="margin-top:8px">You've logged this one.</div>` : `<div class="acts"><button class="ghost" data-place="${r.rec_id}">I placed this bet</button><button class="ghost" data-dismiss="${r.rec_id}">Hide</button></div>`}</div>`;
  };
  return `<details class="an"${anOpen ? " open" : ""}><summary>Our analysis: ${xs.length} game${xs.length === 1 ? "" : "s"} our models rate higher than the market</summary>
    <div class="card" style="margin-top:8px">${rec.map(m => `<div class="setrow"><div>${ICON[m.c]} ${m.name}</div><div class="muted" style="text-align:right">${verdict(m)}${m.n ? `<div class="game">closer than the market ${Math.round(m.closer * 100)}% of the time</div>` : ""}</div></div>`).join("")}
      <div class="muted" style="margin-top:8px;font-size:13px">Our models use form, minutes, scoring rates, injuries and team ratings. The market is usually right when we disagree, so there's no suggested stake here until a model beats the market over 50+ results.</div></div>
    ${xs.slice(0, anShown).map(card).join("")}
    ${xs.length > anShown ? `<button class="ghost" style="width:100%" id="anmore">Show ${Math.min(10, xs.length - anShown)} more</button>` : ""}${multiBtn("mkmulti2")}</details>`;
}
let anOpen = false;


// ---------- $5 to $1,000 challenge ----------
// Start with $5 (or a bonus bet) and roll every win into the next bet until the total reaches $1,000. Rules:
// - value only: every leg must be priced at or above the sharp fair price at that bookmaker; no value, no bet that day;
// - checkpoints: the first time the total reaches $100 and $500, half of what's in play is banked and kept even if a later bet loses;
// - a bonus bet can start an attempt: a win puts its winnings in the pot, a loss costs no cash.
const LADDER = [5, 10, 20, 50, 100, 200, 500, 1000];
const CHECKPOINTS = [100, 500];
const GOAL = LADDER[LADDER.length - 1];
function chalState() {
  const rows = (full.chal || []).slice().sort((a, b) => a.run - b.run || a.step - b.step);
  const runs = {};
  rows.forEach(r => (runs[r.run] = runs[r.run] || []).push(r));
  const ids = Object.keys(runs).map(Number).sort((a, b) => a - b);
  const isBonus = r => !!(data.bonusOf && data.bonusOf[r.bet_id]);
  const sum = rs => { // where an attempt stands after its bets
    let pot = LADDER[0], banked = 0, status = "ready", step = 1, peak = 0, hit = new Set();
    const cost = rs.length && isBonus(rs[0]) ? 0 : LADDER[0];
    for (const r of rs) {
      step = r.step;
      if (!r.result) { status = "open"; pot = Number(r.stake); break; }
      if (r.result === "lost" || r.result === "half_lost") { status = "lost"; pot = 0; break; }
      // won, void, cashed out: carry the return on (a bonus bet returns its winnings only)
      pot = (isBonus(r) ? 0 : Number(r.stake)) + Number(r.profit || 0);
      if (isBonus(r) && r.result === "void") pot = 0;   // a voided bonus bet usually comes back as a bonus, not cash
      for (const c of CHECKPOINTS) if (!hit.has(c) && pot + banked >= c && pot + banked < GOAL) { hit.add(c); const k = Math.floor(pot / 2); banked += k; pot -= k; }
      peak = Math.max(peak, pot + banked);
      status = pot + banked >= GOAL ? "done" : pot > 0 ? "ready" : "lost";
      step = r.result === "void" ? r.step : r.step + 1;
    }
    return { pot, banked, total: pot + banked, status, step, peak, cost, bets: rs };
  };
  const hist = ids.map(id => ({ run: id, ...sum(runs[id]) }));
  const cur = hist.length ? hist[hist.length - 1] : null;
  const fresh = { run: (cur ? cur.run : 0) + 1, pot: LADDER[0], banked: 0, total: LADDER[0], status: "ready", step: 1, peak: 0, cost: LADDER[0], bets: [] };
  const live = cur && (cur.status === "open" || cur.status === "ready") ? cur : fresh;
  return { live, hist };
}
// The next milestone above the total (pot + banked), and the price the pot needs to get there.
const chalTarget = total => LADDER.find(m => m > total * 1.04) || GOAL;
const chalNeed = s => (chalTarget(s.total) - s.banked) / s.pot;
const valAt = (r, b) => { const p = priceAt(r, b); return p ? r.probability * p - 1 : -1; };
// Best value way to hit the price: a single, or a multi of 2 to 4 legs from different games at one bookmaker.
// Every leg must be at or above fair at that bookmaker. Overshooting the price is fine (it gets further up the ladder).
// A pick already bet as a single isn't offered again as a single, but can be a leg in a multi (his rule).
function chalSuggest(need, placed, opt = {}) {
  const lo = opt.lo || need * 0.93, hi = opt.hi || need * 1.6;
  const soon = Date.now() + 48 * 36e5, min = Date.now() + 10 * 6e4;
  const pool = data.today.filter(r => r.tier !== "WATCH" && !clashOf(r) && r.probability > 0 && new Date(r.start_time) > min && new Date(r.start_time) < soon);
  const books = b => !opt.book || b === opt.book;
  const opts = [];
  for (const r of pool) if (!placed(r)) for (const [b, p] of recPrices(r)) if (books(b) && p >= lo && p <= hi && valAt(r, b) >= 0) opts.push({ legs: [r], book: b, price: p, prob: r.probability });
  const bookSet = new Set(); pool.forEach(r => recPrices(r).forEach(([b]) => books(b) && bookSet.add(b)));
  for (const b of bookSet) {
    const legs = pool.map(r => ({ r, p: priceAt(r, b) })).filter(x => x.p >= 1.2 && valAt(x.r, b) >= 0)
      .sort((x, y) => y.r.probability * y.p - x.r.probability * x.p).slice(0, 20);
    const walk = (from, chosen, price, prob) => {
      if (chosen.length >= 2 && price >= lo && price <= hi) opts.push({ legs: chosen.map(x => x.r), book: b, price, prob });
      if (chosen.length === 4 || price > hi) return;
      for (let i = from; i < legs.length; i++) {
        const x = legs[i]; if (chosen.some(c => c.r.event_id && c.r.event_id === x.r.event_id)) continue;
        walk(i + 1, [...chosen, x], price * x.p, prob * x.r.probability);
      }
    };
    walk(0, [], 1, 1);
  }
  // Rank by expected return per $1 (a bonus bet by winnings only), with a small nudge towards fewer legs.
  opts.forEach(o => { o.score = o.prob * (opt.bonus ? o.price - 1 : o.price) - (o.legs.length - 1) * 0.01; });
  return opts.sort((a, b) => b.score - a.score)[0] || null;
}
function chalCard(sg, stake, attrs, label, bonus) {
  const ret = bonus ? stake * (sg.price - 1) : stake * sg.price;
  return `<div style="margin-top:8px">${sg.legs.map(l => `<div class="leg"><div>${pico(l)}${esc(l.selection)}${esc(lineTxt(l))}<div class="game">${esc(l.competition)} · ${esc(l.home_team)} v ${esc(l.away_team)} · ${esc(when(l.start_time))}</div></div><b>${odds(priceAt(l, sg.book) || l.sportsbet_price)}</b></div>`).join("")}</div>
    <div class="nums"><div><span>${bookTag(sg.book)}</span> <b>${odds(sg.price)}</b></div><div><span>Win chance</span> <b>${Math.round(sg.prob * 100)}%</b></div><div><span>${bonus ? "Bonus bet" : "Stake"}</span> <b>${money(stake)}</b></div><div><span>${bonus ? "Pays" : "Returns"}</span> <b>${money(ret)}</b></div></div>
    ${priceNote(sg.legs, sg.book)}
    <button class="ghost" style="width:100%;margin-top:12px" data-chal="${sg.legs.map(l => l.rec_id).join(",")}" data-book="${esc(sg.book)}" ${attrs}>${label}</button><div class="bkrow">${bookLink(sg.book)}</div>`;
}
function renderChallenge(placed) {
  if (full.chal == null) return "";   // database not ready yet
  const { live, hist } = chalState();
  const target = chalTarget(live.total);
  const reached = Math.max(live.total, LADDER[0]);
  const ladder = `<div class="ladder">${LADDER.map(m => `<span class="${m <= reached ? "on" : ""}${m === target ? " next" : ""}${CHECKPOINTS.includes(m) ? " cp" : ""}">$${m >= 1000 ? "1k" : m}</span>`).join("")}</div>`;
  // Chance of going all the way from here: about pot/needed per step, less roughly 3% for the bookie's margin even on fair-or-better prices.
  let chance = 1; { let s = { pot: live.pot, banked: live.banked, total: live.total }, n = 0;
    while (s.total < GOAL && n++ < 12) { const t = chalTarget(s.total), np = t - s.banked; chance *= (s.pot / np) * 0.97; s = { pot: np, banked: s.banked, total: t };
      for (const c of CHECKPOINTS) if (s.total >= c && live.total < c && s.total < GOAL) { const k = Math.floor(s.pot / 2); s.banked += k; s.pot -= k; } } }
  let body = "";
  const lim = limitHit();
  const stepTxt = `Step ${live.step}: turn ${money(live.pot)} into ${money(target - live.banked)}${live.banked ? ` (${money(target)} with what's banked)` : ""}. Needs about ${odds(chalNeed(live))} or more.`;
  if (lim) body = `<div class="muted" style="margin-top:8px">Paused until the 1st: you've reached your loss limit for the month.</div>`;
  else if (live.status === "open") {
    const ob = live.bets[live.bets.length - 1], bon = data.bonusOf && data.bonusOf[ob.bet_id];
    body = `<div class="muted" style="margin-top:8px">Step ${live.step}: ${money(ob.stake)}${bon ? " bonus bet" : ""} at ${odds(ob.price)} is running (${esc(ob.notes || "")}). Win and it ${bon ? "pays" : "returns"} ${money(bon ? ob.stake * (ob.price - 1) : ob.stake * ob.price)}.</div>`
      // Each leg with its live score and status until the bet settles (same as My bets).
      + (() => { const b = (data.open || []).find(x => x.bet_id === ob.bet_id); return b ? `<div style="margin-top:8px">${liveLegs(b) || legList(b)}</div>` : ""; })();
  } else {
    const sg = chalSuggest(chalNeed(live), placed);
    const attrs = `data-stake="${live.pot}" data-run="${live.run}" data-step="${live.step}"`;
    body = `<div class="muted" style="margin-top:8px">${stepTxt}</div>` + (noRoom() ? `<div class="muted" style="margin-top:8px">Paused: your open bets use up what's left of your loss limit.</div>` : sg ? chalCard(sg, live.pot, attrs, "I placed it")
      : `<div class="muted" style="margin-top:8px">No value bet at that price in the next 48 hours. Skip today rather than force one. Check after the next price update.</div>`);
    // Start an attempt with a bonus bet instead of $5: aim for about 3 to 5, ranked by winnings x win chance.
    const held = (full.bonusHeld || []).slice().sort((a, b) => String(a.expires_on || "9").localeCompare(String(b.expires_on || "9")));
    if (live.step === 1 && !live.bets.length && held.length) {
      const c = held[0], amt = Number(c.amount);
      const bs = chalSuggest(0, placed, { book: c.account, bonus: true, lo: 3, hi: 6 });
      body += `<details style="margin-top:12px"${sg ? "" : " open"}><summary>Or start with your ${money(amt)} ${esc(bookName(c.account))} bonus bet (no cash risk)</summary>
        ${bs ? `<div class="muted" style="margin-top:6px">If it wins, the winnings become your pot, already past the first steps. If it loses, it costs you no cash.</div>${chalCard(bs, amt, `data-stake="${amt}" data-run="${live.run}" data-step="1" data-bonuschal="1"`, "I placed it as a bonus bet", true)}`
        : `<div class="muted" style="margin-top:6px">No value bet at about 3 to 6 at ${esc(bookName(c.account))} right now.</div>`}</details>`;
    }
  }
  const past = hist.filter(x => x.status === "lost" || x.status === "done");
  const best = past.reduce((m, x) => Math.max(m, x.peak), 0);
  const spent = hist.reduce((a, x) => a + x.cost, 0), kept = past.reduce((a, x) => a + (x.status === "done" ? x.total : x.banked), 0);
  const histHtml = past.length ? `<details style="margin-top:10px"><summary>${past.length} past attempt${past.length > 1 ? "s" : ""}${best ? ` · best ${money(best)}` : ""}</summary>
    ${past.slice().reverse().map(x => { const wins = x.bets.filter(r => r.result === "won").length, last = x.bets[x.bets.length - 1];
      const res = x.status === "done" ? money(x.total) : x.banked ? "kept " + money(x.banked) : x.cost ? "-" + money(x.cost) : "bonus lost";
      return `<div class="leg"><div>Attempt ${x.run}<div class="game">${x.status === "done" ? "Reached $1,000" : `${wins} win${wins === 1 ? "" : "s"}, lost at step ${last.step}${x.peak ? ", peak " + money(x.peak) : ""}`} · ${esc(day(last.placed_at))}</div></div><b class="${x.status === "done" || x.banked ? "won" : "lost"}">${res}</b></div>`; }).join("")}
    <div class="muted" style="margin-top:6px;font-size:13px">${hist.length} attempt${hist.length > 1 ? "s" : ""} so far, ${money(spent)} cash put in${kept ? `, ${money(kept)} banked` : ""}.</div></details>` : "";
  const done = live.status === "done";
  return `<h2>$5 to $1,000 challenge${cad("One step at a time")}</h2><div class="card chal"><div class="row"><div class="sel">Attempt ${live.run}</div><div style="text-align:right"><b style="font-size:20px">${money(live.pot)}</b>${live.banked ? `<div class="game">+ ${money(live.banked)} banked</div>` : ""}</div></div>
    ${ladder}${body}
    <div class="muted" style="margin-top:10px;font-size:13px">Value bets only. At $100 and $500 half is banked, so a later loss doesn't take it all. Stop at $1,000 and withdraw it. Chance of reaching $1,000 from here: about 1 in ${Math.round(1 / chance).toLocaleString("en-AU")}. Each $5 start counts towards your loss limit.</div>
    ${histHtml}</div>`;
}
// Value multi of the day: 2-3 legs from different games at one bookmaker, every leg at or above its fair price,
// together worth at least +3% with a 15%+ win chance. Legs he has already bet as singles can be reused.
// A 3-leg multi at Sportsbet comes first when one qualifies, because Sportsbet's bet-return offers need 3+ legs.
// freshOnly: skip legs whose own card says WAIT or CHECK FIRST (price 2+ hours old, or late news since it was priced).
const legReady = r => priceAge(r) < 2 && !(full.newsRec || {})[r.rec_id];
function valueMulti(freshOnly) {
  const now = Date.now(), until = now + 36 * 36e5;
  let best = null, best3 = null;
  for (const a of data.accts || []) {
    const book = a.account;
    const legs = data.today.filter(r => r.tier !== "WATCH" && !clashOf(r) && r.probability > 0 && !hiddenSports().includes(r.competition) && (!freshOnly || legReady(r))
        && new Date(r.start_time).getTime() > now && new Date(r.start_time).getTime() < until)
      .map(r => ({ r, p: Number(priceAt(r, book)) })).filter(x => x.p >= 1.3 && x.p <= 3.5 && x.r.probability * x.p >= 1)
      .sort((x, y) => y.r.probability * y.p - x.r.probability * x.p).slice(0, 15);
    const tryM = ls => {
      if (new Set(ls.map(x => gameOf(x.r))).size < ls.length) return;
      const p = ls.reduce((m, x) => m * x.p, 1), prob = ls.reduce((m, x) => m * x.r.probability, 1), ev = prob * p - 1;
      if (ev < 0.03 || prob < 0.15) return;
      const m = { legs: ls.map(x => x.r), prices: ls.map(x => x.p), book, p, prob, ev };
      if (!best || ev > best.ev || (ev === best.ev && prob > best.prob)) best = m;
      if (book === "sportsbet" && ls.length === 3 && (!best3 || ev > best3.ev)) best3 = m;
    };
    for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
      tryM([legs[i], legs[j]]);
      for (let k = j + 1; k < legs.length; k++) tryM([legs[i], legs[j], legs[k]]);
    }
  }
  if (best3) best = best3;
  if (best) {
    const bal = data.bank ? Number(data.bank.balance) : 0;
    const [mult] = STYLES[P.stake_style] || STYLES.standard;
    best.stake = capStake(Math.round(Math.min(0.5 * mult * best.ev / (best.p - 1), 0.05) * bal * 100) / 100);
  }
  return best;
}
function valueMultiCard() {
  // Placed today: follow it here. Checked first, because its legs' prices age and later scans can pick other legs.
  const all = valueMulti(false), m = valueMulti(true);
  const tagged = (data.open || []).find(b => multiKind(b) === "value multi" && new Date(b.placed_at).toLocaleDateString("en-CA", { timeZone: TZ }) === sydToday());
  const vb = tagged ? tagged.bet_id : (m && multiPlaced(m.legs)) || (all && multiPlaced(all.legs));
  if (vb) { const b = betById(vb); return b ? betStatusCard(b, "Value multi", "vmbet", "") : `<div class="card muted">Placed. Today's value multi is under My bets.</div>`; }
  if (!m && all) return `<div class="muted" id="vmwait" style="margin:6px 0 4px;font-size:13px"><b>No value multi to bet yet.</b> The only one we can see (${all.legs.map(r => esc(r.selection + lineTxt(r))).join(" + ")}) uses a price that's over 2 hours old or has had late news since. It shows here if it's still value after the next price check.</div>`;
  if (!m) return `<div class="muted" style="margin:6px 0 4px;font-size:13px">No value multi today: no 2 or 3 picks at one bookmaker are each at or above their fair price.</div>`;
  if (!(m.stake > 0)) return `<div class="muted" style="margin:6px 0 4px;font-size:13px">There's a value multi today, but your loss limit is nearly used up, so no stake.</div>`;
  const vk = vmKey(m);
  if (hiddenVM()[vk] !== undefined) return `<div class="muted" style="margin:6px 0 4px;font-size:13px">Value multi hidden. <button class="ghost small" id="vmshow">Show again</button></div>`;
  return `<div class="card"><div class="row"><div class="sel">Value multi: ${m.legs.length} legs at ${odds(m.p)}${cad("Updates after each price scan")}</div><span class="tag GOOD_VALUE">MULTI</span></div>
    ${m.legs.map((r, i) => `<div class="setrow"><div style="min-width:0"><div>${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}</div><div class="game">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))}${data.soloOf[r.rec_id] ? " · you have this single" : ""}</div></div><b>${odds(m.prices[i])}</b></div>`).join("")}
    <div class="nums"><div><span>${bookTag(m.book)}</span> <b>${odds(m.p)}</b></div><div><span>Win chance</span> <b>${(m.prob * 100).toFixed(0)}%</b></div><div><span>Value</span> <b class="won">${pct(m.ev)}</b></div><div><span>Stake</span> <b>${money(m.stake)}</b></div></div>
    <div class="verdict bet"><b>BET ${money(m.stake)}</b> at ${esc(bookName(m.book))} if the combined price is still ${odds(m.p)} or better. Each leg pays at least its fair price, so together they pay more than the chance is worth. Wins about ${Math.round(m.prob * 100)} in 100, so expect plenty of losses.${m.legs.length === 3 && m.book === "sportsbet" ? " Three legs, so it counts for Sportsbet bet-return offers if you have one." : ""}</div>${priceNote(m.legs, m.book)}
    <div class="acts"><button class="primary" data-vmulti="${m.legs.map(r => r.rec_id).join(",")}" data-book="${esc(m.book)}" data-stake="${m.stake}">I placed this multi</button><button class="ghost" data-vmhide="${esc(vk)}" data-until="${esc(m.legs.map(r => r.start_time).sort()[0])}">Hide</button></div><div class="bkrow">${bookLink(m.book)}</div></div>`;
}
// Placed already: an open bet with 2+ legs holds every leg of this multi (by game, market and side, so a leg he
// also has as a single, or a later scan's new pick id, still counts).
function multiPlaced(legs) {
  const by = {}; (data.openLegs || []).forEach(l => { (by[l.bet_id] = by[l.bet_id] || new Set()).add(sideKey(l)); });
  return (Object.entries(by).find(([, set]) => set.size >= 2 && legs.every(r => set.has(sideKey(r)))) || [])[0] || null;
}
// Which suggestion a multi came from (tagged when logged from the card; BET-20261220-08 predates the tag).
const multiKind = b => b.bet_id === "BET-20261220-08" ? "value multi" : (String(b.notes || "").split(" || ")[1] || "").trim();
// What actually happened to a pick (Admin record): the player's box line for props, the final score otherwise.
const n0 = v => v == null ? "-" : Number(v) % 1 ? Number(v).toFixed(1) : String(Number(v));
function recActual(r) {
  const x = (full.actOf || {})[r.rec_id]; if (!x) return "";
  let t;
  if (r.market === "player_points") {
    if (x.played === false) t = "Did not play";
    else if (x.points == null) return "";
    else t = `<b>${n0(x.points)} pts</b> (${Number(x.points) > Number(r.line) ? "over" : "under"} ${n0(r.line)}) · ${n0(x.rebounds)} reb · ${n0(x.assists)} ast · ${n0(Math.round(x.minutes || 0))} min`;
  } else if (x.home_score != null) {
    t = `Final: ${esc(r.home_team)} <b>${n0(x.home_score)}</b> - <b>${n0(x.away_score)}</b> ${esc(r.away_team)}`;
    if (r.market === "totals") t += ` · total ${n0(Number(x.home_score) + Number(x.away_score))}`;
  } else return "";
  return `<div class="game">${t}</div>`;
}
// Value multis he hid: kept on this phone, keyed by the legs, until the first game starts. A different multi still shows.
const VMKEY = "hiddenVM";
const vmKey = m => m.legs.map(r => String(r.rec_id)).sort().join(",");
function hiddenVM() {
  let h = {}; try { h = JSON.parse(localStorage.getItem(VMKEY) || "{}"); } catch (e) {}
  const now = Date.now(), out = {};
  for (const [k, t] of Object.entries(h)) if (!t || new Date(t).getTime() > now) out[k] = t;
  return out;
}
// Fun pick of the day: the closest-to-fair bet priced 1.50 to 3.50 in the next 30 hours (same rule as the engine's alert).
// One game, whatever the market (props and game lines can carry different ids).
const gameOf = r => `${r.home_team}|${r.away_team}|${String(r.start_time).slice(0, 10)}`;
// Fun multi: unused fun picks at one bookmaker he has, different games, up to 3 legs.
// Prefers 3 legs at Sportsbet (its bet-return offers need 3+ legs), then the most legs, then the best value.
function funMulti(fl) {
  let best = null;
  for (const a of data.accts || []) {
    const book = a.account;
    const xs = fl.filter(r => !data.betOf[r.rec_id]).map(r => ({ r, p: Number(priceAt(r, book)) })).filter(x => x.p >= 1.3)
      .sort((x, y) => y.r.probability * y.p - x.r.probability * x.p);
    const legs = [], games = new Set();
    for (const x of xs) { const g = gameOf(x.r);
      if (legs.length >= 3) break; if (games.has(g)) continue; games.add(g); legs.push(x); }
    if (legs.length < 2) continue;
    const p = legs.reduce((m, x) => m * x.p, 1), prob = legs.reduce((m, x) => m * x.r.probability, 1);
    const m = { legs: legs.map(x => x.r), prices: legs.map(x => x.p), book, p, prob, ev: prob * p - 1 };
    const score = x => [x.legs.length === 3 && x.book === "sportsbet" ? 1 : 0, x.legs.length, x.ev];
    const [a1, b1] = [score(m), best ? score(best) : null];
    if (!best || a1[0] > b1[0] || (a1[0] === b1[0] && (a1[1] > b1[1] || (a1[1] === b1[1] && a1[2] > b1[2])))) best = m;
  }
  if (best) best.stake = capStake(3);
  return best;
}
// Over/under multi (his ask 23/12): one game total per game, the side nearest fair at one bookmaker he has, up to 6 legs.
// Only prices from the last 4 hours (the pre-start check prices each game within 4 hours of tip), no late news,
// games starting 30+ minutes from now and not already in a bet. Fewer than 2 legs: no multi today.
function totalsMulti() {
  const now = Date.now(), cut = now + 30 * 6e4, until = now + 30 * 36e5;
  const xs = (data.today || []).filter(r => r.market === "totals" && !clashOf(r) && r.probability > 0 && new Date(r.start_time).getTime() > cut
    && new Date(r.start_time).getTime() < until && r.created_at && priceAge(r) < 4 && !(full.newsRec || {})[r.rec_id] && !hiddenSports().includes(r.competition));
  const inBet = new Set(xs.filter(r => data.betOf[r.rec_id]).map(gameOf));
  let best = null;
  for (const a of data.accts || []) {
    const book = a.account, byGame = {};
    for (const r of xs) { if (inBet.has(gameOf(r))) continue; const pr = Number(priceAt(r, book));
      if (!(pr >= 1.6 && pr <= 2.3)) continue; const e = r.probability * pr - 1, g = gameOf(r);
      if (!byGame[g] || e > byGame[g].e) byGame[g] = { r, p: pr, e }; }
    const legs = Object.values(byGame).sort((x, y) => y.e - x.e).slice(0, 6);
    if (legs.length < 2) continue;
    const p = legs.reduce((m, x) => m * x.p, 1), prob = legs.reduce((m, x) => m * x.r.probability, 1);
    const m = { legs: legs.map(x => x.r), prices: legs.map(x => x.p), book, p, prob, ev: prob * p - 1 };
    if (!best || m.legs.length > best.legs.length || (m.legs.length === best.legs.length && m.ev > best.ev)) best = m;
  }
  if (best) best.stake = capStake(2);
  return best;
}
function totalsMultiHtml(tm) {
  if (!tm || !(tm.stake > 0)) return "";
  return `<div class="card pb"><div class="row"><div class="sel">Over/under multi: ${tm.legs.length} legs at ${bookTag(tm.book)}, about ${odds(tm.p)}${cad("Can change after each price scan")}</div><span class="tag POWERBALL">FUN</span></div>
    ${tm.legs.map((r, i) => `<div class="leg"><div>${pico(r)}${esc(r.selection)} ${esc(String(Number(r.line)))} points<div class="game">${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))} · price from ${esc(when(r.created_at))}</div></div><b>${odds(tm.prices[i])}</b></div>`).join("")}
    <div class="game" style="margin-top:6px">Wins about ${(tm.prob * 100).toFixed(tm.prob < 0.1 ? 1 : 0)}% of the time (1 in ${Math.round(1 / tm.prob)}) · ${tm.ev >= 0 ? "about break-even" : `loses about ${Math.round(-tm.ev * 100)}c per $1 on average`}. Each leg is the side nearest its fair price. Check the lines match at the bookie: if a line has moved, leave that leg out.</div>${priceNote(tm.legs, tm.book)}
    <button class="ghost" style="width:100%;margin-top:10px" data-tmulti="${tm.legs.map(r => r.rec_id).join(",")}" data-book="${esc(tm.book)}" data-stake="${tm.stake}">I placed this over/under multi (${money(tm.stake)})</button>
    <div class="bkrow">${bookLink(tm.book)}</div></div>`;
}
function funMultiHtml(fm) {
  if (!fm || !(fm.stake > 0)) return "";
  return `<div class="card" style="margin:8px 0;background:var(--bg2,rgba(255,255,255,.03))"><div class="sel">Fun multi: ${fm.legs.length} legs at ${bookTag(fm.book)}, about ${odds(fm.p)}</div>
          ${fm.legs.map((r, i) => `<div class="leg"><div>${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}<div class="game">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))}</div></div><b>${odds(fm.prices[i])}</b></div>`).join("")}
          <div class="game" style="margin-top:6px">Wins about ${Math.round(fm.prob * 100)} in 100 · ${fm.ev >= 0 ? "about break-even" : `loses about ${Math.round(-fm.ev * 100)}c per $1`}. All legs at one bookie, so it's one bet.${fm.legs.length === 3 && fm.book === "sportsbet" ? " Three legs, so it counts for Sportsbet bet-return offers." : ""}</div>
          ${priceNote(fm.legs, fm.book)}
          <button class="ghost" style="width:100%;margin-top:10px" data-fmulti="${fm.legs.map(r => r.rec_id).join(",")}" data-book="${esc(fm.book)}" data-stake="${fm.stake}">I placed this fun multi (${money(fm.stake)})</button>
          <div class="bkrow">${bookLink(fm.book)}</div></div>`;
}
function funPick(placed) {
  const until = Date.now() + 30 * 36e5;
  const xs = data.today.filter(r => (r.tier === "LEAN" || r.tier === "PICK") && new Date(r.start_time).getTime() < until
    && r.sportsbet_price >= 1.5 && r.sportsbet_price <= 3.5 && r.probability > 0 && !placed(r) && !hiddenSports().includes(r.competition));
  return xs.sort((a, b) => (b.ev - a.ev) || (b.probability - a.probability))[0] || null;
}

// Cards he swiped away or hid on Today. Kept on this phone only, and dropped once the game has started.
const HKEY = "hiddenRecs";
function hiddenRecs() {
  let h = {}; try { h = JSON.parse(localStorage.getItem(HKEY) || "{}"); } catch (e) {}
  const now = Date.now(), out = {};
  for (const [k, t] of Object.entries(h)) if (!t || new Date(t).getTime() > now) out[k] = t;
  return out;
}
function hideRec(id) {
  const h = hiddenRecs(), r = data.today.find(x => String(x.rec_id) === String(id));
  h[id] = r ? r.start_time : new Date(Date.now() + 2 * 864e5).toISOString();
  localStorage.setItem(HKEY, JSON.stringify(h));
}
function renderToday() {
  const all = data.today, hid = hiddenRecs();
  const nHid = all.filter(r => hid[r.rec_id] !== undefined).length;
  data.today = all.filter(r => hid[r.rec_id] === undefined);
  try { return renderTodayInner() + (nHid ? `<button class="ghost small" style="width:100%;margin-top:8px" id="unhide">${nHid} hidden card${nHid === 1 ? "" : "s"} · Show again</button>` : ""); }
  finally { data.today = all; }
}
// A bet from the fun section, found among open or settled bets (not filtered by sport).
const betById = id => id && ((full.open || []).find(b => b.bet_id === id) || (full.results || []).find(b => b.bet_id === id));
// Status card for a placed fun bet or Power Ball: running (tap for live legs) or won / lost / void with each leg's result.
const betOpenState = {};
function betStatusCard(b, label, cls, next) {
  const bon = data.bonusOf[b.bet_id], open = !b.result;
  const pays = bon ? b.stake * (b.price - 1) : b.stake * b.price;
  const head = open ? `${label} placed ✓` : b.result === "won" ? `${label} won ✓` : b.result === "lost" ? `${label} lost` : `${label} ${RES[b.result] || b.result}`;
  const sub = open ? `${money(b.stake)}${bon ? " bonus bet" : ""} at ${odds(b.price)} · tap to follow the legs`
    : `${money(b.stake)}${bon ? " bonus bet" : ""} at ${odds(b.price)} · <span class="${Number(b.profit) > 0 ? "won" : Number(b.profit) < 0 ? "lost" : "void"}">${Number(b.profit) > 0 ? "+" : ""}${money(b.profit)}</span> · settled ${esc(when(b.settled_at))}`;
  const body = open ? (liveLegs(b) || legList(b)) + `<div class="nums"><div><span>${bon ? "Bonus bet" : "Stake"}</span> <b>${money(b.stake)}</b></div><div><span>Odds</span> <b>${odds(b.price)}</b></div><div><span>${bon ? "Pays if it wins" : "Returns"}</span> <b>${money(pays)}</b></div></div>`
    : (legLines(b.bet_id) || legList(b)) + `<div class="muted" style="margin-top:8px">It's also in Results.</div>`;
  return `<details class="card pb ${cls}" data-bs="${esc(b.bet_id)}"${betOpenState[b.bet_id] ? " open" : ""}><summary><div class="sel">${head}</div><div class="game">${sub}</div></summary>${body}${next ? `<div class="muted" style="margin-top:8px">${next}</div>` : ""}</details>`;
}
// Singles first (audit 23/12): a multi adds every leg's bookie margin. Shows his own record for each when he has one.
function singlesNote() {
  const rs = (full.results || []), pl = f => rs.filter(f).reduce((t, r) => t + Number(r.profit || 0), 0);
  const isMulti = r => r.bet_type && r.bet_type !== "single", nS = rs.filter(r => r.bet_type === "single").length, nM = rs.filter(isMulti).length;
  const own = nS >= 5 && nM >= 5 ? ` Your record: singles ${pl(r => r.bet_type === "single") >= 0 ? "+" : "-"}${money(Math.abs(pl(r => r.bet_type === "single")))} over ${nS}, multis ${pl(isMulti) >= 0 ? "+" : "-"}${money(Math.abs(pl(isMulti)))} over ${nM}.` : "";
  return `<div class="muted" style="font-size:13px;margin:8px 0 4px">Best as singles: each pick has its own stake above. A multi adds every leg's bookie margin, so it loses more over time.${own}</div>`;
}
// ---------- Today ----------
// When prices are next due. Same times and rules as the engine (plan.py JOBS, prestart.py): full scans at fixed times,
// and each sport again shortly before its games (gameCheck). Runs start 10-40 minutes late.
const RUNS = [[5, 40], [6, 0], [8, 20], [10, 0], [12, 20], [13, 20], [14, 20], [15, 20], [16, 50], [19, 0], [19, 20], [20, 20], [21, 20], [22, 30]];
const SCANS = [[6, 0, "all sports"], [10, 0, "NBA player points"], [19, 0, "tomorrow's games"]];
const ymdIn = t => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const sydYmd = t => new Date(t).toLocaleDateString("en-CA", { timeZone: SYD });
function sydAt(ymd, h, m) {   // Sydney wall time -> timestamp, in or out of daylight saving
  const [y, mo, d] = ymd.split("-").map(Number), base = Date.UTC(y, mo - 1, d, h, m);
  for (const off of [11, 10]) { const t = base - off * 36e5; if (Number(new Date(t).toLocaleString("en-AU", { timeZone: SYD, hour: "numeric", hourCycle: "h23" })) === h) return t; }
  return base - 10 * 36e5;
}
const LATE = 40 * 6e4;   // a run up to 40 minutes past its time may still be on its way
// When a sport's game lines (or player points) were last priced, from the picks themselves.
const pricedAt = (comp, props) => Math.max(0, ...full.today.filter(r => (!comp || r.competition === comp) && (r.market === "player_points") === !!props && r.created_at).map(r => +new Date(r.created_at)));
// The next run that can price this pick again in time to use it, or null. Same rules as the engine (prestart.py due(), collect.py):
// the 6 AM scan prices every sport (NBA only when a game starts before 10:30 AM), player points are priced at 10 AM only, and any
// run prices a sport whose next game starts within 4 hours and before a later run could get to it, unless it was priced in the
// last 2 hours. The monthly odds allowance can still skip one.
let runDays = {};   // a day's run times, worked out once (time zone maths is slow)
const runsOn = d => runDays[d] = runDays[d] || RUNS.map(([h, m]) => ({ t: sydAt(d, h, m), h, m, d }));
function gameCheck(r) {
  const now = Date.now(), M = 6e4, g = +new Date(r.start_time), props = r.market === "player_points", last = pricedAt(r.competition, props);
  const starts = full.today.filter(x => x.competition === r.competition).map(x => +new Date(x.start_time));
  const days = [...new Set([0, 1, 2, 3, 4, 5].map(d => sydYmd(now + d * 864e5)))], runs = days.flatMap(runsOn);
  for (const [i, { t, h, m, d }] of runs.entries()) {
    const n = Math.max(t + 35 * M, now);   // runs start about 35 minutes late
    if (t + LATE <= now) continue;
    if (n + 15 * M > g) return null;   // too close to the start to use
    if (props) { if (h === 10 && last < t && g - n < 14 * 36e5) return t; continue; }
    if (h === 6 && m === 0 && last < t && (r.competition !== "NBA" || starts.some(x => x > n && x < sydAt(d, 10, 30)))) return t;
    const first = Math.min(...starts.filter(x => x >= n + 5 * M)), next = runs.slice(i + 1).find(x => x.t > n);
    if (first - n <= 4 * 36e5 && next && first <= next.t + 80 * M && n - last >= 120 * M) return t;
  }
  return null;
}
// The next check of a sport's game lines.
const sportCheck = comp => Object.values(Object.fromEntries(full.today.filter(r => r.competition === comp && r.market !== "player_points" && +new Date(r.start_time) > Date.now()).map(r => [r.start_time, r]))).map(gameCheck).filter(Boolean).sort((a, b) => a - b)[0] || null;
function nextCheckTxt() {
  const now = Date.now(), xs = [sydYmd(now), sydYmd(now + 864e5)].flatMap(d => SCANS.map(([h, m, l]) => ({ t: sydAt(d, h, m), l })))
    .filter(x => x.t + LATE > now && pricedAt("", x.l === "NBA player points") < x.t);
  [...new Set(full.today.map(r => r.competition))].forEach(c => { const t = sportCheck(c); if (t) xs.push({ t, l: c }); });
  const x = xs.sort((a, b) => a.t - b.t)[0];
  return x.t <= now ? `A price check is due any minute (${x.l}).` : `Next price check: ${aboutTxt(x.t)} (${x.l}).`;
}
// A run's usual time on his clock, like "6 AM".
const runTxt = (h, m = 0) => timeTxt(sydAt(sydYmd(Date.now()), h, m)).toUpperCase();
const timeTxt = t => new Date(t).toLocaleTimeString("en-AU", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).replace(":00", "");
const dayTxt = t => ymdIn(t) === ymdIn(Date.now()) ? (Number(new Date(t).toLocaleString("en-AU", { timeZone: TZ, hour: "numeric", hourCycle: "h23" })) >= 17 ? "Tonight" : "Today")
  : ymdIn(t) === ymdIn(Date.now() + 864e5) ? "Tomorrow" : new Date(t).toLocaleDateString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const aboutTxt = t => `about ${timeTxt(t)}${ymdIn(t) === ymdIn(Date.now()) ? "" : dayTxt(t) === "Tomorrow" ? " tomorrow" : " " + dayTxt(t)}`;
const isTeam = r => r.selection === r.home_team || r.selection === r.away_team;
const pickName = r => r.market === "h2h" && isTeam(r) ? `${r.selection} to win` : r.selection + lineTxt(r) + (r.market === "totals" ? " points" : "");
const gameTxt = r => `${r.competition} · ${isTeam(r) ? "v " + (r.selection === r.home_team ? r.away_team : r.home_team) : `${r.home_team} v ${r.away_team}`} · ${dayTxt(r.start_time)} ${timeTxt(r.start_time)}`;
// A Good value pick. Ready: stake, price and lowest price to accept up front. Old price or late news: a small card that says not to bet yet.
function valueCard(r) {
  const prices = recPrices(r), [bb, bp] = prices[0] || [recBook(r), r.sportsbet_price];
  const news = (full.newsRec || {})[r.rec_id], ready = legReady(r), stake = Number(r.suggested_stake) || 0, chk = gameCheck(r);
  const more = `<div class="more"><div class="books">${(prices.length ? prices : [[bb, bp]]).map(([b, p], i) =>
      `<span class="book${i === 0 && prices.length > 1 ? " best" : ""}">${BOOK_LOGO.has(b) ? "" : `<i style="background:${bookCol(b)}"></i>`}${bookTag(b)} <b>${odds(p)}</b></span>`).join("")}</div>
    <div class="muted" style="margin-top:8px;font-size:13px">Fair price ${odds(r.fair_price)}. At ${odds(bp)} each $1 returns about ${pct(r.ev)} over time.</div>
    ${ourP(r) != null ? `<div class="ours"><span>Market <b>${Math.round(r.probability * 100)}%</b></span><span>Our model <b class="${ourP(r) >= r.probability ? "won" : "lost"}">${Math.round(ourP(r) * 100)}%</b></span></div>` : ""}
    ${ready && stake > 0 ? stakeAdvice(r) : ""}${whyThis(r)}
    <div class="acts">${ready && stake > 0 ? "" : `<button class="ghost" data-place="${r.rec_id}">I placed it anyway</button>`}<button class="ghost" data-dismiss="${r.rec_id}">Hide this pick</button></div></div>`;
  const name = `<div class="sel">${pico(r)}${esc(pickName(r))}</div><div class="game">${esc(gameTxt(r))}</div>${clashNote(r)}`;
  if (!ready) return `<div class="card pc wait" data-rec="${r.rec_id}"><div class="row" style="align-items:center"><div style="min-width:0">${name}</div>${news ? "" : `<span class="tag WATCH">${chk ? "DON'T BET YET" : "SKIP"}</span>`}</div>
    ${news ? newsCall(news, r) : `<div class="game" style="margin-top:6px">It was value at ${odds(bp)}, but that price is ${Math.floor(priceAge(r))} h old. ${chk ? (chk <= Date.now() ? "A new check is due any minute." : `Next check: ${aboutTxt(chk)}.`) : "No more checks before this game, so skip it."}</div>`}
    <div class="more-t">Details</div>${more}</div>`;
  // Value, but no stake: no "Bet $0" and no bookie button, so it doesn't look like a bet to make.
  if (!(stake > 0)) return `<div class="card pc nostake" data-rec="${r.rec_id}">${name}
    <div class="game" style="margin-top:6px">${odds(bp)} at ${esc(bookName(bb))}. Wins about ${Math.round(r.probability * 100)} in 100.</div>${priceNote([r], bb)}
    <div class="more-t">Details</div>${more}</div>`;
  return `<div class="card pc hot" data-rec="${r.rec_id}">${name}
    <div class="grid3"><div><span>Bet</span><b>${money(stake)}</b></div><div><span>At ${bookTag(bb)}</span><b>${odds(bp)}</b></div><div><span>Lowest to accept</span><b>${odds(r.worth_it_at)}</b></div></div>
    <div class="game" style="margin-top:10px">Wins about ${Math.round(r.probability * 100)} in 100.</div>${priceNote([r], bb)}
    <div class="acts2">${BOOK_URL[bb] ? `<a class="primary btn openbk2" href="${bookHref(bb)}" target="_blank" rel="noopener">Open ${bookTag(bb)} ↗</a>` : ""}<button class="ghost" data-place="${r.rec_id}">I placed it</button></div>
    <div class="more-t">Why this pick, other bookies, hide</div>${more}</div>`;
}
// Why there's no stake while the header still shows some limit left: the running bets could use it all.
const limitFull = () => { const L = data.limit, left = Math.max(0, Number(L.limit_amount) - Number(L.used));
  return `You have ${money(left)} left before your loss limit, and ${money(left - limitLeft)} riding on open bets, so there's nothing left to stake.`; };
const limitHit = () => { const L = data.limit; return !!L && L.limit_amount != null && limitNow(L).hit; };
// Small scanning radar beside the answer when there's nothing to bet: the app is still checking (he missed it when it went, 24/12).
const RADAR = `<svg viewBox="0 0 120 120" class="radar" aria-hidden="true"><defs><linearGradient id="rsw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34d399" stop-opacity="0"/><stop offset="1" stop-color="#34d399" stop-opacity=".45"/></linearGradient></defs>
  <circle cx="60" cy="60" r="50" fill="none" stroke="#22304a" stroke-width="2"/><circle cx="60" cy="60" r="32" fill="none" stroke="#22304a" stroke-width="2"/><circle cx="60" cy="60" r="14" fill="none" stroke="#22304a" stroke-width="2"/>
  <g class="sweep"><path d="M60 60 L110 60 A50 50 0 0 0 95 24.6 Z" fill="url(#rsw)"/></g><circle cx="60" cy="60" r="4" fill="#34d399"/>
  <circle cx="84" cy="40" r="3" fill="#8fa1bd" class="blip"/><circle cx="38" cy="78" r="3" fill="#8fa1bd" class="blip b2"/></svg>`;
// The answer for right now, in one line.
function answerHtml(go, waiting, flagged, noStake, nPlaced) {
  if ((full.failed || []).includes("today")) return `<div class="ans"><div class="a1">Can't check today's picks</div><div class="a2">They didn't load. Pull down to try again.</div></div>`;
  const L = data.limit;
  if (limitHit()) return `<div class="ans"><div class="a1">No bets: loss limit reached</div><div class="a2">${esc(limitText(L).replace("Loss limit reached: ", "").replace(/^./, c => c.toUpperCase()))}. Suggestions start again on the 1st, whatever your open bets do.</div></div>`;
  const wait = waiting.filter(gameCheck), x = waiting.length - wait.length;   // x: price too old, with no check left before the game
  const n = go.length, w = wait.length, a2 = [];
  if (n && w) a2.push(`${w} more ${w === 1 ? "is" : "are"} waiting for a fresh price.`);
  if (!n && nPlaced) a2.push(`You've placed ${nPlaced === 1 ? "the Good value bet" : `all ${nPlaced} Good value bets`}.`);
  if (!n && w) a2.push(`${w} pick${w === 1 ? " is" : "s are"} waiting for a fresh price.`);
  if (x) a2.push(`${x} pick${x === 1 ? "'s price is" : "s' prices are"} too old, with no check left before the game.`);
  if (flagged) a2.push(`${flagged} pick${flagged === 1 ? " needs" : "s need"} a news check first.`);
  if (noRoom()) a2.push(limitFull());
  else if (noStake) a2.push(`${noStake} pick${noStake === 1 ? " is" : "s are"} good value but ${noStake === 1 ? "has" : "have"} no stake${n && spareRoom < MIN_STAKE ? `, because the bet${n === 1 ? "" : "s"} below use${n === 1 ? "s" : ""} what's left of your loss limit` : ""}.`);
  if (!n && !w && !x && !flagged && !noStake && !nPlaced && !noRoom()) a2.push("No price is far enough above fair to be worth a bet.");
  a2.push(nextCheckTxt());
  return `<div class="ans${n ? " yes" : " scan"}"><div><div class="a1">${n ? `${n} bet${n === 1 ? "" : "s"} worth placing now` : nPlaced ? "Nothing more to bet right now" : "No bet right now"}</div><div class="a2">${a2.map(esc).join(" ")}</div></div>${n ? "" : RADAR}</div>`;
}
// The one fun bet a day (his choice 23/12): a basketball over/under as a single, the side nearest its fair price.
// Prices from the last 4 hours, no late news, starting in 30 minutes to 30 hours, not already in a bet.
// The one already sent to his phone today stays the pick while it still qualifies, so Today matches the alert.
const HOOPS = ["NBA", "NBL"];
// The pick a daily fun alert was about, read back from its words: "Under 171.5 at 1.91 (Home v Away)...".
function alertedPick(a, src) {
  const m = String((a && a.body) || "").match(/^(.*?) at [0-9.]+ \((.*?) v (.*?)\)/);
  return (m && src.find(x => `${x.selection}${x.line == null ? "" : " " + Number(x.line)}` === m[1] && x.home_team === m[2] && x.away_team === m[3])) || null;
}
function overUnder() {
  const now = Date.now();
  const xs = data.today.filter(r => r.market === "totals" && HOOPS.includes(r.competition) && r.tier !== "WATCH" && r.tier !== "GOOD_VALUE" && !clashOf(r) && r.probability > 0
    && r.created_at && priceAge(r) < 4 && !(full.newsRec || {})[r.rec_id] && !data.betOf[r.rec_id] && !hiddenSports().includes(r.competition)
    && r.sportsbet_price >= 1.6 && r.sportsbet_price <= 2.3 && new Date(r.start_time) - now > 30 * 6e4 && new Date(r.start_time) - now < 30 * 36e5)
    .sort((a, b) => b.ev - a.ev);
  const sent = (full.alerts || []).filter(a => a.kind === "funpick" && ymdIn(a.sent_at) === sydToday()).sort((a, b) => new Date(b.sent_at) - new Date(a.sent_at))[0];
  return alertedPick(sent, xs) || xs[0] || null;
}
function overUnderHtml() {
  const isTot = b => [...(full.openLegs || []).filter(l => l.bet_id === b.bet_id), ...(full.legsOf[b.bet_id] || [])].some(l => l.market === "totals");
  const mine = [...(full.open || []), ...(full.results || [])].find(b => b.bet_type === "single" && ymdIn(b.placed_at || 0) === sydToday() && isTot(b));
  const head = `<div class="sh">Just for fun</div>`;
  if (mine) return head + betStatusCard(mine, "Over/under", "oubet", "One a day. The next one shows tomorrow, once games are priced.");
  const r = overUnder(), stake = capStake(2, spareRoom);   // the Good value bets come first
  if (r && stake > 0) { const [b, p] = recPrices(r)[0] || [recBook(r), r.sportsbet_price];
    return head + `<div class="card ou" id="ou"><div class="row"><div class="sel">${esc(pickName(r))}</div><b style="font-size:18px">${odds(p)}</b></div><div class="game">${esc(gameTxt(r))}</div>
      <div class="game" style="margin-top:6px">${money(stake)} at most, at ${esc(bookName(b))}. ${r.ev >= 0 ? "About break-even over time" : `Loses about ${Math.max(1, Math.round(-r.ev * 100))}c per $1 on average`}.</div>${priceNote([r], b)}
      <div class="acts2">${BOOK_URL[b] ? `<a class="ghost btn" href="${bookHref(b)}" target="_blank" rel="noopener">Open ${bookTag(b)} ↗</a>` : ""}<button class="ghost" data-ou="${r.rec_id}" data-stake="${stake}">I placed it</button></div></div>`; }
  if (r && limitHit()) return "";   // the answer at the top already says why
  if (r) return head + `<div class="card ou" id="oulimit"><div class="sel" style="font-size:16px">No fun bet for now</div><div class="game">${noRoom() ? "Your open bets use" : "The Good value bets above use"} up what's left of your loss limit. One shows here again once bets settle and leave room.</div></div>`;
  const t = HOOPS.map(sportCheck).filter(Boolean).sort()[0];
  return head + `<div class="card ou" id="ounone"><div class="sel" style="font-size:16px">No over/under right now</div><div class="game">No basketball total has a price from the last 4 hours. ${t ? (t <= Date.now() ? "A check is due any minute." : `Next one: ${aboutTxt(t)}.`) : "One shows here once games are priced, usually a few hours before the first game."}</div></div>`;
}
function renderTodayInner() {
  const placed = r => data.soloOf[r.rec_id];   // bet as a single: hide it as a single
  if (onBreak()) return healthBanner() + `<div class="card brk"><div class="sel">You're taking a break</div>
    <div class="muted" style="margin-top:6px">Picks and pick alerts are off until ${esc(whenD(P.break_until))}. Your bets, record and results still work.</div>
    <div class="muted" style="margin-top:10px">Need to talk? ${helpLink()}.</div></div>`;
  const gv = data.today.filter(r => r.tier === "GOOD_VALUE"), good = gv.filter(r => !placed(r));
  const news = r => (full.newsRec || {})[r.rec_id];
  // Ready to bet, then no stake (loss limit), then late news, then waiting for a fresh price.
  const ready = good.filter(legReady), go = ready.filter(r => r.suggested_stake > 0), noStake = ready.filter(r => !(r.suggested_stake > 0));
  const flagged = good.filter(news), wait = good.filter(r => !news(r) && priceAge(r) >= 2);
  const nPlaced = new Set(gv.filter(placed).map(sideKey)).size;
  let h = healthBanner() + answerHtml(go, wait, flagged.length, noStake.length, nPlaced)
    + (limitHit() ? "" : (go.length + flagged.length + wait.length ? clvWarn() : "") + [...go, ...flagged, ...wait].map(valueCard).join("")
      + (noStake.length ? `<details class="funsec nostk"${noStakeOpen ? " open" : ""}><summary><div class="rt">${noStake.length} good value pick${noStake.length === 1 ? "" : "s"}, no stake<div class="game">${noRoom() ? "Your loss limit has no room, so these are to look at only" : go.length && spareRoom < MIN_STAKE ? "The bets above use what's left of your loss limit, so these are to look at only" : "To look at only"}</div></div></summary>${noStake.map(valueCard).join("")}</details>` : ""));
  h += renderBonus(placed);
  h += overUnderHtml();

  // Everything else in one closed section: multis first, then the other fun bets and the challenge.
  let multis = valueMultiCard();
  if (ready.length >= 2 && !noRoom()) multis += singlesNote() + `<div class="card">${ready.map(r => `<label class="leg" style="display:flex;gap:10px;align-items:center;margin:0;color:var(--text)"><input type="checkbox" class="gvtick" value="${r.rec_id}"${gvTicked.has(String(r.rec_id)) ? " checked" : ""} style="width:20px;height:20px;margin:0"><div style="flex:1">${esc(pickName(r))}<div class="game">${esc(gameTxt(r))}</div>${clashNote(r)}</div><b>${odds(r.sportsbet_price)}</b></label>`).join("")}
    <button class="ghost" style="width:100%;margin-top:10px" id="gvmulti" disabled>Tick 2 or more Good value picks for a multi</button></div>`;
  if (good.length && !noRoom()) multis += multiBtn("mkmulti");

  // Fun bets: their own section at the end, kept apart from the value picks and the edge record.
  let fun = "";
  const fl = funList();
  if (fl.length) {
    // A fun pick counts as used once it's in any bet of his: a single or a multi made from this list.
    const used = r => data.betOf[r.rec_id];
    const nPlaced = fl.filter(used).length;
    fun += `<details class="funlist card pb"${funListOpen ? " open" : ""}><summary><div class="row" style="width:100%"><div class="sel">Fun picks: ${fl.length} today${nPlaced ? ` · ${nPlaced} already in your bets` : ""}${cad("Once a day")}</div><span class="tag POWERBALL">FUN</span></div>
      <div class="game" style="margin-top:2px">Near-fair bets at 1.50 to 3.50 with the best win chance, one per game. ${noRoom() ? "To look at only: your loss limit has no room for them." : "$3 or less each."}</div></summary>
      <div class="game pnote">${PRICE_LINE}</div>
      ${funMultiHtml(funMulti(fl))}
      ${fl.map(r => { const [fb, fpr] = recPrices(r)[0] || [recBook(r), r.sportsbet_price]; const done = used(r), inMulti = done && !data.soloOf[r.rec_id];
        return `<div class="setrow" data-rec="${r.rec_id}"><label style="display:flex;gap:10px;align-items:center;margin:0;min-width:0;flex:1">${done ? "" : `<input type="checkbox" class="funtick" value="${r.rec_id}"${funTicked.has(sideKey(r)) ? " checked" : ""} style="width:20px;height:20px;margin:0;flex:none">`}<div style="min-width:0">
          <div>${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}</div><div class="game">${esc(r.competition)} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))}</div>
          <div class="game">${bookTag(fb)} ${odds(fpr)} · wins ${Math.round(r.probability * 100)}% · ${r.ev >= 0 ? "about break-even" : `loses about ${Math.round(-r.ev * 100)}c per $1`}</div>${!done && priceAge(r) >= 2 ? `<div class="game lost">Price ${Math.floor(priceAge(r))} h old: check it at the bookie first. A big move usually means news.</div>` : ""}</div></label>
          ${done ? `<span class="won" style="white-space:nowrap">✓ ${inMulti ? "In a multi" : "Placed"}</span>` : noRoom() ? `<span class="muted" style="white-space:nowrap">No stake</span>` : `<button class="ghost small" style="width:auto;margin:0" data-fun="${r.rec_id}">I placed it</button>`}</div>`; }).join("")}
      ${fl.filter(r => !used(r)).length >= 2 ? `<div style="display:flex;gap:8px;margin-top:10px"><button class="ghost" style="flex:none" id="funall">Tick all</button><button class="ghost" style="flex:1" id="funmulti" disabled>Tick 2 or more for a multi</button></div>
      <div class="muted" style="margin-top:6px;font-size:13px">${noRoom() ? "Already placed some of these as a multi? Tick them to log it. " : ""}A multi of fun picks loses a bit more on average than the singles, because each leg's bookie margin multiplies. Keep it small.</div>` : ""}</details>`;
    // Each bet made from today's fun picks: live legs while running, won or lost once settled.
    const fbets = [...new Set(fl.filter(used).map(r => data.betOf[r.rec_id]))].map(betById).filter(Boolean);
    fun += fbets.map(b => betStatusCard(b, (legsOf(b) || []).length > 1 ? "Fun multi" : "Fun pick", "funbet", "")).join("");
    if (nPlaced) fun += `<div class="muted" style="margin:-2px 0 10px;font-size:13px">New fun picks: tomorrow morning, after the 6 AM scan.</div>`;
  }
  // Over/under multi: once placed today, follow it here; otherwise today's suggestion (or why there's none).
  const tday = sydToday(), tPlaced = [...(full.open || []), ...(full.results || [])].filter(b => multiKind(b) === "totals multi"
    && new Date(b.placed_at).toLocaleDateString("en-CA", { timeZone: TZ }) === tday);
  const tm = tPlaced.length ? null : totalsMulti();
  if (tPlaced.length) fun += tPlaced.map(b => betStatusCard(b, "Over/under multi", "tmbet", "Next over/under multi: tomorrow, once the games are priced.")).join("");
  else if (tm) fun += totalsMultiHtml(tm);
  else if ((data.today || []).some(r => r.market === "totals")) fun += `<div class="muted" style="margin:2px 0 10px;font-size:13px">No over/under multi right now: fewer than 2 games have a fresh total (priced in the last 4 hours, no late news, starting in 30+ minutes). Games get priced in the 4 hours before tip-off.</div>`;
  if (data.pb.length && data.pb.some(r => data.betOf[r.rec_id])) {
    // Placed: follow it here until the day ends; live legs while running, the result once settled.
    const pbb = betById(data.betOf[data.pb.find(r => data.betOf[r.rec_id]).rec_id]);
    fun += pbb ? betStatusCard(pbb, "Power Ball", "pbplaced", "Next Power Ball: after tomorrow's 6 AM scan.")
      : `<div class="card muted">Power Ball placed. Next one: after tomorrow's 6 AM scan.</div>`;
  } else if (data.pb.some(clashOf)) {
    const l = data.pb.find(clashOf);
    fun += `<div class="muted" id="pbclash" style="margin:2px 0 10px;font-size:13px">No Power Ball right now: the last one had ${esc(l.selection)}, which goes against your open bet on ${esc(clashBet(clashOf(l)))}. The next one will skip that side.</div>`;
  } else if (data.pb.length) {
    const p = data.pb[0];
    const ev = p.combined_price * p.true_prob - 1;
    fun += `<div class="card pb"><div class="row"><div class="sel">${data.pb.length}-leg multi at ${odds(p.combined_price)}${cad("Can change after each price scan")}</div><span class="tag POWERBALL">POWER BALL</span></div>
      <div class="nums"><div><span>True win chance</span> <b>${(p.true_prob * 100).toFixed(1)}% (1 in ${Math.round(1 / p.true_prob)})</b></div>
      <div><span>Suggested</span> <b>${noRoom() ? "No stake" : money(p.suggested_stake)}</b></div><div><span>Value</span> <b class="${ev >= 0 ? "won" : "lost"}">${pct(ev)}</b></div></div>
      ${priceNote(data.pb, p.book)}
      <div style="margin-top:10px">${data.pb.map(l => { const st = new Date(l.start_time) <= new Date();
        return `<div class="leg"><div>${pico(l)}${esc(l.selection)}<div class="game">${esc(l.competition)} · ${esc(l.home_team || "")}${l.home_team ? " v " + esc(l.away_team) + " · " : ""}${st ? '<span class="lost">started: leave this leg out</span>' : (full.newsRec || {})[l.rec_id] ? `<span class="lost">late news: ${esc(full.newsRec[l.rec_id].note)}. Leave this leg out.</span>` : esc(when(l.start_time))}</div></div><b>${odds(l.sportsbet_price)}</b></div>`; }).join("")}</div>
      ${data.pb.some(l => new Date(l.start_time) <= new Date()) ? `<div class="muted" style="margin-top:6px">A leg has started. Place the rest as one multi; when you log it, untick the started leg and type the price your bookie shows.</div>` : ""}
      <div class="muted">Place it at ${esc(bookName(data.pb[0].book))}, all legs in one multi. It may price the multi a little differently: use the price it shows.</div>
      ${noRoom() ? `<div class="muted" id="pbnoroom" style="margin-top:10px">Your loss limit has no room for it, so this one is to look at only.</div>` : `<button class="ghost" style="width:100%;margin-top:12px" id="placepb">I placed the Power Ball</button>`}</div>`;
  }
  const chal = renderChallenge(placed).replace(/^<h2>([^<]*)<\/h2>/, `<div class="sh">$1</div>`);
  const has = [multis.includes("data-vmulti") ? "Value multi" : "", (tm && tm.stake > 0) || tPlaced.length ? "over/under multi" : "", fl.length ? "fun picks" : "", data.pb.length && (!data.pb.some(clashOf) || data.pb.some(r => data.betOf[r.rec_id])) ? "Power Ball" : "", chal ? "$5 to $1,000" : ""].filter(Boolean).join(", ");
  h += `<details class="funsec"${funOpen ? " open" : ""}><summary><div class="rt">Multis and other fun bets<div class="game">${esc(has.charAt(0).toUpperCase() + has.slice(1))}</div></div></summary>
    ${multis}${fun ? `<div class="muted" style="margin:14px 0 8px;font-size:13px">The rest is for entertainment only: small stakes, and they typically lose a little on average. They aren't value picks.</div>` : ""}${fun}${chal}</details>`;
  const nOpen = data.open.length;
  if (nOpen) h += `<button class="rowl" id="seebets"><span class="rt">${nOpen} bet${nOpen === 1 ? "" : "s"} running<span class="game">${money(data.open.reduce((x, b) => x + cashStake(b), 0))} staked. See them in My bets</span></span><i>›</i></button>`;
  h += `<button class="ghost" style="width:100%;margin-top:12px" id="other">Log a bet: search player or team</button>`;
  return h;
}

const RES = { won: "Won", lost: "Lost", void: "Void", cashed_out: "Cashed out", half_won: "Half won", half_lost: "Half lost" };
function renderBets() {
  const tot = data.results.reduce((s, b) => s + Number(b.profit || 0), 0);
  let h = `<h2>Open</h2>` + (data.open.length ? data.open.map(b => `<div class="card${b.bet_type === "powerball" ? " pb" : ""}" data-open="${esc(b.bet_id)}"><div class="row"><div class="sel">${ico(data.compOf[b.bet_id])}${esc(betTitle(b))}</div><span class="muted" style="white-space:nowrap">${esc(day(b.placed_at))}${data.accts.length > 1 ? "<br>" + bookTag(data.acctOf[b.bet_id]) : ""}</span></div>${srcTag(b.bet_id)}${liveLegs(b) || legList(b)}
     <div class="nums"><div><span>${data.bonusOf[b.bet_id] ? "Bonus bet" : "Stake"}</span> <b>${money(b.stake)}</b></div><div><span>Odds</span> <b>${odds(b.price)}</b></div><div><span>${data.bonusOf[b.bet_id] ? "Pays if it wins" : "Returns"}</span> <b>${money(data.bonusOf[b.bet_id] ? b.stake * (b.price - 1) : b.stake * b.price)}</b></div></div>
     ${betStand(b).byHand ? `<button class="ghost small" style="margin-top:10px" data-settle="${esc(b.bet_id)}">Mark result</button>` : ""}</div>`).join("")
    : `<div class="card empty">No open bets.</div>`);
  h += `<div class="muted" style="text-align:center;margin-top:14px;font-size:13px">Settled bets are in Results.</div>`;
  return h;
}

// Each leg of a settled bet: won, lost or void, and what happened (final score or the player's points).
const LEGMARK = { won: '<b class="won">✓</b>', lost: '<b class="lost">✗</b>', void: '<b class="void">–</b>' };
function legLines(id) {
  const ls = (full.legsOf || {})[id] || [];
  if (!ls.length) return "";
  return `<div class="leglist">${ls.map(l => `<div>${LEGMARK[l.result] || '<b class="void">·</b>'} ${esc(l.selection)}${esc(lineTxt(l))}${l.actual ? `<span> · ${esc(l.actual)}</span>` : l.result ? "" : `<span> · ${new Date(l.start_time) > new Date() ? "starts " + esc(when(l.start_time)) : Date.now() - new Date(l.start_time) < 4 * 36e5 ? "in play" : Date.now() - new Date(l.start_time) < 24 * 36e5 ? "waiting for the result" : "no result in the app"}</span>`}</div>`).join("")}</div>`;
}
// Settled bets in drop-downs (his time zone), newest first; the newest group starts open.
// The grouping follows the period tabs at the top of Results:
// All time = auto (this week by day, earlier this month by week, earlier this year and last month by month, older by year),
// Week = by day, Month = by week, Year (or a past year) = by month.
const setOpen = {};
const setBy = () => ({ all: "auto", today: "day", week: "day", month: "week" })[period] || "month";
const monOf = ymd => { const x = new Date(ymd + "T12:00:00Z"); return new Date(x.getTime() - ((x.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); };
const shortD = (ymd, o) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", ...o });
function setKey(t, by = setBy()) {
  const d = new Date(t), ymd = d.toLocaleDateString("en-CA", { timeZone: TZ });
  if (by === "auto") {
    const today = sydToday();
    if (ymd >= monOf(today)) return setKey(t, "day");
    if (ymd.slice(0, 7) === today.slice(0, 7)) return setKey(t, "week");
    const lastMonth = new Date(Date.parse(today.slice(0, 8) + "01T12:00:00Z") - 864e5).toISOString().slice(0, 7);
    if (ymd.slice(0, 4) === today.slice(0, 4) || ymd.slice(0, 7) === lastMonth) return setKey(t, "month");   // last month stays a month in January
    return setKey(t, "year");
  }
  if (by === "year") return [ymd.slice(0, 4), ymd.slice(0, 4)];
  if (by === "month") return [ymd.slice(0, 7), d.toLocaleDateString("en-AU", { timeZone: TZ, month: "long", year: "numeric" })];
  if (by === "week") {   // Monday to Sunday, cut to the bet's month, labelled by its dates ("14–20 Dec")
    const mon = monOf(ymd), first = ymd.slice(0, 8) + "01";
    const end = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7), 0, 12)).toISOString().slice(0, 10);
    const sun = new Date(Date.parse(mon + "T12:00:00Z") + 6 * 864e5).toISOString().slice(0, 10);
    const from = mon < first ? first : mon, to = sun > end ? end : sun;
    return ["w" + ymd.slice(0, 7) + mon, from === to ? shortD(from, { day: "numeric", month: "short" }) : `${shortD(from, { day: "numeric" })}–${shortD(to, { day: "numeric", month: "short" })}`];
  }
  const today = sydToday(), yest = new Date(Date.parse(today + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  return [ymd, ymd === today ? "Today" : ymd === yest ? "Yesterday" : d.toLocaleDateString("en-AU", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })];
}
// Whose idea was the bet (his choice 24/12): "app" = suggested and bet as suggested, "changed" = started from an app pick, "own" = his.
// Worked out when a bet is saved, stored with set_bet_source, guessed by v_bet_source for older bets. How it works explains these rules.
const SRC = { app: "App pick", changed: "Changed", own: "My own" };
const srcTag = id => { const x = (full.srcOf || {})[id]; return x && SRC[x.source] ? `<button class="srct ${x.source}" data-src="${esc(id)}" aria-label="${SRC[x.source]}. Change this label">${SRC[x.source]}${x.guessed ? "?" : ""}</button>` : ""; };
// Well over the suggestion: more than half as much again, and at least $1 more (so rounding $1.05 up to $2 is fine).
const wellOver = (stake, sugg) => !(sugg > 0) || (stake > sugg * 1.5 && stake - sugg >= 1);
// from: "app" = a card or button that suggests this exact bet, "build" = he ticked the legs himself, nothing = found with the search.
function betSource({ first, from, offered = [], legs = [], moved, stake, sugg, price, bonus }) {
  if (!first) return "own";
  if (from === "build") return "changed";
  const gv = x => x.tier === "GOOD_VALUE", fun = x => funList().some(y => y.rec_id === x.rec_id) || (overUnder() || {}).rec_id === x.rec_id;
  if (from !== "app" && !(legs.length === 1 && (gv(first) || fun(first)))) return legs.some(gv) ? "changed" : "own";
  const key = xs => xs.map(String).sort().join();
  if (key(legs.map(x => x.rec_id)) !== key(offered) || moved) return "changed";
  if (bonus) return "app";   // a bonus bet is used whole, so its size says nothing
  if (wellOver(stake, sugg)) return "changed";
  return legs.length === 1 && gv(first) && first.worth_it_at && price < Number(first.worth_it_at) ? "changed" : "app";
}
const saveSource = (bid, src) => sb.rpc("set_bet_source", { p_bet_id: bid, p_source: src });
function srcSheet(id) {
  const x = full.srcOf[id], b = [...(full.open || []), ...(full.results || [])].find(y => y.bet_id === id);
  openSheet(`<div class="sel">Whose bet was this?</div><div class="muted" style="margin-top:4px">${b ? esc(betTitle(b)) + ". " : ""}${x.guessed ? "The app guessed this one, because the bet was saved before labels. Tap the right one to confirm it." : "Tap a label to change it."}</div>
    ${[["app", "The app suggested it and you bet it as suggested."], ["changed", "You started from an app pick, then changed the legs, the line or the stake."], ["own", "Your own idea."]].map(([k, t]) =>
      `<button class="ghost srcopt${x.source === k ? " on" : ""}" data-pick="${k}" aria-pressed="${x.source === k}"><b>${SRC[k]}</b><span class="game">${t}</span></button>`).join("")}
    <button class="ghost" style="width:100%;margin-top:8px" id="srcno">Cancel</button><div class="err" id="srcerr"></div>`);
  $("#srcno").onclick = closeSheet;
  $("#sheet").querySelectorAll("[data-pick]").forEach(p => p.onclick = async () => {
    const { error } = await saveSource(id, p.dataset.pick);
    if (error) return ($("#srcerr").textContent = error.message);
    full.srcOf[id] = { ...x, source: p.dataset.pick, guessed: false }; closeSheet(); render(); toast("Label saved"); });
}
// Results: his calls against the app's, for the chosen period.
function vsApp(rs) {
  const of = b => (full.srcOf || {})[b.bet_id];
  if (!rs.some(of)) return "";
  const clv = {}; (full.betClv || []).forEach(c => { clv[c.bet_id] = Number(c.clv); });
  const st = f => { const x = rs.filter(b => of(b) && f(of(b))), cash = x.reduce((a, b) => a + cashStake(b), 0), pl = x.reduce((a, b) => a + Number(b.profit || 0), 0), c = x.map(b => clv[b.bet_id]).filter(v => v != null && !isNaN(v));
    return { n: x.length, w: x.filter(b => Number(b.profit) > 0).length, cash, pl, roi: cash ? pl / cash : null, c: c.length ? c.reduce((a, b) => a + b, 0) / c.length : null, cn: c.length }; };
  const A = st(x => x.source === "app"), C = st(x => x.source === "changed"), O = st(x => x.source === "own");
  const rows = [["App picks", A], ["· good value", st(x => x.source === "app" && !x.fun)], ["· just for fun", st(x => x.source === "app" && x.fun)], ["Changed", C], ["My own", O]].filter(([t, k]) => k.n || !t.startsWith("·"));
  const cl = [["app picks", A], ["changed", C], ["my own", O]].filter(([, k]) => k.cn), few = Math.min(A.n, C.n + O.n) < 50;
  return `<h2>You vs the app</h2><div class="card" id="vsapp"><table><tr><th></th><th>Bets</th><th>Won</th><th>Profit</th><th>Return</th></tr>${rows.map(([t, k]) =>
    `<tr><td>${t}</td><td>${k.n}</td><td>${k.n ? k.w : "-"}</td><td class="${k.pl > 0 ? "won" : k.pl < 0 ? "lost" : ""}">${k.n ? `<b>${k.pl > 0 ? "+" : k.pl < 0 ? "-" : ""}${money(Math.abs(k.pl))}</b>` : "-"}</td><td>${k.roi == null ? "-" : pct(k.roi)}</td></tr>`).join("")}</table>
    ${cl.length ? `<div class="game" style="margin-top:8px">Against the closing price: ${cl.map(([t, k]) => `${t} <b class="${k.c >= 0 ? "won" : "lost"}">${pct(k.c)}</b> (${k.cn})`).join(" · ")}</div>` : ""}
    <div class="muted" style="margin-top:8px;font-size:13px">${few ? "Too early to call. Luck decides small groups, so wait for about 50 bets on each side." : "Return is profit for each cash dollar staked."}${rs.some(b => (of(b) || {}).guessed) ? " A ? on a label means the app guessed it. Tap a label on any bet to fix it." : ""}</div></div>`;
}
// Bet return: a covered multi that lost on exactly one leg (or a typed-in one with no legs to check) earns a bonus bet.
function betReturnDue(b) {
  const br = (full.betReturn || {})[b.bet_id];
  if (!br || !br.covered || b.result !== "lost") return null;
  const ls = (full.legsOf || {})[b.bet_id] || [];
  const lost = ls.filter(l => l.result === "lost").length;
  if (lost > 1 || (ls.length && !lost && ls.every(l => l.result))) return null;
  // Sure only when every leg has a result: a multi settles on its first lost leg, and another may have lost too.
  return { claimed: !!br.claimed, sure: ls.length > 0 && ls.every(l => l.result) };
}
const betRetLine = b => { const d = betReturnDue(b); if (!d) return "";
  return d.claimed ? `<div class="game">Bet return: bonus bet added</div>`
    : `<div class="game" style="color:var(--lean)">${d.sure ? "One leg failed: your bet return is due." : "Bet return ticked: check your bookie. If just one leg failed, add the bonus bet."} <button class="ghost small" data-betret="${esc(b.bet_id)}">Add bonus bet</button></div>`; };
const setRow = b => `<tr data-bet="${esc(b.bet_id)}"><td>${esc(betTitle(b))}${legLines(b.bet_id)}${betRetLine(b)}<div class="game">${srcTag(b.bet_id)}${esc(day(b.settled_at))} <button class="ghost small amend" data-settle="${esc(b.bet_id)}">Amend</button></div></td><td>${odds(b.price)}</td><td>${money(b.stake)}${data.bonusOf[b.bet_id] ? '<div class="game">bonus</div>' : ""}</td><td class="${Number(b.profit) > 0 ? "won" : Number(b.profit) < 0 ? "lost" : "void"}">${Number(b.profit) > 0 ? "+" : ""}${money(b.profit)}<div class="game">${RES[b.result] || b.result}</div></td></tr>`;
function settledHtml() {
  let h = `<h2>Settled</h2>`;
  const list = data.results.filter(r => inPeriod(r.settled_at));
  if (!list.length) return h + `<div class="card empty">${data.results.length ? "No settled bets in this period." : "Nothing settled yet."}</div>`;
  const by = setBy(), groups = [];
  for (const b of list) {
    const [k, label] = setKey(b.settled_at);
    let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, label, bets: [] });
    g.bets.push(b);
  }
  h += groups.map((g, i) => {
    const net = g.bets.reduce((x, b) => x + Number(b.profit || 0), 0), won = g.bets.filter(b => Number(b.profit) > 0).length;
    const open = setOpen[by + g.k] ?? i === 0;
    return `<details class="card setg" data-gk="${esc(by + g.k)}"${open ? " open" : ""}><summary><b>${esc(g.label)}</b> <span class="muted">${g.bets.length} bet${g.bets.length === 1 ? "" : "s"} · ${won} won</span> <b class="${net > 0 ? "won" : net < 0 ? "lost" : ""}" style="margin-left:auto">${net > 0 ? "+" : net < 0 ? "-" : ""}${money(Math.abs(net))}</b></summary>
      <table style="margin-top:8px"><tr><th>Bet</th><th>Odds</th><th>Stake</th><th>Profit</th></tr>${g.bets.map(setRow).join("")}
      <tr><td><b>Total</b></td><td></td><td>${money(g.bets.reduce((x, b) => x + cashStake(b), 0))}</td><td class="${net >= 0 ? "won" : "lost"}"><b>${net > 0 ? "+" : ""}${money(net)}</b></td></tr></table></details>`;
  }).join("");
  return h;
}

function legsOf(b) {
  const n = String(b.notes || "").split(" || ")[0].replace(/^POWERBALL:\s*/i, "");
  const last = n.split(" | ").slice(-1)[0];
  const parts = last.split(" + ");
  return parts.length > 1 ? parts : null;
}
function betTitle(b) {
  const legs = legsOf(b);
  if (b.bet_type === "powerball") return `Power Ball · ${legs ? legs.length + " legs" : "multi"}`;
  if (legs) return `${legs.length}-leg multi`;
  return shortDesc(b);
}
function legList(b) {
  const legs = legsOf(b); if (!legs) return "";
  return `<div class="legs">${legs.map(l => { const m = l.match(/^(.*?)\s+([0-9]+\.[0-9]+)$/);
    return `<div><span>${esc(m ? m[1] : l)}</span><b>${m ? esc(m[2]) : ""}</b></div>`; }).join("")}</div>`;
}
function shortDesc(b) {
  const n = String(b.notes || b.bet_id);
  return n.split(" || ")[0].split(" | ").slice(-1)[0].slice(0, 60);
}

// ---------- Each leg in Results ----------
// Legs count by the day of their game, not the day the bet settles, so a running multi shows its finished legs here.
// Nothing here feeds the settled totals, profit or loss limit.
const LEGWORD = [["won", "won"], ["lost", "lost"], ["live", "in play"], ["pending", "to play"], ["none", "no result yet"], ["void", "void"]];
const legInPeriod = t => period === "week" ? monOf(setKey(t, "day")[0]) === monOf(sydToday()) : inPeriod(t);   // inPeriod's week has no end, and games can be next week
// The leg's own sport, so an EPL leg of a mixed multi shows under EPL. Settled legs don't carry it: use the bet's, else the team's.
function legComp(l) {
  const c = l.competition || full.compOf[l.bet_id];
  if (c && c !== "Mixed") return c;
  const k = Object.keys(TEAMS).find(x => x.split("|")[1] === String(l.home_team || "").toLowerCase().trim());
  return k ? k.split("|")[0] : c;
}
function legNow(l, open) {
  if (l.result) return { st: l.result, txt: esc(l.actual || "") };   // the engine's official result
  const age = Date.now() - new Date(l.start_time), s = open ? legState(l) : { st: "pending", txt: "" };
  if (s.st !== "pending") return s;
  if (age < 0) return { st: "pending", txt: "Starts " + esc(when(l.start_time)) };
  // Some legs never get a result here (e.g. player points with no box score): say so rather than look busy forever.
  if (age > 6 * 36e5) return { st: "none", txt: /^Not/.test(s.txt) ? s.txt : "No result yet. Check it with your bookie." };
  return { st: "live", txt: !s.txt || /class="tip"/.test(s.txt) ? "Started, waiting for the score" : s.txt };
}
function legGroups() {
  const openIds = new Set((full.open || []).map(b => b.bet_id)), res = {}, by = {};
  Object.values(full.legsOf || {}).flat().forEach(l => { res[l.leg_id] = l; });
  const live = full.openLegs.map(l => ({ ...l, ...(res[l.leg_id] && res[l.leg_id].result ? { result: res[l.leg_id].result, actual: res[l.leg_id].actual } : {}) }));
  const seen = new Set(live.map(l => l.leg_id));
  const all = [...live, ...Object.values(res).filter(l => !seen.has(l.leg_id))];
  let other = 0;
  for (const l of all) {
    const g = by[l.bet_id] = by[l.bet_id] || { b: betById(l.bet_id), n: 0, legs: [] }; g.n++;
    if (!legInPeriod(l.start_time)) continue;
    if (sport === "all" || (sport === "Mixed" ? full.compOf[l.bet_id] : legComp(l)) === sport) g.legs.push({ l, s: legNow(l, seen.has(l.leg_id)) }); else other++;
  }
  const out = Object.values(by).filter(g => g.b && g.legs.length);
  out.forEach(g => { g.legs.sort((a, b) => new Date(a.l.start_time) - new Date(b.l.start_time)); g.at = Math.max(...g.legs.map(x => new Date(x.l.start_time))); });
  // Bets saved without legs (typed in by hand) go under the day they settled, or were placed if still open.
  if (Object.keys(res).length) [...data.open, ...data.results].filter(b => !by[b.bet_id]).forEach(b => {
    const at = b.settled_at || b.placed_at; if (inPeriod(at)) out.push({ b, n: 0, legs: [], at: +new Date(at) }); });
  out.forEach(g => { g.open = openIds.has(g.b.bet_id); });
  return { groups: out.sort((a, b) => b.at - a.at), other };
}
function legsSum(groups) {
  // A single saved without a leg is one leg itself, with the bet's own result.
  const one = b => ["won", "lost", "void"].includes(b.result) ? b.result : "none";
  const st = groups.flatMap(g => g.legs.length ? g.legs.map(x => x.s.st) : legList(g.b) ? [] : [one(g.b)]);
  return [`${st.length} leg${st.length === 1 ? "" : "s"}`, ...LEGWORD.map(([k, t]) => [st.filter(x => x === k).length, t]).filter(x => x[0]).map(x => x.join(" "))].join(" · ");
}
function legsBody({ groups, other }) {
  const more = other ? `<div class="muted" style="margin-top:8px;font-size:13px">${other} more leg${other === 1 ? "" : "s"} in other sports. Tap All at the top to see ${other === 1 ? "it" : "them"}.</div>` : "";
  if (!groups.length) return `<div class="muted" style="margin-top:8px">${period === "today" ? "None of your legs play today." : "No legs in this period."}</div>${more}`;
  const mark = { won: "✓", lost: "✕", live: "•", pending: "", none: "?", void: "–" };
  return groups.map(({ b, n, legs, open }) => {
    const pl = Number(b.profit || 0), dead = open && legs.some(x => x.s.st === "lost"), rest = n - legs.length;
    const st = open ? (dead ? `<b class="lost">Can't win now</b>` : `<b>Open</b>`) : `<b class="${pl > 0 ? "won" : pl < 0 ? "lost" : "void"}">${esc(RES[b.result] || b.result)}</b>`;
    return `<div class="lgbet"><div class="row"><div><b>${n > 1 && b.bet_type !== "powerball" ? `${n}-leg multi` : esc(betTitle(b))}</b><div class="game">${money(b.stake)}${full.bonusOf[b.bet_id] ? " bonus" : ""} at ${odds(b.price)}${rest > 0 ? ` · ${rest} other leg${rest === 1 ? "" : "s"} not shown here` : ""}</div></div>${st}</div>
      ${legs.length ? `<div class="lglist">${legs.map(({ l, s }) => `<div class="lg"><span class="st ${s.st}">${mark[s.st] || ""}</span><div class="info">${esc(l.selection)}${esc(lineTxt(l))}<div class="game">${period === "today" || s.st === "pending" ? "" : esc(day(l.start_time)) + " · "}${l.home_team && !(l.result && !(l.market in PSTAT)) ? `${esc(l.away_team)} at ${esc(l.home_team)}${s.txt ? " · " : ""}` : ""}${s.txt}</div></div><b>${odds(l.price)}</b></div>`).join("")}</div>`
        : legList(b) ? `${legList(b)}<div class="game">Saved without separate legs, so the app can't check each one.</div>` : open ? `<div class="game">The app can't check this one. Mark the result in My bets.</div>` : ""}</div>`;
  }).join("") + more;
}
function legsHtml(label) {
  const x = legGroups(), key = "legs" + period, open = setOpen[key] ?? period === "today";
  return `<h2>Your legs: ${esc(label.toLowerCase())}${sport === "all" ? "" : " · " + esc(sport)}</h2>
    <details class="card setg" id="legsec" data-gk="${esc(key)}"${open ? " open" : ""}><summary><span id="legsum">${legsSum(x.groups)}</span></summary><div id="legin">${legsBody(x)}</div></details>`;
}
// New live scores: refresh the legs alone, so the charts and the scroll position stay put.
function paintLegs() {
  if (!$("#legsec")) return;
  const x = legGroups(); $("#legsum").textContent = legsSum(x.groups); $("#legin").innerHTML = legsBody(x);
}

let period = "all", sport = "all";
function inPeriod(t, per = period) {
  if (per === "all") return true;
  const f = o => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ, ...o });
  const n = o => new Date().toLocaleDateString("en-CA", { timeZone: TZ, ...o });
  if (per === "today") return new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }) === sydToday();
  if (per === "month") return f({ year: "numeric", month: "2-digit" }) === n({ year: "numeric", month: "2-digit" });
  if (per === "year") return f({ year: "numeric" }) === n({ year: "numeric" });
  if (per === "week") {   // Monday to Sunday, his time
    const syd = d => new Date(new Date(d).toLocaleString("en-US", { timeZone: TZ }));
    const now = syd(Date.now()); const start = new Date(now); start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return syd(t) >= start;
  }
  return f({ year: "numeric" }) === per;   // a specific year
}

let rtier = "all";
// NBL and EPL models run in the background: compare their chances with the market's on settled games.
const MODELS = [["NBL", "NBL team ratings", r => r.competition === "NBL" && r.market !== "player_points"],
  ["EPL", "EPL goals", r => r.competition === "EPL"], ["NBA", "NBA player points", r => r.market === "player_points"]];
function modelStats(xs) {
  const br = k => xs.length ? xs.reduce((a, r) => a + Math.pow(Number(r[k]) - (r.result === "won" ? 1 : 0), 2), 0) / xs.length : null;
  const closer = xs.length ? xs.filter(r => Math.abs(Number(r.p_model) - (r.result === "won" ? 1 : 0)) < Math.abs(Number(r.probability) - (r.result === "won" ? 1 : 0))).length / xs.length : null;
  return { n: xs.length, m: br("probability"), o: br("p_model"), closer };
}
const verdict = s => s.n < 50 ? `Early days (${s.n} result${s.n === 1 ? "" : "s"})` : s.o < s.m - 0.002 ? '<span class="won">Beating the market</span>' : s.o > s.m + 0.002 ? '<span class="lost">Behind the market</span>' : "Level with the market";
function shadowCard() {
  const xs = data.shadow.filter(r => inPeriod(r.start_time) && (sport === "all" || r.competition === sport));
  const rows = MODELS.map(([c, name, f]) => ({ c, name, ...modelStats(xs.filter(f)) }));
  return `<table><tr><th>Model</th><th>Results</th><th>Market error</th><th>Ours</th><th></th></tr>${rows.map(r =>
    `<tr><td>${ICON[r.c]} ${r.name}</td><td>${r.n}</td><td>${r.m == null ? "-" : r.m.toFixed(3)}</td><td>${r.o == null ? "-" : r.o.toFixed(3)}</td>
     <td class="muted">${verdict(r)}</td></tr>`).join("")}</table>
    <div class="muted" style="margin-top:8px;font-size:13px">Lower error is better. Once a model has 50+ results and beats the market's error, it can start feeding into the fair price, a little at a time.</div>`;
}
// Picks grouped by the chance we gave them: what we said vs what happened.
function calibration(xs) {
  if (xs.length < 10) return `<div class="empty">Needs 10 settled picks (has ${xs.length}). It shows whether picks we rate at 60% really win about 60% of the time.</div>`;
  const B = [[0, .35, "<35%"], [.35, .5, "35-50%"], [.5, .65, "50-65%"], [.65, .8, "65-80%"], [.8, 1.01, "80%+"]];
  const g = B.map(([a, b, l]) => { const x = xs.filter(r => r.probability >= a && r.probability < b);
    return { l, n: x.length, exp: x.length ? x.reduce((s, r) => s + Number(r.probability), 0) / x.length : 0, act: x.length ? x.filter(r => r.result === "won").length / x.length : 0 }; });
  const W = 600, H = 170, bw = (W - 20) / 5;
  const bars = g.map((a, i) => { const x = 10 + i * bw, he = a.exp * (H - 40), ha = a.act * (H - 40);
    return `<rect x="${x + bw * .14}" y="${H - 22 - he}" width="${bw * .34}" height="${he}" rx="3" fill="#60a5fa" opacity="${a.n ? 1 : .25}"/>
      <rect x="${x + bw * .52}" y="${H - 22 - ha}" width="${bw * .34}" height="${ha}" rx="3" fill="#34d399" opacity="${a.n ? 1 : .25}"/>
      <text x="${x + bw / 2}" y="${H - 4}" text-anchor="middle" fill="#8fa1bd" font-size="16">${a.l} (${a.n})</text>`; }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${bars}</svg><div class="legend"><span><i style="background:#60a5fa"></i>Our chance</span><span><i style="background:#34d399"></i>Actually won</span></div>
    <div class="muted" style="margin-top:6px;font-size:13px">Bars of similar height mean the chances are honest. Green well below blue means we're too confident in that range.</div>`;
}
// One-row segmented control (period, tier): the active option slides on a shared track.
function seg(attr, list, cur, top) {
  return `<div class="segc" style="margin-top:${top}px">${list.map(([v, t]) =>
    `<button class="${v === cur ? "on" : ""}" ${attr}="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
}
// Admin: odds credits and the engine's last run.
// Daily learner (engine/learner.py): what it has learned from settled picks. Shadow only: picks don't use it yet.
function learnerCard() {
  const ls = (full.learner || []).slice().sort((a, b) => a.component.localeCompare(b.component));
  if (!ls.length) return "";
  const name = c => { const [k, v] = c.split(":"); if (k === "team") return v === "basketball_nbl" ? "NBL team ratings" : v === "soccer_epl" ? "EPL team ratings" : esc(v); return k === "weight" ? `Weight for our ${esc(v.split(" ")[0].replace(/^(nba|nbl|epl|nfl)/, x => x.toUpperCase()).replace(/_/g, " "))} model` : v === "all" ? "Win chances, all picks" : `Win chances, ${esc(mkt(v))}`; };
  const setting = l => l.component.startsWith("team:") ? (l.params && l.params.hl ? `form fades over ${Math.round(l.params.hl)} days${l.params.sd_margin ? `, margin spread ${l.params.sd_margin}` : ""}` : "-") : l.params && l.params.w != null ? `${Math.round(l.params.w * 100)}% model` : l.params ? (Math.abs(l.params.a) < 0.01 && Math.abs(l.params.b - 1) < 0.01 ? "no change" : `${l.params.b < 1 ? "less" : "more"} confident${Math.abs(l.params.a) >= 0.01 ? (l.params.a > 0 ? ", nudged up" : ", nudged down") : ""}`) : "-";
  const n = l => Number(l.n_train) + Number(l.n_test);
  return `<h2>What the system is learning</h2><div class="card">${ls.map(l => `<div class="setrow"><div><div>${name(l.component)}</div><div class="game">${n(l)} results · ${esc(setting(l))} · ${esc(l.note || "")}</div></div><b class="${l.passed ? "won" : ""}">${l.passed ? "Proven" : "Learning"}</b></div>`).join("")}
    <div class="muted" style="margin-top:8px;font-size:13px">Updates every morning after results come in. Decisions are made on Mondays: a change counts as proven only when it clearly beats what's in use on 60+ games played at least 30 days after it was first proposed. Proven team ratings settings go straight into our NBL and EPL models; nothing here changes fair prices or stakes. Last run ${esc(when(ls[0].run_at))}.</div></div>`;
}
function systemCard() {
  const c = full.credits, H = full.health || {}, lr = H.last_run, d = new Date();
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
  return `<div class="card"><div class="row"><b>System</b><span class="muted" style="font-size:13px">Free odds plan</span></div>
    <div class="setrow"><div><div>Odds credits left this month</div><div class="game">500 a month, resets on the 1st. ${c ? `About ${Math.max(0, Math.floor((c.remaining - 30) / days))} a day available for the rest of the month.` : "The count shows after the next scan that checks prices."}</div></div><b>${c ? c.remaining : "-"}</b></div>
    <div class="setrow"><div><div>Last engine run</div><div class="game">${lr ? `${esc(lr.job)} · ${esc(when(lr.finished_at))}` : "No runs recorded yet"}</div></div><b class="${!lr ? "" : lr.status === "success" ? "won" : "lost"}">${!lr ? "-" : lr.status === "success" ? "OK" : "Failed"}</b></div>
    ${H.avg_lag_7d != null ? `<div class="setrow"><div><div>How late runs start</div><div class="game">GitHub's free scheduler starts runs late. Average over 7 days; worst was ${Math.round(H.max_lag_7d)} min.</div></div><b class="${H.avg_lag_7d > 45 ? "lost" : ""}" style="white-space:nowrap">${Math.round(H.avg_lag_7d)} min</b></div>` : ""}</div>`;
}
// Go-live gate, per market: each market (NBA games, NBA player points, NBL, EPL...) goes live on its own once it passes.
// The test is closing-line value against the sharp no-margin close (Pinnacle/Betfair), honest closes only (captured within
// 45 minutes of the start), 80+ value picks, clustered by game, with the confidence level corrected for testing several
// markets at once (Bonferroni: 95% shared across the markets).
const mktGroup = r => r.market === "player_points" ? `${r.competition} player points` : ["h2h", "spreads", "totals"].includes(r.market) ? `${r.competition} games` : `${r.competition} ${mkt(r.market)}`;
const Z1 = [1.645, 1.645, 1.960, 2.128, 2.241, 2.326, 2.394, 2.450, 2.498];   // one-sided z for 95% split over k tests
function clvStats(xs) {
  const n = xs.length, clv = n ? xs.reduce((a, x) => a + x.v, 0) / n : null;
  const games = {}; xs.forEach(x => { games[x.g] = (games[x.g] || 0) + (x.v - clv); });
  const ng = Object.keys(games).length;
  const se = ng > 1 ? Math.sqrt(Object.values(games).reduce((a, e) => a + e * e, 0) * ng / (ng - 1)) / n : null;
  return { n, clv, ng, se };
}
function goLive() {
  const all = full.record, gv = all.filter(r => r.tier === "GOOD_VALUE");
  const dec = all.filter(r => r.result === "won" || r.result === "lost");
  const won = dec.filter(r => r.result === "won").length, exp = dec.reduce((a, r) => a + Number(r.probability || 0), 0);
  const honest = gv.filter(r => r.close_prob > 0 && r.close_gap_min != null && Number(r.close_gap_min) <= 45)
    .map(r => ({ m: mktGroup(r), g: `${r.home_team}|${r.away_team}|${r.start_time}`, v: r.price * r.close_prob - 1 }));
  // Every market that can get a value pick and a sharp close shows from 0, so one with no counted pick yet is visible.
  // NRL and AFL join when their seasons start (March) and the sharp books price them.
  const byM = { "NBA games": [], "NBA player points": [], "NBL games": [], "EPL games": [], "NFL games": [] };
  gv.forEach(r => { byM[mktGroup(r)] = byM[mktGroup(r)] || []; }); honest.forEach(x => byM[x.m].push(x));
  const names = Object.keys(byM).sort((x, y) => byM[y].length - byM[x].length);
  const z = Z1[Math.min(Z1.length - 1, Math.max(1, names.length))];
  const NEED = 80;
  const T = names.map(m => { const st = clvStats(byM[m]), low = st.se != null ? st.clv - z * st.se : null;
    const ok = st.n >= NEED && low > 0, wait = st.n < NEED;
    return { k: m, v: wait ? `${st.n} / ${NEED} checked` : `${pct(st.clv)} (at worst ${pct(low)})`, p: wait ? st.n / NEED : ok ? 1 : .5, ok, wait,
      why: wait ? `${st.ng} game${st.ng === 1 ? "" : "s"} so far${st.n ? `, ${pct(st.clv)} vs the close` : ""}.` : ok ? "Beats the sharp close with confidence. Ready when you are." : "Not clearly beating the sharp close yet." }; });
  const all2 = clvStats(honest), med = (() => { const v = honest.map(x => x.v).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; })();
  const beat = honest.length ? honest.filter(x => x.v > 0).length / honest.length : null;
  const roi = gv.length ? gv.reduce((a, r) => a + Number(r.flat_pl || 0), 0) / gv.length : null;
  const passed = T.filter(t => t.ok).length;
  const state = t => t.ok ? ["✓", "ok"] : t.wait ? ["…", "wait"] : ["✕", "no"];
  const info = [["All markets vs close", all2.n ? pct(all2.clv) : "-"], ["Median CLV", med == null ? "-" : pct(med)], ["Beat the close", beat == null ? "-" : Math.round(beat * 100) + "%"],
    ["Value picks settled", String(gv.length)], ["Value return per $1", roi == null ? "-" : pct(roi)], ["Wins vs expected", dec.length ? `${won} / ${exp.toFixed(1)}` : "-"]];
  return `<div class="card golive"><div class="row"><b>Ready to go live?</b><span class="tag TESTING">TESTING PHASE</span></div>
    <div class="glhead"><div class="glcount"><b>${passed}</b><span>of ${T.length || 0} market${T.length === 1 ? "" : "s"} passed</span></div>
      <div class="game">Each market goes live on its own. It needs ${NEED}+ value picks with a sharp closing price taken within 45 minutes of the start, and has to beat that close even at the low end of the range. The range is wider because several markets are tested at once. A row counts only value picks that got that closing price, so 0 doesn't mean no picks were made. Past results are below, kept apart from the 80.</div></div>
    ${T.length ? T.map(t => { const [ic, cl] = state(t); return `<div class="gl ${cl}"><i>${ic}</i><div class="glbody"><div class="row"><span>${esc(t.k)}</span><b>${esc(t.v)}</b></div>
      <div class="glbar"><span style="width:${Math.round(Math.max(.03, Math.min(1, t.p || 0)) * 100)}%"></span></div><div class="game">${t.why}</div></div></div>`; }).join("") : `<div class="muted" style="margin-top:8px">No value picks settled yet.</div>`}
    <div class="glinfo">${info.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>
    ${(() => { const st = {}; gv.filter(r => r.result === "won" || r.result === "lost").forEach(r => { const k = mktGroup(r), x = st[k] || (st[k] = { n: 0, w: 0, pl: 0 }); x.n++; if (r.result === "won") x.w++; x.pl += Number(r.flat_pl || 0); });
      const ks = Object.keys(st).sort((a, b) => st[b].n - st[a].n); if (!ks.length) return "";
      return `<div class="sh" style="margin-top:12px">Results so far (not part of the 80)</div><table><tr><th>Market</th><th>Settled</th><th>Won</th><th>Lost</th><th>Return per $1</th></tr>${ks.map(k => { const x = st[k];
        return `<tr><td>${esc(k)}</td><td>${x.n}</td><td>${x.w}</td><td>${x.n - x.w}</td><td class="${x.pl >= 0 ? "won" : "lost"}">${pct(x.pl / x.n)}</td></tr>`; }).join("")}</table>`; })()}
    <div class="muted" style="margin-top:8px;font-size:13px">These are for information only. Return and wins swing too much by luck at this sample size to decide anything. Only closing prices taken within 45 minutes of the start count.</div>
    <a class="ghost small btnlink" style="margin-top:10px" href="record.html" target="_blank">Open the full record</a></div>`;
}
// Data coverage, last 14 days per sport: what was priced, what had a sharp price, and how many value picks got an honest close.
function coverageCard() {
  const cs = full.coverage || []; if (!cs.length) return "";
  const pc = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";
  return `<h2>Data coverage (last 14 days)</h2><div class="card"><table><tr><th>Sport</th><th>Games</th><th>Sharp price</th><th>Value</th><th>Honest close</th></tr>${cs.map(c =>
    `<tr><td>${esc(c.competition)}</td><td>${c.games}</td><td class="${c.games && c.games_sharp / c.games < .8 ? "lost" : ""}">${pc(c.games_sharp, c.games)}</td><td>${c.gv}</td><td class="${c.gv && c.gv_real_close / c.gv < .7 ? "lost" : ""}">${c.gv ? `${c.gv_real_close} / ${c.gv}` : "-"}</td></tr>`).join("")}</table>
    <div class="muted" style="margin-top:8px;font-size:13px">Sharp price: games where Pinnacle or Betfair had a price (no sharp price means no value pick). Honest close: value picks with a closing price taken within 45 minutes of the start. Red means coverage is thin.</div></div>`;
}
// Results per sport, $1 on every pick in the period.
function sportCard(rs) {
  const g = {}; rs.forEach(r => { const x = g[r.competition] || (g[r.competition] = { n: 0, w: 0, e: 0, pl: 0, gv: 0, gvpl: 0 });
    x.n++; x.pl += Number(r.flat_pl || 0); if (r.result === "won") x.w++; if (r.result === "won" || r.result === "lost") x.e += Number(r.probability || 0);
    if (r.tier === "GOOD_VALUE") { x.gv++; x.gvpl += Number(r.flat_pl || 0); } });
  const ks = Object.keys(g).sort((a, b) => g[b].n - g[a].n); if (!ks.length) return "";
  const sg = v => `${v >= 0 ? "+" : "-"}${money(Math.abs(v))}`;
  return `<h2>Results by sport</h2><div class="card"><table><tr><th>Sport</th><th>Picks</th><th>Won (exp)</th><th>$1 P/L</th><th>Value $1 P/L</th></tr>${ks.map(k => { const x = g[k];
    return `<tr><td>${esc(k)}</td><td>${x.n}</td><td>${x.w} (${x.e.toFixed(1)})</td><td class="${x.pl >= 0 ? "won" : "lost"}">${sg(x.pl)}</td><td class="${x.gvpl >= 0 ? "won" : "lost"}">${x.gv ? sg(x.gvpl) + ` <span class="muted">(${x.gv})</span>` : "-"}</td></tr>`; }).join("")}</table></div>`;
}
// 7 PM scan test (from 18/12): on the same games, did the evening prices beat the sharp close more than the later ones?
function eveningCard() {
  const by = {}; (full.evening || []).forEach(r => { by[r.scan] = r; });
  const e = by.evening, l = by.later;
  const row = (k, r) => `<tr><td>${k}</td><td>${r ? r.n : 0}</td><td>${r && r.clv != null ? pct(Number(r.clv)) : "-"}</td><td>${r && r.beat != null ? Math.round(r.beat * 100) + "%" : "-"}</td></tr>`;
  const n = Math.min(e ? e.n : 0, l ? l.n : 0);
  const say = n < 60 ? `Too early: ${n} of about 60 picks each side needed.` : Number(e.clv) > Number(l.clv) + 0.005 ? "Evening prices are beating the close more: keep the 7 PM scan." : Number(e.clv) < Number(l.clv) - 0.005 ? "Evening prices are doing worse: drop the 7 PM scan." : "No clear difference yet.";
  return `<h2>7 PM scan test</h2><div class="card"><table><tr><th>Scan</th><th>Picks</th><th>vs close</th><th>Beat close</th></tr>${row("7 PM (day before)", e)}${row("Later (6 AM, 10 AM)", l)}</table>
    <div class="muted" style="margin-top:8px;font-size:13px">Same games only, scored against the sharp closing price taken within 45 minutes of the start. ${say}</div></div>`;
}
// Paper picks: close calls and below-fair lines, tracked for the record, never bet. Admin only (off Today since edge-v67).
function paperCard() {
  const fresh = r => !data.betOf[r.rec_id];
  const lean = data.today.filter(r => r.tier === "LEAN" && fresh(r)), pick = data.today.filter(r => r.tier === "PICK" && r.market !== "player_points" && fresh(r)).slice(0, 15);
  if (!lean.length && !pick.length) return "";
  return `<details style="margin-top:16px"><summary>Paper picks: ${lean.length} close call, ${pick.length} below fair (tracked, never bet)</summary>
    <div class="muted" style="margin:8px 0">Not shown to users. Close call: about break-even. Below fair: the bookie has the edge. They're settled so the record shows whether our chances are honest.</div>${[...lean, ...pick].map(r => recCard(r, true)).join("")}</details>`;
}
// Check price: bookie price far from the fair price (a bad bookie or sharp feed). Usually a data error, so it lives here, not on Today.
function watchCard() {
  // Only while the price is under 2 h old: an older one is out of date anyway, and the next scan rechecks it.
  const ws = data.today.filter(r => r.tier === "WATCH" && !data.betOf[r.rec_id] && priceAge(r) < 2); if (!ws.length) return "";
  return `<h2>Check price (${ws.length})</h2><div class="muted" style="margin:-2px 0 8px;font-size:13px">The bookie price and the fair price are too far apart, so one of them is wrong. Not shown to users.</div>` + ws.map(r => recCard(r, true)).join("");
}
// Every recommendation's result, bet or not, so we can see what's working.
// Every scanned selection by tier, $1 flat, all time: the whole system's scoreboard (admin only).
function scoreboardCard() {
  const order = ["GOOD_VALUE", "LEAN", "PICK", "WATCH", "NO_BET"];
  const sc = [...data.score].sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier));
  const name = t => ({ GOOD_VALUE: "Good value", LEAN: "Close call", PICK: "Below fair", WATCH: "Check price", NO_BET: "No bet" })[t] || t;
  return `<h2>Scoreboard by tier (all time${sport === "all" ? "" : " · " + esc(sport)})</h2><div class="card">${sc.length ? `<table><tr><th>Tier</th><th>Settled</th><th>Win</th><th>$1 P/L</th><th>CLV</th></tr>${sc.map(s =>
     `<tr><td>${name(s.tier)}</td><td>${s.settled}</td><td>${s.win_rate == null ? "-" : Math.round(s.win_rate * 100) + "%"}</td><td class="${s.flat_pl >= 0 ? "won" : "lost"}">${Number(s.flat_pl) >= 0 ? "+" : "-"}${money(Math.abs(Number(s.flat_pl)))}</td><td>${pct(s.avg_clv)}</td></tr>`).join("")}</table>
     <div class="muted" style="margin-top:8px">Every scanned selection is settled, bet or not, at $1 flat. CLV above zero means we beat the closing price. Small samples prove nothing.</div>`
    : `<div class="empty">The scoreboard fills in as games finish.</div>`}</div>`;
}

function renderRecord() {
  const rs = data.record.filter(r => inPeriod(r.start_time) && (rtier === "all" || r.tier === rtier));
  const opts = [["all", "All time"], ["today", "Today"], ["week", "Week"], ["month", "Month"], ["year", "Year"]];
  const decided = rs.filter(r => r.result === "won" || r.result === "lost");
  const won = decided.filter(r => r.result === "won").length;
  const exp = decided.reduce((a, r) => a + Number(r.probability || 0), 0);
  const pl = rs.reduce((a, r) => a + Number(r.flat_pl || 0), 0);
  let h = `<div class="admintitle"><span class="tag ADMIN">ADMIN</span> Whole system, only you can see this</div>` + goLive() + systemCard() + coverageCard() + eveningCard() + watchCard() + paperCard() + `
    ${seg("data-period", opts, period, 16)}
    ${seg("data-rtier", [["all", "All"], ["GOOD_VALUE", "Good value"], ["LEAN", "Close call"], ["PICK", "Below fair"]], rtier, 8)}
    <h2>Every pick's result</h2><div class="card"><div class="nums" style="margin-top:0">
      <div><span>Settled</span> <b>${rs.length}</b></div><div><span>Won</span> <b>${won}</b></div><div><span>Expected</span> <b>${exp.toFixed(1)}</b></div>
      <div><span>$1 on each</span> <b class="${pl >= 0 ? "won" : "lost"}">${pl >= 0 ? "+" : ""}${money(pl)}</b></div><div><span>ROI</span> <b>${rs.length ? pct(pl / rs.length) : "-"}</b></div></div>
      <div class="muted" style="margin-top:8px">Whether you bet them or not. "Expected" is how many our chances said should win. Winning more than expected means the model is underrating; fewer means it's too confident.</div></div>`;
  h += sportCard(rs);
  h += scoreboardCard();
  // Our research (moved off Today 20/12, his call: Today is only what to bet). Proven models feed Good value instead.
  { const ra = renderAnalysis(r => data.soloOf[r.rec_id]); if (ra) h += `<h2>Our research</h2><div class="muted" style="margin:-2px 0 8px;font-size:13px">Where our own models rate a side above the market. No stake until a model beats the market over 50+ results; then its picks show on Today as Good value.</div>` + ra; }
  h += `<h2>Our own models</h2><div class="card">${shadowCard()}</div>`;
  h += learnerCard();
  h += `<h2>Is the model honest?</h2><div class="card">${calibration(decided)}</div>`;
  // What's working: by label and market.
  const groups = {};
  rs.forEach(r => {
    const k = (TIER[r.tier] || r.tier) + " · " + mkt(r.market);
    const g = groups[k] || (groups[k] = { k, n: 0, w: 0, e: 0, pl: 0, c: 0, cn: 0 });
    g.n++; g.pl += Number(r.flat_pl || 0);
    if (r.result === "won") g.w++;
    if (r.result === "won" || r.result === "lost") g.e += Number(r.probability || 0);
    if (r.closing_price > 1) { g.c += r.price / r.closing_price - 1; g.cn++; }
  });
  const gs = Object.values(groups).sort((a, b) => b.n - a.n);
  const verdict = g => g.n < 50 ? ["Too early", ""] : g.pl / g.n > 0.02 && g.w >= g.e ? ["Ahead so far", "won"] : g.pl / g.n < -0.08 ? ["Not working", "lost"] : ["Break-even", ""];
  const cap = t => String(t).toLowerCase().replace(/^./, c => c.toUpperCase());
  const wkRow = g => { const [v, cls] = verdict(g), clv = g.cn ? g.c / g.cn : null;
    return `<div class="wk"><div class="wk-top"><div class="wk-name">${esc(cap(g.k.split(" · ")[0]))} <span class="muted">· ${esc(g.k.split(" · ").slice(1).join(" · "))}</span></div>
      <b class="${g.pl >= 0 ? "won" : "lost"}">${g.pl >= 0 ? "+" : "-"}${money(Math.abs(g.pl))}</b></div>
      <div class="wk-sub"><span>${g.n} pick${g.n === 1 ? "" : "s"}</span><span>Won ${g.w} (expected ${g.e.toFixed(1)})</span>${clv != null && Math.abs(clv) >= 0.0005 ? `<span>vs close ${pct(clv)}</span>` : ""}<span class="wk-v ${cls}">${v}</span></div></div>`; };
  h += `<h2>What's working</h2><div class="card">${gs.length ? gs.map(wkRow).join("") + `
    <div class="muted" style="margin-top:10px">Profit is per $1 on every pick, bet or not. A group needs about 50 settled picks before it means much, and with this many groups one will look good by luck.</div>`
    : `<div class="empty">No settled picks yet.</div>`}</div>`;
  h += `<h2>Latest</h2>` + (rs.length ? `<div class="card"><table><tr><th>Pick</th><th>Odds</th><th>Result</th></tr>${rs.slice(0, 80).map(r =>
    `<tr><td>${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}<div class="game">${esc(TIER[r.tier] || r.tier)} · ${esc(day(r.start_time))} · ${esc(r.home_team)} v ${esc(r.away_team)}</div>${recActual(r)}</td>
     <td>${odds(r.price)}</td><td class="${r.result === "won" ? "won" : r.result === "lost" ? "lost" : "void"}">${RES[r.result] || r.result}</td></tr>`).join("")}</table></div>`
    : `<div class="card empty">Nothing settled in this period.</div>`);
  return h;
}

// Cumulative profit across the settled bets in the period.
function profitChart(rs) {
  const xs = [...rs].sort((a, b) => a.settled_at.localeCompare(b.settled_at));
  if (xs.length < 2) return `<div class="empty">The chart starts after two settled bets.</div>`;
  let run = 0; const v = [0, ...xs.map(r => (run += Number(r.profit || 0)))];
  const W = 600, H = 170, P = 26, mn = Math.min(0, ...v), mx = Math.max(0, ...v), sp = mx - mn || 1;
  const X = i => P + i / (v.length - 1) * (W - P - 8), Y = y => 10 + (mx - y) / sp * (H - 30);
  const d = v.map((y, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1)).join(" ");
  const col = run >= 0 ? "#34d399" : "#f87171";
  return `<svg class="chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="pg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".3"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <line x1="${P}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#22304a" stroke-dasharray="4 4"/>
    <text x="0" y="${Y(mx) + 4}" fill="#8fa1bd" font-size="16">${money(mx).replace(".00", "")}</text><text x="0" y="${Y(mn) + 4}" fill="#8fa1bd" font-size="16">${money(mn).replace(".00", "")}</text>
    <path d="${d} L${X(v.length - 1)} ${Y(mn)} L${X(0)} ${Y(mn)} Z" fill="url(#pg)"/>
    <path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"><animate attributeName="stroke-dashoffset" to="0" dur=".9s" fill="freeze"/></path>
    <circle cx="${X(v.length - 1)}" cy="${Y(run)}" r="4" fill="${col}"/></svg>
    <div class="legend"><span>${xs.length} bets</span><span>Now <b class="${run >= 0 ? "won" : "lost"}">${run > 0 ? "+" : ""}${money(run)}</b></span><span>Best ${money(mx)}</span><span>Lowest ${money(mn)}</span></div>`;
}
// Won and lost per week (Monday start), last 8 weeks.
// ---------- Weekly summary (Results, Week tab): bets, picks, learning, one takeaway. Worked out here from loaded data: free. ----------
const wkOf = t => { const d = new Date(new Date(t).toLocaleString("en-US", { timeZone: TZ })); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
function weekStats(w) {
  const bets = (full.results || []).filter(r => wkOf(r.settled_at) === w);
  const kind = f => { const x = bets.filter(f); return { n: x.length, w: x.filter(b => Number(b.profit) > 0).length, st: x.reduce((a, b) => a + cashStake(b), 0), pl: x.reduce((a, b) => a + Number(b.profit || 0), 0) }; };
  const sp = {}; bets.forEach(b => { const c = full.compOf[b.bet_id] || "Other"; sp[c] = (sp[c] || 0) + Number(b.profit || 0); });
  const picks = (full.record || []).filter(r => wkOf(r.start_time) === w && (r.result === "won" || r.result === "lost"));
  const gv = picks.filter(r => r.tier === "GOOD_VALUE");
  const cl = gv.filter(r => r.close_prob > 0 && r.close_gap_min != null && Number(r.close_gap_min) <= 45).map(r => r.price * r.close_prob - 1);
  return { w, bets, sp, all: kind(() => true), singles: kind(b => b.bet_type === "single"), multis: kind(b => b.bet_type === "multi" || b.bet_type === "same_game_multi"),
    pb: kind(b => b.bet_type === "powerball"), picks: picks.length, won: picks.filter(r => r.result === "won").length, exp: picks.reduce((a, r) => a + Number(r.probability || 0), 0),
    gv: gv.length, gvWon: gv.filter(r => r.result === "won").length, gvRoi: gv.length ? gv.reduce((a, r) => a + Number(r.flat_pl || 0), 0) / gv.length : null,
    clvN: cl.length, clv: cl.length ? cl.reduce((a, b) => a + b, 0) / cl.length : null };
}
function weekTakeaway(s) {
  const m = s.multis, sg = s.singles;
  if (m.n && m.pl < -5 && sg.pl >= m.pl) return `Multis cost you ${money(-m.pl)} this week${sg.n ? `, while singles made ${sg.pl >= 0 ? "+" : "-"}${money(Math.abs(sg.pl))}` : ""}. Keep multis to $5 and lean on singles.`;
  if (s.clvN >= 10 && s.clv < 0) return "Our good value picks didn't beat the closing price this week. Treat them as unproven and keep stakes small.";
  if (s.clvN >= 10 && s.clv > 0) return "Our good value picks beat the closing price: the best early sign of a real edge. Still early days.";
  if (!s.bets.length) return "No bets settled. Most days no bet is the right call.";
  if (s.all.pl > 0) return "A winning week. A week is a small sample, so stick to the plan and the stakes.";
  return "A losing week. A week is a small sample: keep to the suggested stakes and your loss limit.";
}
function weekLearning() {
  const L = full.learner || [];
  if (!L.length) return "The learning system hasn't run yet.";
  const last = L.reduce((a, r) => (r.run_at > a ? r.run_at : a), "");
  const pass = L.filter(r => r.passed);
  return `Checked ${L.length} thing${L.length === 1 ? "" : "s"} (last ${esc(when(last))}). ` + (pass.length
    ? `Proven: ${pass.map(r => esc(String(r.component).replace(/^team:/, "team strength "))).join(", ")}. Prices only use it once you OK it.`
    : "Nothing proven yet: it needs more results before it changes anything. Prices stay on the sharp market.");
}
function weeklyCard() {
  if (!full) return "";
  const cur = wkOf(Date.now()), prev = wkOf(Date.now() - 7 * 864e5);
  const S = { [cur]: weekStats(cur), [prev]: weekStats(prev) }, has = x => x.bets.length || x.picks;
  const sydDay = new Date(new Date().toLocaleString("en-US", { timeZone: TZ })).getDay();   // Mon=1
  // Monday to Wednesday: last week's summary (it's new). From Thursday: this week so far.
  let s = [1, 2, 3].includes(sydDay) && has(S[prev]) ? S[prev] : has(S[cur]) ? S[cur] : S[prev];
  if (!has(s)) return "";
  const rng = w => { const a = new Date(w), b = new Date(w + 6 * 864e5), o = { day: "numeric", month: "short" };
    return `${a.toLocaleDateString("en-AU", { day: "numeric" })}–${b.toLocaleDateString("en-AU", o)}`; };
  const sgn = v => `${v > 0 ? "+" : v < 0 ? "-" : ""}${money(Math.abs(v))}`;
  const cls = v => v >= 0 ? "won" : "lost";
  const title = s.w === cur ? `This week so far · ${rng(s.w)}` : `Last week · ${rng(s.w)}`;
  const row = (t, k) => k.n ? `<tr><td>${t}</td><td>${k.w} of ${k.n}</td><td>${money(k.st)}</td><td class="${cls(k.pl)}"><b>${sgn(k.pl)}</b></td></tr>` : "";
  const sports = Object.entries(s.sp).sort((a, b) => b[1] - a[1]);
  const early = s.gv < 30 ? ` <span class="muted">(early days: ${s.gv} settled)</span>` : "";
  // Earlier weeks: one line each, newest first.
  const past = [...Array(8)].map((_, i) => wkOf(Date.now() - (i + 1) * 7 * 864e5)).filter(w => w < s.w).map(weekStats).filter(has).slice(0, 6);
  return `<details class="card weekly" id="weekly"${weeklyOpen ? " open" : ""}><summary>
      <div class="sel">${esc(title)}</div>
      <div style="margin-top:6px">${esc(weekTakeaway(s))}</div>
      <div class="nums" style="margin-top:8px">${s.w === cur && sport === "all" ? "" : `<div><span>Bets</span> <b>${s.all.n}</b></div><div><span>Won</span> <b>${s.all.w}</b></div><div><span>Profit</span> <b class="${cls(s.all.pl)}">${sgn(s.all.pl)}</b></div>`}
        <div><span>Good value</span> <b>${s.gv ? `${s.gvWon} of ${s.gv}` : "-"}</b></div></div></summary>
    <h3 class="wkh">Your bets</h3>${s.bets.length ? `<table><tr><th></th><th>Won</th><th>Staked</th><th>Profit</th></tr>${row("Singles", s.singles)}${row("Multis", s.multis)}${row("Power Ball", s.pb)}</table>
      ${sports.length > 1 ? `<div class="game" style="margin-top:6px">By sport: ${sports.map(([c, v]) => `<span style="white-space:nowrap">${esc(c === "Mixed" ? "Mixed sports" : c)} <span class="${cls(v)}">${sgn(v)}</span></span>`).join(" · ")}</div>` : ""}` : `<div class="muted">No bets settled.</div>`}
    <h3 class="wkh">Our picks</h3><div>${s.gv ? `Good value: ${s.gvWon} of ${s.gv} won, ${s.gvRoi >= 0 ? "+" : ""}${(s.gvRoi * 100).toFixed(1)}% return on $1 each.${early}` : "No good value picks settled."}</div>
      <div class="game" style="margin-top:4px">${s.clvN ? `Against the closing price (${s.clvN} checked): <span class="${cls(s.clv)}">${pct(s.clv)}</span>. Beating the close over time is the real test of an edge.` : "No closing prices to compare yet."}</div>
      ${s.picks ? `<div class="game" style="margin-top:4px">All ${s.picks} picks: ${s.won} won against about ${Math.round(s.exp)} expected. ${Math.abs(s.won - s.exp) <= Math.max(3, Math.sqrt(s.exp)) ? "Our win chances look about right." : s.won > s.exp ? "More won than our chances said." : "Fewer won than our chances said."}</div>` : ""}
    <h3 class="wkh">Learning</h3><div class="game">${weekLearning()}${isAdmin ? ` <a href="#" id="wklearn">Details in Admin</a>` : ""}</div>
    ${past.length ? `<details class="wkpast"><summary>Earlier weeks</summary><table><tr><th></th><th>Bets</th><th>Profit</th><th>Good value</th></tr>${past.map(x =>
      `<tr><td>${rng(x.w)}</td><td>${x.all.w} of ${x.all.n}</td><td class="${cls(x.all.pl)}">${sgn(x.all.pl)}</td><td>${x.gv ? `${x.gvWon} of ${x.gv}` : "-"}</td></tr>`).join("")}</table></details>` : ""}
  </details>`;
}
function weekBars() {
  const wk = t => { const d = new Date(new Date(t).toLocaleString("en-US", { timeZone: TZ })); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const now = wk(Date.now()), weeks = [...Array(8)].map((_, i) => now - (7 - i) * 7 * 864e5);
  const agg = weeks.map(w => { const x = data.results.filter(r => wk(r.settled_at) === w);
    return { w, won: x.reduce((a, r) => a + Math.max(0, Number(r.profit || 0)), 0), lost: -x.reduce((a, r) => a + Math.min(0, Number(r.profit || 0)), 0) }; });
  if (!agg.some(a => a.won || a.lost)) return `<div class="empty">No settled bets yet.</div>`;
  const W = 600, H = 160, mx = Math.max(1, ...agg.map(a => Math.max(a.won, a.lost))), bw = (W - 20) / 8;
  const bars = agg.map((a, i) => { const x = 10 + i * bw, hw = a.won / mx * (H - 40), hl = a.lost / mx * (H - 40);
    const lbl = new Date(a.w).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
    return `<rect x="${x + bw * .14}" y="${H - 22 - hw}" width="${bw * .34}" height="${hw}" rx="3" fill="#34d399"><animate attributeName="height" from="0" to="${hw}" dur=".6s" fill="freeze"/><animate attributeName="y" from="${H - 22}" to="${H - 22 - hw}" dur=".6s" fill="freeze"/></rect>
      <rect x="${x + bw * .52}" y="${H - 22 - hl}" width="${bw * .34}" height="${hl}" rx="3" fill="#f87171"><animate attributeName="height" from="0" to="${hl}" dur=".6s" fill="freeze"/><animate attributeName="y" from="${H - 22}" to="${H - 22 - hl}" dur=".6s" fill="freeze"/></rect>
      <text x="${x + bw / 2}" y="${H - 4}" text-anchor="middle" fill="#8fa1bd" font-size="17">${lbl}</text>`; }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${bars}</svg><div class="legend"><span><i style="background:#34d399"></i>Won</span><span><i style="background:#f87171"></i>Lost</span></div>`;
}

// ---------- My account tab: cash, bonus bets, limits, sign-in ----------
function accountsCard() {
  const tb = Number(data.bank && data.bank.balance) || 0;
  return `<h2>My accounts</h2><div class="card">${data.accts.map(a =>
     `<div class="acct" style="flex-wrap:wrap"><div class="av" style="background:${bookCol(a.account)}">${esc(a.name.slice(0, 1))}${BOOK_LOGO.has(a.account) ? `<img src="books/${a.account}.png" alt="" onerror="this.remove()">` : ""}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:650">${esc(a.name)}</div>${COUNTRY !== "AU" && localBooks().length && !localBooks().includes(a.account) ? `<div class="game">Not used for picks in ${esc(countryName(COUNTRY))}</div>` : ""}<div class="game">Cash checked ${esc(day(a.checked_at))}${tb ? ` · ${Math.round(Number(a.balance) / tb * 100)}% of cash` : ""}</div>${bonusLine(a.account)}
        <div style="height:4px;border-radius:3px;background:#0b1220;margin-top:6px;overflow:hidden"><div style="height:100%;width:${tb ? Math.max(0, Number(a.balance) / tb * 100).toFixed(0) : 0}%;background:${bookCol(a.account)}"></div></div></div>
      <div style="text-align:right;white-space:nowrap"><div class="game">Cash</div><div style="font-weight:750;font-size:17px">${money(a.balance)}</div>
        <div class="game" style="margin-top:4px">Bonus</div><div style="font-weight:700;font-size:15px;color:var(--lean)">${money(bonusAt(a.account))}</div></div>
      <div style="flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap;padding-left:46px">
        <button class="ghost small" style="width:auto;margin:0;padding:4px 9px;font-size:12px" data-bal="${esc(a.account)}">Update cash</button>
        ${bookLink(a.account, "Open")}
        <button class="ghost small" style="width:auto;margin:0;padding:4px 9px;font-size:12px" data-bacct="${esc(a.account)}">Bonus bets</button>
        ${data.accts.length > 1 ? `<button class="ghost small" style="width:auto;margin:0;padding:4px 9px;font-size:12px" data-rm="${esc(a.account)}">Remove</button>` : ""}</div></div>`).join("")}
     <div class="acct"><div style="flex:1;font-weight:650">Total cash</div><div style="font-weight:750;font-size:17px">${money(tb)}</div></div>
     <div class="acct"><div style="flex:1;font-weight:650">Total bonus bets (not cash)</div><div style="font-weight:750;font-size:17px;color:var(--lean)">${money((full.bonusHeld || []).reduce((x, c) => x + Number(c.amount), 0))}</div></div>
     <div class="muted" style="margin-top:8px">Cash moves by itself as bets are placed and settled. Update it when it doesn't match the bookmaker's app. Bonus bets are tracked one by one: tap Bonus bets on an account to add or remove them. Stakes are worked out from cash only.</div>
     <button class="ghost small" style="margin-top:12px" id="addacct">Add an account</button></div>`;
}

// ---------- country ----------
const nBooks = c => { const n = localBooks(c).length; return `${n} bookie${n === 1 ? "" : "s"}`; };
const telLink = h => `<a href="tel:${h.tel.replace(/[^0-9+]/g, "")}" style="color:var(--lean)">${esc(h.n)} ${esc(h.tel)}</a>`;
const helpLink = () => { const h = helpFor(COUNTRY); return (h.tel ? telLink(h) : `<a href="${h.url}" target="_blank" rel="noopener" style="color:var(--lean)">${esc(h.n)}</a>`) + (h.note ? ` (${esc(h.note)})` : ""); };
const helpLinks = c => { const h = helpFor(c), site = new URL(h.url).hostname.replace(/^www\./, "");
  return `${h.ex ? `<a href="${h.ex[1]}" target="_blank" rel="noopener">${esc(h.ex[0])} ›</a>` : ""}<a href="${h.url}" target="_blank" rel="noopener">${esc(h.n)}: ${esc(site)} ›</a>
    ${h.tel ? `<a href="tel:${h.tel.replace(/[^0-9+]/g, "")}">Call ${esc(h.tel)}${h.note ? ` (${esc(h.note)})` : ""} ›</a>` : ""}`; };
// Today: says so when the prices don't come from an account in his country.
function countryNote() {
  if (COUNTRY === "AU" || onBreak()) return "";
  const mine = localBooks(), name = esc(countryName(COUNTRY));
  if (!mine.length) return `<div class="card warnb" id="cnotec"><b>We don't have bookie prices for ${name} yet.</b> These picks use Australian bookies. The fair price still holds, so compare your own bookie with "Lowest to accept", and check online betting is legal where you are.</div>`;
  if ((full.accts || []).some(a => mine.includes(a.account))) return "";
  return `<div class="card warnb" id="cnotec"><b>Add your ${name} bookie.</b> Until you do, picks use ${esc(bookName(mine[0]))}'s prices from the next check.<button class="ghost small" style="width:100%;margin-top:10px" id="cnote">Add an account</button></div>`;
}
// Pick a country from a searchable list, then check what changes before saving.
function countrySheet() {
  const row = c => `<button type="button" class="crow" data-c="${c}"${c === COUNTRY ? ' aria-current="true"' : ""}><span>${esc(countryName(c))}</span><span class="game">${c === COUNTRY ? "Selected" : covered(c) ? nBooks(c) : ""}</span></button>`;
  openSheet(`<div class="row"><div class="sel">Your country</div><button class="ghost small" style="width:auto;margin:0" id="cno">Cancel</button></div>
    <div class="muted" style="margin-top:4px">Sets your times, bookies and gambling help.</div>
    <label for="cq">Search</label><input id="cq" type="search" placeholder="e.g. Ireland" autocomplete="off" autocorrect="off" enterkeyhint="search">
    <div id="clist" class="clist"></div>`);
  const list = () => { const q = $("#cq").value, xs = findCountries(q), top = q.trim() ? [] : [COUNTRY, ...Object.keys(BOOKIES).filter(c => c !== COUNTRY)];
    $("#clist").innerHTML = (top.length ? `<div class="sh">Bookies covered</div>${top.filter(covered).map(row).join("")}<div class="sh">All countries</div>` : "")
      + (xs.map(row).join("") || `<div class="empty">No country matches "${esc(q)}".</div>`);
    $("#clist").querySelectorAll("[data-c]").forEach(b => b.onclick = () => countryConfirm(b.dataset.c)); };
  $("#cq").oninput = () => { $("#clist").scrollTop = 0; list(); };
  $("#cq").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); const xs = findCountries($("#cq").value); if ($("#cq").value.trim() && xs.length) countryConfirm(xs[0]); } };
  $("#cno").onclick = closeSheet; list();
}
function countryConfirm(c) {
  const zs = zonesOf(c), z0 = c === COUNTRY ? TZ : defaultZone(c), mine = localBooks(c), name = esc(countryName(c));
  const now = z => new Date().toLocaleTimeString("en-AU", { timeZone: z, hour: "numeric", minute: "2-digit" });
  const h = helpFor(c), others = (full.accts || []).filter(a => !mine.includes(a.account));
  openSheet(`<div class="sel">${name}</div>
    ${zs.length > 1 ? `<label for="cz">Time zone</label><select id="cz">${zs.map(z => `<option value="${z}"${z === z0 ? " selected" : ""}>${esc(zoneName(z))} · ${now(z)} now</option>`).join("")}</select>`
      : `<div class="sh">Times</div><div>${esc(zoneName(zs[0]))} time, ${now(zs[0])} now</div>`}
    <div class="muted" style="margin-top:6px;font-size:13px">Game times, days, weeks and your loss limit month all follow this.</div>
    <div class="sh">Bookies</div>${mine.length ? `<div>${mine.map(b => esc(bookName(b))).join(", ")}</div>
      <div class="muted" style="margin-top:6px;font-size:13px">Picks use these from the next price check.${c === "AU" ? "" : " Not every one covers every sport, and some only take bets in certain areas."}</div>`
      : `<div class="muted">We don't have bookie prices here yet. Picks keep using Australian prices, so treat them as a guide. Check online betting is legal where you are.</div>`}
    ${mine.length && others.length ? `<div class="muted" style="margin-top:6px;font-size:13px">${esc(others.map(a => a.name).join(", "))} ${others.length === 1 ? "stays" : "stay"} in My account and still count${others.length === 1 ? "s" : ""} in your balance, but picks stop using ${others.length === 1 ? "it" : "them"}.</div>` : ""}
    <div class="sh">Gambling help</div><div>${esc(h.n)}${h.tel ? " " + esc(h.tel) : ""}</div>
    <div class="muted" style="margin-top:14px;font-size:13px">Dollar amounts and past bets don't change. Odds stay decimal.</div>
    <button class="primary" id="cgo">${c === COUNTRY ? "Save" : `Use ${name}`}</button><button class="ghost" style="width:100%;margin-top:8px" id="cback">Back</button><div class="err" id="cerr"></div>`);
  $("#sheet").scrollTop = 0;
  $("#cback").onclick = countrySheet;
  $("#cgo").onclick = async () => {
    const z = $("#cz") ? $("#cz").value : zs[0];
    $("#cgo").disabled = true;
    const { error } = await sb.rpc("set_country", { p_country: c, p_zone: z });
    if (error) { $("#cgo").disabled = false; return ($("#cerr").textContent = error.message); }
    setCountry(c, z); closeSheet(); await load(); toast(`Country set to ${countryName(c)}`);
  };
}

function renderAccount() {
  const held = full.bonusHeld || [];
  const cash = Number(full.bank && full.bank.balance) || 0, bonus = held.reduce((x, c) => x + Number(c.amount), 0);
  const inPlay = full.open.reduce((s, b) => s + cashStake(b), 0);
  const m = new Date().toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" });
  const monthPl = full.results.filter(r => new Date(r.settled_at).toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" }) === m).reduce((s, r) => s + Number(r.profit || 0), 0);
  let h = `<h2>Summary</h2><div class="card"><div class="nums" style="margin-top:0">
    <div><span>Cash</span> <b>${money(cash)}</b></div><div><span>Bonus bets</span> <b style="color:var(--lean)">${money(bonus)}</b></div>
    <div><span>Cash in play</span> <b>${money(inPlay)}</b></div><div><span>This month</span> <b class="${monthPl >= 0 ? "won" : "lost"}">${monthPl > 0 ? "+" : ""}${money(monthPl)}</b></div></div>
    <div class="muted" style="margin-top:8px">Stakes are worked out from cash only. Bonus bets are bookie credit and are kept apart.</div></div>`;
  h += accountsCard();
  h += `<h2>Country</h2><div class="card"><div class="setrow" style="border-top:0;padding-top:0"><div><div>${esc(countryName(COUNTRY))}</div><div class="game">${esc(zoneName(TZ))} time · ${localBooks().length ? "prices from " + nBooks(COUNTRY) : "no bookies covered yet"}</div></div>
    <button class="ghost small" style="width:auto;margin:0" id="acountry">Change</button></div></div>`;
  const L = full.limit;
  h += `<h2>Safer betting</h2><div class="card">
    ${L && L.limit_amount != null ? limitCard(L) : `<div class="setrow"><div><div>Monthly loss limit</div><div class="game">Not set</div></div><button class="ghost small" style="width:auto;margin:0" id="alimit">Change</button></div>`}
    <div class="setrow"><div><div>Take a break</div><div class="game">${onBreak() ? "On a break until " + esc(whenD(P.break_until)) : "Hides picks and pick alerts. Can't be ended early."}</div></div></div>
    <div class="seg">${[1, 7, 30].map(d => `<button class="ghost small" data-break="${d}">${d === 1 ? "24 hours" : d + " days"}</button>`).join("")}</div>
    <div class="links">
${helpLinks(COUNTRY)}</div></div>`;
  h += `<h2>Settings and sign-in</h2><div class="card">
    <button class="ghost" style="width:100%" id="asettings">Settings: alerts, stake size, sports</button>
    <button class="ghost" style="width:100%;margin-top:8px" id="achpw">Change password</button>
    <button class="ghost" style="width:100%;margin-top:8px" id="asout">Sign out</button></div>`;
  return h;
}

function renderResults() {
  // Past years come from the bets themselves, so each new year adds itself.
  const thisYear = new Date().toLocaleDateString("en-CA", { timeZone: TZ, year: "numeric" });
  const years = [...new Set(data.results.map(r => new Date(r.settled_at).toLocaleDateString("en-CA", { timeZone: TZ, year: "numeric" })))]
    .filter(y => y !== thisYear).sort().reverse();
  const opts = [["all", "All time"], ["today", "Today"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ...years.map(y => [y, y])];
  const rs = data.results.filter(r => inPeriod(r.settled_at));
  const staked = rs.reduce((s, r) => s + cashStake(r), 0);
  const pl = rs.reduce((s, r) => s + Number(r.profit || 0), 0);
  const won = rs.filter(r => r.result === "won" || r.result === "cashed_out").length;
  const label = (opts.find(o => o[0] === period) || opts[0])[1];
  const lost = rs.filter(r => r.result === "lost").length;
  const pb = rs.filter(r => r.bet_type === "powerball");
  const pbPl = pb.reduce((s, r) => s + Number(r.profit || 0), 0);
  let h = `${seg("data-period", opts, period, 16)}
   <h2>Your bets: ${esc(label.toLowerCase())}${sport === "all" ? "" : " · " + esc(sport)}</h2><div class="card"><div class="nums" style="margin-top:0">
     <div><span>Settled</span> <b>${rs.length}</b></div><div><span>Won</span> <b>${won}</b></div><div><span>Lost</span> <b>${lost}</b></div><div><span>Staked</span> <b>${money(staked)}</b></div>
     <div><span>Profit</span> <b class="${pl >= 0 ? "won" : "lost"}">${money(pl)}</b></div><div><span>ROI</span> <b>${staked ? pct(pl / staked) : "-"}</b></div></div>
     ${pb.length ? `<div class="muted" style="margin-top:8px">Power Ball: ${pb.length} settled, <span class="${pbPl >= 0 ? "won" : "lost"}">${money(pbPl)}</span></div>` : ""}
     ${rs.length ? "" : `<div class="muted" style="margin-top:8px">No settled bets in this period.</div>`}
     </div>`;
  h += legsHtml(label);
  if (period === "week") h += weeklyCard();   // only here, so no "this week" sits under another period
  // Where the money goes: singles, multis and Power Ball for the chosen period (bonus stakes not counted as cash).
  const KINDS = [["Singles", b => b.bet_type === "single"], ["Multis", b => b.bet_type === "multi" || b.bet_type === "same_game_multi"],
    ["· value multis", b => multiKind(b) === "value multi"], ["· fun multis", b => multiKind(b) === "fun multi"], ["· over/under multis", b => multiKind(b) === "totals multi"], ["Power Ball", b => b.bet_type === "powerball"]];
  const kr = KINDS.map(([t, f]) => { const x = rs.filter(f); return [t, x.length, x.filter(b => Number(b.profit) > 0).length, x.reduce((a, b) => a + cashStake(b), 0), x.reduce((a, b) => a + Number(b.profit || 0), 0)]; }).filter(k => k[1]);
  if (kr.length > 1) h += `<h2>By bet type</h2><div class="card"><table><tr><th></th><th>Bets</th><th>Won</th><th>Staked</th><th>Profit</th></tr>${kr.map(([t, n, w, st, pl]) =>
    `<tr><td>${t}</td><td>${n}</td><td>${w}</td><td>${money(st)}</td><td class="${pl >= 0 ? "won" : "lost"}"><b>${pl > 0 ? "+" : pl < 0 ? "-" : ""}${money(Math.abs(pl))}</b></td></tr>`).join("")}</table>
    <div class="muted" style="margin-top:8px;font-size:13px">A multi multiplies each bookie's margin, so it loses more often than it feels. Keep multis small.</div></div>`;
  h += vsApp(rs);
  h += `<h2>Profit over time</h2><div class="card">${profitChart(rs)}</div>`;
  h += `<h2>Week by week</h2><div class="card">${weekBars()}</div>`;
  // Winnings, losses and net for this week, month and year (bonus bets count their winnings only).
  const sumUp = per => { const x = data.results.filter(r => inPeriod(r.settled_at, per));
    const w = x.reduce((a, r) => a + Math.max(0, Number(r.profit || 0)), 0), l = x.reduce((a, r) => a + Math.min(0, Number(r.profit || 0)), 0);
    return [w, l, w + l]; };
  h += `<h2>Winnings and losses${sport === "all" ? "" : " · " + esc(sport)}</h2><div class="card"><table><tr><th></th><th>Won</th><th>Lost</th><th>Net</th></tr>${[["week", "This week"], ["month", "This month"], ["year", "This year"]].map(([k, t]) => {
    const [w, l, n] = sumUp(k);
    return `<tr><td>${t}</td><td class="won">+${money(w)}</td><td class="lost">${l < 0 ? "-" + money(-l) : money(0)}</td><td class="${n >= 0 ? "won" : "lost"}"><b>${n > 0 ? "+" : n < 0 ? "-" : ""}${money(Math.abs(n))}</b></td></tr>`; }).join("")}</table></div>`;
  // Did the price you actually took beat the sharp market's final price?
  const bc = (full.betClv || []).filter(b => inPeriod(b.placed_at));
  const bcAvg = bc.length ? bc.reduce((a, b) => a + Number(b.clv), 0) / bc.length : null;
  h += `<h2>Your prices vs the close</h2><div class="card">${bc.length ? `<div class="nums" style="margin-top:0"><div><span>Bets checked</span> <b>${bc.length}</b></div>
      <div><span>Average CLV</span> <b class="${bcAvg >= 0 ? "won" : "lost"}">${pct(bcAvg)}</b></div><div><span>Beat the close</span> <b>${Math.round(bc.filter(b => b.clv > 0).length / bc.length * 100)}%</b></div></div>
      <table style="margin-top:10px"><tr><th>Bet</th><th>You got</th><th>CLV</th></tr>${bc.slice(0, 10).map(b => `<tr><td>${esc(b.selection)}<div class="game">${esc(day(b.placed_at))}</div></td><td>${odds(b.price)}</td><td class="${b.clv >= 0 ? "won" : "lost"}">${pct(b.clv)}</td></tr>`).join("")}</table>`
    : `<div class="empty">Shows once a bet you logged from a pick has settled with a sharp closing price (from 18 Dec).</div>`}
    <div class="muted" style="margin-top:8px;font-size:13px">CLV compares the price you actually got with Pinnacle's final price, margin removed. Above zero means you beat the market's last word, the best early sign of a real edge, whatever the result.</div></div>`;
  h += settledHtml();
  return h;
}

function alertLabel() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "Add to Home Screen first, then open it from there";
  if (Notification.permission === "granted") return "Alerts are on · send setup again";
  if (Notification.permission === "denied") return "Alerts blocked: turn on in iPhone Settings › Notifications";
  return "Turn on alerts";
}

async function enableAlerts() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return toast("On iPhone: Share › Add to Home Screen, then open Sports Edge from the home screen.");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return toast("Alerts not allowed.");
  const { data: key, error } = await sb.rpc("vapid_public_key");
  if (error || !key) return toast("Alerts aren't ready yet. Try again in a few minutes.");
  const pad = "=".repeat((4 - key.length % 4) % 4);
  const raw = Uint8Array.from(atob((key + pad).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  const j = sub.toJSON();
  const { error: e2 } = await sb.rpc("save_push_subscription", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (e2) return toast(e2.message);
  toast("Alerts are on."); render();
}

// ---------- sheets ----------
function openSheet(html) { const sh = $("#sheet"); sh.innerHTML = `<div class="grab"></div>` + html; sh.style.transform = ""; sh.style.transition = ""; $("#sheetbg").style.display = "flex"; sheetDrag(sh); }
function closeSheet() { $("#sheetbg").style.display = "none"; }
// Drag a sheet down (from its top, or anywhere once it's scrolled to the top) to close it, like an iPhone sheet.
function sheetDrag(sh) {
  if (sh.dataset.drag) return; sh.dataset.drag = "1";
  let y0 = null, dy = 0;
  sh.addEventListener("touchstart", e => { y0 = sh.scrollTop <= 0 && !e.target.closest("input,select,textarea") ? e.touches[0].clientY : null; dy = 0; sh.style.transition = ""; }, { passive: true });
  sh.addEventListener("touchmove", e => { if (y0 == null) return; dy = e.touches[0].clientY - y0;
    if (dy < 0) { y0 = null; sh.style.transform = ""; return; } sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sh.addEventListener("touchend", () => { if (y0 == null) return; y0 = null;
    if (dy > 90) { sh.style.transition = "transform .2s"; sh.style.transform = "translateY(100%)"; setTimeout(closeSheet, 190); }
    else { sh.style.transition = "transform .2s"; sh.style.transform = ""; } });
}

// Every line the engine priced for games from 4 hours ago onward (incl. ones it rated "no bet"),
// so any bet can be found and logged against the real selection and settle by itself.
async function loadAllLines() {
  if (data.allLines && Date.now() - data.allLinesAt < 5 * 60e3) return data.allLines;
  const since = new Date(Date.now() - 4 * 3600e3).toISOString();
  const { data: rows, error } = await sb.from("v_today").select("*").gt("start_time", since).order("start_time").limit(2000);
  if (error) throw error;
  data.allLines = rows || []; data.allLinesAt = Date.now();
  return data.allLines;
}
const findRec = id => data.today.find(x => String(x.rec_id) === String(id)) || (data.allLines || []).find(x => String(x.rec_id) === String(id));

// Log a bet: search a player, team or game, tick one leg for a single or several for a multi.
async function pickSheet(opts = {}) {
  const title = opts.multi ? "Build a multi" : "Log a bet";
  openSheet(`<div class="sel">${title}</div><div class="muted" style="margin-top:4px">Loading today's games…</div>`);
  let rows;
  try { rows = await loadAllLines(); } catch (e) { rows = []; }
  const picked = new Set();
  const recs = recommended(), why = {};
  recs.forEach(x => { why[x.r.rec_id] = x.why; if (!rows.some(r => String(r.rec_id) === String(x.r.rec_id))) rows.push(x.r); });
  const started = r => new Date(r.start_time) <= new Date();
  const px = r => { try { return (recPrices(r)[0] || [])[1] || r.sportsbet_price; } catch (e) { return r.sportsbet_price; } };
  const line = r => `<label class="leg" style="display:flex;gap:10px;align-items:center;margin:0">
      <input type="checkbox" value="${r.rec_id}" style="width:auto;margin:0"${picked.has(String(r.rec_id)) ? " checked" : ""}><div style="flex:1">${esc(r.selection)}${esc(lineTxt(r))}
      <div class="game">${why[r.rec_id] ? `<span style="color:var(--lean)">${esc(why[r.rec_id])}</span> · ` : ""}${data.betOf[r.rec_id] ? "In another bet · " : ""}${esc(mkt(r.market))} · ${esc(r.home_team)} v ${esc(r.away_team)} · ${started(r) ? "started" : esc(when(r.start_time))}</div></div><b>${odds(px(r))}</b></label>`;
  openSheet(`<div class="sel">${title}</div>
    <div class="muted" style="margin-top:4px">${opts.multi ? "Tick the recommended picks you want, or search for anything else. Two or more ticks make a multi." : "Tick a recommended pick or search a player, team or game. Tick one leg for a single, or more for a multi."}</div>
    <input id="lq" placeholder="e.g. Thunder over, Kispert, 218.5" autocomplete="off" style="margin-top:10px">
    <div class="game pnote">${PRICE_LINE}</div>
    <div id="lsel" class="muted" style="margin-top:8px"></div>
    <div id="lbox" style="max-height:320px;overflow:auto;margin-top:8px"></div>
    <button class="primary" id="lnext" disabled>Next</button>
    <button class="ghost" style="width:100%;margin-top:8px" id="lfree">Can't find it? Type it in</button>
    <button class="ghost" style="width:100%;margin-top:8px" id="lno">Cancel</button>`);
  const show = () => {
    const t = $("#lq").value.trim().toLowerCase();
    const words = t.split(/\s+/).filter(Boolean);
    const hay = r => (r.selection + " " + (r.line == null ? "" : Number(r.line) + " ") + r.home_team + " " + r.away_team + " " + r.competition + " " + mkt(r.market) + (r.market === "totals" ? " total" : "")).toLowerCase();
    // Grouped by game, soonest first; in each game the game lines (winner, line, total) come before player points,
    // so a team search shows that game's total even when it has a hundred player lines (his report 23/12).
    const MO = { h2h: 0, spreads: 1, totals: 2 };
    const hitsAll = words.length ? rows.filter(r => !picked.has(String(r.rec_id)) && words.every(w => hay(r).includes(w)))
      .sort((a, b) => (new Date(a.start_time) - new Date(b.start_time)) || gameOf(a).localeCompare(gameOf(b)) || ((MO[a.market] ?? 9) - (MO[b.market] ?? 9)) || String(a.selection).localeCompare(String(b.selection)) || (Number(a.line) - Number(b.line))) : [];
    const hits = hitsAll.slice(0, 120);
    const grouped = xs => { let h = "", g = null; for (const r of xs) { if (gameOf(r) !== g) { g = gameOf(r); h += `<div class="sh" style="margin-top:10px">${esc(r.home_team)} v ${esc(r.away_team)} · ${started(r) ? "started" : esc(when(r.start_time))}</div>`; } h += line(r); } return h; };
    const mine = rows.filter(r => picked.has(String(r.rec_id)));
    const rest = recs.map(x => x.r).filter(r => !picked.has(String(r.rec_id)));
    $("#lbox").innerHTML = mine.map(line).join("") + (hits.length ? grouped(hits) + (hitsAll.length > hits.length ? `<div class="muted" style="margin-top:8px">Showing ${hits.length} of ${hitsAll.length}. Add a word to narrow it, e.g. "over" or a surname.</div>` : "")
      : words.length ? `<div class="muted">Nothing found for "${esc(t)}". Try a surname or team name.</div>`
      : (rest.length ? `<div class="sh" style="margin-top:${mine.length ? 10 : 0}px">Recommended</div>` + rest.map(line).join("") + `<div class="muted" style="margin-top:8px">Want something else? Search above.</div>`
        : mine.length ? "" : `<div class="muted">${rows.length ? "Start typing to find a selection." : "No games loaded. Use Type it in."}</div>`));
    const n = picked.size;
    $("#lsel").textContent = n ? `${n} leg${n > 1 ? "s" : ""} ticked${n > 1 ? " (multi)" : " (single)"}` : "";
    $("#lnext").disabled = !n;
  };
  $("#lq").oninput = show;
  $("#lbox").onchange = e => { const v = e.target.value; e.target.checked ? picked.add(v) : picked.delete(v); show(); };
  $("#lno").onclick = closeSheet;
  $("#lfree").onclick = () => placeSheet(null);
  $("#lnext").onclick = () => { const ids = [...picked]; placeSheet(ids[0], { legs: ids.slice(1) }); };
  show(); $("#lq").focus();
}

// One-tap logging for a challenge step: the suggested legs, bookmaker and stake are filled in; confirm the odds and stake, then save.
function chalSheet(ids, book, stake, bonus, run, step) {
  const legs = ids.map(findRec).filter(Boolean);
  if (!legs.length) return toast("That pick has gone. Pull down to refresh.");
  const price = legs.reduce((p, l) => p && priceAt(l, book) ? p * priceAt(l, book) : null, 1);
  openSheet(`<div class="sel">Challenge step ${step}${bonus ? " (bonus bet)" : ""}</div><div class="muted" style="margin-top:4px">At ${esc(bookName(book))}</div>
    <div style="margin-top:8px">${legs.map(l => `<div class="leg"><div>${pico(l)}${esc(l.selection)}${esc(lineTxt(l))}<div class="game">${esc(l.home_team)} v ${esc(l.away_team)} · ${esc(when(l.start_time))}</div></div><b>${odds(priceAt(l, book) || l.sportsbet_price)}</b></div>`).join("")}</div>
    <label>Odds you got</label><input id="cp" inputmode="decimal" value="${price ? odds(price) : ""}">
    <label>${bonus ? "Bonus bet ($)" : "Stake ($)"}</label><input id="cs" inputmode="decimal" value="${Number(stake).toFixed(2)}">
    <button class="primary" id="cgo">Save bet</button><button class="ghost" style="width:100%;margin-top:8px" id="cno">Cancel</button><div class="err" id="cerr"></div>`);
  $("#cno").onclick = closeSheet;
  $("#cgo").onclick = async () => {
    const p = parseFloat($("#cp").value), s = parseFloat($("#cs").value);
    if (!(p > 1) || !(s > 0)) return ($("#cerr").textContent = "Enter the odds (above 1.00) and your stake.");
    const multi = legs.length > 1, sameGame = new Set(legs.map(x => x.event_id)).size < legs.length;
    const l = legs[0];
    const args = { p_stake: s, p_price: p, p_bet_type: multi ? (sameGame ? "same_game_multi" : "multi") : "single", p_rec_ids: legs.map(x => x.rec_id),
      p_description: multi ? legs.map(x => `${x.selection}${lineTxt(x)}`).join(" + ") : `${l.home_team} v ${l.away_team} | ${mkt(l.market)} | ${l.selection}${lineTxt(l)}`,
      p_competition: null, p_account: book, p_bonus: bonus };
    $("#cgo").disabled = true;
    const { data: bid, error } = await sb.rpc("log_bet", args);
    if (error) { $("#cgo").disabled = false; return ($("#cerr").textContent = error.message); }
    if (bonus) { const c = (full.bonusHeld || []).filter(x => x.account === book).sort((a, b) => Math.abs(a.amount - s) - Math.abs(b.amount - s))[0];
      if (c) await sb.rpc("close_bonus", { p_bonus_id: Number(c.bonus_id), p_kind: "used", p_bet_id: bid }); }
    await sb.rpc("add_challenge_bet", { p_bet_id: bid, p_run: run, p_step: step });
    await saveSource(bid, bonus || !wellOver(s, Number(stake)) ? "app" : "changed");
    await savedGo(bid, legs, legs.length > 1 ? "multi" : "single");
  };
}
// The fun picks he ticked, as one multi: compare it at each of his bookies, change any leg's price, then log it.
// One multi is one bet at one bookie, so the bookie is chosen for the whole multi and every leg is repriced there.
// A price we don't have is left blank for him to type. With no room in the loss limit it only offers to log a bet he already has.
function multiSheet(legs) {
  if (legs.length < 2) return toast("Those picks have gone. Pull down to refresh.");
  const typed = {}, books = (data.accts || []).map(a => a.account);   // typed[book][rec_id]: the price he sees at that bookie
  const px = (r, b) => (typed[b] && r.rec_id in typed[b] ? typed[b][r.rec_id] : Number(priceAt(r, b))) || null;
  const total = b => legs.reduce((p, r) => p && px(r, b) ? p * px(r, b) : null, 1);
  const missing = b => legs.filter(r => !px(r, b)).length;
  const rank = () => [...books].sort((a, b) => missing(a) - missing(b) || (total(b) || 0) - (total(a) || 0));
  let book = rank()[0] || recBook(legs[0]);
  const sums = () => {
    const best = rank()[0];
    document.querySelectorAll("#mbooks [data-mb]").forEach(b => { const k = b.dataset.mb, t = total(k), m = missing(k);
      b.setAttribute("aria-pressed", k === book);
      b.querySelector("span").innerHTML = t ? `<b>${odds(t)}</b>${k === best && books.filter(total).length > 1 ? " best" : ""}` : `${m} price${m === 1 ? "" : "s"} missing`; });
    const t = total(book), prob = legs.reduce((p, r) => p * (Number(r.probability) || 0), 1), ev = t ? prob * t - 1 : null;
    $("#msum").innerHTML = `<div class="nums"><div><span>Multi pays</span> <b id="mtotal">${t ? odds(t) : "-"}</b></div><div><span>Win chance</span> <b>${prob > 0 ? (prob * 100).toFixed(prob < 0.1 ? 1 : 0) + "%" : "-"}</b></div></div>
      <div class="game">${t ? "" : `We don't have every price at ${esc(bookName(book))}. Type the missing ones from the bookie. `}${ev == null || !(prob > 0) ? "" : ev >= 0 ? "About break-even or a little better on average." : `Loses about ${Math.round(-ev * 100)}c per $1 on average.`}</div>`;
  };
  const draw = () => {
    openSheet(`<div class="sel">Your ${legs.length}-leg multi</div>
      <div class="muted" style="margin-top:4px">A multi is one bet, so every leg has to be at the same bookie. Tap a bookie to see all your legs at its prices.</div>
      <div class="howopts" id="mbooks" role="group" aria-label="Bookie" style="margin:12px 0 4px">${books.map(b => `<button type="button" class="ghost small mbk" data-mb="${esc(b)}">${bookTag(b)}<span></span></button>`).join("")}</div>
      <div class="muted" style="font-size:13px">Another bookie? Add it under My account first.</div>
      <div style="margin-top:10px">${legs.map(r => { const others = books.filter(b => b !== book && px(r, b));
        return `<div class="setrow"><div style="min-width:0;flex:1"><div>${pico(r)}${esc(r.selection)}${esc(lineTxt(r))}</div><div class="game">${esc(r.home_team)} v ${esc(r.away_team)} · ${esc(when(r.start_time))}</div>
          ${others.length ? `<div class="game" style="margin-top:4px">${others.map(b => `${bookTag(b)} ${odds(px(r, b))}`).join(" &nbsp; ")}</div>` : ""}</div>
          <input class="mpx" data-rec="${r.rec_id}" inputmode="decimal" style="width:80px;margin:0;text-align:center;flex:none" aria-label="${esc(r.selection)} price at ${esc(bookName(book))}" placeholder="Price" value="${px(r, book) ? odds(px(r, book)) : ""}">
          ${legs.length > 2 ? `<button type="button" class="ghost small" style="flex:none;width:44px;min-height:44px;margin:0" data-mx="${r.rec_id}" aria-label="Take out ${esc(r.selection)}">✕</button>` : ""}</div>`; }).join("")}</div>
      <div id="msum"></div><div class="game" style="margin-top:4px">Got a boost, or a different total on your slip? Type that total on the next screen.</div>${priceNote(legs, book)}
      ${noRoom() ? `<div class="muted" id="mnoroom" style="margin-top:10px">Your loss limit has no room for a new bet. If you've already placed this one, log it so your balance and results stay right.</div>` : `<div class="bkrow">${bookLink(book)}</div>`}
      <button class="primary" id="mgo">${noRoom() ? "I've already placed it" : "I placed this multi"}</button><button class="ghost" style="width:100%;margin-top:8px" id="mno">Close</button>`);
    sums();
    document.querySelectorAll("#mbooks [data-mb]").forEach(b => b.onclick = () => { book = b.dataset.mb; draw(); });
    document.querySelectorAll(".mpx").forEach(i => i.oninput = () => { const v = parseFloat(i.value.replace(",", ".")); (typed[book] = typed[book] || {})[i.dataset.rec] = v > 1 ? v : null; sums(); });
    document.querySelectorAll("[data-mx]").forEach(b => b.onclick = () => { const r = legs.find(x => String(x.rec_id) === b.dataset.mx);
      legs = legs.filter(x => x !== r); funTicked.delete(sideKey(r)); render(); draw(); });
    $("#mno").onclick = closeSheet;
    $("#mgo").onclick = () => {
      // He may have been away in the bookie's app while a new scan replaced these picks: keep the ones he was shown.
      const gone = legs.filter(r => !findRec(r.rec_id));
      if (gone.length) data.allLines = [...(data.allLines || data.today), ...gone];
      placeSheet(legs[0].rec_id, { from: "build", book, legs: legs.slice(1).map(r => r.rec_id), stake: capStake(3) || undefined, prices: Object.fromEntries(legs.map(r => [r.rec_id, px(r, book)])) });
    };
  };
  draw();
}
function placeSheet(id, opt = {}) {
  let r = null, legs = null, title = "Log a bet", price = "", stake = "", desc = "";
  if (id === "pb") {
    legs = data.pb; const p = legs[0];
    title = "Power Ball"; price = odds(p.combined_price); stake = Number(p.suggested_stake).toFixed(2);
    desc = "POWERBALL: " + legs.map(l => `${l.selection} ${odds(l.sportsbet_price)}`).join(" + ");
  } else if (id) {
    r = findRec(id);
    title = r.selection + lineTxt(r); price = odds(r.sportsbet_price);
    stake = r.suggested_stake > 0 ? Number(r.suggested_stake).toFixed(2) : "";
    desc = `${r.home_team} v ${r.away_team} | ${mkt(r.market)} | ${r.selection}${lineTxt(r)}`;
  }
  const acct = opt.book || (id === "pb" ? (data.pb[0].book || "sportsbet") : id ? recBook(r) : mainAcct());
  if (r && opt.book && priceAt(r, acct)) price = odds(priceAt(r, acct));
  if (opt.prices) { title = `Log your ${opt.legs.length + 1}-leg multi`; stake = ""; }
  const where = r && opt.prices ? "" : r ? `<div class="muted" style="margin-top:4px">Best price: ${esc(bookName(acct))} ${odds(r.sportsbet_price)}</div>`
    : id === "pb" ? `<div class="muted" style="margin-top:4px">At ${esc(bookName(acct))}</div>` : "";
  const warn = r && r.tier !== "GOOD_VALUE" && !opt.bonus && !opt.prices ? `<div class="muted" style="margin-top:6px">${r.tier === "WATCH" ? "Check this price in " + bookName(acct) + " first. It looks like a data error." : (r.ev < 0 ? "Below fair: the bookie has the edge here" : "Close call: about fair, roughly break-even") + " (value " + pct(r.ev) + "). No stake suggested. Logging it keeps your record complete."}</div>` : "";
  openSheet(`<div class="sel">${esc(title)}</div>${where}${warn}
    ${id ? "" : `<label>What did you bet on?</label><input id="pd" placeholder="e.g. Kings to win, or a 3-leg multi">
      <label>Sport</label><select id="pc"><option>NBA</option><option>NBL</option><option>EPL</option><option>NFL</option><option>NRL</option><option>AFL</option><option>Racing</option><option>Other</option></select>
      <label>Type</label><select id="pt"><option value="single">Single</option><option value="multi">Multi</option><option value="same_game_multi">Same game multi</option><option value="powerball">Power Ball</option></select>`}
    ${r ? `<label>Type</label><div style="display:flex;gap:6px"><button class="primary small" style="width:auto;margin:0" id="tsingle">Single</button><button class="ghost small" style="width:auto;margin:0" id="tmulti">Multi</button></div>
      <div id="legwrap" style="display:none"><input id="legq" placeholder="Search player, team or game" style="margin-top:8px">
      <div id="legbox" style="max-height:260px;overflow:auto;margin-top:8px"></div><div class="muted" id="multinfo" style="margin-top:6px"></div></div>` : ""}
    ${data.accts.length > 1 ? `<label>Account</label><select id="pa">${data.accts.map(a => `<option value="${a.account}"${a.account === acct ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>` : ""}
    ${id === "pb" ? `<label>Legs you placed</label><div class="muted" style="font-size:13px">Untick any leg you couldn't get on (for example, the game had started).</div>${legs.map(l => { const st = new Date(l.start_time) <= new Date();
      return `<label class="leg" style="display:flex;gap:10px;align-items:center;margin:0"><input type="checkbox" class="pbleg" value="${l.rec_id}" style="width:auto;margin:0"${st ? "" : " checked"}><div style="flex:1">${esc(l.selection)}<div class="game">${esc(l.competition)} · ${esc(l.home_team || "")}${l.home_team ? " v " + esc(l.away_team) + " · " : ""}${st ? '<span class="lost">started</span>' : esc(when(l.start_time))}</div></div><b>${odds(l.sportsbet_price)}</b></label>`; }).join("")}` : ""}
    ${r ? `<div id="plines"></div>` : ""}
    <label>Odds you got</label><input id="pp" inputmode="decimal" value="${esc(price)}"><div class="lost" id="plow" role="status" style="margin-top:6px;font-size:14px"></div>
    <label>Stake ($)</label><input id="ps" inputmode="decimal" value="${esc(opt.bonus ? "" : opt.stake ? Number(opt.stake).toFixed(2) : stake)}"><div class="muted" id="pnudge" style="margin-top:6px"></div>
    <label>Paid with</label><div style="display:flex;gap:6px"><button class="${opt.bonus ? "ghost" : "primary"} small" style="width:auto;margin:0" id="paycash">Cash</button><button class="${opt.bonus ? "primary" : "ghost"} small" style="width:auto;margin:0" id="paybonus">Bonus bet</button></div>
    <input type="checkbox" id="pbonus" hidden${opt.bonus ? " checked" : ""}>
    <div id="pbwrap"></div>
    <label id="bretw" style="display:none;gap:10px;align-items:center;margin-top:12px"><input type="checkbox" id="bret" style="width:auto;margin:0"><span>Bet return ticked<span class="muted" style="display:block;font-size:13px">The bookie's offer (Sportsbet has one) that gives a bonus bet back if just one leg fails.</span></span></label>
    <div class="lost" id="pclash" role="status" style="margin-top:12px;font-size:14px"></div>
    <button class="primary" id="pgo">Save bet</button><button class="ghost" style="width:100%;margin-top:8px" id="pno">Cancel</button><div class="err" id="perr"></div>`);
  $("#pno").onclick = closeSheet;
  // Power Ball: only the ticked legs are logged; the price is their product until he types the bookie's.
  const pbTicked = () => id === "pb" ? legs.filter(l => document.querySelector(`.pbleg[value="${l.rec_id}"]`)?.checked) : [];
  if (id === "pb") {
    const pbRefill = () => { const t = pbTicked(); $("#pp").value = t.length ? odds(t.reduce((m, l) => m * Number(l.sportsbet_price), 1)) : ""; };
    document.querySelectorAll(".pbleg").forEach(c => c.onchange = () => { pbRefill(); warnClash(); });
    if (legs.some(l => new Date(l.start_time) <= new Date())) pbRefill();
  }
  let multi = false, nudgeOn = false;
  // Below "Lowest to accept" it isn't value any more. A warning only: he may have placed it already. Not for a multi, a bonus
  // bet or a different line, where that price doesn't apply.
  const warnLow = () => { const p = parseFloat($("#pp").value), low = r && r.tier === "GOOD_VALUE" ? Number(r.worth_it_at) : 0, l = document.querySelector(".pline");
    $("#plow").textContent = low && p > 1 && p < low && !multi && !$("#pbonus").checked && !(l && Number(l.value) !== Number(r.line))
      ? `${odds(p)} is below the lowest price to accept (${odds(low)}), so it's no longer good value. Skip it, or save it if you've already placed it.` : ""; };
  // Says so when a leg goes against an open bet. A warning only: he can still save it.
  const warnClash = () => { const xs = (id === "pb" ? pbTicked() : r ? [r, ...(multi ? extraLegs() : [])] : []).filter(clashOf);
    $("#pclash").innerHTML = xs.map(x => `${esc(x.selection)}${esc(lineTxt(x))} goes against your open bet: ${esc(clashBet(clashOf(x)))}.`).join("<br>") + (xs.length ? "<br>You can still save it." : ""); };
  // Bet return only applies to multis.
  const showRet = () => { const m = id === "pb" || multi || (!id && $("#pt") && $("#pt").value !== "single"); $("#bretw").style.display = m ? "flex" : "none"; if (!m) $("#bret").checked = false; };
  if ($("#pt")) $("#pt").addEventListener("change", () => { showRet(); if (nudgeOn) nudge(); });
  // Multi: tick other picks as legs; the price fills in as the product at the chosen account.
  const book = () => ($("#pa") ? $("#pa").value : acct);
  const extraLegs = () => [...document.querySelectorAll("#legbox input:checked")].map(c => findRec(c.value));
  // The line he actually got, per leg with a line (totals, spreads, player points): the bookie may have moved it.
  const lineLegs = () => [r, ...(multi ? extraLegs() : [])].filter(x => x && x.line != null);
  const drawLines = () => {
    const w = $("#plines"); if (!w) return;
    const keep = {}; document.querySelectorAll(".pline").forEach(i => { keep[i.dataset.rec] = i.value; });
    const ls = lineLegs();
    w.innerHTML = ls.length ? `<label>Line you got</label><div class="muted" style="font-size:13px">Change it if your bookie's line moved. Your bet settles on this line.</div>` +
      ls.map(x => `<div class="setrow" style="gap:10px"><div style="min-width:0;flex:1">${esc(x.selection)}<div class="game">${esc(x.home_team)} v ${esc(x.away_team)}</div></div><input class="pline" data-rec="${x.rec_id}" inputmode="decimal" style="width:90px;margin:0" value="${esc(keep[x.rec_id] ?? String(x.line))}"></div>`).join("") : "";
  };
  const lineOf = x => { const i = document.querySelector(`.pline[data-rec="${x.rec_id}"]`); const v = i ? Number(String(i.value).replace(",", ".")) : NaN; return isFinite(v) && i.value !== "" ? v : x.line; };
  const refill = () => { refillPrice(); warnLow(); };
  const refillPrice = () => {
    drawLines(); warnClash();
    if (!r) return;
    // opt.prices: what he saw for each leg at the bookie he chose (multiSheet). Another bookie goes back to our prices.
    const legPx = l => opt.prices && book() === opt.book && l.rec_id in opt.prices ? opt.prices[l.rec_id] : priceAt(l, book());
    let p = legPx(r);
    let prob = Number(r.probability) || 0;
    const xs = multi ? extraLegs() : [];
    for (const l of xs) { const lp = legPx(l); p = p && lp ? p * lp : null; prob *= Number(l.probability) || 0; }
    // Same game legs move together: the bookie prices that multi itself, so no multiplied price and no value rating.
    const sg = multi && xs.length && new Set([r, ...xs].map(x => x.event_id)).size < xs.length + 1;
    if (sg) { $("#pp").value = ""; $("#pp").placeholder = "Total price your bookie gave";
      if ($("#multinfo")) $("#multinfo").textContent = `${xs.length + 1} legs, some from the same game. Type the total price your bookie gave. We don't rate same game multis: legs in one game move together, so multiplying their prices or chances would be wrong. It still settles on every leg.`;
      return; }
    $("#pp").value = p ? odds(p) : "";
    $("#pp").placeholder = p ? "" : "Type the price your bookie shows";
    if (!multi || !xs.length) { if ($("#multinfo")) $("#multinfo").textContent = ""; return; }
    // Multi guidance: true chance = product of leg chances; quarter Kelly on the combined price, capped like singles.
    const games = new Set([r, ...xs].map(x => x.event_id)).size;
    const bal = data.bank ? Number(data.bank.balance) : 0;
    if (!(prob > 0)) { $("#multinfo").textContent = `${xs.length + 1} legs.` + (p ? "" : " Type the combined price your bookie shows."); return; }
    let msg = `${xs.length + 1} legs. True win chance about ${(prob * 100).toFixed(1)}% (1 in ${Math.round(1 / prob)}).`;
    if (p && noRoom()) msg += " Your loss limit has no room for a new bet, so only save this if you've already placed it.";
    else if (p) {
      const ev = prob * p - 1;
      const k = ev > 0 ? Math.min(0.25 * ev / (p - 1), 0.05) * bal : 0;
      msg += ` Value ${pct(ev)}. ` + (ev > 0 ? `Suggested stake ${money(Math.max(1, k))} or less.` : "Below fair: if you want it for fun, keep it to $1 to $3.");
    }
    if (games < xs.length + 1) msg += " Two legs from the same game move together, so the real chance may differ.";
    $("#multinfo").textContent = msg;
  };
  if (r) {
    const rank = { GOOD_VALUE: 0, LEAN: 1, PICK: 2, NO_BET: 3 };
    const want = new Set((opt.legs || []).map(String));
    const why = {}; recommended().forEach((x, i) => { why[x.r.rec_id] = [x.why, i]; });
    const pool = [...(data.allLines || data.today)];
    Object.keys(why).forEach(id => { if (!pool.some(x => String(x.rec_id) === id)) pool.push(findRec(id)); });
    const others = pool.filter(x => x && x.rec_id !== r.rec_id && x.tier !== "WATCH")
      .sort((a, b) => (want.has(String(b.rec_id)) - want.has(String(a.rec_id))) || ((why[a.rec_id] ? why[a.rec_id][1] : 999) - (why[b.rec_id] ? why[b.rec_id][1] : 999)) || ((rank[a.tier] ?? 4) - (rank[b.tier] ?? 4)) || (b.ev - a.ev));
    $("#legbox").innerHTML = others.length ? others.map(x => `<label class="leg" data-q="${esc((x.selection + " " + x.home_team + " " + x.away_team + " " + x.competition).toLowerCase())}"${why[x.rec_id] || want.has(String(x.rec_id)) ? ` data-reco="1"` : ""} style="display:flex;gap:10px;align-items:center;margin:0">
        <input type="checkbox" value="${x.rec_id}" style="width:auto;margin:0"><div style="flex:1">${esc(x.selection)}${esc(lineTxt(x))}
        <div class="game">${why[x.rec_id] ? `<span style="color:var(--lean)">${esc(why[x.rec_id][0])}</span> · ` : ""}${data.betOf[x.rec_id] ? "In another bet · " : ""}${esc(x.competition)} · ${esc(x.home_team)} v ${esc(x.away_team)}</div></div><b>${odds(priceAt(x, book()) || x.sportsbet_price)}</b></label>`).join("")
        + `<div class="muted" id="leghint" style="margin-top:6px"></div>`
      : `<div class="muted">No other picks today to add.</div>`;
    $("#legbox").onchange = refill;
    // With no search, show the recommended picks (and anything ticked); a search finds every line.
    const legFilter = () => { const t = $("#legq").value.trim().toLowerCase(); let shown = 0;
      document.querySelectorAll("#legbox label").forEach(l => { const on = l.querySelector("input").checked || (t ? l.dataset.q.includes(t) : l.dataset.reco === "1"); l.style.display = on ? "flex" : "none"; shown += on; });
      const hint = $("#leghint"); if (hint) hint.textContent = t ? (shown ? "" : `Nothing found for "${t}".`) : (shown ? "Recommended picks are listed. Search to add anything else." : "No other recommended picks right now. Search to add any line."); };
    $("#legq").oninput = legFilter; legFilter();
    const setType = m => { multi = m; $("#tsingle").className = (m ? "ghost" : "primary") + " small"; $("#tmulti").className = (m ? "primary" : "ghost") + " small";
      $("#legwrap").style.display = m ? "block" : "none"; refill(); showRet(); if (nudgeOn) nudge(); };
    $("#tsingle").onclick = () => setType(false); $("#tmulti").onclick = () => setType(true);
    if (opt.legs && opt.legs.length) {
      opt.legs.forEach(id => { const c = document.querySelector(`#legbox input[value="${id}"]`); if (c) c.checked = true; });
      setType(true);
    }
  }
  if ($("#pa") && r) $("#pa").onchange = refill;
  if (r) drawLines();
  warnClash();
  showRet();
  const sugg = parseFloat(stake) || 0;
  const nudge = () => {
    const v = parseFloat($("#ps").value) || 0;
    // Multis: a gentle note above the larger of $5 and 3% of balance (his choice 20/12: warn, never block).
    const isMulti = multi || (!id && $("#pt") && ["multi", "same_game_multi"].includes($("#pt").value));
    const bal = data.bank ? Number(data.bank.balance) : 0, cap = Math.max(5, bal * 0.03);
    $("#pnudge").textContent = $("#pbonus").checked ? "Bonus bet: it won't come out of your balance. A win pays the winnings only."
      : isMulti && v > cap ? `Big stake for a multi. Keep multis to ${money(cap)} or less: each leg adds the bookie's margin, so they lose more often than they feel. Your call.`
      : sugg > 0 && v > sugg * 1.25 ? `That's ${money(v - sugg)} above the suggested ${money(sugg)} (${(v / sugg).toFixed(1)}x). Your call.` : "";
  };
  // Which held bonus bet this uses (at the chosen account); picking one fills in its amount as the stake.
  const credits = () => (full.bonusHeld || []).filter(c => c.account === book());
  const bonusPick = () => {
    const cs = $("#pbonus").checked ? credits() : [];
    $("#pbwrap").innerHTML = cs.length ? `<label>Which bonus bet</label><select id="pbid">${cs.map(c => `<option value="${c.bonus_id}" data-amt="${Number(c.amount)}">${money(c.amount)}${c.expires_on ? " · " + esc(expiryTxt(c.expires_on).toLowerCase()) : ""}${c.note ? " · " + esc(c.note) : ""}</option>`).join("")}<option value="">Another one (not in my list)</option></select>` : $("#pbonus").checked ? `<div class="muted" style="margin-top:6px">No bonus bets listed at this bookmaker. You can still save it as a bonus bet, or add them under My account.</div>` : "";
    const sel = $("#pbid");
    const fill = () => { const o = sel.selectedOptions[0]; if (o && o.dataset.amt) { $("#ps").value = Number(o.dataset.amt).toFixed(2); nudge(); } };
    if (sel) { sel.onchange = fill; fill(); }
  };
  nudgeOn = true;
  $("#pp").oninput = warnLow; if ($("#plines")) $("#plines").oninput = warnLow;
  $("#ps").oninput = nudge; $("#pbonus").onchange = () => { bonusPick(); nudge(); }; nudge(); bonusPick();
  const payWith = b => { $("#pbonus").checked = b; $("#paycash").className = (b ? "ghost" : "primary") + " small"; $("#paybonus").className = (b ? "primary" : "ghost") + " small"; bonusPick(); nudge(); warnLow(); };
  warnLow();
  $("#paycash").onclick = () => payWith(false); $("#paybonus").onclick = () => payWith(true);
  if ($("#pa")) $("#pa").addEventListener("change", bonusPick);
  $("#pgo").onclick = async () => {
    const p = parseFloat($("#pp").value), s = parseFloat($("#ps").value);
    if (!(p > 1) || !(s > 0)) return ($("#perr").textContent = "Enter the odds (above 1.00) and your stake.");
    const bal = data.bank ? Number(data.bank.balance) : 0;
    const bonusBet = $("#pbonus").checked;
    if (!bonusBet && bal && s > bal * 0.2 && !confirm(`That's more than 20% of your balance (${money(bal * 0.2)}). Save anyway?`)) return;
    if (id === "pb" && pbTicked().length < 2) return ($("#perr").textContent = "Tick the legs you placed (at least 2).");
    const legsX = r && multi ? extraLegs() : [];
    let multiArgs = null;
    if (r && multi && !legsX.length) return ($("#perr").textContent = "Tick at least one more leg, or choose Single.");
    if (legsX.length) {
      const all = [r, ...legsX];
      const sameGame = new Set(all.map(x => x.event_id)).size < all.length;
      // A multi of game totals from different games counts as an over/under multi in Results, however it was built.
      if (!opt.kind && !sameGame && all.every(x => x.market === "totals")) opt.kind = "totals multi";
      multiArgs = { p_bet_type: sameGame ? "same_game_multi" : "multi", p_rec_ids: all.map(x => x.rec_id),
        p_description: all.map(x => `${x.selection}${lineTxt(x)}`).join(" + ") + (opt.kind ? " || " + opt.kind : ""), p_competition: null };
    }
    const lines = {}; if (r) for (const x of lineLegs()) { const v = lineOf(x); if (v !== x.line && Number(v) !== Number(x.line)) lines[x.rec_id] = v; }
    if (r && Object.keys(lines).length) {
      const fix = x => lines[x.rec_id] != null ? { ...x, line: lines[x.rec_id] } : x;
      if (multiArgs) multiArgs.p_description = [r, ...legsX].map(x => `${x.selection}${lineTxt(fix(x))}`).join(" + ") + (opt.kind ? " || " + opt.kind : "");
      else desc = `${r.home_team} v ${r.away_team} | ${mkt(r.market)} | ${r.selection}${lineTxt(fix(r))}`;
    }
    const args = { p_stake: s, p_price: p,
      p_bet_type: id === "pb" ? "powerball" : (id ? "single" : $("#pt").value),
      p_rec_ids: id === "pb" ? pbTicked().map(l => l.rec_id) : (id ? [Number(id)] : null),
      p_description: id === "pb" ? "POWERBALL: " + pbTicked().map(l => `${l.selection} ${odds(l.sportsbet_price)}`).join(" + ") : id ? desc : $("#pd").value.trim() || "Bet",
      p_competition: id ? null : $("#pc").value,
      p_account: $("#pa") ? $("#pa").value : acct, p_bonus: bonusBet, ...(multiArgs || {}),
      ...(Object.keys(lines).length ? { p_lines: lines } : {}) };
    // Whose idea it was. A Power Ball leg that had already started couldn't be bet, so leaving it out isn't a change.
    const pbCould = id === "pb" ? legs.filter(l => new Date(l.start_time) > new Date() || pbTicked().includes(l)) : [];
    const src = betSource(id === "pb" ? { first: legs[0], from: opt.from, offered: pbCould.map(l => l.rec_id), legs: pbTicked(), stake: s, sugg: Number(legs[0].suggested_stake), price: p, bonus: bonusBet }
      : { first: r, from: opt.from, offered: [id, ...(opt.from === "app" ? opt.legs || [] : [])], legs: r ? [r, ...legsX] : [], moved: Object.keys(lines).length > 0,
        stake: s, sugg: opt.stake != null ? Number(opt.stake) : r && r.tier !== "GOOD_VALUE" ? 3 : sugg, price: p, bonus: bonusBet });
    $("#pgo").disabled = true;
    const usedId = bonusBet && $("#pbid") ? $("#pbid").value : "";
    const { data: bid, error } = await sb.rpc("log_bet", args);
    if (error) { $("#pgo").disabled = false; return ($("#perr").textContent = error.message); }
    if (usedId) await sb.rpc("close_bonus", { p_bonus_id: Number(usedId), p_kind: "used", p_bet_id: bid });
    if ($("#bret").checked) await sb.from("bet_return_events").insert({ bet_id: bid, kind: "covered" });
    await saveSource(bid, src);
    if (opt.challenge) await sb.rpc("add_challenge_bet", { p_bet_id: bid, p_run: opt.challenge.run, p_step: opt.challenge.step });
    await savedGo(bid, (args.p_rec_ids || []).map(findRec), args.p_bet_type);
  };
}

// Mark an open bet, or amend a settled one. A bet the app settled from the official results (it has legs) can only be
// changed to void or cashed out: won and lost come from the real scores, but the bookie may void it or he may cash out.
function settleSheet(betId) {
  const settled = data.results.find(x => x.bet_id === betId);
  const b = data.open.find(x => x.bet_id === betId) || settled;
  const auto = settled && ((full.legsOf || {})[betId] || []).length > 0;
  openSheet(`<div class="sel">${settled ? "Amend: " : ""}${esc(shortDesc(b))}</div><div class="muted">${money(b.stake)} at ${odds(b.price)}${settled ? ` · now ${esc(RES[settled.result] || settled.result)}` : ""}</div>
    ${auto ? `${legLines(betId)}<div class="muted" style="margin-top:8px;font-size:13px">Won or lost comes from the official results. If your bookie voided this bet or you cashed it out, change it here.</div>` : ""}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">
      ${auto ? "" : `<button class="primary" style="margin:0" data-r="won">Won</button><button class="ghost" data-r="lost">Lost</button>`}
      <button class="ghost" data-r="void">Void / refund</button><button class="ghost" data-r="cashed_out">Cashed out</button></div>
    <div id="co" hidden><label>Cash out amount ($)</label><input id="coa" inputmode="decimal"><button class="primary" id="cogo">Save cash out</button></div>
    <button class="ghost" style="width:100%;margin-top:8px" id="sno">Cancel</button><div class="err" id="serr"></div>`);
  $("#sno").onclick = closeSheet;
  const save = async (res, ret) => {
    const { error } = await sb.rpc("settle_bet", { p_bet_id: betId, p_result: res, p_return: ret ?? null });
    if (error) return ($("#serr").textContent = error.message);
    closeSheet(); await load(); toast("Result saved");
  };
  $("#sheet").querySelectorAll("[data-r]").forEach(x => x.onclick = () => {
    if (x.dataset.r === "cashed_out") { $("#co").hidden = false; return; }
    save(x.dataset.r);
  });
  $("#cogo").onclick = () => { const v = parseFloat($("#coa").value); if (v >= 0) save("cashed_out", v); };
}

// Bonus bets held at one account, shown under its cash balance.
function bonusLine(acct) {
  const cs = (full.bonusHeld || []).filter(c => c.account === acct);
  if (!cs.length) return "";
  const exp = cs.map(c => c.expires_on).filter(Boolean).sort()[0];
  return `<div class="game" style="color:var(--lean)">${cs.length} bonus bet${cs.length === 1 ? "" : "s"}${exp ? " · " + esc(expiryTxt(exp)) : ""}</div>`;
}
const bonusAt = acct => (full.bonusHeld || []).filter(c => c.account === acct).reduce((x, c) => x + Number(c.amount), 0);

function balanceSheet(acct = mainAcct()) {
  openSheet(`<div class="sel">Update ${esc(bookName(acct))} balance</div><div class="muted">Type the cash balance your ${esc(bookName(acct))} app shows now. Leave out any bonus bets: add those with Bonus bets.</div>
    <label>Balance ($)</label><input id="ba" inputmode="decimal">
    <button class="primary" id="bgo">Save</button><button class="ghost" style="width:100%;margin-top:8px" id="bno">Cancel</button><div class="err" id="berr"></div>`);
  $("#bno").onclick = closeSheet;
  $("#bgo").onclick = async () => {
    const v = parseFloat($("#ba").value); if (!(v >= 0)) return;
    const { error } = await sb.rpc("log_balance", { p_amount: v, p_kind: "balance_check", p_account: acct });
    if (error) return ($("#berr").textContent = error.message);
    closeSheet(); await load(); toast("Balance saved");
  };
}

function addAccountSheet() {
  const have = new Set(data.accts.map(a => a.account));
  const opts = localBooks().filter(k => !have.has(k)).map(k => [k, BOOKS[k]]);
  if (!opts.length) {
    openSheet(`<div class="sel">Add an account</div><div class="muted">${localBooks().length ? "You've added every bookie we get prices for in " + esc(countryName(COUNTRY)) + "." : "We don't get bookie prices for " + esc(countryName(COUNTRY)) + " yet. You can change your country in My account."}</div>
      <button class="ghost" style="width:100%;margin-top:12px" id="ano">Close</button>`);
    $("#ano").onclick = closeSheet; return;
  }
  openSheet(`<div class="sel">Add an account</div><div class="muted">Pick the bookmaker and type its balance now. The value check then uses the best price across your accounts.</div>
    <label>Bookmaker</label><select id="aa">${opts.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("")}</select>
    <label>Cash balance ($)</label><input id="ab" inputmode="decimal" placeholder="0.00">
    <label>Bonus bets ($, if any)</label><input id="abb" inputmode="decimal" placeholder="0.00">
    <div id="abexp" hidden><label>Bonus expires on</label><input id="abe" type="date" min="${sydToday()}"></div>
    <div class="muted" style="margin-top:6px">Bonus split into several (like 4 x $25)? Enter one here, then add the rest one by one with Bonus bets on the account.</div>
    <button class="primary" id="ago">Add</button><button class="ghost" style="width:100%;margin-top:8px" id="ano">Cancel</button><div class="err" id="aerr"></div>`);
  $("#ano").onclick = closeSheet;
  $("#abb").oninput = () => { $("#abexp").hidden = !(parseFloat($("#abb").value) > 0); };
  $("#ago").onclick = async () => {
    const v = parseFloat($("#ab").value); if (!(v >= 0)) return ($("#aerr").textContent = "Type the balance, 0 if it's empty.");
    const bon = parseFloat($("#abb").value);
    const { error } = await sb.rpc("add_account", { p_code: $("#aa").value, p_balance: v });
    if (error) return ($("#aerr").textContent = error.message);
    if (bon > 0) {
      const r = await sb.rpc("add_bonus", { p_account: $("#aa").value, p_amount: bon, p_expires: $("#abe").value || null, p_note: null });
      if (r.error) { await load(); return ($("#aerr").textContent = "Account added, but the bonus didn't save: " + r.error.message); }
    }
    closeSheet(); await load(); toast("Account added");
  };
}

function removeAccountSheet(acct) {
  openSheet(`<div class="sel">Remove ${esc(bookName(acct))}?</div><div class="muted">Picks stop using its prices and its balance leaves your total. Your past bets with it stay in your results. You can add it again any time.</div>
    <button class="primary" id="rgo">Remove</button><button class="ghost" style="width:100%;margin-top:8px" id="rno">Cancel</button><div class="err" id="rerr"></div>`);
  $("#rno").onclick = closeSheet;
  $("#rgo").onclick = async () => {
    const { error } = await sb.rpc("remove_account", { p_code: acct });
    if (error) return ($("#rerr").textContent = error.message);
    closeSheet(); await load(); toast(`${bookName(acct)} removed`);
  };
}

// ---------- run health ----------
function healthBanner() {
  const H = full && full.health; if (!H) return "";
  const lr = H.last_run, lastOk = H.last_ok ? new Date(H.last_ok) : null;
  if (lr && lr.status !== "success") return `<div class="card warnb"><b>The ${esc(lr.job)} update didn't finish</b> (${esc(when(lr.finished_at))}). Picks may be out of date. It tries again at the next scheduled time.</div>`;
  if (lastOk && Date.now() - lastOk > 26 * 3600e3) return `<div class="card warnb"><b>No fresh prices since ${esc(when(H.last_ok))}.</b> The daily updates may be running late. Treat today's prices with care.</div>`;
  return "";
}

// ---------- settings ----------
function settingsSheet() {
  const sw = (key, label, sub) => `<div class="setrow"><div><div>${label}</div>${sub ? `<div class="game">${sub}</div>` : ""}</div>
    <button class="switch ${P[key] === "on" ? "on" : ""}" data-pref="${key}" aria-pressed="${P[key] === "on"}"><span></span></button></div>`;
  const perm = typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  const sports = [...new Set([...sportList().filter(x => x !== "Mixed"), ...hiddenSports(), "NBA", "NBL", "EPL"])].sort();
  const hid = hiddenSports();
  const m = new Date().toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" });
  const mine = r => new Date(r.settled_at).toLocaleDateString("en-AU", { timeZone: TZ, month: "numeric", year: "numeric" }) === m;
  const monthRs = full.results.filter(mine), monthPl = monthRs.reduce((a, r) => a + Number(r.profit || 0), 0);
  openSheet(`<div class="row"><div class="sel">Settings</div><button class="ghost small" style="width:auto;margin:0" id="sclose">Done</button></div>
    <div class="sh">Phone alerts</div>
    <div class="muted">${perm === "granted" ? "Alerts are on for this phone." : perm === "denied" ? "Alerts are blocked. Turn them on in iPhone Settings › Notifications › Sports Edge." : "Alerts aren't on for this phone yet."}</div>
    <button class="ghost small" style="margin:8px 0 4px" id="alerts">${perm === "granted" ? "Set up this phone again" : alertLabel()}</button>
    ${sw("alert_good_value", "Good value picks", "As soon as one is found")}
    ${sw("alert_powerball", "Fun bets", "Daily Power Ball and over/under")}
    ${sw("alert_settled", "Bet results", "When a bet wins or loses")}
    ${isAdmin ? sw("alert_health", "Failed updates (admin)", "If a daily update doesn't finish") : ""}
    <div class="sh">Stake size</div>
    <div class="seg">${[["aggressive", "Aggressive"], ["standard", "Standard"], ["cautious", "Cautious"]].map(([v, t]) => `<button class="${(P.stake_style in STYLES ? P.stake_style : "standard") === v ? "primary" : "ghost"} small" data-style="${v}">${t}</button>`).join("")}</div>
    <div class="muted" style="margin-top:6px">${{ aggressive: "Full quarter-Kelly stake, up to 20% of your balance on one bet. Only once the record shows a real edge.",
      standard: "Half the quarter-Kelly stake, up to 10% of your balance on one bet. Recommended while testing.",
      cautious: "A quarter of the quarter-Kelly stake, up to 5% of your balance on one bet." }[P.stake_style in STYLES ? P.stake_style : "standard"]}</div>
    <div class="sh">Sports shown</div>
    <div class="seg wrap">${sports.map(x => `<button class="${hid.includes(x) ? "ghost" : "primary"} small" data-hide="${esc(x)}">${ICON[x] || "🎯"} ${esc(x)}</button>`).join("")}</div>
    <div class="muted" style="margin-top:6px">Hidden sports drop out of picks, the Power Ball and alerts. Your past bets stay.</div>
    <div class="muted" style="margin-top:16px">Loss limit, take a break, password and sign out are in the My account tab.</div>
    <div class="muted" id="appv" style="margin-top:8px">App version ${APP_V.replace(/\D/g, "")}</div>`);
  $("#sclose").onclick = closeSheet;
  $("#alerts").onclick = e => { e.preventDefault(); enableAlerts(); };
  const save = async (key, value) => {
    const { error } = await sb.rpc("set_pref", { p_key: key, p_value: value });
    if (error) return toast(error.message);
    P[key] = value; return true;
  };
  document.querySelectorAll("#sheet [data-pref]").forEach(b => b.onclick = async () => {
    if (await save(b.dataset.pref, P[b.dataset.pref] === "on" ? "off" : "on")) settingsSheet(); });
  document.querySelectorAll("#sheet [data-style]").forEach(b => b.onclick = async () => {
    if (b.dataset.style !== P.stake_style && await save("stake_style", b.dataset.style)) { await load(); settingsSheet(); } });
  document.querySelectorAll("#sheet [data-hide]").forEach(b => b.onclick = async () => {
    const x = b.dataset.hide, cur = hiddenSports();
    const next = cur.includes(x) ? cur.filter(y => y !== x) : [...cur, x];
    if (await save("sports_hidden", next.join(","))) { await load(); settingsSheet(); } });
}

// Bonus bets he holds: add (bookmaker, amount, expiry, note) and remove. Using one on a bet ticks it off automatically.
function bonusSheet(addOpen, acct, pre) {
  const held = (full.bonusHeld || []).filter(c => !acct || c.account === acct);
  const accts = full.accts || [];
  openSheet(`<div class="row"><div class="sel">${acct ? esc(bookName(acct)) + " bonus bets" : "Your bonus bets"}</div><button class="ghost small" style="width:auto;margin:0" id="bclose">Done</button></div>
    ${held.length ? held.map(c => `<div class="setrow"><div><div>${bookTag(c.account)} ${money(c.amount)}</div><div class="game">${esc(expiryTxt(c.expires_on))}${c.note ? " · " + esc(c.note) : ""}</div></div>
      <button class="ghost small" style="width:auto;margin:0" data-brm="${c.bonus_id}">Remove</button></div>`).join("")
      : `<div class="muted" style="margin-top:8px">None yet. Add each bonus bet the bookie gives you, and the app will show the best uses for it at that bookmaker.</div>`}
    <div class="muted" style="margin-top:8px">When you log a bet with Bonus bet ticked, the bonus is ticked off here.</div>
    <div id="badd"${addOpen || !held.length ? "" : " hidden"}>
      <div class="sh">Add a bonus bet</div>
      <label>Bookmaker</label><select id="bacct">${accts.map(a => `<option value="${a.account}"${a.account === acct ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
      <label>Amount ($)</label><input id="bamt" inputmode="decimal" placeholder="e.g. 25" value="${pre ? esc(pre.amount.toFixed(2)) : ""}">${pre ? `<div class="muted" style="margin-top:4px;font-size:13px">Filled in with your stake. Check the amount the bookie actually gave you (offers often cap it).</div>` : ""}
      <div class="muted" style="margin-top:4px;font-size:13px">Split into smaller bonus bets? Add each one on its own. For example, $100 given as 4 x $25 is four bonus bets of $25, so each can be used on a different bet.</div>
      <label>Expires on (check the bookie's app)</label><input id="bexp" type="date" min="${sydToday()}">
      <label>Note (optional)</label><input id="bnote" placeholder="e.g. bet return on a multi" value="${pre ? esc(pre.note) : ""}">
      <button class="primary" id="bgo">Add bonus bet</button></div>
    ${addOpen || !held.length ? "" : `<button class="ghost" style="width:100%;margin-top:12px" id="bshow">Add a bonus bet</button>`}
    <div class="err" id="berr"></div>`);
  $("#bclose").onclick = closeSheet;
  const show = $("#bshow"); if (show) show.onclick = () => { $("#badd").hidden = false; show.remove(); };
  $("#bgo").onclick = async () => {
    const amt = parseFloat($("#bamt").value);
    if (!(amt > 0)) return ($("#berr").textContent = "Enter the amount.");
    $("#bgo").disabled = true;
    const { error } = await sb.rpc("add_bonus", { p_account: $("#bacct").value, p_amount: amt, p_expires: $("#bexp").value || null, p_note: $("#bnote").value.trim() || null });
    if (error) { $("#bgo").disabled = false; return ($("#berr").textContent = error.message); }
    if (pre && pre.betId) await sb.from("bet_return_events").insert({ bet_id: pre.betId, kind: "claimed" });
    await load(); toast("Bonus bet added"); bonusSheet(false, acct);
  };
  document.querySelectorAll("#sheet [data-brm]").forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap to confirm"; return; }
    const { error } = await sb.rpc("close_bonus", { p_bonus_id: Number(b.dataset.brm), p_kind: "removed", p_bet_id: null });
    if (error) return ($("#berr").textContent = error.message);
    await load(); bonusSheet(false, acct);
  });
}

function breakSheet(days) {
  const label = days === 1 ? "24 hours" : days + " days";
  openSheet(`<div class="sel">Take a ${esc(label)} break?</div>
    <div class="muted">Picks, the Power Ball and pick alerts will be hidden for ${esc(label)}. You can't end the break early, but you can make it longer. Your bets, results and balance stay available.</div>
    <button class="primary" id="bgo">Start my break</button><button class="ghost" style="width:100%;margin-top:8px" id="bno">Cancel</button><div class="err" id="berr"></div>`);
  $("#bno").onclick = settingsSheet;
  $("#bgo").onclick = async () => {
    const { data: til, error } = await sb.rpc("take_break", { p_days: days });
    if (error) { $("#berr").textContent = error.message; return; }
    P.break_until = til; closeSheet(); render(); toast("Break started. Take care.");
  };
}

async function shareLink(url, title, text) {
  try {
    if (navigator.share) await navigator.share({ title, text, url });
    else { await navigator.clipboard.writeText(url); toast("Link copied"); }
  } catch (_) { /* closed the share sheet */ }
}

// First-run intro: three short screens. Shown once, and again from How it works.
// Brand mark (same drawing as the app icon).
const LOGO = (px) => `<svg class="logo" width="${px}" height="${px}" viewBox="0 0 512 512" aria-hidden="true"><defs>
  <linearGradient id="lgb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16304a"/><stop offset="1" stop-color="#0a101d"/></linearGradient>
  <linearGradient id="lgl" gradientUnits="userSpaceOnUse" x1="90" y1="420" x2="430" y2="90"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs>
  <rect width="512" height="512" rx="120" fill="url(#lgb)"/>
  <path d="M104 330 L196 246 L262 284 L392 128" fill="none" stroke="url(#lgl)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="392" cy="128" r="32" fill="#34d399"/><circle cx="392" cy="128" r="12" fill="#eafff6"/>
  <g fill="none" stroke="#8fa1bd" stroke-width="${px < 40 ? 24 : 16}" stroke-linecap="round" stroke-linejoin="round" opacity=".9">
  <path d="M330 432 L362 352 L394 432"/><path d="M344 404 H380"/><path d="M452 370 C444 352 412 350 410 372 C408 392 452 392 450 414 C448 436 414 440 404 424"/></g></svg>`;
// Next price scan (Sydney time; GitHub usually starts runs 30-40 minutes late).
// Since 20/12 each sport is also re-priced at the last run before its first game (pre-start checks), so these are the fixed ones.
// One small animated drawing per intro step.
const INTRO_ART = [
  `<svg viewBox="0 0 300 120" class="art"><rect x="20" y="30" width="110" height="64" rx="14" fill="#131c2e" stroke="#22304a" stroke-width="2"/>
    <text x="75" y="56" text-anchor="middle" fill="#8fa1bd" font-size="13">Fair price</text><text x="75" y="81" text-anchor="middle" fill="#e6edf7" font-size="22" font-weight="700">2.00</text>
    <rect x="170" y="30" width="110" height="64" rx="14" fill="rgba(52,211,153,.12)" stroke="#34d399" stroke-width="2" class="pop"/>
    <text x="225" y="56" text-anchor="middle" fill="#8fa1bd" font-size="13">Your bookie</text><text x="225" y="81" text-anchor="middle" fill="#34d399" font-size="22" font-weight="700">2.20</text>
    <path d="M136 62 H160" stroke="#34d399" stroke-width="3" stroke-linecap="round" class="draw"/><path d="M152 54 L161 62 L152 70" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  `<svg viewBox="0 0 300 120" class="art"><circle cx="150" cy="60" r="42" fill="none" stroke="#22304a" stroke-width="10"/>
    <circle cx="150" cy="60" r="42" fill="none" stroke="#34d399" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="62 100" transform="rotate(-90 150 60)" class="ringdraw"/>
    <text x="150" y="67" text-anchor="middle" fill="#e6edf7" font-size="22" font-weight="700">62%</text>
    <text x="50" y="66" text-anchor="middle" fill="#8fa1bd" font-size="13">true chance</text><text x="250" y="66" text-anchor="middle" fill="#8fa1bd" font-size="13">fair 1.61</text></svg>`,
  `<svg viewBox="0 0 300 120" class="art"><rect x="40" y="48" width="220" height="16" rx="8" fill="#22304a"/>
    <rect x="40" y="48" width="44" height="16" rx="8" fill="#34d399" class="grow"/><line x1="128" y1="38" x2="128" y2="74" stroke="#fbbf24" stroke-width="3" stroke-dasharray="4 4"/>
    <text x="62" y="92" text-anchor="middle" fill="#34d399" font-size="13">stake</text><text x="128" y="30" text-anchor="middle" fill="#fbbf24" font-size="13">cap</text>
    <text x="150" y="112" text-anchor="middle" fill="#8fa1bd" font-size="12">a small slice of your balance</text></svg>`];
const INTRO = [
  ["Bet only when the price is wrong", "Bookmakers build a margin into every price. Sports Edge works out what each bet is really worth from the sharpest markets, then flags the rare times your bookie pays more than that. Most days that's only a few bets, and some days none."],
  ["True chance, not hunches", "Every pick shows its true chance of winning and the price to accept. Good value means your bookie pays at least 3% more than fair, judged against the sharpest bookmakers only. That's a small edge. It only shows over hundreds of bets, and plenty of good bets still lose."],
  ["Small stakes, firm limits", "Stakes are a small slice of your balance: on the Standard setting, never more than 10% on one bet. Set a monthly loss limit and a break if you need one, in Settings. Only bet what you can afford to lose. {HELP}."],
];
function introSheet(i) {
  const [t, words] = INTRO[i], body = words.replace("{HELP}", helpLine(COUNTRY)), last = i === INTRO.length - 1;
  openSheet(`<div class="dots">${INTRO.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
    ${INTRO_ART[i]}
    <div class="sel" style="font-size:22px;margin-top:6px">${esc(t)}</div><div class="muted" style="margin-top:10px;line-height:1.55;font-size:16px">${esc(body)}</div>
    <button class="primary" id="inext" style="margin-top:18px">${last ? "Get started" : "Next"}</button>
    ${last ? "" : `<button class="ghost" style="width:100%;margin-top:8px" id="iskip">Skip</button>`}`);
  const done = () => { localStorage.setItem("introSeen", "1"); closeSheet(); };
  $("#inext").onclick = () => last ? done() : introSheet(i + 1);
  const sk = $("#iskip"); if (sk) sk.onclick = done;
}

// ---------- How it works ----------
// A sample pick to play with. The rules copy the engine's: Good value from 3% above fair (GOOD_VALUE_MIN_EV), over 25% above
// fair is treated as a wrong price (SUSPECT_EV), quarter Kelly scaled by the stake setting. Change both together.
const HOW_EX = { even: { p: .5, start: 190 }, fav: { p: .8, start: 120 } };
// Chance of being behind after n $1 bets at this price (exact binomial, summed in logs).
function behindChance(p, price, n) {
  let lg = n * Math.log(1 - p), t = 0;
  for (let w = 0; w <= n; w++) { if (w * price < n - 1e-9) t += Math.exp(lg); lg += Math.log((n - w) / (w + 1)) + Math.log(p / (1 - p)); }
  return Math.min(1, t);
}
const inHundred = x => { const v = Math.round(x * 100); return v < 1 ? "Fewer than 1 in 100" : v > 99 ? "More than 99 in 100" : `About ${v} in 100`; };
function howCall(p, price, cond) {
  const ev = p * price - 1 + 1e-9, per = Math.max(1, Math.round(Math.abs(ev) * 100)), wins = Math.round(p * 100);
  const [mult, cap] = STYLES[P.stake_style] || STYLES.standard;
  const stake = Math.max(MIN_STAKE, 100 * Math.min(cap, Math.min(.2, ev / (price - 1) * .25) * mult));
  if (ev < -.004) return { c: "no", h: "NO BET", t: `Below fair. It wins about ${wins} in 100, but the price doesn't pay enough for that. Over many bets it loses about ${per}c per $1. Today leaves it out.` };
  if (ev < .03) return { c: "", h: "NO BET", t: "About fair, so roughly break-even over time. The gap is too small to trust. Today leaves it out." };
  if (ev > .25) return { c: "", h: "NO BET", t: "Too good to be true. A gap this big nearly always means one of the prices is wrong. Today leaves it out." };
  if (cond === "old") return { c: "", h: "DON'T BET YET", t: "It was good value, but the price is over 2 hours old. Wait for the next price check." };
  if (cond === "news") return { c: "no", h: "CHECK FIRST", t: "There's player news since we set the price. Read it and check the price again before you do anything." };
  if (cond === "limit") return { c: "", h: "NO STAKE", t: "Good value, but your loss limit has no room. Open bets count as if they could all lose. Today shows it to look at only." };
  return { c: "bet", h: "BET", stake, t: `It pays ${per}% more than fair. If our ${wins} in 100 is right, that's worth about ${per}c per $1 over many bets. This one can still lose.` };
}
const HOW_TIPS = () => { const s = P.stake_style in STYLES ? P.stake_style : "standard"; return {
  bet: `<b>Bet</b> is how much to put on. A bigger edge means a bigger stake. This example uses a $100 balance and your ${s[0].toUpperCase() + s.slice(1)} setting, which never goes over ${STYLES[s][1] * 100}% of your balance on one bet.`,
  price: "<b>The price</b> is the best one we found across your bookies at the last check. The card says when that was. Prices move, so confirm it with the bookie before you bet.",
  low: "<b>Lowest to accept</b> is the fair price plus 3%. If the bookie shows less than this now, skip the bet.",
  win: "<b>Wins about</b> is the real chance, worked out from sharp bookmakers' prices with their margin removed. It's an estimate, and it says nothing about whether the price is worth taking." }; };
const howMore = (t, body) => `<details class="howd"><summary>${t}</summary><div class="muted">${body}</div></details>`;

function aboutSheet() {
  let ex = "even", cents = HOW_EX.even.start, cond = "fresh", tip = "";
  const opt = (g, v, t) => `<button type="button" class="ghost small" data-${g}="${v}">${t}</button>`;
  openSheet(`<div class="sel" style="font-size:20px">How Sports Edge works</div>
    <p class="howp">It looks for bookie prices that pay more than the real chance is worth. Some days there are none, and then the right call is no bet.</p>
    <div class="sh">1. Find the price worth betting</div>
    <p class="howp">Drag the bookie's price until this turns into a bet.</p>
    <div class="howopts" role="group" aria-label="Example game">${opt("ex", "even", "Even game")}${opt("ex", "fav", "Strong favourite")}</div>
    <div class="card" id="howcard"><div class="row"><div class="sel">Home team to win</div><span class="tag WATCH">EXAMPLE</span></div>
      <div class="grid3"><button type="button" data-tip="bet"><span>Bet</span><b id="hbet"></b></button><button type="button" data-tip="price"><span>Bookie pays</span><b id="hprice"></b></button><button type="button" data-tip="low"><span>Lowest to accept</span><b id="hlow"></b></button></div>
      <button type="button" class="howwin" data-tip="win" id="hwin"></button>
      <div class="howtip" id="htip" aria-live="polite"></div>
      <input type="range" id="hr" class="howr" step="1" aria-label="Bookie price">
      <div class="howz" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="howzl" aria-hidden="true"><span id="hfair"></span></div>
      <div class="verdict" id="hv" aria-live="polite"></div></div>
    <p class="howp">Now change what's going on:</p>
    <div class="howopts" role="group" aria-label="Situation">${opt("cond", "fresh", "Fresh price")}${opt("cond", "old", "Price 3 h old")}${opt("cond", "news", "Player news")}${opt("cond", "limit", "Loss limit used up")}</div>
    <div class="sh">2. See what luck does</div>
    <p class="howp">Make the bet above 100 times, $1 each time.</p>
    <div class="card howluck"><div class="howdots" id="hdots" aria-hidden="true"></div><div id="hres" aria-live="polite"></div>
      <button type="button" class="ghost" style="width:100%;margin-top:10px" id="hrun">Make this bet 100 times</button>
      <div class="howodds"><div><span>People behind after 100 bets</span><b id="hb1"></b></div><div><span>People behind after 1,000 bets</span><b id="hb2"></b></div></div>
      <div class="game" style="margin-top:8px">This assumes our win chance is right. We're still testing that, so keep stakes small.</div></div>
    <div class="sh">The details</div>
    ${howMore("Where the fair price comes from", `<p>We take the prices from Pinnacle and Betfair, the sharpest markets, and remove their margin. What's left is the real chance and the fair price. Player points use other bookmakers too, with Pinnacle counting most.</p>`)}
    ${howMore("When prices are checked", `<ul><li><b>About ${runTxt(6)}:</b> the main check, for every sport with a game in the next day and a half.</li><li><b>About ${runTxt(10)}:</b> NBA player points.</li><li><b>Before each sport's first game:</b> one more check, usually in the last 4 hours before it starts.</li><li><b>About ${runTxt(19)}:</b> tomorrow's games.</li><li><b>About ${RUNS.length} times a day,</b> ${runTxt(5, 40)} to ${runTxt(22, 30)}: results and NBA injury news.</li></ul><p>Times are ${esc(zoneName(TZ))} time, and checks usually start 10 to 40 minutes late. Our monthly odds allowance is limited, so some price checks get skipped, the ${runTxt(19)} and player points ones first.</p>${full && full.today ? `<p><b>${esc(nextCheckTxt())}</b></p>` : ""}<p>Every price is from the time shown on its card. We don't watch it after that, so confirm it with the bookie before you bet. Once a Good value price is 2 hours old, the card says to wait for the next check, or to skip it if there isn't one before the game. This happens by itself while Today is open.</p>`)}
    ${howMore("When alerts are sent", `<p>Alerts go out at the end of a check, so they can come a while after the news or the final score.</p><ul><li><b>Good value bet:</b> after the check that finds it, once per pick.</li><li><b>Nothing worth betting:</b> after the ${runTxt(10)} check, if there's no Good value.</li><li><b>Power Ball:</b> after the ${runTxt(6)} check.</li><li><b>Over/under of the day:</b> once a day at most, in the last 4 hours before a basketball game.</li><li><b>Check your bet:</b> when there's injury news on an NBA bet you have running.</li><li><b>Bet settled:</b> after the next results check. Overnight in Sydney there are no checks, so those results come after ${runTxt(5, 40)}. If you ticked Bet Return on a lost multi, it reminds you to check for a bonus bet.</li><li><b>Your week in review:</b> Mondays after the ${runTxt(10)} check.</li>${isAdmin ? "<li><b>Failed updates (admin):</b> when a run fails or the app gets slow.</li>" : ""}</ul><p>Turn alerts on or off in Settings. Taking a break stops the pick alerts, and so does reaching your loss limit. Injury news on your bets and the weekly review always come through, and so do results unless you turn them off. Past alerts are under the bell.</p>`)}
    ${howMore("What counts as Good value", `<p>Your bookie pays at least 3% more than fair. We also need a price from Pinnacle or Betfair, updated in the last 2 hours. When we have both, they have to be within 2 points of each other.</p><p>Anything short of that gets no stake. "Lowest to accept" on the card is the price to hold out for. If you log a bet below it, you get a warning. You can still save it.</p>`)}
    ${howMore("Your country", `<p>It's set to ${esc(countryName(COUNTRY))}. Change it in My account.</p><ul><li><b>Times:</b> game times, days, weeks and your loss limit month follow your time zone. The checks run on a Sydney schedule, shown here in your time.</li><li><b>Bookies:</b> picks use bookies from your country that you have accounts with. We cover ${Object.keys(BOOKIES).map(c => esc(countryName(c))).join(", ")}.</li><li><b>Other countries:</b> picks use Australian prices as a guide only, and Today says so.</li><li><b>Gambling help:</b> the phone number and links are local where we have them.</li></ul><p>The fair price comes from the same sharp markets everywhere. Dollar amounts don't get converted, and odds stay decimal.</p>`)}
    ${howMore("Picks against your open bets", `<p>Prices move, so the other side of a bet you already have can become a pick. The other side means the other team in the same game, or over against under on the same total or player.</p><ul><li><b>Fun bets, suggested multis, bonus bet ideas and the challenge</b> skip it, even when your bet is one leg of a multi.</li><li><b>Good value</b> still shows it, because the price is good, with a note naming your open bet. The alert says so too.</li><li><b>When you log a bet</b> against an open one, you get a warning. You can still save it.</li></ul>`)}
    ${howMore("In play, could win and total back", `<p>These are at the top of My bets, Results and My account, and cover your open bets.</p><ul><li><b>In play:</b> the cash you've staked. Bonus bets aren't your cash, so they don't count.</li><li><b>Could win:</b> your profit in the best case.</li><li><b>Total back:</b> what the bookies would pay you in the best case, stakes included.</li></ul><p>When two bets can't win together, like both teams in one game, only the better-paying side counts. A multi that has already lost a leg counts as paying nothing. It's the best case, so it's not what to expect: the more bets and multis you have open, the less likely they all win.</p>`)}
    ${howMore("Your legs in Results", `<p>Pick Today, Week, Month or Year in Results to see every leg you had in that period, with its score.</p><ul><li><b>A leg counts on the day of its game,</b> so a multi that's still running shows the legs that have finished.</li><li><b>Profit, Won and Lost</b> only count whole bets, once they settle.</li><li><b>No result yet</b> means the app has no score or player stats for that leg. Check it with your bookie.</li><li><b>Bets saved without separate legs</b> are listed, but the app can't check them. They show on the day they settle, or the day you placed them if they're still open.</li></ul>`)}
    ${howMore("How your bets settle", `<p>Bets you log with separate legs settle by themselves at a results check, once the games are final.</p><ul><li><b>One lost leg loses the multi.</b> It settles as lost once that leg's game is final, even if other legs are still to play or the app can't check them.</li><li><b>To win,</b> every leg needs a result. For NBA and NBL players, the app checks points, rebounds, assists and made threes. It can't check other player stats, so if there's no lost leg, mark those multis yourself in My bets.</li><li><b>When:</b> at the next results check after the last game, so a late game can settle after midnight or the next morning. My bets shows the live score and player stats before that.</li><li><b>You can mark a lost bet early</b> with Mark result in My bets. It only counts once.</li><li><b>Bet Return:</b> if you ticked it and the multi lost, Results reminds you to check your bookie for a bonus bet. It goes away if two or more legs lost.</li></ul>`)}
    ${howMore("Your loss limit", `<p>The limit counts from your best point this month, so it protects winnings too. With a $100 limit and a best of +$40, suggestions stop at -$60. Once you drop that far, suggestions and pick alerts stop until the 1st, even if a later win brings you back above it. Results and injury news alerts still come.</p><p><b>Only settled bets move your month.</b> My account shows where you're at, where suggestions stop, and where your open bets could take you.</p><p>For stakes, open bets count as if they could all lose. If they'd use up the limit, Today shows no stakes until some settle. You can change the limit in My account.</p><p>When there are a few Good value bets, their stakes share what's left, best value first. The over/under gets what remains.</p><p>You can still log a bet you've already placed, including a multi of fun picks.</p>`)}
    ${howMore("Fun bets", `<p>These are entertainment. They usually lose a little on average, and they aren't Good value picks.</p><ul><li><b>Over/under:</b> one basketball total a day, $2 at most.</li><li><b>Fun picks:</b> near-fair bets, $3 or less each. Tick two or more to see them as one multi. You can switch bookie and change any leg's price before you log it. All legs of a multi have to be at one bookie.</li><li><b>Power Ball:</b> a daily multi, usually 5 or 6 legs, that wins about 1 time in 25. The card shows the real chance.</li><li><b>Multis:</b> each leg adds more of the bookie's margin. Singles are the better bet.</li></ul>`)}
    ${howMore("Our own models and the learning system", `<p>We run our own models for NBA player points, NBL and EPL. They don't set the fair price or your stake. We record what they say and compare it with the results.</p><p>The learning system checks the results every morning. For now it can only tune the team ratings inside our NBL and EPL models, and only after a change has clearly worked on new games. It doesn't change fair prices or stakes.</p>`)}
    ${howMore("Your bets and the app's", `<p>Every bet gets a label when you save it.</p><ul><li><b>App pick:</b> the app suggested it and you bet it as suggested.</li><li><b>Changed:</b> you started from an app pick, then added or dropped a leg, took another line, staked well over the suggestion, took less than the lowest price to accept, or bet it when the app said no stake.</li><li><b>My own:</b> your own idea.</li></ul><p>Multis you build yourself from Good value or fun picks count as Changed. Results compares the three under You vs the app. A ? means the app guessed the label on an older bet. Tap any label to fix it.</p>`)}
    ${howMore("Is it working yet?", `<p>Not proven. A small edge takes hundreds of bets to show up. Every pick gets settled, whether you bet it or not, and we compare our prices with the sharp price just before the game.</p><p>If recent picks stop beating that price, Today warns you. Your own bets are in Results.</p>`)}
    <p class="howp" style="margin-top:16px">${esc(helpText())}</p>
    <button class="ghost" style="width:100%;margin-top:8px" id="abintro">Show the 3-step intro</button>
    ${isAdmin ? `<a class="ghost" style="display:block;text-align:center;width:100%;margin-top:8px;padding:12px;border-radius:12px;text-decoration:none" href="record.html" target="_blank">Track record (admin) ›</a>` : ""}
    <button class="ghost" style="width:100%;margin-top:8px" id="abno">Close</button>`);
  const sh = $("#sheet"), all = s => sh.querySelectorAll(s), r = $("#hr");
  const clearRun = () => { $("#hdots").innerHTML = "<i></i>".repeat(100); $("#hres").textContent = ""; };
  const draw = () => {
    const { p } = HOW_EX[ex], price = cents / 100, fair = 1 / p, v = howCall(p, price, cond), lo = Number(r.min), hi = Number(r.max);
    $("#hbet").textContent = v.stake ? money(v.stake) : "-"; $("#hprice").textContent = odds(price); $("#hlow").textContent = odds(1.03 * fair);
    $("#hwin").textContent = `Wins about ${Math.round(p * 100)} in 100`;
    $("#hv").className = "verdict " + v.c; $("#hv").innerHTML = `<b>${v.h}</b> · ${v.t}`;
    $("#howcard").classList.toggle("hot", v.c === "bet");
    r.value = cents; r.setAttribute("aria-valuetext", `${odds(price)}, ${v.h}`);
    // Colour strip under the slider: below fair, close to fair, good value, too good to be true. Inset by half the thumb so it lines up.
    const at = c => Math.max(0, Math.min(100, (c - lo) / (hi - lo) * 100)), f = at(100 * fair), g = at(103 * fair), w = at(125 * fair);
    all(".howz i").forEach((e, i) => { e.style.width = [f, g - f, w - g, 100 - w][i] + "%"; });
    $("#hfair").textContent = `Fair ${odds(fair)}`; $("#hfair").style.left = f + "%";
    $("#htip").innerHTML = tip ? HOW_TIPS()[tip] : "Tap any number to see what it means.";
    all("[data-tip]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tip === tip));
    all("[data-ex]").forEach(b => b.setAttribute("aria-pressed", b.dataset.ex === ex));
    all("[data-cond]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cond === cond));
    $("#hb1").textContent = inHundred(behindChance(p, price, 100)); $("#hb2").textContent = inHundred(behindChance(p, price, 1000));
  };
  const setEx = k => { ex = k; cents = HOW_EX[k].start; const fair = 100 / HOW_EX[k].p; r.min = Math.round(fair * .9); r.max = Math.round(fair * 1.3); };
  r.oninput = () => { cents = Number(r.value); clearRun(); draw(); };
  all("[data-tip]").forEach(b => b.onclick = () => { tip = tip === b.dataset.tip ? "" : b.dataset.tip; draw(); });
  all("[data-ex]").forEach(b => b.onclick = () => { setEx(b.dataset.ex); cond = "fresh"; clearRun(); draw(); });
  // These only matter on a good value price, so move the example there first.
  all("[data-cond]").forEach(b => b.onclick = () => { cond = b.dataset.cond; const { p } = HOW_EX[ex], ev = p * cents / 100 - 1 + 1e-9;
    if (cond !== "fresh" && (ev < .03 || ev > .25)) { cents = Math.round(106 / p); clearRun(); } draw(); });
  $("#hrun").onclick = () => {
    const { p } = HOW_EX[ex], price = cents / 100, res = Array.from({ length: 100 }, () => Math.random() < p), won = res.filter(Boolean).length, pl = won * price - 100;
    $("#hdots").innerHTML = res.map((w, i) => `<i class="${w ? "w" : "l"}" style="animation-delay:${i * 8}ms"></i>`).join("");
    $("#hres").innerHTML = `Won ${won}, lost ${100 - won}. You'd be <b class="${pl >= 0 ? "won" : "lost"}">${Math.abs(pl) < .005 ? "even" : `${pl > 0 ? "up" : "down"} ${money(Math.abs(pl))}`}</b>.`;
    $("#hrun").textContent = "Try another 100";
  };
  setEx("even"); clearRun(); draw();
  $("#abno").onclick = closeSheet;
  $("#abintro").onclick = () => introSheet(0);
}

// ---------- live leg status ----------
// Scores come from ESPN's public scoreboard (NBA, NBL, EPL, NFL); final results also come from the engine.
const ESPN = { basketball_nba: "basketball/nba", basketball_nbl: "basketball/nbl", soccer_epl: "soccer/eng.1", americanfootball_nfl: "football/nfl" };
let live = {};            // event_id -> {state, home, away, hs, as, detail, box}
const normT = t => String(t || "").toLowerCase().replace(/^la clippers$/, "los angeles clippers").replace(/[^a-z ]/g, "").trim();
// Player name key, same rules as the engine's norm_name: no accents, punctuation or suffixes (Jr, II, III), "R.J." = "RJ".
const normP = t => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'\-]/g, " ")
  .replace(/\b(jr|sr|ii|iii|iv)\b/g, " ").replace(/[^a-z ]/g, "").split(/\s+/).filter(Boolean).join(" ").replace(/\b([a-z]) (?=[a-z]\b)/g, "$1");
// Exact key first, else the one player with the same surname whose first name starts the same ("Ron Holland" = "Ronald Holland II").
function findP(d, name) {
  if (!d) return undefined;
  const k = normP(name); if (k in d) return k;
  const [f, ...rest] = k.split(" "), last = rest.join(" ");
  if (!last) return undefined;
  const hits = Object.keys(d).filter(x => { const [xf, ...xr] = x.split(" "); return xr.join(" ") === last && (xf.startsWith(f) || f.startsWith(xf)); });
  return hits.length === 1 ? hits[0] : undefined;
}
async function refreshLive() {
  const legs = (full && full.openLegs) || [];
  const now = Date.now();
  const due = legs.filter(l => new Date(l.start_time) < now + 15 * 60000 && ESPN[l.competition_id]);
  if (!due.length) return;
  const days = {};
  // ESPN files games under the US Eastern date (an NBL game at 5 PM Sydney is 1 AM ET, the same day as Sydney's).
  // Ask for the Eastern date and, as before, the start less 8 hours, in case ESPN files it a day earlier.
  const etDay = t => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).replace(/-/g, "");
  due.forEach(l => { const t = new Date(l.start_time).getTime();
    [etDay(t), new Date(t - 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "")].forEach(d => { days[l.competition_id + "|" + d] = 1; }); });
  try {
    for (const key of Object.keys(days)) {
      const [comp, d] = key.split("|");
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${ESPN[comp]}/scoreboard?dates=${d}`).then(x => x.json());
      for (const ev of r.events || []) {
        const c = ev.competitions[0], H = c.competitors.find(x => x.homeAway === "home"), A = c.competitors.find(x => x.homeAway === "away");
        const g = { id: ev.id, state: c.status.type.state, off: /postpon|cancel|abandon/i.test(`${c.status.type.name} ${c.status.type.description || ""}`) && !c.status.type.completed, detail: c.status.type.shortDetail, hs: Number(H.score), as: Number(A.score), home: normT(H.team.displayName), away: normT(A.team.displayName) };
        due.filter(l => l.competition_id === comp && (l.espn_id === ev.id || (normT(l.home_team) === g.home && normT(l.away_team) === g.away))).forEach(l => { live[l.event_id] = { ...live[l.event_id], ...g }; });
      }
    }
    // Player legs need the box score.
    for (const l of due.filter(l => l.market in PSTAT && live[l.event_id] && live[l.event_id].state !== "pre")) {
      const g = live[l.event_id]; if (g.boxAt && Date.now() - g.boxAt < 50000) continue;
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${ESPN[l.competition_id]}/summary?event=${g.id}`).then(x => x.json());
      // Each player's live line: points, minutes, rebounds, assists, fouls (ESPN is free: no odds credits used).
      const pts = {}, line = {};
      (r.boxscore && r.boxscore.players || []).forEach(t => (t.statistics || []).forEach(st => {
        const k = st.keys || [], at = n => k.indexOf(n);
        (st.athletes || []).forEach(a => { const v = a.stats || [], get = n => at(n) >= 0 ? v[at(n)] : null, nm = normP(a.athlete.displayName);
          if (get("points") != null && get("points") !== "") pts[nm] = Number(get("points"));
          line[nm] = { pts: get("points"), thr: String(get("threePointFieldGoalsMade-threePointFieldGoalsAttempted") ?? "").split("-")[0], min: get("minutes"), reb: get("rebounds"), ast: get("assists"), pf: get("fouls"), dnp: !!a.didNotPlay }; }); }));
      g.box = pts; g.line = line; g.boxAt = Date.now();
    }
  } catch (e) { /* offline or blocked: leave the last known state */ }
  if (tab === "bets") render(); else if (tab === "results") paintLegs();
  clearTimeout(refreshLive.t);
  if (due.some(l => !live[l.event_id] || live[l.event_id].state !== "post")) refreshLive.t = setTimeout(refreshLive, 60000);
}
// One leg's state: won / lost / live (winning or losing) / pending, from final results or live scores.
function legState(l) {
  const g = live[l.event_id] || {};
  // Postponed or cancelled: the leg is void. A multi pays without it (its price comes off); a single is refunded.
  // ESPN sometimes never marks a postponed game: still "pre" 12+ hours after the start means it didn't happen.
  const stale = l.home_score == null && g.state === "pre" && Date.now() - new Date(l.start_time) > 12 * 36e5;
  if (l.void_reason || ((g.off || stale) && l.home_score == null)) return { st: "void", txt: `Game ${esc(l.void_reason || (/cancel/i.test(g.detail || "") ? "cancelled" : "postponed"))} · leg void` };
  const fin = l.home_score != null ? { hs: Number(l.home_score), as: Number(l.away_score), state: "post" } : g;
  if (!fin.state || fin.state === "pre") return { st: "pending", txt: tipIn(l.start_time) };
  const done = fin.state === "post";
  const sel = String(l.selection), line = l.line == null ? null : Number(l.line);
  const homeSel = normT(sel) === normT(l.home_team), awaySel = normT(sel) === normT(l.away_team);
  let ok = null, txt = `${fin.as}-${fin.hs}${g.detail && !done ? " · " + g.detail : done ? " · Final" : ""}`;
  if (l.market === "h2h") ok = homeSel ? fin.hs > fin.as : awaySel ? fin.as > fin.hs : sel === "Draw" ? fin.hs === fin.as : null;
  else if (l.market === "totals") { const t = fin.hs + fin.as; ok = sel.startsWith("Over") ? t > line : t < line; txt = `Total ${t} (${line})` + (g.detail && !done ? " · " + g.detail : "");
    if (!done && t > line) return { st: sel.startsWith("Over") ? "won" : "lost", txt: (sel.startsWith("Over") ? "Already over the line · " : "Already over the line, can't come back · ") + txt }; }
  else if (l.market === "spreads") ok = homeSel ? fin.hs + line > fin.as : awaySel ? fin.as + line > fin.hs : null;
  else if (l.market in PSTAT) {
    // "Torrey Craig Over" with a line, or "Xavier Cooks 6+ rebounds" (6 or more, so a line of 5.5).
    const plus = sel.match(/^(.+?) (\d+)\+/), who = plus ? plus[1] : sel.replace(/ (Over|Under)$/, ""), over = !!plus || sel.endsWith("Over"), ln = plus ? Number(plus[2]) - .5 : line;
    const [k, word] = PSTAT[l.market], name = findP(g.line, who), x = (name && g.line[name]) || {}, v = l.market === "player_points" ? (g.box || {})[name] : x[k];
    const p = v == null || v === "" || isNaN(v) ? undefined : Number(v);
    const clock = g.detail && !done ? ` · ${fin.as}-${fin.hs} ${g.detail}` : "";
    if (!g.line) return { st: done ? "pending" : "live", txt: done ? "Checking box score" : (g.detail || "In play") };
    if (!name) return { st: done ? "pending" : "live", txt: (done ? "Not in the box score: didn't play, leg should be void" : "Not on court yet (not in the box score)") + clock };
    if (x.dnp || (done && !(Number(x.min) > 0))) return { st: done ? "pending" : "live", txt: "Not playing (DNP): leg should be void" + clock };
    if (p === undefined) return { st: done ? "pending" : "live", txt: (done ? "Checking box score" : "Not on court yet") + clock };
    ok = over ? p > ln : p < ln;
    const need = over ? Math.floor(ln) + 1 - p : Math.ceil(ln) - 1 - p, target = plus ? `(needs ${plus[2]}+)` : `(line ${ln})`;
    // The leg's own stat first, then the rest of the player's line.
    const all = { pts: x.pts != null && x.pts !== "" ? `${x.pts} pts` : "", min: x.min != null && x.min !== "" ? `${x.min} min` : "", reb: x.reb != null ? `${x.reb} reb` : "", ast: x.ast != null ? `${x.ast} ast` : "" };
    const bits = [`${p} ${word}`, ...Object.entries(all).filter(([n]) => n !== k).map(e => e[1]), Number(x.pf) >= 4 ? `${x.pf} fouls` : ""].filter(Boolean);
    const gap = done ? "" : over ? (need > 0 ? ` · needs ${need} more` : "") : (need >= 0 ? ` · can ${l.market === "player_points" ? "score" : "get"} ${need} more` : "");
    if (!done && p > ln) return { st: over ? "won" : "lost", txt: bits.join(", ") + ` ${target} · ${over ? "already over: won" : "went over: lost"}` + clock };
    txt = bits.join(", ") + ` ${target}` + gap + clock;
  }
  if (ok === null) return { st: done ? "pending" : "live", txt };
  // Mid-game, all square on this leg's own terms (scores tied, or exactly on the line) is "Level", not "Behind".
  const level = l.market === "h2h" ? sel !== "Draw" && fin.hs === fin.as
    : l.market === "spreads" ? (homeSel ? fin.hs + line === fin.as : awaySel && fin.as + line === fin.hs)
    : l.market === "totals" ? fin.hs + fin.as === line : false;
  return done ? { st: ok ? "won" : "lost", txt } : { st: "live", txt: (level ? "Level · " : ok ? "Winning · " : "Behind · ") + txt };
}
// Can the engine work this leg out itself (engine/settle.py)? Player legs: points, rebounds, assists and made threes, NBA and NBL only.
const legGraded = l => ["h2h", "totals", "spreads"].includes(l.market) || (l.market in PSTAT && ["basketball_nba", "basketball_nbl"].includes(l.competition_id));
const legOver = l => !!l.void_reason || l.home_score != null || (live[l.event_id] || {}).state === "post";
// A leg he has to look up: no stats for it here, still no result 12 hours on, or a void leg with no price to take off the multi.
const byEye = l => l.void_reason ? !l.price : !legGraded(l) || (legState(l).st === "pending" && Date.now() - new Date(l.start_time) > 12 * 36e5);
// Where an open bet stands. lost: legs that can't win. soon: the engine settles it as lost at its next check.
// byHand: he can mark the result, because a leg has lost for good, or every game is over and the app can't check a leg.
function betStand(b) {
  const legs = data.openLegs.filter(l => l.bet_id === b.bet_id), lost = legs.filter(l => legState(l).st === "lost"), gone = lost.filter(legOver);
  const stuck = !lost.length && legs.length > 0 && legs.every(legOver) && legs.some(byEye);
  return { lost: lost.length, soon: gone.some(legGraded), over: gone.length > 0, stuck, byHand: !legs.length || gone.length > 0 || stuck };
}
function liveLegs(b) {
  const legs = data.openLegs.filter(l => l.bet_id === b.bet_id);
  if (!legs.length) return "";
  const states = legs.map(legState);
  const won = states.filter(x => x.st === "won").length, at = betStand(b), nv = states.filter(x => x.st === "void").length;
  const mark = { won: "✓", lost: "✕", live: "•", pending: "", void: "–" };
  return `${legs.length > 1 ? `<div class="progress">${states.map(x => `<span class="${x.st}"></span>`).join("")}</div>
    <div class="muted" style="font-size:12px">${at.lost ? `<b class="lost">Lost</b> · ${at.lost} leg${at.lost > 1 ? "s" : ""} can't win now. ${at.soon ? "It settles as lost at the next results check." : at.over ? "The app can't settle this one, so mark the result below." : "It settles as lost after that game finishes."}` : `${won} of ${legs.length - nv} won${nv ? ` · ${nv} void (game off), the multi pays without ${nv > 1 ? "them" : "it"}` : ""}`}</div>` : ""}${at.stuck ? `<div class="game" style="margin-top:6px">The games are over, but the app can't check every leg. See the result with your bookie, then mark it below.</div>` : ""}
    <div class="lglist" style="margin-top:6px">${legs.map((l, i) => `<div class="lg"><span class="st ${states[i].st}">${mark[states[i].st]}</span>
      <div class="info">${esc(l.selection)}${esc(lineTxt(l))}<div class="game">${esc(l.away_team)} at ${esc(l.home_team)} · ${states[i].txt}</div>${(full.newsLeg || {})[l.leg_id] && states[i].st === "pending" ? `<div class="game lost">Late news: ${esc(full.newsLeg[l.leg_id].note)}</div>` : ""}</div><b>${odds(l.price)}</b></div>`).join("")}</div>`;
}

// ---------- small delights ----------
// Confetti the first time a newly settled winning bet shows up on this device.
function celebrate(results) {
  const seen = new Set(JSON.parse(localStorage.getItem("seenWins") || "[]"));
  const wins = results.filter(r => Number(r.profit) > 0 && Date.now() - new Date(r.settled_at) < 3 * 864e5);
  const fresh = wins.filter(r => !seen.has(r.bet_id));
  wins.forEach(r => seen.add(r.bet_id));
  const first = !localStorage.getItem("seenWins");
  localStorage.setItem("seenWins", JSON.stringify([...seen].slice(-200)));
  if (!fresh.length || first) return;   // a quiet note, no celebration
  setTimeout(() => toast(`${fresh.length > 1 ? fresh.length + " bets" : betTitle(fresh[0])} won: +${money(fresh.reduce((a, r) => a + Number(r.profit), 0))}`), 400);
}
// Header shrinks once you scroll.
// The header stays in the page; a slim fixed bar slides in once it has scrolled away.
// Nothing changes size while scrolling, which is what made the page flicker on iPhone.
let miniOn = false, ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false;
    const t = $("#top"), m = $("#mini"); if (!t || !m) return;
    const edge = t.offsetHeight - 20, y = app.scrollTop;
    const want = miniOn ? y > edge - 30 : y > edge;   // a little slack so it doesn't toggle back and forth
    if (want !== miniOn) { miniOn = want; m.classList.toggle("show", want); m.setAttribute("aria-hidden", String(!want)); }
  });
}
// The page scrolls inside #app, not the window: fixed bars (nav, mini header) then never drift on iPhone.
app.addEventListener("scroll", onScroll, { passive: true });
// Pull down from the top to refresh.
(() => { let y0 = null, pulled = 0; const ptr = $("#ptr");
  window.addEventListener("touchstart", e => { y0 = app.scrollTop <= 0 && !$("#sheetbg").style.display.includes("flex") ? e.touches[0].clientY : null; }, { passive: true });
  window.addEventListener("touchmove", e => { if (y0 == null) return; pulled = Math.max(0, e.touches[0].clientY - y0);
    ptr.style.transform = `translate(-50%, ${Math.min(pulled, 90) - 60}px)`; ptr.textContent = pulled > 70 ? "Release to refresh" : "Pull to refresh"; }, { passive: true });
  window.addEventListener("touchend", async () => { if (y0 == null) return; y0 = null;
    if (pulled > 70) { ptr.textContent = "Refreshing…"; counted = false;
      if (!await updateApp()) { await load(); toast("Up to date"); } }
    pulled = 0; ptr.style.transform = "translate(-50%, -60px)"; });
})();

function toast(msg) {
  const t = document.createElement("div");
  t.textContent = msg;
  t.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#1f2d47;color:#e6edf7;padding:10px 16px;border-radius:10px;z-index:20";
  document.body.appendChild(t); setTimeout(() => t.remove(), 2500);
}

sb.auth.onAuthStateChange((ev) => {
  if (ev === "SIGNED_OUT") signInScreen();
  // Opened from a password reset email: ask for the new password.
  if (ev === "PASSWORD_RECOVERY") setTimeout(newPasswordSheet, 300);
});
// The reset link can be handled before the listener above exists, so also check the address.
const fromReset = /type=recovery/.test(location.hash + location.search);
start().then(() => { if (fromReset) { history.replaceState(null, "", location.pathname); newPasswordSheet(); } });
