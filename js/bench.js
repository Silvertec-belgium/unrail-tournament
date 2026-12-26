// "Best for my computer". Basic: a few places and the ready-made sets. Full: what every step of every setting costs on this computer,
// the best mix that fits, and then a long run with the live fight to see whether it holds. All times are in milliseconds for one picture.
const BN = { on: false, wx: null, cam: null, freeze: false, quit: false, hz: 0, est: 16, old: null, res: null, run: 0 };
const nowMs = () => performance.now(), breathe = async () => { await new Promise(r => setTimeout(r, 0)); while (document.hidden && !BN.quit) await new Promise(r => setTimeout(r, 200)); if (BN.fs && scrKey() !== BN.key) { BN.why = 'The game went to another screen, so the test stopped. Your old settings are back.'; BN.quit = true; } if (BN.quit) throw new Error('stopped'); };
// The test draws as many pixels as the whole screen has, also when the game is in a smaller window. So the result holds in full screen too
const scrCss = () => { const D = devicePixelRatio || 1; return scrPx().map(v => v / D); }, bnFs = () => { BN.key = scrKey(); BN.fs = scrCss(); };
const bnPx = new Uint8Array(4), flush = () => { const gl = ren.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bnPx); }; // waits until the card has really finished
const median = l => l.sort((a, b) => a - b)[l.length >> 1];
// How many pictures a second can this screen show? Nothing is drawn meanwhile
async function screenHz() {
  const was = BN.on; BN.on = true; const l = await new Promise(r => { const d = []; let a = 0, end = setTimeout(() => r(d), 1500); requestAnimationFrame(function f(n) { if (a) d.push(n - a); a = n; if (d.length > 44) { clearTimeout(end); r(d); } else requestAnimationFrame(f); }); }); BN.on = was;
  if (l.length < 8) return BN.hz = 60; const s = l.slice(4), m = median([...s]), k = s.filter(x => Math.abs(x - m) < Math.max(1.2, m * .35)), h = 1000 * k.length / k.reduce((a, b) => a + b, 0); // Firefox rounds its clock to a millisecond, so the average counts, without the pictures that came late
  const z = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 160, 165, 170, 180, 200, 240, 280, 300, 360, 480, 500].sort((a, b) => Math.abs(a - h) - Math.abs(b - h))[0]; return BN.hz = Math.abs(z - h) < z * .035 ? z : Math.round(h);
}
// Time for one picture: groups of pictures back to back, as in a real match, and the middle group counts
async function meter(ms, each, dt = .001) {
  const l = [], t0 = nowMs(); let y = t0; while (nowMs() - t0 < ms || l.length < 3) { const c = Math.max(2, Math.min(24, Math.round(45 / BN.est))), a = nowMs(); for (let i = 0; i < c; i++) { each?.(); draw(dt); } flush(); l.push(BN.est = (nowMs() - a) / c); if (nowMs() - y > 150) { await breathe(); y = nowMs(); } if (BN.est > 400 && l.length > 1) break; }
  return median(l);
}
async function settle(n = 2) { for (let i = 0; i < n; i++) draw(.001); flush(); await breathe(); }
// Share of the screen's own pixels that a resolution draws, with the limits of size()
const resW = (v, [w, h] = BN.fs || [innerWidth, innerHeight]) => { const D = devicePixelRatio || 1; return Math.min(D * v / 100, Math.sqrt(3.4e7 / (w * h)), ren ? ren.capabilities.maxTextureSize / Math.max(w, h) : 99); }, resR = v => { const D = devicePixelRatio || 1; return (resW(v) / D) ** 2; };
const resOf = (v, s = BN.fs || [innerWidth, innerHeight]) => { const p = resW(v, s); return `${Math.round(s[0] * p)}\u00a0×\u00a0${Math.round(s[1] * p)}`; };
const nearSet = () => { const i = presetIs(); if (i < 4) return GP[i].n; const j = [0, 1, 2, 3].find(i => { const p = presetOf(i); return Object.keys(p).every(k => k === 'scale' || k === 'sharp' || p[k] === GFX[k]); }); return j === undefined ? 'Your own mix' : `${GP[j].n}, resolution ${GFX.scale}%`; };

// Basic test. Too slow: first a lower resolution, and only then a simpler set.
// If the browser hides which card it is, the first set is only a guess. Then every better set gets a try too, and the best one that is fast enough stays
async function basic(goal = 60, up = !gpu.name || gpu.like) {
  const lim = 1000 / goal * .95, set = i => Object.assign(GFX, presetOf(i)); let i = gpu.tier, ms = 0, ok = 0; set(i);
  for (let n = 0; n < 18; n++) { gfx(); ms = 0; for (const s of ['square', 'columns', 'wide']) { TOUR.probe = s; await settle(); ms = Math.max(ms, await meter(200)); }
    if (ms <= lim) { if (up && i < 3) { ok = ms; set(++i); continue; } break; } if (ok) { set(--i); ms = ok; break; } up = false;
    const lo = [100, 85, 77, 67].filter(v => v < GFX.scale), hit = lo.find(v => ms * (.35 + .65 * resR(v) / resR(GFX.scale)) < lim); if (hit) { GFX.scale = hit; GFX.sharp = 60; } else if (i > 0) { set(--i); GFX.scale = Math.min(GFX.scale, 100); } else if (lo.length) { GFX.scale = lo.at(-1); } else break; }
  BN.ms = ms; return ms;
}

// ---- full test
const KQ = { // how much each step adds to the picture
  aa: [[0, 0], [2, 7], [4, 10], [8, 12]], shadow: [[0, 0], [1, 10], [2, 15], [3, 18], [4, 20]], ao: [[0, 0], [1, 5], [2, 9], [3, 11]], ssr: [[0, 0], [1, 8], [2, 11]], water: [[0, 0], [1, 3], [2, 5], [3, 6]], lights: [[0, 0], [1, 4], [2, 6], [3, 7]],
  fx: [[0, 0], [1, 3], [2, 5]], rain: [[1, 0], [2, 2], [3, 3]], tex: [[0, 0], [1, 4], [2, 8]], bloom: [[0, 0], [1, 5]], rays: [[0, 0], [1, 4]] }, KFIX = { shadow: 1, water: 1, rain: 1 }; // these three cost the same at every resolution
const SQ = { sharp: { 50: 0, 59: 25, 67: 45, 77: 70, 85: 90, 100: 130, 125: 136, 150: 140 }, most: { 50: 0, 59: 14, 67: 26, 77: 31, 85: 35, 100: 40, 125: 44, 150: 47 } };
const quality = (c, g) => SQ[g][c.scale] + Object.keys(KQ).reduce((s, k) => s + KQ[k].find(x => x[0] === c[k])[1], 0);
const mixOf = (scale, lv) => ({ scale, up: 1, sharp: scale < 100 ? 60 : 50, ...lv });
const costOf = (M, c) => { const r = resR(c.scale); let s = M.F + M.P * r; for (const k in KQ) s += M.c[k][c[k]] * (KFIX[k] ? 1 : r); return s; };
// The best mix within the budget. More pixels than the screen has only when everything else is at its highest. For each resolution every possible mix is weighed: 400 steps of time, and per step the best quality that fits
function solve(M, g, budget) {
  const ks = Object.keys(KQ), N = 400; let top = null; for (const part of [[100, 85, 77, 67], [59, 50]]) { for (const s of part) { const r = resR(s); if (part.some(q => q < s && Math.abs(resR(q) - r) < .004)) continue; const B = budget - M.F - M.P * r; if (B < 0) continue; let V_ = new Float64Array(N + 1), pick = [];
        for (const k of ks) { const W = new Float64Array(N + 1).fill(-1), ch = new Int8Array(N + 1); KQ[k].forEach(([v, q], j) => { const w = Math.ceil(M.c[k][v] * (KFIX[k] ? 1 : r) / Math.max(B, 1e-6) * N - 1e-9); if (!(w <= N)) return; for (let b = w; b <= N; b++) if (V_[b - w] + q > W[b] + 1e-9) { W[b] = V_[b - w] + q; ch[b] = j; } }); V_ = W; pick.push(ch); }
        let b = N; const lv = {}; for (let i = ks.length; i--;) { const k = ks[i], [v] = KQ[k][pick[i][b]]; lv[k] = v; b -= Math.ceil(M.c[k][v] * (KFIX[k] ? 1 : r) / Math.max(B, 1e-6) * N - 1e-9); b = Math.max(0, b); }
        const c = mixOf(s, lv), q = quality(c, g); if (!top || q > top.q + 1e-9) top = { c, q }; } if (top) break; } // below 67% only if nothing else is fast enough
  if (top?.c.scale === 100 && ks.every(k => top.c[k] === KQ[k].at(-1)[0])) for (const s of [125, 150]) { const c = { ...top.c, scale: s }; if (resR(s) > resR(top.c.scale) + .004 && costOf(M, c) <= budget) top = { c }; }
  return top ? top.c : mixOf(50, Object.fromEntries(ks.map(k => [k, KQ[k][0][0]])));
}
const same = (a, b) => a && b && Object.keys(a).every(k => a[k] === b[k]);
const wear = c => { Object.assign(GFX, c); gfx(); };
function bnSay(f, s) { BN.f = Math.max(BN.f || 0, f); $('bn-b').style.width = BN.f * 100 + '%'; $('bn-b').parentElement.setAttribute('aria-valuenow', Math.round(BN.f * 100)); if (s) $('bn-t').textContent = s; const go = (nowMs() - BN.t0) / 1000, left = (BN.f > .1 ? go / BN.f * .7 + BN.total * .3 : BN.total) * (1 - BN.f); $('bn-l').textContent = left > 80 ? `About ${Math.round(left / 60)} minutes left` : left > 45 ? 'About a minute left' : 'Less than a minute left'; }
async function warmUp() { let was = 0, ok = 0; const t0 = nowMs(); wear({ ...mixOf(presetOf(1).scale, {}), ...presetOf(1) }); TOUR.probe = 'wide'; await settle(); while (nowMs() - t0 < BN.len.warm[1] && ok < 2) { const m = await meter(900); ok = Math.abs(m - was) < was * .03 ? ok + 1 : 0; was = m; if (nowMs() - t0 < BN.len.warm[0]) ok = Math.min(ok, 1); bnSay(.06 * Math.min(1, (nowMs() - t0) / BN.len.warm[1]), 'Warming up. The graphics card has to reach its normal speed first.'); } return was; }
// What each step costs, at the place where that setting works hardest
async function prices() {
  const M = { c: {} }, base = { ...presetOf(1), up: 1 }, all = Object.values(KQ).reduce((s, l) => s + l.length, 0) + 6, r0 = resR(base.scale); let n = 0; BN.freeze = true; const go = () => bnSay(.06 + .24 * ++n / all);
  for (const k in KQ) { const row = GR.find(r => r[0] === k); TOUR.probe = SPOTOF[k]; const shots = TOUR.probe === 'wall'; M.c[k] = {}; let zero = 0, top = 0; for (const [v] of KQ[k]) { bnSay(BN.f, `Measuring: ${row[1]}, ${gword(row, v)}`); wear({ ...base, [k]: v }); await settle(3); const m = await meter(BN.len.step, shots ? () => { if ((TOUR.shot -= .016) <= 0) wallShot(); } : null, shots ? .016 : .001); if (v === KQ[k][0][0]) zero = m; top = Math.max(top, m - zero); M.c[k][v] = v === KQ[k][0][0] ? 0 : top / (KFIX[k] ? 1 : r0); go(); } home.fx.clear(); }
  const low = Object.fromEntries(Object.keys(KQ).map(k => [k, KQ[k][0][0]])); let worst = 0; for (const s of ['wide', 'square', 'columns']) { TOUR.probe = s; const T = []; for (const v of [base.scale, 50]) { bnSay(BN.f, `Measuring: Resolution, ${resOf(v).replace(/\u00a0/g, ' ')}`); wear(mixOf(v, low)); await settle(); T.push([resR(v), await meter(BN.len.step)]); go(); } if (T[0][1] > worst) { worst = T[0][1]; const d = T[0][0] - T[1][0]; M.P = d > .01 ? Math.max(0, (T[0][1] - T[1][1]) / d) : 0; M.F = Math.max(.1, T[0][1] - M.P * T[0][0]); } }
  BN.freeze = false; return M;
}
// The real run: the whole flight, from above too, while the weather goes round once, and then through the eyes of the computer players
let bnBot = null; const bnDir = new T.Quaternion(), bnE = new T.Euler();
function bnFree() { if (bnBot) bnBot.a.o.visible = !bnBot.dead; bnBot = null; }
function bnFly(f) { bnFree(); const [a, b] = flyP(), q = a.getUtoTmapping(f % 1), p = a.getPoint(q); view.fov = 70; view.position.copy(p); view.lookAt(b.getPoint(q)); view.updateProjectionMatrix(); BN.wx = (.1 + f) % 1; }
function bnEyes(i, f, dt) {
  if (!bnBot || bnBot.dead || bnBot.i_ !== i) { const l = match.bots.filter(b => !b.dead && b !== bnBot); bnFree(); if (l.length) { bnBot = l[(i * 3) % l.length]; bnBot.i_ = i; bnBot.new_ = 1; } } const b = bnBot; BN.wx = f < .5 ? WAT.night : f < .75 ? WAT.eve : WAT.noon; if (!b) return; b.a.o.visible = false;
  view.position.set(b.p.x, b.p.y + 1.62, b.p.z); bnE.set(Math.max(-.7, Math.min(.7, b.pitch || 0)), b.yaw, 0, 'YXZ'); bnDir.setFromEuler(bnE); if (b.new_) { view.quaternion.copy(bnDir); b.new_ = 0; } else view.quaternion.slerp(bnDir, 1 - Math.exp(-dt * 9)); view.fov = 2 * Math.atan(Math.tan($('o-fov').value * PI / 360) / Math.max(1, view.aspect)) * 180 / PI; view.updateProjectionMatrix(); view.updateMatrixWorld();
}
async function realRun(ms, f0, f1, name) {
  TOUR.probe = null; const l = []; let el = 0, dt = 1 / 60, words = ''; BN.cam = d => { const f = Math.min(.9999, el / ms); if (f < .62) bnFly(f / .62); else { const g = (f - .62) / .38; bnEyes(Math.floor(g * 5), g, d); } }; await settle(3); const t0 = nowMs(); let y = t0;
  try { while ((el = nowMs() - t0) < ms) { const c = Math.max(1, Math.min(6, Math.round(20 / BN.est))), a = nowMs(); for (let i = 0; i < c; i++) draw(dt); flush(); const m = (nowMs() - a) / c; BN.est = m; dt = Math.min(.1, m / 1000); if (el > ms * .02) l.push(m); if (nowMs() - y > 12) { const w = el / ms < .62 ? 'flying through the arena, from above too' : 'through the eyes of the players'; if (w !== words) { words = w; bnSay(BN.f, `Real run, ${name}: ${w}`); } bnSay(f0 + (f1 - f0) * Math.min(1, el / ms)); await breathe(); y = nowMs(); } } } finally { BN.cam = null; BN.wx = null; bnFree(); }
  const s = [...l].sort((a, b) => a - b); return { avg: l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), worst: s[Math.min(s.length - 1, Math.floor(s.length * .96))] || BN.est, n: l.length };
}
// Looks for the best mix that is fast enough. Real time is partly work that no setting changes, such as the computer players, so after a first miss the lightest mix is measured too, and the search goes on between the two
async function tune(M, g, goal, f0, f1, room, hi = null) { // hi: a mix from an earlier search that is too slow for this goal
  const budget = 1000 / goal * .87, name = (BN.goals.length > 1 ? goal + ' FPS, ' : '') + (g === 'sharp' ? 'sharpest picture' : 'most effects'), cap = 1000 / goal, R = [], at = i => f0 + (f1 - f0) * [0, .5, .62, .73, .83, .92, 1][Math.min(6, i)], full = solve(M, g, 1e9);
  const go = async (c, n = name) => { const i = R.length; wear(c); const r = await realRun(BN.runs.length ? BN.len.short : BN.len.long, at(i), at(i + 1), n), e = { c, r, g, m: costOf(M, c) }; R.push(e); BN.runs.push(e); return e; };
  let lo = null, aim = budget; // lo: fast enough, hi: too slow
  const floor = async () => { lo = BN.base ||= await go(mixOf(50, Object.fromEntries(Object.keys(KQ).map(k => [k, KQ[k][0][0]]))), 'lightest settings'); const w = lo.r.worst; aim = w <= budget ? budget * 1.05 : w <= cap ? Math.max(w, cap * .98) : w * 1.08; if (hi.r.worst > aim) return false; lo = hi; return true; }; // too slow even so: then only what really helps is given up
  const between = () => lo.m + (hi.m - lo.m) * Math.max(.05, Math.min(.95, (aim * .97 - lo.r.worst) / Math.max(1e-6, hi.r.worst - lo.r.worst))), end = () => { bnSay(f1); return { ...lo, g, goal, room: Math.max(lo.m, .01), slow: lo.r.worst > cap }; };
  if (hi) { if (await floor() || lo.m >= hi.m) return end(); room = between(); } room ??= budget;
  for (let i = 0; i < 5; i++) {
    let c = solve(M, g, room); for (let k = 0; k < 6 && hi && R.some(e => same(e.c, c)); k++) c = solve(M, g, room = (room + lo.m) / 2); if (R.some(e => same(e.c, c))) break; const e = await go(c);
    if (e.r.worst <= aim) { if (!lo || lo === BN.base || quality(c, g) > quality(lo.c, g)) lo = e; if (e.r.worst > aim * .84 || same(c, full)) break; }
    else { if (!hi || e.m < hi.m) hi = e; if (!lo && await floor()) break; }
    if (nowMs() - BN.t0 > BN.len.max) break; if (hi && lo.m >= hi.m) break;
    room = hi ? between() : budget * Math.min(4, e.m / e.r.worst / 1.02);
  }
  return end();
}
// Both goals in one test: what a setting costs is the same for each of them, so that is measured once. Gives one or two results for each goal
async function fullTest(goals) {
  BN.goals = goals; BN.runs = []; BN.base = null; BN.total = (BN.len.warm[1] + 44 * BN.len.step * 1.35 + BN.len.long + (goals.length * 4 - 1) * BN.len.short) / 1000; BN.f = 0; BN.t0 = nowMs(); for (const k in KQ) KQ[k] = KQ[k].filter(([v]) => GR.find(r => r[0] === k)[2].includes(v)); await warmUp(); const M = BN.M = await prices(), out = [];
  for (const [i, goal] of goals.entries()) {
    const f0 = .3 + .7 * i / goals.length, f1 = .3 + .7 * (i + 1) / goals.length, fm = (f0 + f1) / 2, cap = 1000 / goal; let hi = null;
    if (i) { const p = out.filter(r => r.goal === goals[0]); if (p[0].slow || p.every(r => r.r.worst <= cap * .92)) { for (const r of p) r.also = goal; break; } hi = BN.runs.filter(e => e.r.worst > cap * .92).sort((x, y) => x.m - y.m)[0]; if (hi === BN.base) hi = BN.runs.filter(e => e !== BN.base && e.r.worst > cap * .92).sort((x, y) => x.m - y.m)[0]; }
    const a = await tune(M, 'sharp', goal, f0, fm, undefined, hi); let b = null; const c = solve(M, 'most', a.room);
    if (!a.slow && c.scale < a.c.scale) { b = await tune(M, 'most', goal, fm, f1, a.room); if (same(a.c, b.c) || b.c.scale >= a.c.scale && quality(b.c, 'most') <= quality(a.c, 'most')) b = null; else if (b.c.scale > a.c.scale) { b.g = 'sharp'; a.g = 'most'; } }
    const l = (b ? [a, b] : [a]).sort((x, y) => (x.g === 'most') - (y.g === 'most')); if (i && a.slow && out.some(r => same(r.c, a.c))) { for (const r of out) r.also = goal; break; } out.push(...l);
  }
  bnSay(1); return BN.res = out;
}
BN.len = { warm: [6000, 14000], step: 420, long: 56000, short: 18000, max: 315000 };

// ---- pop-up, progress and results
const bnPanel = s => { $('bnp').hidden = !s; $('opan').inert = !!s; document.body.classList.toggle('bench', !!s); for (const e of $('bnp').querySelectorAll('[data-s]')) e.hidden = e.dataset.s !== s; if (s !== 'res') $('bnp').classList.remove('duo'); if (!s) unpark(); };
const BNFT = 'About 4 to 5 minutes. Every setting, then a long run with a live fight. It finds the best mix for your computer.';
const bnGoal = () => +($('bn-g').querySelector('[aria-pressed=true]')?.dataset.v || 60);
async function bnOpen() { // the test first leaves the match. Only a match that you are playing yourself asks
  if (!comp || BN.on) return; if (inGame()) { if (match.mode === 'play') return askLeave('test', 'The test needs the whole computer, so you leave the match first.'); endGame(); go(); } tourLeave(); TOUR.ba = null; showBA(); $('bn-scr').textContent = `Your screen: ${scrName(scrKey())} pixels. The test uses all of them, so the result also holds in full screen.`; $('bnd').showModal(); const hz = await (BN.look = screenHz()); if (!$('bnd').open) return; const fast = hz > 66; $('bn-full').textContent = `${hz} FPS, the full speed of my screen`; $('bn-ft').textContent = fast ? `About 3 to 5 minutes. Every setting, then runs with a live fight. It shows the best mix for 60 FPS and for ${hz} FPS side by side.` : BNFT; $('bn-full').dataset.v = hz; $('bn-gs').hidden = !fast; $('bn-g1').hidden = fast; $('bn-g1').textContent = hz < 56 ? `Your screen shows ${hz} FPS (frames per second).` : 'Your screen shows 60 FPS (frames per second), so that is the goal.';
  if (!fast) press($('bn-g'), 60); else if (BN.goal) press($('bn-g'), BN.goal > 66 ? hz : 60);
}
function bnBack(gone) { if (BN.old) { Object.assign(GFX, BN.old); BN.old = null; gfx(); save(); } BN.res = null; TOUR.calm = false; bnPanel(''); if (!gone) $('g-auto').focus(); }
// Everything the test touches goes back to how it was, also when it stops halfway
function bnReset() { bnFree(); BN.on = BN.freeze = BN.quit = false; BN.wx = BN.cam = BN.fs = null; TOUR.probe = null; TOUR.w = null; home.fx.clear(); }
async function bnStart(full) {
  $('bnd').close(); await BN.look; const goal = bnGoal(); if (BN.on || cur !== 'options') return; tourLeave(); if (inGame()) park(); use(maw); cam = view; match = home; size(); ctl(); const run = ++BN.run; BN.old = { ...GFX }; BN.on = true; bnFs(); BN.quit = false; BN.goal = goal; BN.why = ''; BN.f = 0; BN.total = full ? 280 : 6; $('bn-h').textContent = full ? 'Full test' : 'Basic test'; $('bn-tip').textContent = full ? 'Keep this window open and in front. You see the arena jump and stutter now and then. That is part of the test.' : 'This takes a few seconds.'; $('bn-b').style.width = 0; $('bn-l').textContent = ''; $('bn-t').textContent = 'Measuring'; bnPanel('run'); $('bn-stop').focus(); await wait();
  let err = null, wl = null; try { wl = await navigator.wakeLock?.request('screen'); } catch { }
  try { if (full) { await fullTest(BN.hz > 66 ? [60, BN.hz] : [goal]); BN.fs = null; for (const r of BN.res) r.pic = await bnShot(r.c); } else await basic(goal); if (BN.quit) throw new Error('stopped'); } catch (e) { err = e; if (e.message !== 'stopped') console.error(e); } wl?.release().catch(() => { }); const why = BN.why; bnReset(); if (run !== BN.run) return;
  if (err) { const away = cur !== 'options'; bnBack(away); $('g-d').textContent = why || (err.message === 'stopped' ? 'The test stopped. Your old settings are back.' : 'The test did not work on this computer. Your old settings are back.'); return; }
  if (!full) { const keep = bnKeep(goal); Object.assign(GFX, keep); const was = BN.old, now = { ...GFX }; BN.old = null; gfx(); scrNote(); bnPanel(''); TOUR.ba = same(was, now) ? null : { was, now, a: 'your old settings', z: nearSet(), off: false }; showBA(); $('g-d').textContent = BN.ms > 1000 / goal * 1.05 ? `${nearSet()} is the lightest choice, but this computer does not reach ${goal} FPS at the heaviest places.` : `${nearSet()} fits your computer. It stays above ${goal} FPS at three heavy places. The full test looks for something better.`; $('g-auto').focus(); return; }
  bnShow();
}
const bnKeep = goal => ({ keep: [144, 120, 90, 60, 30].find(v => v <= goal * 1.02) || 30, lim: GFX.lim && GFX.lim < goal * .98 ? 0 : GFX.lim });
async function bnShot(c) { // the same moment and the same cut-out, pixel for pixel
  wear(c); TOUR.probe = 'square'; await settle(3); const k = document.createElement('canvas'), s = ren.domElement, D = s.width / innerWidth, w = Math.min(s.width, 374 * D), h = Math.round(w * .33); k.width = w; k.height = h; draw(.001); const x = s.width * (narrow() ? .7 : .8), y = s.height * (narrow() ? .3 : .47); k.getContext('2d').drawImage(s, Math.max(0, Math.min(s.width - w, x - w / 2)), Math.max(0, y - h / 2), w, h, 0, 0, w, h); const i = new Image(); i.alt = ''; i.src = k.toDataURL('image/png'); return i;
}
const BNAME = { sharp: 'Sharpest picture', most: 'Most effects' };
const bnTitle = r => { const n = BN.res.filter(x => x.goal === r.goal).length > 1; return new Set(BN.res.map(x => x.goal)).size > 1 ? n ? `${BNAME[r.g]}, ${r.goal} FPS` : `Best result for ${r.goal} FPS` : n ? BNAME[r.g] : 'Best result'; };
function bnShow() {
  const R = BN.res, G = [...new Set(R.map(r => r.goal))], duo = G.length > 1, fps = r => Math.round(1000 / r), full = r => same(r.c, solve(BN.M, r.g, 1e9)), low = () => fps(BN.base.r.worst), also = R[0].also, of = goal => R.filter(r => r.goal === goal);
  const slow = (l, goal) => `The slowest moments stay below ${goal} FPS, also with the lightest settings (about ${low()}).${same(l[0].c, BN.base.c) ? '' : ' This mix looks better and is almost as fast.'}`;
  const one = R.length < 2, r0 = R[0]; $('bn-rh').textContent = duo ? 'Nicer picture, or more speed?' : one ? 'This fits your computer best' : 'Two good results';
  $('bn-rt').textContent = duo ? `Click a result to see it in the arena, then keep the one you like. ${of(G[1]).some(r => bnLess(r).size) ? `Orange shows what is lower for ${G[1]} FPS.` : ''}` : one && r0.slow ? slow(R, r0.goal) : one && full(r0) && !(also && r0.r.worst > 1000 / also) ? `Your computer can do the best of everything, and it stays above ${also || r0.goal} FPS.` : `${one ? `It stays above ${r0.goal} FPS.` : `Both stay above ${r0.goal} FPS. Click one to see it in the arena, then keep the one you like.`}${also ? r0.r.worst <= 1000 / also ? ` They reach ${also} FPS too.` : ` Your computer does not reach ${also} FPS, and lighter settings hardly make it faster.` : ''}`;
  const card = r => { const b = document.createElement('button'), less = bnLess(r), mark = (k, t) => less.has(k) ? `<em>${t}</em>` : t; b.type = 'button'; b.dataset.v = R.indexOf(r); b.className = 'bnc'; const d = document.createElement('div'); d.innerHTML = `<b>${of(r.goal).length > 1 ? BNAME[r.g] : 'Best result'}</b><span>${mark('scale', `${resOf(r.c.scale, scrCss())} (${r.c.scale === 100 ? 'every pixel of your screen' : r.c.scale + '% of your screen'})`)}</span><span class="sm bnd_">${['shadow', 'ao', 'ssr', 'aa', 'tex', 'water'].map(k => { const w = GR.find(x => x[0] === k); return mark(k, `${w[1]}: ${gword(w, r.c[k])}`); }).join('. ')}.</span><span class="sm">About ${fps(r.r.avg)} FPS, and ${fps(r.r.worst)} at the slowest moments.</span>`; b.append(r.pic, d); return b; };
  $('bnp').classList.toggle('duo', duo); $('bn-c').replaceChildren(...duo ? G.map((goal, i) => { const e = document.createElement('section'), h = document.createElement('h3'), l = of(goal); h.textContent = l[0].slow ? `As close to ${goal} FPS as it gets` : i ? `${goal} FPS, full speed` : `${goal} FPS, nicest picture`; e.append(h); if (l[0].slow) { const p = document.createElement('p'); p.className = 'sm'; p.textContent = slow(l, goal); e.append(p); } e.append(...l.map(card)); return e; }) : R.map(card));
  TOUR.calm = false; TOUR.k = 1; TOUR.at = null; TOUR.from = null; bnPanel('res'); bnPick(0); $('bnp').scrollTop = 0; $('bn-c').querySelector('button').focus({ preventScroll: true });
}
// What is lower than in the result for the first goal, of the same kind if there is one
function bnLess(r) { const f = BN.res.filter(x => x.goal === BN.res[0].goal), o = f.find(x => x.g === r.g) || f[0]; return new Set(o.goal === r.goal ? [] : ['scale', 'shadow', 'ao', 'ssr', 'aa', 'tex', 'water'].filter(k => r.c[k] < o.c[k])); }
function bnPick(i) { BN.i = i; for (const b of $('bn-c').querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.v === i); wear(BN.res[i].c); $('bn-keep').textContent = BN.res.length > 1 ? 'Keep this one' : 'Keep this'; }
function bnTake() { const r = BN.res[BN.i], was = BN.old, name = bnTitle(r); BN.goal = r.also && r.r.worst <= 1000 / r.also ? r.also : r.goal; Object.assign(GFX, r.c, bnKeep(BN.goal)); BN.old = BN.res = null; gfx(); scrNote(); TOUR.ba = same(was, { ...GFX }) ? null : { was, now: { ...GFX }, a: 'your old settings', z: name, off: false }; TOUR.calm = false; bnPanel(''); showBA(); $('g-d').textContent = `"${name}" is saved. You can still change every setting by hand.`; $('g-auto').focus(); }
// Another page was opened: stop, and never leave test settings behind
function bnLeave() { if (BN.on) BN.quit = true; else if (BN.old) bnBack(1); if ($('bnd').open) $('bnd').close(); }
function bnUI() {
  setInterval(scrWatch, 1000);
  $('g-auto').onclick = bnOpen; $('bn-x').onclick = () => $('bnd').close(); $('bn-basic').onclick = () => bnStart(0); $('bn-fullt').onclick = () => bnStart(1); $('bn-g').onclick = e => { const b = e.target.closest('button'); if (b) { press($('bn-g'), b.dataset.v); audio.play('tick'); } };
  $('bn-stop').onclick = () => { BN.quit = true; }; $('bn-c').onclick = e => { const b = e.target.closest('button'); if (b) { audio.play('tick'); bnPick(+b.dataset.v); } }; $('bn-keep').onclick = bnTake; $('bn-old').onclick = () => { bnBack(); $('g-d').textContent = 'Your old settings are back.'; }; addEventListener('keydown', e => { if (e.key === 'Escape' && BN.on && !$('bnd').open) { e.preventDefault(); BN.quit = true; } });
}

// ---- all settings to a file, and back
const setSay = s => { $('s-msg').textContent = s; };
function setSave() { save(); let s; try { s = JSON.parse(localStorage.killtithe); } catch { return setSay('This browser does not let the game read its own settings, so there is nothing to save.'); } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ game: SETF, ...s }, null, 1)], { type: 'application/json' })); a.download = 'unrail-tournament-settings.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); setSay('Saved as unrail-tournament-settings.json. Your browser puts it in your downloads folder.'); }
async function setLoad(f) { if (!f) return; let o; try { if (f.size > 2e5) throw 0; o = JSON.parse(await f.text()); if (!o || ![SETF, 'Killtithe settings'].includes(o.game) || typeof o.gfx !== 'object') throw 0; } catch { return setSay('This is not a settings file of this game. Nothing changed.'); } bnLeave(); tourLeave(); TOUR.ba = null; const r = { ...RULE }; restore(o); if (inGame()) { Object.assign(RULE, r); fi = r.f; } sound(wantS); refresh(); save(); setSay('Your settings are loaded.'); }
const SETF = 'UNR[AI]L TOURNAMENT settings'; // files from before the new name still load
