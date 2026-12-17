// Smoke test: loads the app with fake data on a phone and a desktop,
// opens every tab, fails on any script error or missing section.
// Run: node tests/smoke.js  (needs playwright). Screenshots go to tests/out/.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const stub = fs.readFileSync(path.join(__dirname, 'stub.js'), 'utf8');
const espnSB = {events:[
 {id:"401",competitions:[{status:{type:{state:"post",shortDetail:"Final"}},competitors:[{homeAway:"home",score:"86",team:{displayName:"Detroit Pistons"}},{homeAway:"away",score:"109",team:{displayName:"Phoenix Suns"}}]}]},
 {id:"403",competitions:[{status:{type:{state:"in",shortDetail:"4:10 - 3rd"}},competitors:[{homeAway:"home",score:"70",team:{displayName:"Orlando Magic"}},{homeAway:"away",score:"88",team:{displayName:"Cleveland Cavaliers"}}]}]}]};
const espnSum = {boxscore:{players:[{statistics:[{keys:["minutes","points"],athletes:[{athlete:{displayName:"Meleek Thomas"},stats:["15","8"]}]}]}]}};
const types = { '.js':'application/javascript', '.html':'text/html', '.png':'image/png', '.webmanifest':'application/manifest+json' };
// What each tab must show with the fake data
const expect = {
  Today: ['Sydney Kings', 'Power Ball'],
  'My bets': ['Melbourne United'],
  Record: ['Our own models'],
  Results: ['Profit over time', 'Winnings and losses'],
};
let failed = 0;
const fail = (m) => { failed++; console.log('FAIL ' + m); };
(async () => {
  const b = await chromium.launch();
  for (const [name, opt] of [['phone', { ...devices['iPhone 13'], deviceScaleFactor: 1 }], ['desktop', { viewport: { width: 1400, height: 900 } }]]) {
    const c = await b.newContext(opt), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => localStorage.setItem('seenWins', '["zzz"]'));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: stub }));
    await p.route('https://site.api.espn.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(r.request().url().includes('summary') ? espnSum : espnSB) }));
    await p.route('http://app.test/**', r => {
      const rel = new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html');
      const f = path.join(root, rel);
      if (!f.startsWith(root) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
      r.fulfill({ contentType: types[path.extname(f)] || 'application/json', body: fs.readFileSync(f) });
    });
    await p.goto('http://app.test/');
    await p.waitForTimeout(1500);
    for (const tab of Object.keys(expect)) {
      if (tab !== 'Today') { await p.click('nav >> text=' + tab); await p.waitForTimeout(1300); }
      const text = (await p.locator('body').innerText()).toLowerCase();
      for (const want of expect[tab]) if (!text.includes(want.toLowerCase())) fail(`${name} ${tab}: "${want}" not shown`);
      await p.screenshot({ path: path.join(out, `${name}_${tab.replace(' ', '')}.png`), fullPage: true });
    }
    for (const e of errs) fail(`${name} script error: ${e}`);
    console.log(`${name}: ${errs.length} errors`);
    await c.close();
  }
  await b.close();
  console.log(failed ? `${failed} problem(s)` : 'All checks passed');
  process.exit(failed ? 1 : 0);
})();
