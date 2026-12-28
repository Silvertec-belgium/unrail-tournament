// The camera behind the menus: it flies through Fairweather, and glides to the right place when a graphics setting changes
const TOUR = { u: .02, k: 1, at: null, hold: 0, then: null, w: null, from: null, p: V(), l: V(), f: 62, probe: null, calm: true, shot: 0, ba: null };
const spotOf = n => { const [p, l, f, w] = SPOT[n]; return { p: B3(p), l: B3(l), f, w }; };
// Go to a place, wait until the camera and the weather are there, then do f
function tourTo(n, f) { const T_ = TOUR; T_.then?.(); T_.then = f; T_.hold = 7; if (T_.at === n && T_.k >= 1) return; if (T_.at !== n) { T_.at = n; T_.from = { p: T_.p.clone(), l: T_.l.clone(), f: T_.f }; T_.k = still.matches ? 1 : 0; dipIf(spotOf(n).p); } }
// If a wall or a roof stands in between, the picture goes dark for a moment instead of flying through it
function dipIf(to) { const a = TOUR.from.p, d = to.clone().sub(a), n = d.length(); d.normalize(); const h = maw.col.boundsTree.raycastFirst(new T.Ray(a.clone(), d), T.DoubleSide); TOUR.dip = +!!(h && h.distance < n - .2); }
function tourLeave() { const T_ = TOUR; const f = T_.then; T_.then = null; f?.(); beforeAfter(false); T_.at = null; T_.k = 1; T_.w = null; $('dip').style.opacity = 0; }
const tourHeld = () => cur === 'options' && !!TOUR.at && !inGame();
function tourCam(dt, mv) {
  const T_ = TOUR; let g; if (!T_.at && !T_.calm && mv) T_.u = (T_.u + dt / 105) % 1;
  if (T_.at) g = spotOf(T_.at); else if (T_.calm || !mv) { g = spotOf('wide'); g.l.x += Math.sin(t * .06) * 7 * mv; g.p.y += Math.sin(t * .09) * .5 * mv; } else { const [a, b] = flyP(), q = a.getUtoTmapping(T_.u); g = { p: a.getPoint(q), l: b.getPoint(q), f: 70 }; }
  if (T_.k < 1 && T_.from) { T_.k = Math.min(1, T_.k + dt / (T_.at ? 1.15 : 2.2)); const e = T_.k * T_.k * (3 - 2 * T_.k), o = T_.from, far = o.p.distanceTo(g.p); if (T_.dip) { const w = e < .5 ? e * .12 : 1 - (1 - e) * .12; g.p = o.p.clone().lerp(g.p, w); g.l = o.l.clone().lerp(g.l, w); } else { g.p = o.p.clone().lerp(g.p, e); g.p.y += Math.sin(e * PI) * Math.min(3, far * .1); g.l = o.l.clone().lerp(g.l, e); } g.f = o.f + (g.f - o.f) * e; }
  $('dip').style.opacity = T_.k < 1 && T_.dip ? Math.min(1, (1 - Math.abs(T_.k * 2 - 1)) * 1.7) : 0;
  T_.p.copy(g.p); T_.l.copy(g.l); T_.f = g.f; view.fov = g.f * (narrow() ? 1.12 : 1); view.position.copy(g.p); view.lookAt(g.l); view.updateProjectionMatrix();
  if (T_.at && T_.k >= 1 && WX.near) { const f = T_.then; if (f) { T_.then = null; f(); T_.hold = 7; } if ((T_.at === 'wall') && (T_.shot -= dt) <= 0) wallShot(); if (!T_.ba?.off && (T_.hold -= dt) <= 0) { T_.w = WX.p; T_.at = null; T_.from = { p: T_.p.clone(), l: T_.l.clone(), f: T_.f }; T_.k = 0; const b = T_.calm ? spotOf('wide').p : (([a]) => a.getPoint(a.getUtoTmapping(T_.u)))(flyP()); dipIf(b); } }
}
// Shots against the wall with the rings, to judge the light from shots and the sparks
const noFoil = () => null; noFoil.near = () => []; const WALLG = ['ninepin', 'coldlamp', 'tollgate', 'dirge', 'hail'];
function wallShot() { const w = WALLG[TOUR.n = ((TOUR.n ?? -1) + 1) % WALLG.length], a = B3([-15.2, -8.2, 1.5]), d = B3([-20.7, -7.6 + RND(-.8, .8), 1.5 + RND(-.5, .5)]).sub(a).normalize(); TOUR.shot = w === 'dirge' ? .3 : 1.0; home.fx.shoot(w, a, a, d, 'A', true, noFoil, () => { }, { alt: 0, pow: 0, by: home, team: 'A' }); }
// What the weather should be now: tied to the match clock in a match, so that everybody sees the same rain
function weather(dt) {
  skyTurn(dt); if (scene.kk !== 'fair' || scene.airKey) return; const T_ = TOUR; let w; if (BN.wx !== null) { WX.p = BN.wx; wxSet(BN.wx); return; } if (T_.probe) { WX.p = WAT[SPOT[T_.probe][3]]; wxSet(WX.p); return; }
  if (inGame()) w = .06 + match.mt / WLONG; else if (cur === 'fighters' || cur === 'weapons') w = WAT.noon; else if (cur === 'options' && T_.at) w = WAT[SPOT[T_.at][3]]; else if (still.matches) w = WAT.eve; else { T_.w = (T_.w ?? WX.p) + dt / (cur === 'options' ? 130 : WLONG); w = T_.w; }
  if (cur !== 'options' && cur !== 'play' && cur !== 'host' && cur !== 'maps') T_.w = null; WX.near = wxTick(dt, w);
}
// Before / after: puts the old settings back for a moment
function beforeAfter(on) { const b = TOUR.ba; if (b?.off && !on) { Object.assign(GFX, b.now); b.off = false; gfx(); } showBA(); }
function showBA() { const b = TOUR.ba, e = $('g-ba'); e.hidden = !b; if (!b) return; e.setAttribute('aria-pressed', !!b.off); e.textContent = b.off ? `Now before: ${b.a}. Show after` : `Now after: ${b.z}. Show before`; }
// These need new programs from the graphics card, and that can take a while
const gfxSoon = k => { if (['set', 'lights', 'tex'].includes(k)) busy({ n: 'Graphics', s: 'One moment' }, gfx); else gfx(); };
function changeGfx(k, next, a, z) { // k: the setting, or a ready-made set. next: what changes
  beforeAfter(false); const was = { ...GFX }; Object.assign(GFX, next); showGfx(); save(); TOUR.ba = { k, was, now: { ...GFX }, a, z, off: false }; showBA(); const p = k === 'set' ? 'wide' : SPOTOF[k]; if (cur !== 'options' || inGame() || scene.kk !== 'fair' || !p) { if (!p) TOUR.ba = null; showBA(); gfxSoon(k); return; } tourTo(p, () => gfxSoon(k));
}
