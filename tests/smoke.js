// Smoke test: loads the app with fake data on a phone and a desktop,
// opens every tab, fails on any script error or missing section.
// Run: node tests/smoke.js [phone|desktop]  (needs playwright). Screenshots go to tests/out/.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const stub = fs.readFileSync(path.join(__dirname, 'stub.js'), 'utf8');
const espnSB = {events:[
 {id:"401",competitions:[{status:{type:{state:"post",shortDetail:"Final"}},competitors:[{homeAway:"home",score:"86",team:{displayName:"Detroit Pistons"}},{homeAway:"away",score:"109",team:{displayName:"Phoenix Suns"}}]}]},
 {id:"403",competitions:[{status:{type:{state:"in",shortDetail:"4:10 - 3rd"}},competitors:[{homeAway:"home",score:"70",team:{displayName:"Orlando Magic"}},{homeAway:"away",score:"88",team:{displayName:"Cleveland Cavaliers"}}]}]}]};
// The real box score line of three players from Hawks at Kings, 25 Dec 2026.
const nblSB = {events:[{id:"401875333",competitions:[{status:{type:{state:"post",completed:true,shortDetail:"Final"}},competitors:[{homeAway:"home",score:"97",team:{displayName:"Sydney Kings"}},{homeAway:"away",score:"98",team:{displayName:"Illawarra Hawks"}}]}]}]};
const nblSum = {boxscore:{players:[{statistics:[{keys:["minutes","points","threePointFieldGoalsMade-threePointFieldGoalsAttempted","rebounds","assists","fouls"],athletes:[{athlete:{displayName:"Xavier Cooks"},stats:["32","20","0-0","8","4","0"]},{athlete:{displayName:"Kelan Martin"},stats:["27","14","3-7","4","0","2"]},{athlete:{displayName:"Harry Wessels"},didNotPlay:true,stats:[]}]}]}]}};
const espnSum = {boxscore:{players:[{statistics:[{keys:["minutes","points","rebounds","assists","fouls"],athletes:[{athlete:{displayName:"Meleek Thomas"},stats:["15","8","3","2","1"]}]}]}]}};
const types = { '.js':'application/javascript', '.html':'text/html', '.png':'image/png', '.webmanifest':'application/manifest+json' };
// What each tab must show with the fake data
const expect = {
  Today: ['Sydney Kings', '2 bets worth placing now', '1 more is waiting for a fresh price', 'price check', 'Lowest to accept', 'Use before', 'Wins about 55 in 100. This price needs 51.', 'Team news: not checked', '1 more waiting for a fresh price', "DON'T BET YET", 'that price is 3 h old', 'Fun bet of the day', 'Just for fun', 'Under 229.5 points', '$2.00 at most', 'Multis and other fun bets', '2 bets running', 'Over/under multi: 2 legs', 'FUN', 'Power Ball', 'Best uses for your bonus bets', '1 bonus bet, $25.00', 'Expires in 7 days'],
  'My bets': ['Game postponed · leg void', 'Melbourne United', '8 pts, 15 min, 3 reb, 2 ast (line 6.5)', 'Settled bets are in Results'],
  Results: ['Vs closing price', 'More detail', 'Winnings and losses', 'Your prices vs the close', '+4.4%', 'Settled', 'Week', 'Amend'],
  'My account': ['Open ↗', 'Summary', '1 bonus bet', 'Total bonus bets (not cash)', 'Update cash', 'Expires in 7 days', 'Monthly loss limit', 'Take a break', 'BetStop', 'Change password', 'Sign out'],
  Admin: ['Whole system', 'Our research', 'Our analysis: 2 games', 'Odds credits left', 'Last engine run', 'Our own models', 'What the system is learning', 'Win chances, all picks', 'Weight for our NBL points model', 'NBL team ratings', 'form fades over 30 days', 'Ready to go live', 'NBA games', 'NBL games', 'NBA player points', 'EPL games', 'NFL games', 'Results so far', 'markets passed', 'Data coverage', 'Paper picks:', '7 PM scan test', 'Too early: 12', 'Honest close', 'Results by sport', 'How late runs start', '12 min', 'Median CLV', 'Testing phase', "What's working", 'Won 1 (expected', 'Scoreboard by tier'],
};
let failed = 0;
const fail = (m) => { failed++; console.log('FAIL ' + m); };
// Log a multi he has already placed, found with the search. tight: the loss limit has no room, and it must still save.
async function logAnyMulti(p, name, tight) {
  const f = m => fail(`${name} log any multi${tight ? ' (no room)' : ''}: ${m}`);
  await p.click('#other'); await p.waitForSelector('#lbox', { timeout: 5000 }); await p.waitForTimeout(400);
  const ids = [];
  for (const [q, id] of [['Chicago Bulls', '7'], ['229.5', '302']]) {
    await p.fill('#lq', q); await p.waitForTimeout(400);
    const c = p.locator(`#lbox input[value="${id}"]`);
    if (!(await c.count())) return f(`search for ${q} found nothing`);
    await c.click(); ids.push(Number(id)); await p.waitForTimeout(150); }
  await p.click('#lnext'); await p.waitForTimeout(400);
  if (tight && (await p.inputValue('#ps')) !== '') f(`stake filled in: "${await p.inputValue('#ps')}"`);
  await p.locator('#sheet').screenshot({ path: path.join(out, `${name}_LogAnyMulti${tight ? '_NoRoom' : ''}.png`) });
  await p.fill('#pp', '9.45'); await p.fill('#ps', '3'); await p.click('#pgo'); await p.waitForTimeout(600);
  const a = await p.evaluate(() => globalThis.__lastBet);
  if (!a || a.p_bet_type !== 'multi' || a.p_price !== 9.45 || [...a.p_rec_ids].map(Number).sort().join() !== ids.sort().join()) f('saved bet wrong: ' + JSON.stringify(a));
}
(async () => {
  const b = await chromium.launch();
  for (const [name, opt] of [['phone', { ...devices['iPhone 13'], deviceScaleFactor: 1 }], ['desktop', { viewport: { width: 1400, height: 900 } }]].filter(x => !process.argv[2] || x[0] === process.argv[2])) {
    const c = await b.newContext(opt), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { localStorage.setItem('seenWins', '["zzz"]'); if (!sessionStorage.getItem('introTest')) { sessionStorage.setItem('introTest', '1'); localStorage.removeItem('introSeen'); } });
    const routes = async c => {
    await c.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: stub }));
    await c.route('https://site.api.espn.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(r.request().url().includes('/nbl/') ? (r.request().url().includes('summary') ? nblSum : nblSB) : r.request().url().includes('summary') ? espnSum : espnSB) }));
    await c.route('http://app.test/**', r => {
      const rel = new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html');
      const f = path.join(root, rel);
      if (!f.startsWith(root) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
      r.fulfill({ contentType: types[path.extname(f)] || 'application/json', body: fs.readFileSync(f) });
    }); };
    await routes(c);
    await p.goto('http://app.test/');
    await p.waitForTimeout(1500);
    // First visit: the 3-step intro.
    const intro = (await p.locator('#sheet').innerText()).toLowerCase();
    if (!intro.includes('price is wrong')) fail(`${name} intro: not shown on first visit`);
    await p.screenshot({ path: path.join(out, `${name}_Intro.png`) });
    for (let k = 0; k < 3; k++) { await p.click('#inext'); await p.waitForTimeout(200); }
    if (await p.locator('#sheetbg').isVisible()) fail(`${name} intro: didn't close`);
    for (const tab of Object.keys(expect)) {
      if (tab !== 'Today') { await p.click('nav >> text=' + tab); await p.waitForTimeout(1300); }
      else { if (await p.locator('details.funsec[open]').count()) fail(`${name} fun section: open by default`);
        for (const k of ['waitl', 'oud']) await p.click(`details.${k} > summary`);
        await p.click('#funs > summary'); await p.waitForTimeout(200); }
      const text = (await p.locator('body').innerText()).toLowerCase();
      for (const want of expect[tab]) if (!text.includes(want.toLowerCase())) fail(`${name} ${tab}: "${want}" not shown`);
      if (tab === 'Today' && (/challenge/i.test(text) || await p.locator('[data-chal]').count())) fail(`${name} challenge: still on Today`);
      if (tab === 'Today') { if (!(await p.locator('main .ico.tb', { hasText: 'SYD' }).count())) fail(`${name} team badge: SYD missing`);
        await p.screenshot({ path: path.join(out, `${name}_TodayClosed.png`), fullPage: true });
        await p.locator('main .card.pc .more-t').first().click(); await p.waitForTimeout(250);
        if (!(await p.locator('main .card.pc.open').count())) fail(`${name} compact card: tap didn't open it`);
        if (await p.locator('main summary:has-text("Paper picks")').count()) fail(`${name} paper picks: still on Today`);
        // The nav stays at the bottom of the screen after scrolling.
        await p.evaluate(() => document.getElementById('app').scrollTo(0, 1500)); await p.waitForTimeout(300);
        const nb = await p.locator('#nav').boundingBox(), vh = p.viewportSize().height;
        if (Math.abs(nb.y + nb.height - vh) > 2) fail(`${name} nav: not at the bottom after scrolling (${nb.y + nb.height} vs ${vh})`);
        await p.evaluate(() => document.getElementById('app').scrollTo(0, 0));
        await p.click('.pc.open .why summary'); await p.waitForTimeout(200);
        if (!(await p.locator('.why').first().innerText()).toLowerCase().includes('fair price')) fail(`${name} why this pick: no reasons`); }
      await p.screenshot({ path: path.join(out, `${name}_${tab.replace(' ', '')}.png`), fullPage: true });
    }
    { const rt = (await (async () => { await p.click('nav >> text=Results'); await p.waitForTimeout(800); return p.locator('main').innerText(); })()).toLowerCase();
      if (rt.includes('scoreboard') || rt.includes('sign out')) fail(`${name} results: scoreboard or sign out still on Results`); }
    // A signed-in user who isn't the owner: no Admin tab.
    { const p2 = await c.newPage();
      await p2.addInitScript(() => { globalThis.__OWNER = false; localStorage.setItem('introSeen', '1'); });
      await p2.goto('http://app.test/'); await p2.waitForTimeout(1500);
      if (await p2.locator('nav >> text=Admin').isVisible()) fail(`${name} non-owner: Admin tab shown`);
      await p2.click('#about'); await p2.waitForTimeout(300);
      // How it works: the sample pick follows the engine's rules as the price and the situation change.
      { const T = s => p2.locator(s).innerText(), about = async (what, sel, want) => { const t = await T(sel); if (!t.includes(want)) fail(`${name} about, ${what}: "${want}" not in "${t}"`); };
        const price = async c => p2.locator('#hr').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, c);
        await about('opens on a losing price', '#hv', 'Below fair');
        for (const [c, want] of [[200, 'About fair'], [205, 'About fair'], [206, 'BET'], [250, 'BET'], [251, 'Too good to be true'], [199, 'NO BET']]) { await price(c); await about(c / 100, '#hv', want); }
        await price(220); await about('stake at 2.20', '#hbet', '$1.04'); await about('lowest to accept', '#hlow', '2.06');
        await about('behind after 100', '#hb1', 'About 18 in 100');
        for (const [k, want] of [['old', "DON'T BET YET"], ['news', 'CHECK FIRST'], ['limit', 'NO STAKE'], ['fresh', 'BET']]) { await p2.click(`[data-cond=${k}]`); await about(k, '#hv', want); }
        await p2.click('[data-tip=low]'); await about('tap a number', '#htip', 'fair price plus 3%');
        await p2.click('#hrun'); await about('100 bets', '#hres', 'Won ');
        await p2.waitForTimeout(1200); await p2.locator('#sheet').screenshot({ path: path.join(out, `${name}_About.png`) });
        await p2.click('[data-ex=fav]'); await about('favourite', '#hv', 'It wins about 80 in 100');
        const det = (await p2.locator('#sheet').textContent()).toLowerCase();
        if (!/next price check: about|price check is due any minute/.test(det)) fail(`${name} about: no live next check`);
        for (const w of ['the learning system', 'your loss limit', 'when prices are checked', 'about 14 times a day', 'when alerts are sent', 'check your bet:', 'is it working yet?']) if (!det.includes(w)) fail(`${name} about: "${w}" missing`); }
      if ((await p2.locator('#sheet').innerText()).toLowerCase().includes('track record')) fail(`${name} non-owner: track record link shown`);
      await p2.goto('http://app.test/record.html'); await p2.waitForTimeout(1200);
      const rp = (await p2.locator('body').innerText()).toLowerCase();
      if (!rp.includes('admin only') || rp.includes('settled picks')) fail(`${name} non-owner: record page not blocked`);
      await p2.close(); }
    // Each leg in Results, by the day of its game. The clock is fixed at 2:10 PM Sydney so "today" doesn't depend on when the test runs.
    // Its own context: a fixed clock applies to every page in one, which would change the later checks.
    { const cg = await b.newContext(opt); await routes(cg); const pg = await cg.newPage(); pg.on('pageerror', e => errs.push(e.message)); await pg.clock.install({ time: new Date('2026-12-25T03:10:00Z') });
      await pg.addInitScript(() => localStorage.setItem('introSeen', '1')); await pg.goto('http://app.test/'); await pg.waitForSelector('.ans');
      await pg.click('nav >> text=Results'); const T = () => pg.locator('#legsec').innerText();
      if (await pg.locator('#legsec[open]').count()) fail(`${name} legs: open by default on All time`);
      await pg.click('[data-period="today"]'); await pg.waitForTimeout(700);
      let t = await T();
      for (const w of ['8 legs · 3 won · 2 lost · 1 to play · 1 no result yet · 1 void', "Can't win now", 'Charlotte Hornets', 'LA Clippers at Charlotte Hornets · 99-110 · Final', 'Meleek Thomas Over 6.5 pts', 'Starts Fri', 'leg void', 'Mark the result in My bets']) if (!t.includes(w)) fail(`${name} legs today: "${w}" missing in ${t}`);
      if (t.includes('Desmond Bane')) fail(`${name} legs today: shows a leg from 9 days ago`);
      if (!/ of 2 won/.test(await pg.locator('#kpi').innerText())) fail(`${name} legs today: settled total changed`);
      await pg.evaluate(() => document.querySelector('#legsec').scrollIntoView()); await pg.screenshot({ path: path.join(out, `${name}_LegsToday.png`) });
      await pg.click('[data-sport="EPL"]'); t = await T();
      if (!t.includes('None of your legs play today.') || !t.includes('5 more legs in other sports')) fail(`${name} legs EPL: ${t}`);
      await pg.click('[data-sport="NBL"]'); t = await T();
      if (!t.includes('Tasmania JackJumpers') || !t.includes('4 other legs not shown here') || t.includes('Detroit')) fail(`${name} legs NBL: ${t}`);
      await pg.click('[data-sport="all"]'); await pg.click('[data-period="all"]'); await pg.click('#legsec > summary'); t = await T();
      if (!t.includes('24 pts') || !t.includes('2-leg multi')) fail(`${name} legs all time: ${t}`);
      // The same moment in Honolulu is still 24 December, so the legs of the day and their times change with the country.
      const ph = await cg.newPage(); ph.on('pageerror', e => errs.push(e.message)); await ph.addInitScript(() => { globalThis.__COUNTRY = 'US'; globalThis.__ZONE = 'Pacific/Honolulu'; localStorage.setItem('introSeen', '1'); });
      await ph.goto('http://app.test/'); await ph.waitForSelector('.ans'); await ph.click('nav >> text=Results'); await ph.click('[data-period="today"]'); await ph.waitForTimeout(700);
      const th = await ph.locator('#legsec').innerText(); if (!th.includes('Starts Thu') || th.includes('Starts Fri')) fail(`${name} legs in Honolulu: ${th}`);
      await cg.close(); }
    // A multi with a lost leg and legs the app can't check: when it settles, Mark result, and the Bet Return reminder.
    { const pd = await c.newPage(); pd.on('pageerror', e => errs.push(e.message));
      await pd.addInitScript(() => { globalThis.__DEAD = true; localStorage.setItem('introSeen', '1'); });
      await pd.goto('http://app.test/'); await pd.waitForSelector('.ans'); await pd.click('nav >> text=My bets'); await pd.waitForTimeout(700);
      const card = id => pd.locator(`.card[data-open="${id}"]`), has = async (id, w) => { const t = await card(id).innerText(); if (!t.includes(w)) fail(`${name} ${id}: "${w}" missing in ${t}`); };
      await has('BET-DEAD', "2 legs can't win now. It settles as lost at the next results check.");
      await has('BET-DEAD', '8 reb, 20 pts, 32 min, 4 ast (needs 6+)');
      await has('BET-DEAD', '3 threes, 14 pts, 27 min, 4 reb, 0 ast (needs 1+)');
      await has('BET-DEAD', '0 threes, 20 pts');
      await has('BET-DEAD', 'Not playing (DNP): leg should be void');
      await has('BET-STUCK', "the app can't check every leg");
      for (const id of ['BET-DEAD', 'BET-STUCK']) if (await card(id).locator('[data-settle]').count() !== 1) fail(`${name} ${id}: no Mark result`);
      if (await pd.getByText('It settles when the games finish').count()) fail(`${name} lost multi: old wording still shown`);
      await card('BET-DEAD').screenshot({ path: path.join(out, `${name}_LostMulti.png`) });
      await card('BET-DEAD').locator('[data-settle]').click(); await pd.waitForTimeout(300);
      if (!(await pd.locator('#sheet').innerText()).includes('Lost')) fail(`${name} BET-DEAD: can't mark it lost`);
      await pd.goto('http://app.test/?r=3'); await pd.waitForSelector('.ans'); await pd.click('nav >> text=Results'); await pd.waitForTimeout(700);
      await pd.evaluate(() => document.querySelectorAll('details.setg').forEach(d => d.open = true));
      const row = pd.locator('.led[data-bet="B10"]'), rt = await row.innerText();
      if (!rt.includes('check your bookie') || rt.includes('your bet return is due')) fail(`${name} B10: Bet Return reminder wrong: ${rt}`);
      await row.screenshot({ path: path.join(out, `${name}_BetReturn.png`) });
      await pd.close(); }
    // Amend a settled bet: an auto-settled one (has legs) offers only Void and Cashed out.
    { await p.click('nav >> text=Results'); await p.waitForTimeout(800);
      if (await p.locator('[data-setby]').count()) fail(`${name} settled: separate grouping tabs still shown`);
      await p.evaluate(() => document.querySelectorAll('details.setg').forEach(d => d.open = true)); await p.waitForTimeout(200);
      const yt = await p.locator('main').innerText();
      if (!yt.includes('BY BET TYPE') && !yt.includes('By bet type')) fail(`${name} results: no bet type split`);
      if (await p.locator('#weekly').count()) fail(`${name} results: weekly summary shown outside the Week tab`);
      await p.click('[data-period="today"]'); await p.waitForTimeout(200);
      if (!/your legs: today/i.test(await p.locator('main').innerText())) fail(`${name} results: no Today period`);
      await p.click('[data-period="week"]'); await p.waitForTimeout(200);
      if (!(await p.locator('#weekly').count())) fail(`${name} results: no weekly summary`);
      else { await p.locator('#weekly > summary').click(); await p.waitForTimeout(200);
        const wt = await p.locator('#weekly').innerText();
        if (!wt.includes('Your bets') || !wt.includes('Learning')) fail(`${name} weekly: sections missing`);
        await p.screenshot({ path: path.join(out, `${name}_Weekly.png`) });
        await p.locator('#weekly > summary').click(); await p.waitForTimeout(150); }
      await p.click('[data-period="all"]'); await p.waitForTimeout(200);
      // Same short top bar on every tab, and detail rows stay open when the period changes.
      for (const t of ['Today', 'My bets', 'My account', 'Results']) { await p.click(`nav >> text=${t}`); await p.waitForTimeout(250);
        const hd = await p.locator('#top').innerText(); if (!hd.includes('Balance') || !(await p.locator('#top #limit').count()) || (await p.locator('#top').boundingBox()).height > 190) fail(`${name} top bar on ${t}: ${hd}`); }
      await p.click('[data-side="rtype"] > summary'); await p.click('[data-period="month"]'); await p.click('[data-period="all"]'); await p.waitForTimeout(200);
      if (!(await p.locator('[data-side="rtype"][open]').count())) fail(`${name} results: an open detail row closed on a period change`);
      for (const w of ['Desmond Bane Under 21.5 pts · 24 pts', 'Adelaide 36ers 98-91 Perth Wildcats']) if (!yt.includes(w)) fail(`${name} settled legs: "${w}" missing`);
      if ((await p.locator('details.setg').count()) < 1) fail(`${name} settled: no groups`);
      if (!yt.includes('One leg failed: your bet return is due.')) fail(`${name} bet return: due line missing on B8`);
      else { await p.locator('[data-betret="B8"]').click(); await p.waitForTimeout(300);
        if (await p.inputValue('#bamt') !== '5.00' || !(await p.inputValue('#bnote')).includes('B8')) fail(`${name} bet return: bonus form not prefilled`);
        await p.click('#bclose'); await p.waitForTimeout(200); }
      await p.locator('[data-settle="B8"]').click(); await p.waitForTimeout(300);
      const am = await p.locator('#sheet').innerText();
      if (!am.includes('Amend') || am.includes('Won\n') || await p.locator('#sheet [data-r="won"]').count()) fail(`${name} amend: won/lost offered on an auto-settled bet`);
      if (!(await p.locator('#sheet [data-r="void"]').count())) fail(`${name} amend: no void`);
      await p.click('#sno'); await p.waitForTimeout(200); }
    // Good value cards: tick two to make a multi.
      { const p7 = await c.newPage(); await p7.addInitScript(() => { globalThis.__RECENT = true; localStorage.setItem('introSeen', '1'); localStorage.setItem('alertsSeen', '2000'); });
        await p7.goto('http://app.test/?r=2'); await p7.waitForTimeout(4500);
        if (!(await p7.locator('.led[data-bet="B8"]').isVisible())) fail(`${name} recent alert fallback: did not open the settled bet (tab ${await p7.evaluate(() => document.querySelector('#nav .on, #nav [aria-current]')?.dataset.tab)}, sheet ${await p7.locator('#sheet').isVisible()}, seen ${await p7.evaluate(() => localStorage.getItem('alertsSeen'))})`);
        await p7.close(); }
      { const p6 = await c.newPage(); await p6.addInitScript(() => { globalThis.__PBPLACED = true; localStorage.setItem('introSeen', '1'); });
        await p6.goto('http://app.test/'); await p6.waitForTimeout(1800);
        const fs = p6.locator('#funs > summary'); if (await fs.count()) { await fs.first().click(); await p6.waitForTimeout(200); }
        const pp = p6.locator('details.pbplaced');
        if (!(await pp.count())) fail(`${name} placed Power Ball: no expandable card`);
        else { await pp.locator('summary').click(); await p6.waitForTimeout(250);
          const t = await pp.innerText(); if (!t.includes('Detroit Pistons') || !t.includes('Returns')) fail(`${name} placed Power Ball: legs not shown`); }
        await p6.close(); }
    // The fun picks list and the value multi are gone. The fun bet of the day, over/under multi and Power Ball stay.
    for (const old of [false, true]) { const pv = await c.newPage();
      await pv.addInitScript(o => { globalThis.__OLD = o; localStorage.setItem('introSeen', '1'); }, old);
      await pv.goto('http://app.test/'); await pv.waitForTimeout(1500);
      const gone = await pv.locator('[data-vmulti],[data-fmulti],[data-fun],.funtick,details.funlist,#vmwait').count(), txt = await pv.locator('main').textContent();
      if (gone || /value multi|fun picks|fun multi/i.test(txt)) fail(`${name} fun picks list or value multi still on Today`);
      if (!old && (await pv.locator('[data-ou]').count() !== 1 || await pv.locator('[data-tmulti]').count() !== 1 || await pv.locator('#placepb').count() !== 1)) fail(`${name} fun bet of the day, over/under multi or Power Ball missing`);
      // Fun bets follow the 2 hour rule: old over/unders go, the Power Ball says not to bet it yet.
      if (old && (await pv.locator('[data-ou],[data-tmulti]').count() || await pv.locator('#pbwait').count() !== 1 || await pv.locator('#placepb').textContent() !== 'I placed it anyway')) fail(`${name} fun bets with 3 h old prices still offered`);
      if (!old && await pv.locator('#pbwait').count()) fail(`${name} Power Ball: says to wait on a fresh price`);
      if (!old && (await pv.locator('#funs > summary .game').textContent()) !== 'Over/under multi, Power Ball') fail(`${name} fun section line: ${await pv.locator('#funs > summary .game').textContent()}`);
      // Every card with a bet or "I placed" button says when its price was checked and to confirm it with the bookie.
      { const bare = await pv.evaluate(() => [...document.querySelectorAll('main .card')].filter(c => !c.querySelector('.card') && !c.closest('.wait')
          && c.querySelector('[data-place],[data-tmulti],[data-ou],[data-bonus],[data-bonusmulti],[data-bonuspb],#placepb') && !/confirm/i.test(c.querySelector('.pnote')?.textContent || '')).map(c => c.textContent.slice(0, 60)));
        if (bare.length) fail(`${name} price note missing (${old ? 'old' : 'fresh'} prices): ${bare.join(' | ')}`); }
      const ans = await pv.locator('.ans').innerText();
      if (old ? !ans.includes('No bet right now') || await pv.locator('.card.hot').count() : !ans.includes('worth placing now')) fail(`${name} answer line, ${old ? 'old' : 'fresh'} prices: ${ans}`);
      if (await pv.locator('.ans .radar').count() !== (old ? 1 : 0)) fail(`${name} radar: wrong on ${old ? 'a no bet' : 'a bet'} day`);
      await pv.close(); }
    { const p9 = await c.newPage();
      await p9.addInitScript(() => { globalThis.__SG = true; localStorage.setItem('introSeen', '1'); });
      await p9.goto('http://app.test/'); await p9.waitForTimeout(1500);
      await p9.click('#funs > summary'); await p9.waitForTimeout(200);
      await p9.locator('main .gvtick[value="102"]').check(); await p9.locator('main .gvtick[value="52"]').check(); await p9.waitForTimeout(150);
      if ((await p9.locator('#gvmulti').innerText()) !== 'Make a 2-leg same game multi') fail(`${name} same game multi button: ${await p9.locator('#gvmulti').innerText()}`);
      else { await p9.click('#gvmulti'); await p9.waitForTimeout(400);
        if (!(await p9.locator('#multinfo').innerText()).includes("We don't rate same game multis")) fail(`${name} same game multi: no explanation`);
        if (await p9.inputValue('#pp') !== '') fail(`${name} same game multi: price filled in`); }
      await p9.close(); }
    { const ps = await c.newPage(), es = [];   // one slow section must not blank the app
      ps.on('pageerror', e => es.push(e.message));
      await ps.addInitScript(() => { globalThis.__SLOW = 'v_today'; localStorage.setItem('introSeen', '1'); });
      await ps.goto('http://app.test/'); await ps.waitForTimeout(1500);
      const tx = await ps.locator('#app').innerText();
      if (!tx.includes("Couldn't load today's picks just now")) fail(`${name} slow section: no in-place message`);
      if (!tx.includes("Can't check today's picks") || tx.includes('No bet right now')) fail(`${name} slow section: Today still gives an answer`);
      if (tx.includes("Couldn't load your data")) fail(`${name} slow section blanked the app`);
      for (const e of es) fail(`${name} slow section script error: ${e}`);
      await ps.close(); }
    // PointsBet removed after the check (his report 30/12): its prices go, and a bet logs to the bookie he has left.
    { const pg = await c.newPage(), eg = [], f = m => fail(`${name} removed bookie: ${m}`);
      pg.on('pageerror', e => eg.push(e.message));
      await pg.addInitScript(() => { globalThis.__GONE = true; globalThis.__BONUS = []; localStorage.setItem('introSeen', '1'); });
      await pg.goto('http://app.test/'); await pg.waitForTimeout(1500);
      const t = await pg.locator('main').innerText(), hot = pg.locator('main .card.pc.hot');
      if (t.includes('PointsBet')) f('PointsBet still on Today');
      if (await hot.count() !== 1 || !/A\.J\. Green Under[\s\S]*At Sportsbet\s*1\.89/.test(await hot.innerText())) f('wrong bets offered: ' + (await hot.allInnerTexts()).join(' / '));
      await pg.screenshot({ path: path.join(out, `${name}_BookieGone.png`) });
      await pg.click('#other'); await pg.waitForSelector('#lbox'); await pg.waitForTimeout(400);
      const rec = await pg.locator('#lbox').innerText();
      if (!rec.includes('A.J. Green') || /LeBron|Burries/.test(rec)) f('recommended list differs from Today: ' + rec);
      for (const [q, id] of [['lebron', 401], ['burries', 402]]) { await pg.fill('#lq', q); await pg.waitForTimeout(200); await pg.locator(`#lbox input[value="${id}"]`).click(); }
      await pg.click('#lnext'); await pg.waitForTimeout(400);
      if (!(await pg.locator('#pbook').innerText()).startsWith('Sportsbet')) f('bookie not shown as Sportsbet');
      if ((await pg.inputValue('#pp')) !== '') f('a PointsBet price was filled in');
      await pg.screenshot({ path: path.join(out, `${name}_BookieGoneLog.png`) });
      await pg.fill('#pp', '2.31'); await pg.fill('#ps', '2'); await pg.click('#pgo'); await pg.waitForTimeout(500);
      const a = await pg.evaluate(() => globalThis.__lastBet);
      if (!a || a.p_account !== 'sportsbet' || a.p_rec_ids.length !== 2) f('saved wrong: ' + JSON.stringify(a));
      for (const e of eg) f('script error: ' + e);
      await pg.close(); }
    // 31/12: he checked the price in the bookie's app and came back. The app refreshed behind the pop-up, lost the legs he'd
    // searched for, and Save bet did nothing. One leg's game has also started, so it's gone from Today.
    { const pg = await c.newPage(), eg = [], f = m => fail(`${name} save after a refresh: ${m}`);
      pg.on('pageerror', e => eg.push(e.message));
      await pg.addInitScript(() => { globalThis.__GONE = true; localStorage.setItem('introSeen', '1'); });
      await pg.goto('http://app.test/'); await pg.waitForTimeout(1500);
      await pg.click('#other'); await pg.waitForSelector('#lbox'); await pg.waitForTimeout(400);
      for (const [q, id] of [['lebron', 401], ['burries', 402]]) { await pg.fill('#lq', q); await pg.waitForTimeout(200); await pg.locator(`#lbox input[value="${id}"]`).click(); }
      const back = () => pg.evaluate(async () => { const D = globalThis.__D, n = Date.now; D.v_today = D.v_today.filter(r => ![401, 402].includes(r.rec_id));
        Date.now = () => n() + 60e3; document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 3000)); });   // coming back waits about 2 s before it refreshes
      await back(); await pg.click('#lnext'); await pg.waitForTimeout(400);
      if ((await pg.locator('#sheet .sel').innerText()) !== '2-leg multi') f('legs lost before the bet pop-up');
      else { await pg.fill('#pp', '2.31'); await pg.fill('#ps', '2'); await back();
        await pg.click('#pgo'); await pg.waitForTimeout(500);
        const a = await pg.evaluate(() => globalThis.__lastBet);
        if (!a || a.p_bet_type !== 'multi' || a.p_rec_ids.join() !== '401,402') f('not saved: ' + JSON.stringify(a));
        if (await pg.locator('#sheetbg').isVisible()) f('pop-up still open'); }
      for (const e of eg) f('script error: ' + e);
      await pg.close(); }
    // Anything that breaks while saving says so, instead of a button that does nothing.
    { const pg = await c.newPage(), f = m => fail(`${name} save breaks: ${m}`);
      await pg.addInitScript(() => { globalThis.__GONE = true; localStorage.setItem('introSeen', '1'); });
      await pg.goto('http://app.test/'); await pg.waitForTimeout(1500);
      await pg.locator('main .card.pc.hot [data-place]').first().click(); await pg.fill('#ps', '2');
      await pg.evaluate(() => { globalThis.__RPCBOOM = true; });
      await pg.click('#pgo'); await pg.waitForTimeout(300);
      const e = pg.locator('#perr');
      if (!(await e.isVisible()) || !(await e.innerText()).includes('Check My bets')) f('no message shown');
      if (await pg.locator('#pgo').isDisabled()) f('button left off');
      await pg.close(); }
    { const p4 = await c.newPage(), e4 = [];
      p4.on('pageerror', e => e4.push(e.message));
      await p4.addInitScript(() => { globalThis.__GV2 = true; localStorage.setItem('introSeen', '1'); });
      await p4.goto('http://app.test/'); await p4.waitForTimeout(1500);
      await p4.click('#funs > summary'); await p4.waitForTimeout(200);
      if (!(await p4.locator('main').innerText()).includes('CHECK FIRST · late news')) fail(`${name} late news: flag not shown on the card`);
      const ticks = p4.locator("main .gvtick");
      if ((await ticks.count()) < 2) fail(`${name} gv multi: tick boxes missing`);
      else if (!(await p4.locator('#gvmulti').isDisabled())) fail(`${name} gv multi: button on before ticks`);
      else { await ticks.nth(0).check(); await ticks.nth(1).check(); await p4.waitForTimeout(150);
        if ((await p4.locator('#gvmulti').innerText()) !== 'Make a 2-leg multi') fail(`${name} gv multi: ${await p4.locator('#gvmulti').innerText()}`);
        if (await p4.locator('main .card.pc.open').count()) fail(`${name} gv multi: tick opened the card`);
        await p4.screenshot({ path: path.join(out, `${name}_GvTicks.png`) });
        await p4.click('#gvmulti'); await p4.waitForTimeout(400);
        const mi = await p4.locator('#multinfo').innerText();
        if (!mi.includes('2 legs')) fail(`${name} gv multi sheet: ${mi}`);
        if (await p4.inputValue('#ps') !== '0.95') fail(`${name} gv multi stake: ${await p4.inputValue('#ps')}`);
        if ((await p4.locator('#pnudge').innerText()).includes('Big stake')) fail(`${name} multi warning shown on a small stake`);
        await p4.fill('#ps', '20'); await p4.waitForTimeout(100);
        if (!(await p4.locator('#pnudge').innerText()).includes('Big stake for a multi')) fail(`${name} multi warning missing on $20`);
        await p4.click('#pno'); await p4.waitForTimeout(200); }
      if (e4.length) fail(`${name} gv page errors: ${e4.join(' | ')}`);
      await p4.close(); }
    // A phone alert whose pick has gone opens the bell on that alert; a settled alert goes to the bet in Results.
    { const p5 = await c.newPage(), e5 = [];
      p5.on('pageerror', e => e5.push(e.message));
      await p5.addInitScript(() => localStorage.setItem('introSeen', '1'));
      await p5.goto('http://app.test/#alert=good_value%3A90'); await p5.waitForTimeout(1800);
      if (!(await p5.locator('#sheet .alfocus').count())) fail(`${name} alert tap: gone pick didn't open the bell on it`);
      else if (!(await p5.locator('#sheet .alfocus').innerText()).toLowerCase().includes('gone')) fail(`${name} alert tap: no reason shown`);
      await p5.screenshot({ path: path.join(out, `${name}_AlertGone.png`) });
      await p5.goto('http://app.test/?r=2#alert=settled%3AB8'); await p5.waitForTimeout(1800);
      if (!(await p5.locator('.led[data-bet="B8"]').isVisible())) fail(`${name} settled alert: bet not shown`);
      await p5.screenshot({ path: path.join(out, `${name}_AlertSettled.png`) });
      if (e5.length) fail(`${name} alert tap errors: ${e5.join(' | ')}`);
      await p5.close(); }
    // Signed out: the sign-in screen, with no sign-up button and a working password reset.
    { const p3 = await c.newPage(), e3 = [];
      p3.on('pageerror', e => e3.push(e.message));
      await p3.addInitScript(() => { globalThis.__NOAUTH = true; });
      await p3.goto('http://app.test/'); await p3.waitForTimeout(1200);
      const t = (await p3.locator('body').innerText()).toLowerCase();
      if (!t.includes('forgot password') || t.includes('create my account')) fail(`${name} sign-in: wrong buttons`);
      await p3.fill('#em', 'a@b.c'); await p3.click('#fp'); await p3.waitForTimeout(300);
      if (!(await p3.locator('#er').innerText()).includes('reset link')) fail(`${name} sign-in: reset message missing`);
      await p3.screenshot({ path: path.join(out, `${name}_SignIn.png`) });
      if (e3.length) fail(`${name} sign-in: ${e3.join('; ')}`);
      await p3.close(); }
    // Pop-ups: title, close button and main button are on screen without scrolling, and the close button works.
    { await p.click('nav >> text=My account'); await p.locator('#alimit').click(); await p.waitForTimeout(250);
      const H = p.viewportSize().height; await p.evaluate(() => { document.querySelector('#sheet').style.maxHeight = '300px'; });
      for (const s of ['.shead .sel', '.shead #lno', '.sfoot #lgo']) { const b = await p.locator('#sheet ' + s).boundingBox(); if (!b || b.y < 0 || b.y + b.height > H) fail(`${name} pop-up: ${s} not in view`); }
      await p.evaluate(() => { document.querySelector('#sheet').style.maxHeight = ''; });
      await p.click('#lno'); if (await p.locator('#sheetbg').isVisible()) fail(`${name} pop-up: close button didn't close it`);
      await p.click('nav >> text=Today'); await p.waitForTimeout(250); }
    // Log a bet: search, tick two legs, Next opens the log sheet as a multi with the price filled.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(1000);
      await p.click('#other'); await p.waitForTimeout(500);
      await p.fill('#lq', 'celtics over 221.5'); await p.waitForTimeout(200);
      if ((await p.locator('#lbox input').count()) !== 1) fail(`${name} log search: total not found by team + over + line`);
      await p.fill('#lq', 'celtics'); await p.waitForTimeout(200);
      const n = await p.locator('#lbox input').count();
      if (n < 2) fail(`${name} log search: expected 2+ Celtics lines, got ${n}`);
      await p.locator('#lbox input').nth(0).check(); await p.waitForTimeout(150);
      await p.fill('#lq', 'kings'); await p.waitForTimeout(200);
      await p.locator('#lbox input').nth(1).check(); await p.waitForTimeout(150);
      await p.fill('#lq', 'jazz'); await p.waitForTimeout(200);
      await p.locator('#lbox input').nth(2).check(); await p.waitForTimeout(150);
      if (!(await p.locator('#lsel').innerText()).includes('3 legs')) fail(`${name} log search: legs not counted: ` + await p.locator('#lsel').innerText());
      await p.screenshot({ path: path.join(out, `${name}_LogSearch.png`) });
      await p.click('#lnext'); await p.waitForTimeout(400);
      if (!(await p.locator('#tmulti').getAttribute('class')).includes('primary')) fail(`${name} log search: not set to multi`);
      if (!(await p.locator('#multinfo').innerText()).includes('3 legs')) fail(`${name} log search: multi info missing: ` + await p.locator('#multinfo').innerText());
      if (!(parseFloat(await p.locator('#pp').inputValue()) > 2)) fail(`${name} log search: multi price not filled`);
      // Every leg is listed with a tick, the first one too, and only the pop-up itself scrolls (his report 27/12).
      if (await p.locator('#legwrap label:visible input:checked').count() !== 3 || await p.locator('#sheet .sel').innerText() !== '3-leg multi') fail(`${name} log multi: not every leg listed, or not named by its legs`);
      await p.fill('#legq', 'e'); await p.waitForTimeout(150);
      const inner = await p.locator('#legwrap, #legwrap *').evaluateAll(xs => xs.filter(x => x.tagName !== 'INPUT' && /auto|scroll/.test(getComputedStyle(x).overflowY)).length);
      if (inner || await p.locator('#legbox label:visible input:not(:checked)').count() > 8) fail(`${name} log multi: legs scroll on their own, or a search shows more than 8`);
      await p.fill('#legq', ''); await p.waitForTimeout(150);
      await p.screenshot({ path: path.join(out, `${name}_LogMulti.png`) });
      await p.click('#pno'); await p.waitForTimeout(200);
      // From a pick card: Multi, search and tick two more legs.
      if (!(await p.locator('main .pc.open').count())) { await p.locator('main .card.pc .more-t').first().click(); await p.waitForTimeout(250); }
      await p.locator('main .pc.open [data-place]').first().click(); await p.waitForTimeout(400);
      await p.click('#tmulti'); await p.waitForTimeout(200);
      await p.fill('#legq', 'bulls'); await p.waitForTimeout(150);
      await p.locator('#legbox label:visible input').first().check(); await p.waitForTimeout(150);
      await p.fill('#legq', 'celtics'); await p.waitForTimeout(150);
      await p.locator('#legbox label:visible input:not(:checked)').first().check(); await p.waitForTimeout(150);
      const mi = await p.locator('#multinfo').innerText();
      if (!mi.includes('3 legs')) fail(`${name} card multi: ${mi}`);
      await p.screenshot({ path: path.join(out, `${name}_CardMulti.png`) });
      await p.click('#pno'); await p.waitForTimeout(200); }
    // Good value card: the bookie link shows without opening Details.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(900);
      const gv = p.locator('.card.pc.hot').first();
      if (!(await gv.count()) || !(await gv.locator('a.openbk2').isVisible()) || !(await gv.locator('[data-place]').isVisible())) fail(`${name} GV card: bookie link or I placed it hidden on the closed card`);
      if (await p.locator('.card.pc.wait .grid3').count()) fail(`${name} waiting card: shows a stake`); }
    // Late news on an open bet: listed under the bell, and tapping it (there or on the phone) lands on that bet.
    { const pn = await c.newPage(), en = [];
      pn.on('pageerror', e => en.push(e.message));
      await pn.addInitScript(() => { globalThis.__NEWSALERT = true; localStorage.setItem('introSeen', '1'); });
      const onBet = () => pn.locator('.card.flash[data-open="BET-PBX"]').isVisible();
      await pn.goto('http://app.test/#alert=' + encodeURIComponent('news_leg:1|team|x')); await pn.waitForTimeout(1800);
      if (!(await onBet())) fail(`${name} bet news alert: tap didn't land on the bet`);
      await pn.goto('http://app.test/?r=2'); await pn.waitForTimeout(1500);
      await pn.click('#bell'); await pn.waitForTimeout(400);
      const rows = pn.locator('#sheet .alrow');
      if (await rows.count() !== 2) fail(`${name} bell: bet news alerts not listed`);
      else if (!(await rows.nth(1).innerText()).includes('that bet has settled')) fail(`${name} bell: settled bet's news has no reason`);
      await pn.screenshot({ path: path.join(out, `${name}_BellNews.png`) });
      await rows.nth(0).click(); await pn.waitForTimeout(600);
      if (!(await onBet())) fail(`${name} bell: bet news row didn't open the bet`);
      if (en.length) fail(`${name} bet news errors: ${en.join(' | ')}`);
      await pn.evaluate(() => localStorage.removeItem('alertsSeen')); await pn.close(); }
    // The daily over/under alert: Today keeps the pick that was sent, and tapping the alert lands on it.
    { const po = await c.newPage(); await po.addInitScript(() => { globalThis.__OUALERT = true; localStorage.setItem('introSeen', '1'); });
      await po.goto('http://app.test/#alert=funpick%3Ax'); await po.waitForTimeout(2000);
      if (!(await po.locator('#ou').innerText()).includes('Over 221.5 points')) fail(`${name} over/under alert: Today shows another pick`);
      if (await po.locator('#sheetbg').isVisible() || !(await po.locator('#ou.flash[open]').count())) fail(`${name} over/under alert: tap didn't land on it`);
      await po.evaluate(() => localStorage.removeItem('alertsSeen')); await po.close(); }
    // Sharp markets behind each pick, and the warning when the best bookie doesn't hold the stake.
    for (const poor of ['', 'next', 'low']) { const pk = await c.newPage(); pk.on('pageerror', e => errs.push(e.message));
      await pk.addInitScript(v => { globalThis.__POOR = v; localStorage.setItem('introSeen', '1'); }, poor);
      await pk.goto('http://app.test/'); await pk.waitForTimeout(1500);
      const card = t => pk.locator('main .card.pc.hot', { hasText: t }), tas = card('Tasmania'), tx = await tas.innerText();
      if (!tx.includes('Backed by 2 sharp markets: Pinnacle and Betfair.') || !(await card('Brisbane').innerText()).includes('Backed by 1 sharp market: Pinnacle.')) fail(`${name} sharp markets: not on the cards`);
      const btn = tas.locator('.cashn [data-place]');
      if (!poor && await pk.locator('.cashn').count()) fail(`${name} cash warning: shown with enough cash`);
      if (poor && !tx.includes('Not enough cash at Sportsbet: $1.00 there')) fail(`${name} cash warning (${poor}): missing`);
      if (poor === 'low' && (await btn.count() || !tx.includes('None of your other bookies'))) fail(`${name} cash warning: offers a price below the lowest to accept`);
      if (poor === 'next') {
        const bet = Number((await tas.locator('.grid3 b').first().innerText()).replace('$', '')), n = Number(await btn.getAttribute('data-stake'));
        if (!tx.includes('Next best is 1.91 at PointsBet') || !(n > 0 && n < bet)) fail(`${name} cash warning: next best wrong, stake ${n} of ${bet}: ${tx}`);
        await tas.scrollIntoViewIfNeeded(); await pk.screenshot({ path: path.join(out, `${name}_CashWarn.png`) });
        await btn.click(); await pk.waitForTimeout(400);
        if (await pk.inputValue('#pa') !== 'pointsbetau' || await pk.inputValue('#pp') !== '1.91' || Number(await pk.inputValue('#ps')) !== n) fail(`${name} cash warning: log sheet has ${await pk.inputValue('#pa')} ${await pk.inputValue('#pp')} ${await pk.inputValue('#ps')}`); }
      await pk.close(); }
    // Loss limit reached: says so, and shows no picks or over/under.
    { const pl = await c.newPage(); await pl.addInitScript(() => { globalThis.__LIMIT = true; localStorage.setItem('introSeen', '1'); });
      await pl.goto('http://app.test/'); await pl.waitForTimeout(1500);
      if (!(await pl.locator('.ans').innerText()).includes('No bets: loss limit reached') || await pl.locator('main .card.pc').count() || await pl.locator('#ou').count()) fail(`${name} loss limit: picks still shown`);
      const left = await pl.locator('main .bonusd, main .oud, main #funs, main #placepb, main .openbk2, main [data-place]').count(), tx = await pl.locator('main').innerText();
      if (left || /bonus bets|fun bet|power ball/i.test(tx)) fail(`${name} loss limit: bonus ideas or fun bets still shown`);
      if (!(await pl.locator('#seebets').count())) fail(`${name} loss limit: running bets line gone`);
      await pl.screenshot({ path: path.join(out, `${name}_LimitReached.png`) });
      await pl.click('#other'); await pl.waitForSelector('#lbox', { timeout: 5000 }); await pl.waitForTimeout(400);
      if (/Good value/.test(await pl.locator('#lbox').innerText())) fail(`${name} loss limit: the search still recommends picks`);
      await pl.click('#lno'); await pl.waitForTimeout(200);
      await pl.click('#bell'); await pl.waitForTimeout(400);
      if (!(await pl.locator('#sheet').innerText()).includes('off until the 1st: loss limit reached')) fail(`${name} loss limit: the bell still offers the Power Ball`);
      await pl.close(); }
    // Loss limit in My account: his real result (not the stop point), what open bets could change, and off until the 1st even after a win.
    for (const [nm, v, acc, ans] of [
      ['past', { used: 171.98, month_pl: -130.54, peak_pl: 41.44, pending_limit: 200, pending_from: '2026-12-31T13:00:00Z', reached: true },
        ['Reached. No suggestions until the 1st', '-$130.54', '-$58.56', '+$41.44', ': $200.00', "2 open bets don't count yet", 'If they all lose', '-$135.54', 'either way'], "you're at -$130.54 this month, $71.98 past the stop point of -$58.56"],
      ['won back', { used: 40, month_pl: 1.44, peak_pl: 41.44, reached: true }, ['Reached. No suggestions until the 1st', '+$1.44', "even though you're above it now"], "you're at +$1.44 this month. You dropped to your stop point earlier"],
      ['room', { used: 29.3, month_pl: -29.3, peak_pl: 0, reached: false }, ['$70.70 left before suggestions stop', '-$29.30', '-$100.00', 'below $0, where the month started'], null]]) {
      const pl = await c.newPage(); pl.on('pageerror', e => errs.push(e.message)); await pl.addInitScript(v => { globalThis.__LIMVIEW = v; localStorage.setItem('introSeen', '1'); }, v);
      await pl.goto('http://app.test/'); await pl.waitForSelector('.ans');
      const at = await pl.locator('.ans').innerText();
      if (ans ? !at.toLowerCase().includes(ans.toLowerCase()) || !at.includes('No bets: loss limit reached') || await pl.locator('main .card.pc').count() : at.includes('loss limit reached')) fail(`${name} loss limit ${nm}: Today says "${at}"`);
      await pl.click('nav >> text=My account'); await pl.waitForSelector('#limcard');
      const ac = await pl.locator('#limcard').innerText();
      for (const w of acc) if (!ac.includes(w)) fail(`${name} loss limit ${nm}: "${w}" missing from My account`);
      await pl.waitForTimeout(500); await pl.locator('#limcard').scrollIntoViewIfNeeded(); await pl.screenshot({ path: path.join(out, `${name}_Limit_${nm.replace(' ', '_')}.png`) });
      await pl.close(); }
    // Change: this month and the next are set apart. This month can't go up, and lowering it past the drop so far asks first.
    { const pl = await c.newPage(); pl.on('pageerror', e => errs.push(e.message));
      await pl.addInitScript(() => { globalThis.__LIMVIEW = { limit_amount: 500, used: 171.98, month_pl: -130.54, peak_pl: 41.44, pending_limit: 200, pending_from: '2026-12-31T13:00:00Z', reached: false }; localStorage.setItem('introSeen', '1'); });
      await pl.goto('http://app.test/'); await pl.waitForSelector('.ans'); await pl.click('nav >> text=My account'); await pl.waitForSelector('#limcard');
      const nx = await pl.locator('#limnext').innerText(); if (!/^\w+: \$500\.00 · From 1 \w+: \$200\.00$/.test(nx)) fail(`${name} limit months: card says "${nx}"`);
      const set = async (x, y, taps = 1) => { await pl.evaluate(() => { globalThis.__lastLim = null; }); if (!await pl.locator('#la').isVisible()) await pl.click('#alimit'); await pl.fill('#la', x); await pl.fill('#lb', y); for (let i = 0; i < taps; i++) await pl.click('#lgo'); await pl.waitForTimeout(500);
        return { sent: JSON.stringify(await pl.evaluate(() => globalThis.__lastLim)), err: await pl.locator('#lerr').isVisible() ? await pl.locator('#lerr').innerText() : '' }; };
      await pl.click('#alimit'); await pl.waitForTimeout(400); await pl.screenshot({ path: path.join(out, `${name}_LimitChange.png`) });
      for (const [x, y, taps, sent, er] of [['600', '200', 1, 'null', 'can only go down'], ['150', '200', 1, 'null', 'stops suggestions until 1'], ['', '200', 1, 'null', 'Enter an amount'],
        ['500', '100', 1, '{"p_this":null,"p_next":100}', ''], ['500', '900', 1, '{"p_this":null,"p_next":900}', ''], ['300', '200', 1, '{"p_this":300,"p_next":null}', ''], ['150', '200', 2, '{"p_this":150,"p_next":null}', '']]) {
        const r = await set(x, y, taps); if (r.sent !== sent || (er ? !r.err.includes(er) : r.err)) fail(`${name} limit change ${x}/${y}: sent ${r.sent}, said "${r.err}"`); }
      await pl.close(); }
    // Open bets use up what's left of the loss limit: the over/under says so, and the closed section doesn't list a multi it can't show.
    { const pt = await c.newPage(); await pt.addInitScript(() => { globalThis.__TIGHT = true; localStorage.setItem('introSeen', '1'); });
      await pt.goto('http://app.test/'); await pt.waitForTimeout(1500);
      if (!(await pt.locator('#oulimit').count())) fail(`${name} limit used by open bets: over/under card gives no reason`);
      const at = await pt.locator('.ans').innerText();
      if (!at.includes('No bet right now') || !at.includes('You have $1.00 left before your loss limit') || !/\$[1-9][0-9.]* riding on open bets/.test(at)) fail(`${name} limit used by open bets: top line says "${at}"`);
      if (await pt.locator('details.nostk[open]').count() || !/good value picks?, no stake/.test(await pt.locator('details.nostk > summary').innerText())) fail(`${name} limit used by open bets: good value picks not in one closed line`);
      await pt.screenshot({ path: path.join(out, `${name}_NoStakeTop.png`) });
      await pt.click('details.nostk > summary'); await pt.click('#funs > summary'); await pt.waitForTimeout(200);
      const bad = await pt.locator('main .openbk2:visible, main .gvtick, main #placepb, main #mkmulti, main [data-tmulti]').count();
      if (bad || (await pt.locator('main').innerText()).includes('$0\n')) fail(`${name} limit used by open bets: ${bad} bet buttons still shown`);
      await pt.locator('#funs').scrollIntoViewIfNeeded(); await pt.waitForTimeout(700); await pt.screenshot({ path: path.join(out, `${name}_NoStakeFun.png`) });
      if (/over\/under multi/i.test(await pt.locator('#funs > summary').innerText())) fail(`${name} limit used by open bets: closed section lists the over/under multi`);
      await pt.locator('#oulimit').scrollIntoViewIfNeeded(); await pt.screenshot({ path: path.join(out, `${name}_LimitTight.png`) });
      await logAnyMulti(pt, name, true);
      await pt.close(); }
    // An open multi on the other side: fun bets skip that side, Good value shows a note, logging it warns but still saves.
    { const sug = pg => pg.evaluate(() => [...document.querySelectorAll('main [data-ou],main [data-tmulti],main [data-bonus],main [data-bonusmulti]')]
        .flatMap(e => [e.dataset.ou, e.dataset.tmulti, e.dataset.bonus, e.dataset.bonusmulti].filter(Boolean).join(',').split(',')));
      const seen = {};
      for (const on of [false, true]) {
        const pc = await c.newPage(); await pc.addInitScript(v => { if (v) globalThis.__CLASH = true; localStorage.setItem('introSeen', '1'); }, on);
        await pc.goto('http://app.test/'); await pc.waitForTimeout(1500);
        seen[on] = await sug(pc);
        if (await pc.locator('#pbclash').count() !== (on ? 1 : 0) || await pc.locator('#placepb').count() !== (on ? 0 : 1)) fail(`${name} opposite side (${on}): Power Ball wrong`);
        if (await pc.locator('main .card.pc [data-clash]').count() !== (on ? 1 : 0)) fail(`${name} opposite side (${on}): Good value note wrong`);
        if (on) {
          const card = pc.locator('main .card.pc', { hasText: 'Tasmania JackJumpers' });
          if (!(await card.innerText()).includes('Goes against your open bet: New Zealand Breakers in your 4-leg multi ($10.00).')) fail(`${name} opposite side: note says "${await card.innerText()}"`);
          await pc.screenshot({ path: path.join(out, `${name}_Clash.png`) });
          await card.locator('[data-place]').first().click(); await pc.waitForTimeout(300);
          if (!(await pc.locator('#pclash').innerText()).includes('goes against your open bet')) fail(`${name} opposite side: no warning when logging`);
          await pc.locator('#pclash').scrollIntoViewIfNeeded(); await pc.screenshot({ path: path.join(out, `${name}_ClashLog.png`) });
          await pc.click('#pgo'); await pc.waitForTimeout(600);
          if (!(await pc.evaluate(() => globalThis.__lastBet))) fail(`${name} opposite side: warning blocked the save`);
        } else { await pc.locator('main [data-place]').first().click(); await pc.waitForTimeout(300);
          if ((await pc.locator('#pclash').innerText()).trim()) fail(`${name} opposite side: warning with nothing to warn about`); }
        await pc.evaluate(() => localStorage.removeItem('justPlaced')); await pc.close();
      }
      for (const id of ['302']) { if (!seen.false.includes(id)) fail(`${name} opposite side: test pick ${id} isn't suggested without the open bet`);
        if (seen.true.includes(id)) fail(`${name} opposite side: ${id} still suggested`); } }
    // Could win and Total back: a bonus bet pays winnings only, a multi with a lost leg pays nothing, and only one of two opposite bets counts.
    for (const [mode, win, back, note] of [['plain', '+$0.10', '$5.10', 'If the other open bet wins. 1 bet has already lost a leg'], ['split', '+$25.70', '$45.70', "can't win together"], ['lines', '+$38.35', '$58.35', 'if the other 3 open bets win']]) {
      const pw = await c.newPage(); await pw.addInitScript(v => { globalThis.__WIN = v; localStorage.setItem('introSeen', '1'); }, mode);
      await pw.goto('http://app.test/'); await pw.waitForTimeout(1200); await pw.click('nav >> text=My bets'); await pw.waitForTimeout(1300);
      const got = [await pw.locator('#couldwin b').innerText(), await pw.locator('#totalback b').innerText(), await pw.locator('#bestcase').innerText()];
      if (got[0] !== win || got[1] !== back || !got[2].includes(note)) fail(`${name} best case (${mode}): shows ${got.join(' / ')}`);
      if (mode === 'split') await pw.screenshot({ path: path.join(out, `${name}_BestCase.png`) });
      await pw.close(); }
    // A price check that has run is no longer "due any minute" (8:59 AM, NBA first game 11:10, scheduled 8:20).
    for (const [at, want] of [['2026-12-23T19:20:00Z', 'A price check is due any minute (NBA).'], ['2026-12-23T21:57:00Z', 'Next price check: about 10 am (NBA player points).']]) {
      const pc = await c.newPage(); await pc.addInitScript(at => { globalThis.__CHECK = at; localStorage.setItem('introSeen', '1');
        // Move this page's clock only: Playwright's own clock would change every page in the test.
        const D = Date, off = D.parse('2026-12-23T21:59:00Z') - D.now();
        globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, at);
      await pc.goto('http://app.test/'); await pc.waitForSelector('.ans');
      const got = await pc.locator('.ans').innerText();
      if (!got.includes(want)) fail(`${name} price check, priced ${at}: "${got}"`);
      await pc.close(); }
    // Today left open (Sydney, 26 Dec): a 1 PM game priced at 10:35 AM. The bet goes by itself once the price is 2 hours old, with no check
    // left to promise, and goes again once the game starts. A player points pick isn't promised a game line check either.
    { const cg = await b.newContext(opt); await routes(cg); const pg = await cg.newPage(); pg.on('pageerror', e => errs.push(e.message));
      await pg.clock.install({ time: new Date('2026-12-26T00:30:00Z') });
      await pg.addInitScript(() => { globalThis.__EXPIRE = true; localStorage.setItem('introSeen', '1'); localStorage.setItem('seenWins', '["zzz"]'); });
      await pg.goto('http://app.test/'); await pg.waitForSelector('.ans'); const txt = () => pg.locator('main').innerText();
      if (!(await txt()).includes('1 bet worth placing now')) fail(`${name} left open: no bets at the start: ${(await txt()).slice(0, 300)}`);
      await pg.locator('.card.pc .more-t').first().click(); await pg.clock.runFor(10 * 60e3);
      if (!(await txt()).includes('checked 1 h ago')) fail(`${name} left open: price age didn't move`);
      if (!(await pg.locator('.card.pc.open').count())) fail(`${name} left open: the open card closed`);
      await pg.clock.runFor(65 * 60e3); if (await pg.locator('details.waitl[open]').count()) fail(`${name} left open: old prices not in a closed row`);
      await pg.click('details.waitl > summary'); await pg.clock.runFor(100); let x = await txt();
      if (x.includes('worth placing now') || !x.includes("1 pick's price is too old, with no check left before the game") || !x.includes('No more checks before this game, so skip it') || x.includes('We check again')) fail(`${name} left open: 12:45 PM shows ${x.slice(0, 400)}`);
      await pg.clock.runFor(20 * 60e3); x = await txt();
      if (x.includes('A Team to win')) fail(`${name} left open: a started game still shows`);
      await cg.close(); }
    // The sharp price behind a pick was already 1 h 40 min old at our check 30 minutes ago: it's past 2 hours, so no bet.
    { const pg = await c.newPage(); await pg.addInitScript(() => { globalThis.__SHARPOLD = true; localStorage.setItem('introSeen', '1'); }); await pg.goto('http://app.test/'); await pg.waitForSelector('.ans');
      const t = await pg.locator('main').textContent();
      if (await pg.locator('.card.hot', { hasText: 'Tasmania' }).count() || !t.includes('the sharp price behind it is 2 h old')) fail(`${name} old sharp price: still a bet`);
      if (!(await pg.locator('.card.hot', { hasText: 'Brisbane' }).innerText()).includes('ENDS SOON')) fail(`${name} sharp price nearly 2 h old: no "ends soon"`);
      await pg.close(); }
    // One bet per game: the best pick shows with the other in its details; hiding it brings the other up; a single on the game stops both.
    { const pg = await c.newPage(); await pg.addInitScript(() => { globalThis.__SG = true; localStorage.setItem('introSeen', '1'); }); await pg.goto('http://app.test/'); await pg.waitForSelector('.ans');
      const hot = pg.locator('.card.hot', { hasText: 'Brisbane Bullets' }), ans = () => pg.locator('.ans').innerText();
      if (await hot.count() !== 1 || !(await ans()).includes('2 bets worth placing now')) fail(`${name} one per game: ${await hot.count()} cards for one game, "${await ans()}"`);
      await hot.locator('.more-t').click(); const t = await hot.innerText();
      if (!t.includes('Also good value in this game') || !t.includes('Over 180.5 points')) fail(`${name} one per game: the other pick isn't in the details`);
      await pg.screenshot({ path: path.join(out, `${name}_OnePerGame.png`), fullPage: true });
      const first = await hot.getAttribute('data-rec'), other = await hot.getAttribute('data-alts');
      await hot.locator('[data-dismiss]').click(); await pg.waitForTimeout(700);
      if (!(await pg.locator(`.card.hot[data-rec="${other}"]`).count())) fail(`${name} one per game: hiding the first doesn't show the next`);
      await pg.click('#unhide'); await pg.waitForTimeout(400);
      await pg.locator(`.card.hot[data-rec="${first}"] .acts2 [data-place]`).click(); await pg.click('#pgo'); await pg.waitForTimeout(1200);
      if (await hot.count() || !(await pg.locator('details.hadbet > summary').innerText()).includes("1 more in a game you've already bet on")) fail(`${name} one per game: the second pick is still suggested after betting the first`);
      await pg.evaluate(() => localStorage.removeItem('justPlaced')); await pg.close(); }
    // An alert for the pick that isn't shown lands on its game's card.
    { const pg = await c.newPage(); await pg.addInitScript(() => { globalThis.__SG = true; localStorage.setItem('introSeen', '1'); });
      const id = await (async () => { await pg.goto('http://app.test/'); await pg.waitForSelector('.ans'); return pg.locator('.card.hot[data-alts]').getAttribute('data-alts'); })();
      await pg.goto('http://app.test/?r=3#alert=good_value%3A' + id); await pg.waitForTimeout(1800);
      if (!(await pg.locator('.card.hot.flash.open', { hasText: 'Brisbane Bullets' }).count())) fail(`${name} one per game: the alert didn't land on the game's card`);
      await pg.goto('http://app.test/?r=4#alert=good_value%3A1'); await pg.waitForTimeout(1800);
      if (!(await pg.locator('details.waitl[open] .card.flash').count())) fail(`${name} old price alert: the closed row didn't open`);
      await pg.evaluate(() => localStorage.removeItem('alertsSeen')); await pg.close(); }
    // Cash a cent below zero is a rounding gap: $0.00 and no share of cash. A bigger gap stays and asks for an update.
    for (const cash of [-0.01, -4.2]) { const pg = await c.newPage(); await pg.addInitScript(v => { globalThis.__CASH = v; localStorage.setItem('introSeen', '1'); }, cash); await pg.goto('http://app.test/'); await pg.waitForSelector('.ans');
      await pg.click('nav >> text=My account'); await pg.waitForSelector('.acct'); await pg.waitForTimeout(500); const t = await pg.locator('main').innerText(), small = cash > -1;
      if (/% of cash/.test(t) || await pg.locator('.cashbar').count() || t.includes('-$0.01') || t.includes('-$4.20') === small || t.includes("can't be below zero") === small) fail(`${name} cash ${cash}: ${t.slice(0, 500)}`);
      await pg.screenshot({ path: path.join(out, `${name}_Cash${small ? 'Cent' : 'Gap'}.png`), fullPage: true });
      await pg.close(); }
    // $1.50 of the loss limit is left with two Good value bets: together they stay inside it.
    { const pr = await c.newPage(); await pr.addInitScript(() => { globalThis.__ROOM = true; localStorage.setItem('introSeen', '1'); }); await pr.goto('http://app.test/'); await pr.waitForSelector('.ans');
      const st = (await pr.locator('.card.hot .grid3 div:first-child b').allInnerTexts()).map(x => Number(x.replace('$', ''))), sum = st.reduce((a, v) => a + v, 0);
      if (!st.length || sum > 1.5 + 1e-9) fail(`${name} shared limit: stakes ${st} go over $1.50`);
      if (await pr.locator('#ou').count()) fail(`${name} shared limit: over/under still has a stake`);
      // Logging a bet under the lowest price warns, and still saves.
      await pr.locator('.card.hot [data-place]').first().click(); await pr.fill('#pp', '1.5');
      if (!(await pr.locator('#plow').innerText()).includes('below the lowest price to accept')) fail(`${name} low price: no warning`);
      await pr.click('#paybonus'); if (await pr.locator('#plow').innerText()) fail(`${name} low price: warns on a bonus bet`);
      await pr.click('#paycash'); await pr.fill('#pp', '3'); if (await pr.locator('#plow').innerText()) fail(`${name} low price: warns on a good price`);
      await pr.fill('#pp', '1.5'); await pr.click('#pgo'); await pr.waitForTimeout(500);
      if (!(await pr.evaluate(() => globalThis.__lastBet && globalThis.__lastBet.p_price === 1.5))) fail(`${name} low price: didn't save`);
      await pr.close(); }
    // A newer version on the site: refreshing loads it, coming back to the app loads it once, but never over an open sheet.
    { const swv = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/CACHE = "([^"]+)"/)[1];
      if (!fs.readFileSync(path.join(root, 'app.js'), 'utf8').includes(`APP_V = "${swv}"`)) fail(`${name} APP_V in app.js and CACHE in sw.js differ`);
      const pv = await c.newPage(); await pv.addInitScript(() => localStorage.setItem('introSeen', '1')); await pv.goto('http://app.test/'); await pv.waitForSelector('.ans');
      const mark = () => pv.evaluate(() => { window.__same = 1; }), wake = () => pv.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
      const same = async () => { await pv.waitForTimeout(5000);   // the wake-up handler waits a moment for a tapped alert first
        return pv.evaluate(() => !!window.__same); };
      const pull = () => pv.evaluate(() => { const ev = (t, y) => { const e = new Event(t); e.touches = [{ clientX: 0, clientY: y }]; e.changedTouches = e.touches; window.dispatchEvent(e); };
        document.querySelector('#app').scrollTop = 0; ev('touchstart', 100); ev('touchmove', 250); ev('touchend', 250); });
      await mark(); await pull(); if (!await same()) fail(`${name} update: reloads when already on the newest version`);
      await pv.route('http://app.test/sw.js', r => r.fulfill({ contentType: 'application/javascript', body: 'const CACHE = "edge-v9999";' }));
      await pv.click('#settings'); await wake(); if (!await same()) fail(`${name} update: reloads over an open sheet`);
      await pv.click('#sclose'); await wake(); if (await same()) fail(`${name} update: coming back to the app kept the old version`);
      await pv.waitForSelector('.ans');
      await mark(); await wake(); if (!await same()) fail(`${name} update: keeps reloading for the same version`);
      await pull(); if (await same()) fail(`${name} update: pull to refresh kept the old version`);
      await pv.close(); }
    // The daily over/under is logged as a $2 single; running bets open My bets.
    { if (!(await p.locator('#ou[open]').count())) await p.click('#ou > summary'); await p.click('#ou [data-ou]'); await p.waitForTimeout(400);
      if (await p.inputValue('#ps') !== '2.00' || await p.inputValue('#pp') !== '1.95') fail(`${name} over/under: sheet has ${await p.inputValue('#ps')} at ${await p.inputValue('#pp')}`);
      await p.click('#pno'); await p.waitForTimeout(200);
      await p.click('#seebets'); await p.waitForTimeout(400);
      if (!(await p.locator('nav button.on').innerText()).includes('My bets')) fail(`${name} running bets line: didn't open My bets`);
      await p.click('nav >> text=Today'); await p.waitForTimeout(700); }
    // Build a multi: recommended picks listed to tick, Next opens the log sheet as a multi.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(900);
      if (!(await p.locator('#funs[open]').count())) { await p.click('#funs > summary'); await p.waitForTimeout(200); }
      if (!(await p.locator('#mkmulti').count())) fail(`${name} build multi: no button`);
      else { await p.click('#mkmulti'); await p.waitForSelector('#lbox', { timeout: 5000 }); await p.waitForTimeout(400);
        const st = await p.locator('#sheet').innerText();
        if (!st.toLowerCase().includes('recommended') || !st.includes('Good value')) fail(`${name} build multi: no recommended list`);
        const boxes = p.locator('#lbox input[type=checkbox]');
        await boxes.nth(0).click(); await p.waitForTimeout(150); await p.locator('#lbox input[type=checkbox]:not(:checked)').first().click(); await p.waitForTimeout(150);
        await p.screenshot({ path: path.join(out, `${name}_BuildMulti.png`) });
        await p.click('#lnext'); await p.waitForTimeout(400);
        const mi = await p.locator('#multinfo').innerText();
        if (!mi.includes('2 legs')) fail(`${name} build multi: ${mi}`);
        await p.click('#pno'); await p.waitForTimeout(200); } }
    // Saving a bet stays on the same tab; the bet moves to My bets.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(900);
      const gv = p.locator('main .card.pc.hot').first();
      if (!(await gv.getAttribute('class')).includes('open')) { await gv.locator('.more-t').click(); await p.waitForTimeout(250); }
      const gvId = await gv.getAttribute('data-rec');
      await gv.locator('[data-place]').click(); await p.waitForTimeout(400);
      if (await p.locator('#pbid').count()) fail(`${name} pay with: bonus list shown for a cash bet`);
      await p.click('#paybonus'); await p.waitForTimeout(150);
      if (!(await p.locator('#pbonus').isChecked())) fail(`${name} pay with: Bonus bet didn't select`);
      await p.click('#paycash'); await p.waitForTimeout(150);
      if (await p.locator('#pbonus').isChecked()) fail(`${name} pay with: Cash didn't select`);
      await p.fill('#ps', '2'); await p.click('#pgo'); await p.waitForTimeout(1500);
      if (!(await p.locator('nav button.on').innerText()).includes('Today')) fail(`${name} save: left the Today tab`);
      if (await p.locator('main .card.pc.hot[data-rec="' + gvId + '"]').count()) fail(`${name} save: placed card still on Today`);
      if (await p.locator('#sheetbg').isVisible()) fail(`${name} save: sheet still open`);
      if (!(await p.locator('.ans').innerText()).includes('1 bet worth placing now')) fail(`${name} save: the answer line didn't update: "${await p.locator('.ans').innerText()}"`);
      await p.evaluate(() => localStorage.removeItem('justPlaced')); await p.reload(); await p.waitForTimeout(1500); await p.click('#funs > summary'); await p.waitForTimeout(200); }
    // Hide a card on Today, then show it again.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(900);
      const before = await p.locator('main .card[data-rec]').count();
      if (!(await p.locator('main .pc.open').count())) { await p.locator('main .card.pc .more-t').first().click(); await p.waitForTimeout(250); }
      await p.locator('main .pc.open [data-dismiss]').first().click(); await p.waitForTimeout(700);
      const after = await p.locator('main .card[data-rec]').count();
      if (!(after < before)) fail(`${name} hide: card still there (${before} -> ${after})`);
      if (!(await p.locator('#unhide').count())) fail(`${name} hide: no Show again button`);
      await p.click('#unhide'); await p.waitForTimeout(500);
      // Drag a card left with the mouse.
      { const card = p.locator('main .card.pc.hot[data-rec]').first(); await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        const bx = await card.boundingBox(); const y = bx.y + 40, x = bx.x + bx.width - 30;
        if (name === 'phone') {   // a real finger swipe, with a little vertical wobble
          const cdp = await p.context().newCDPSession(p);
          const t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
          await t('touchStart', [{ x, y }]);
          for (let k = 1; k <= 8; k++) { await t('touchMove', [{ x: x - k * 14, y: y + k * 3 }]); if (k === 5) await p.screenshot({ path: path.join(out, 'phone_Swipe.png') }); }
          await t('touchEnd', []);
        } else {
          await p.mouse.move(x, y); await p.mouse.down();
          for (let k = 1; k <= 8; k++) await p.mouse.move(x - k * 25, y);
          await p.mouse.up();
        }
        await p.waitForTimeout(700);
        if (!((await p.locator('main .card[data-rec]').count()) < before)) fail(`${name} drag: card not hidden`);
        await p.click('#unhide'); await p.waitForTimeout(500); }
      if ((await p.locator('main .card[data-rec]').count()) !== before) fail(`${name} hide: Show again didn't restore`); }
    if (await p.locator('#logbet').count()) fail(`${name} header: + button still there`);
    if ((await p.locator('main').innerText()).includes('Got a bonus bet')) fail(`${name} today: bonus button still there`);
    // Alerts bell: badge, history sheet, badge clears once seen.
    { if (!(await p.locator('#bell i').count())) fail(`${name} bell: no badge`);
      await p.click('#bell'); await p.waitForTimeout(300);
      const al = await p.locator('#sheet').innerText();
      for (const w of ['Alerts', 'Good value bet', 'Bet settled: Won']) if (!al.includes(w)) fail(`${name} bell: "${w}" missing`);
      await p.click('#alno'); await p.waitForTimeout(300);
      if (await p.locator('#bell i').count()) fail(`${name} bell: badge still there after opening`);
      await p.click('#bell'); await p.waitForTimeout(300);
      const shows = await p.locator('#sheet [data-alk]').count();
      if (shows < 2) fail(`${name} bell: only ${shows} Show buttons`);
      await p.click('#sheet [data-alk="powerball"]'); await p.waitForTimeout(500);
      if (!(await p.locator('#funs[open]').count())) fail(`${name} bell: Power Ball Show didn't open the fun section`); }
    // Settings: open, flip a switch, change stake style, hide a sport, start a break.
    await p.click('#settings'); await p.waitForTimeout(400);
    let st = (await p.locator('#sheet').innerText()).toLowerCase();
    for (const want of ['phone alerts', 'stake size', 'sports shown', 'my account tab'])
      if (!st.includes(want)) fail(`${name} settings: "${want}" not shown`);
    await p.screenshot({ path: path.join(out, `${name}_Settings.png`) });
    await p.click('#sheet [data-pref="alert_powerball"]'); await p.waitForTimeout(300);
    if (!(await p.locator('#sheet [data-pref="alert_powerball"]').getAttribute('class')).includes('on')) fail(`${name} settings: switch didn't turn on`);
    await p.click('#sheet [data-style="cautious"]'); await p.waitForTimeout(600);
    await p.click('#sheet [data-hide="NBA"]'); await p.waitForTimeout(600);
    await p.click('#sclose'); await p.waitForTimeout(200);
    await p.click('nav >> text=My account'); await p.waitForTimeout(800);
    await p.click('main [data-break="7"]'); await p.waitForTimeout(300);
    await p.click('#bgo'); await p.waitForTimeout(500);
    await p.click('nav >> text=Today'); await p.waitForTimeout(1300);
    const home = (await p.locator('main').innerText()).toLowerCase();
    if (!home.includes("taking a break")) fail(`${name} break: picks still shown`);
    await p.screenshot({ path: path.join(out, `${name}_Break.png`) });
    // A failed update shows a warning on Today.
    await p.addInitScript(() => { globalThis.__HEALTH = { last_ok: new Date(Date.now() - 864e5).toISOString(), last_run: { job: '6 AM odds', status: 'failure', finished_at: new Date().toISOString() }, fails_24h: 1 }; });
    await p.reload(); await p.waitForTimeout(1500);
    if (!(await p.locator('main').innerText()).toLowerCase().includes("didn't finish")) fail(`${name} health: failed update not flagged`);
    await p.screenshot({ path: path.join(out, `${name}_Health.png`) });
    // Line you got: a pick with a line shows it in the log sheet, and a changed line is sent with the bet.
    { await p.click('nav >> text=Today'); await p.waitForTimeout(600);
      if (!(await p.locator('#funs[open]').count())) { await p.click('#funs > summary'); await p.waitForTimeout(200); }
      if (!(await p.locator('#ou[open]').count())) { await p.click('#ou > summary'); await p.waitForTimeout(200); }
      const btns = p.locator('[data-ou]'); let found = false;
      for (let i = 0; i < await btns.count() && !found; i++) {
        await btns.nth(i).scrollIntoViewIfNeeded(); await btns.nth(i).click(); await p.waitForTimeout(300);
        if (await p.locator('.pline').count()) { found = true;
          const v = Number(await p.locator('.pline').first().inputValue()); await p.locator('.pline').first().fill(String(v + 1));
          await p.click('#pgo'); await p.waitForTimeout(600);
          const a = await p.evaluate(() => globalThis.__lastBet);
          if (!a || !a.p_lines || Object.values(a.p_lines)[0] !== v + 1) fail(`${name} line you got: not sent (${JSON.stringify(a && a.p_lines)})`);
        } else await p.click('#pno');
        await p.waitForTimeout(300); }
      if (!found) fail(`${name} line you got: no line box on the over/under`); }
    // Power Ball log sheet: legs can be unticked and the price follows the ticked legs.
    await p.click('nav >> text=Today'); await p.waitForTimeout(600);
    if (!(await p.locator('#funs[open]').count())) { await p.click('#funs > summary'); await p.waitForTimeout(200); }
    if (await p.locator('#placepb').count()) {
      await p.locator('#placepb').scrollIntoViewIfNeeded(); await p.click('#placepb'); await p.waitForTimeout(300);
      const nl = await p.locator('.pbleg').count(); if (nl < 2) fail(`${name} power ball: ${nl} legs in log sheet`);
      const before = await p.inputValue('#pp'); await p.locator('.pbleg').first().uncheck(); await p.waitForTimeout(100);
      if ((await p.inputValue('#pp')) === before) fail(`${name} power ball: price didn't follow the legs`);
      await p.click('#pno'); await p.waitForTimeout(300);
    } else fail(`${name} power ball: no I placed button`);
    // Our analysis: opens, shows both chances and reasons.
    await p.click('nav >> text=Admin'); await p.waitForTimeout(600);
    await p.click('details.an > summary'); await p.waitForTimeout(300);
    const an = (await p.locator('details.an').first().innerText()).toLowerCase();
    for (const want of ['our model', 'cairns taipans', 'expected score', 'recent form: about 28.4 points', 'nba player points']) if (!an.includes(want)) fail(`${name} analysis: "${want}" not shown`);
    await p.locator('details.an').screenshot({ path: path.join(out, `${name}_Analysis.png`) });
    await p.click('details.an > summary'); await p.waitForTimeout(200);
    // Bonus bets: log one from Today, the held bonus fills the stake; manage sheet lists and adds.
    await p.click('nav >> text=Today'); await p.waitForTimeout(800);
    await p.click('details.bonusd > summary'); await p.waitForTimeout(300);
    let bt = (await p.locator('details.bonusd').innerText()).toLowerCase();
    for (const want of ['keeps', 'next 7 days', 'tomorrow', 'i placed the power ball as a bonus bet', '3-leg multi', 'i placed this multi as a bonus bet']) if (!bt.includes(want)) fail(`${name} bonus drop-down: "${want}" not shown`);
    await p.locator('details.bonusd').screenshot({ path: path.join(out, `${name}_BonusUses.png`) });
    await p.click('[data-bday="tomorrow"]'); await p.waitForTimeout(300);
    if (!(await p.locator('details.bonusd').getAttribute('open') !== null)) fail(`${name} bonus drop-down: closed after day change`);
    await p.click('[data-bday="week"]'); await p.waitForTimeout(300);
    await p.click('[data-bonusmulti]'); await p.waitForTimeout(300);
    if ((await p.locator('#legbox input:checked').count()) !== 2) fail(`${name} bonus multi: extra legs not ticked`);
    if (await p.inputValue('#ps') !== '25.00') fail(`${name} bonus multi: stake not filled`);
    await p.click('#pno'); await p.waitForTimeout(200);
    await p.locator('[data-bonus]').first().click(); await p.waitForTimeout(300);
    if (await p.inputValue('#ps') !== '25.00') fail(`${name} bonus: stake not filled from held bonus`);
    if (!(await p.locator('#pbid').count())) fail(`${name} bonus: no bonus choice`);
    await p.click('#pno'); await p.waitForTimeout(200);
    await p.click('nav >> text=My account'); await p.waitForTimeout(800);
    await p.click('[data-bacct="pointsbetau"]'); await p.waitForTimeout(300);
    const bs = (await p.locator('#sheet').innerText()).toLowerCase();
    if (!bs.includes('$25.00') || !(await p.locator('#sheet .setrow').first().innerText()).includes('PointsBet') || !bs.includes('add a bonus bet')) fail(`${name} bonus sheet: missing content`);
    await p.click('#bshow');
    if (!(await p.locator('#sheet').innerText()).includes('4 x $25')) fail(`${name} bonus sheet: no split tip`);
    await p.fill('#bamt', '10'); await p.click('#bgo'); await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(out, `${name}_Bonus.png`) });
    await p.click('#bclose'); await p.waitForTimeout(200);
    // Change password from Settings.
    await p.click('nav >> text=My account'); await p.waitForTimeout(800); await p.click('#achpw'); await p.waitForTimeout(300);
    await p.fill('#np', 'newpassword1'); await p.click('#npsave'); await p.waitForTimeout(400);
    if (await p.locator('#sheetbg').isVisible()) fail(`${name} change password: sheet didn't close`);
    // Whose bet: tags on open and settled bets, the comparison table, correcting a label, and the label saved with a new bet.
    { const ps = await c.newPage(); ps.on('pageerror', e => errs.push(e.message)); await ps.addInitScript(() => { localStorage.setItem('introSeen', '1'); localStorage.removeItem('justPlaced'); });
      await ps.goto('http://app.test/'); await ps.waitForTimeout(1500);
      const saved = async (what, want, open, edit) => { await ps.click('nav >> text=Today'); await ps.waitForTimeout(700); await open(); await ps.waitForTimeout(300); if (edit) await edit();
        await ps.evaluate(() => { globalThis.__lastSrc = null; }); await ps.click('#pgo'); await ps.waitForTimeout(700);
        const got = await ps.evaluate(() => globalThis.__lastSrc && globalThis.__lastSrc.p_source); if (got !== want) fail(`${name} bet label, ${what}: ${got}, not ${want}`); };
      const gv = () => ps.locator('.card.pc.hot [data-place]').first().click();
      await saved('good value as suggested', 'app', gv);
      await ps.reload(); await ps.waitForTimeout(1500);
      await saved('good value at 10 times the stake', 'changed', gv, () => ps.fill('#ps', '12'));
      await ps.reload(); await ps.waitForTimeout(1500);
      await saved('good value under the lowest price', 'changed', gv, () => ps.fill('#pp', '1.2'));
      await ps.reload(); await ps.waitForTimeout(1500);
      await saved('over/under of the day', 'app', async () => { await ps.click('details.oud > summary'); await ps.click('[data-ou]'); });
      await ps.reload(); await ps.waitForTimeout(1500);
      await saved('over/under on another line', 'changed', async () => { await ps.click('details.oud > summary'); await ps.click('[data-ou]'); }, () => ps.locator('.pline').first().fill('199.5'));
      await ps.click('nav >> text=My bets'); await ps.waitForTimeout(700);
      if (await ps.locator('main .srct.app').count() !== 1 || !(await ps.locator('main .srct.changed').innerText()).includes('Changed?')) fail(`${name} My bets: labels missing`);
      await ps.screenshot({ path: path.join(out, `${name}_Labels.png`) });
      await ps.locator('main .srct.changed').click(); await ps.waitForTimeout(300);
      await ps.screenshot({ path: path.join(out, `${name}_LabelSheet.png`) });
      await ps.click('[data-pick="own"]'); await ps.waitForTimeout(400);
      if ((await ps.locator('main .srct.own').innerText()).trim() !== 'My own') fail(`${name} My bets: label not corrected`);
      await ps.click('nav >> text=Results'); await ps.waitForTimeout(900);
      await ps.click('details[data-side="rvs"] > summary'); await ps.waitForTimeout(200);
      const vs = await ps.locator('#vsapp').innerText();
      if (!/App picks\s+2\s+2/.test(vs) || !/Changed\s+1\s+0/.test(vs) || !/My own\s+2\s+1/.test(vs) || !vs.includes('Too early to call')) fail(`${name} You vs the app: ${vs}`);
      await ps.locator('#vsapp').scrollIntoViewIfNeeded(); await ps.screenshot({ path: path.join(out, `${name}_VsApp.png`) });
      await ps.close();
      // Before the database has labels: no tags, no table, nothing broken.
      const pn = await c.newPage(); pn.on('pageerror', e => errs.push(e.message)); await pn.addInitScript(() => { globalThis.__NOSRC = true; localStorage.setItem('introSeen', '1'); });
      await pn.goto('http://app.test/'); await pn.waitForTimeout(1500); await pn.click('nav >> text=Results'); await pn.waitForTimeout(700);
      if (await pn.locator('.srct, #vsapp').count()) fail(`${name} labels shown without data`);
      await pn.close(); }
    // Bookies show by name, never a logo (trademarks).
    { if (fs.existsSync(path.join(root, 'books')) || /books\/|BOOK_LOGO/.test(['app.js', 'sw.js', 'index.html'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join())) fail(`${name} bookie logos are back`);
      const pl = await c.newPage(); await pl.addInitScript(() => localStorage.setItem('introSeen', '1'));
      await pl.goto('http://app.test/'); await pl.waitForTimeout(1500);
      const bn = await pl.locator('#app').innerText();
      if (!bn.includes('Sportsbet') || !bn.includes('PointsBet')) fail(`${name} bookie names missing on Today`);
      for (const tb of ['Today', 'My bets']) { await pl.click(`nav >> text=${tb}`); await pl.waitForTimeout(800);
        if (!(await pl.locator('#top .limitbar').count()) || !/loss limit: \$/i.test(await pl.locator('#top').innerText())) fail(`${name} ${tb}: no loss limit bar at the top`); }
      await pl.close(); }
    // Country: search, pick, and the times, bookies and help that follow it.
    { const pc = await c.newPage(); pc.on('pageerror', e => errs.push(e.message)); await pc.addInitScript(() => localStorage.setItem('introSeen', '1'));
      await pc.goto('http://app.test/'); await pc.waitForSelector('.ans');
      const tm = z => pc.evaluate(z => new Date(document.querySelector('.ans') && window.__t).toLocaleTimeString('en-AU', { timeZone: z, hour: 'numeric', minute: '2-digit' }).replace(':00', ''), z);
      await pc.evaluate(() => { window.__t = Date.now() + 5 * 36e5; });
      const acct = async () => { await pc.click('nav >> text=My account'); await pc.waitForSelector('#acountry'); await pc.waitForTimeout(400); };
      const main = () => pc.locator('main').innerText();
      if (await pc.locator('#cnotec').count()) fail(`${name} country: note on Today for Australia`);
      await acct(); if (!(await main()).includes('Sydney, Melbourne, Hobart time · prices from 8 bookies')) fail(`${name} country: Australia isn't the default`);
      await pc.locator('#acountry').scrollIntoViewIfNeeded(); await pc.screenshot({ path: path.join(out, `${name}_CountryRow.png`) });
      await pc.click('#acountry'); await pc.waitForTimeout(300); await pc.screenshot({ path: path.join(out, `${name}_CountryList.png`) });
      if (await pc.locator('.crow').count() < 240) fail(`${name} country list: too short`);
      const find = async (q, first) => { await pc.fill('#cq', q); const t = await pc.locator('.crow').first().innerText(); if (!t.startsWith(first)) fail(`${name} country search "${q}": ${t}`); };
      await find('usa', 'United States'); await find('zeal', 'New Zealand'); await find('türk', 'Türkiye'); await find('England', 'United Kingdom'); await find('uk', 'United Kingdom');
      await pc.screenshot({ path: path.join(out, `${name}_CountrySearch.png`) });
      await pc.fill('#cq', 'zzz'); if (!(await pc.locator('#clist').innerText()).includes('No country matches')) fail(`${name} country search: no empty message`);
      await pc.fill('#cq', 'uk'); await pc.press('#cq', 'Enter'); await pc.waitForTimeout(200);
      const cf = await pc.locator('#sheet').innerText();
      for (const w of ['London time', 'Paddy Power', '0808 8020 133', 'picks stop using']) if (!cf.includes(w)) fail(`${name} country confirm: "${w}" missing`);
      await pc.screenshot({ path: path.join(out, `${name}_CountryConfirm.png`) });
      await pc.click('#cgo'); await pc.waitForTimeout(700);
      const ac = await main();
      for (const w of ['United Kingdom', 'London time', 'GAMSTOP', '0808 8020 133', 'Not used for picks in United Kingdom']) if (!ac.includes(w)) fail(`${name} country saved: "${w}" missing`);
      for (const w of ['BetStop', '1800 858']) if (ac.includes(w)) fail(`${name} country saved: "${w}" still showing`);
      await pc.click('#addacct'); const ops = await pc.locator('#aa option').allInnerTexts();
      if (ops.length !== 8 || !ops.includes('Sky Bet') || ops.includes('Sportsbet')) fail(`${name} UK accounts: ${ops}`);
      await pc.click('#ano');
      await pc.click('nav >> text=Today'); await pc.waitForTimeout(700);
      if (!(await pc.locator('#cnotec').innerText()).includes('Add your United Kingdom bookie')) fail(`${name} country: no note on Today`);
      const td = await pc.locator('main').textContent(), ldn = await tm('Europe/London'); if (!td.includes(ldn)) fail(`${name} country: game time ${ldn} missing on Today`);
      await pc.screenshot({ path: path.join(out, `${name}_CountryToday.png`) });
      await pc.click('#about'); await pc.waitForTimeout(300); const hw = await pc.locator('#sheet').evaluate(e => e.textContent);
      const six = await pc.evaluate(() => { for (let t = Math.floor(Date.now() / 36e5) * 36e5, i = 0; i < 25; i++, t += 36e5) if (new Date(t).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', hourCycle: 'h23' }) === '06') return new Date(t).toLocaleTimeString('en-AU', { timeZone: 'Europe/London', hour: 'numeric' }).toUpperCase(); });
      for (const w of [`About ${six}:`, 'Times are London time', "It's set to United Kingdom"]) if (!hw.includes(w)) fail(`${name} How it works abroad: "${w}" missing`);
      await pc.click('#abno');
      // A country with no covered bookies, and one with several clocks.
      await acct(); await pc.click('#acountry'); await find('new zea', 'New Zealand'); await pc.locator('.crow').first().click();
      if (await pc.locator('#cz option').count() !== 2) fail(`${name} New Zealand: time zones`);
      await pc.click('#cgo'); await pc.waitForTimeout(700); await pc.click('nav >> text=Today'); await pc.waitForTimeout(600);
      if (!(await pc.locator('#cnotec').innerText()).includes("We don't have bookie prices for New Zealand")) fail(`${name} New Zealand: no note`);
      // Kept on the phone for the sign-in screen; back to Australia for the rest.
      if (JSON.parse(await pc.evaluate(() => localStorage.getItem('country'))).c !== 'NZ') fail(`${name} country: not kept on the phone`);
      await pc.evaluate(() => localStorage.removeItem('country')); await pc.close(); }
    // Sign out from Settings: lands on the sign-in screen with no tabs.
    await p.click('nav >> text=My account'); await p.waitForTimeout(800); await p.click('#asout'); await p.waitForTimeout(600);
    if (!(await p.locator('body').innerText()).toLowerCase().includes('forgot password')) fail(`${name} sign out: no sign-in screen`);
    if (await p.locator('nav').isVisible() || await p.locator('#sheetbg').isVisible()) fail(`${name} sign out: tabs or sheet still showing`);
    for (const e of errs) fail(`${name} script error: ${e}`);
    errs.length = 0;
    console.log(`${name}: ${errs.length} errors`);
    // Public track record page (no login).
    await p.goto('http://app.test/record.html'); await p.waitForTimeout(1200);
    const rec = (await p.locator('body').innerText()).toLowerCase();
    for (const want of ['track record', 'testing phase', 'settled picks', 'beat closing price', 'power ball', 'every pick', 'meleek thomas', 'gambling help', '9 pts (over 6.5)', 'final: sydney kings 96 - 101 cairns taipans'])
      if (!rec.includes(want)) fail(`${name} public record: "${want}" not shown`);
    await p.click('[data-tier="all"]'); await p.waitForTimeout(300);
    if (!(await p.locator('body').innerText()).includes('Over 218.5')) fail(`${name} public record: filter to everything failed`);
    await p.screenshot({ path: path.join(out, `${name}_PublicRecord.png`), fullPage: true });
    for (const e of errs) fail(`${name} script error: ${e}`);
    errs.length = 0;
    await c.close();
  }
  await b.close();
  console.log(failed ? `${failed} problem(s)` : 'All checks passed');
  process.exit(failed ? 1 : 0);
})();
