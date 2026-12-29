// Play, with Assault chosen: the camera flies through the arena and stops at every objective, with the words for attack and defend beside it. The buttons jump to an objective.
// One red fighter does every objective in front of the camera. flights.json has a flight for each arena, made by tools/flights.js and tools/flightfit.py:
//   at = [the words change, the objective falls, the moment to show when nothing may move] for each objective, end = when it starts again
//   sc = the scenes, each with a cut in front of it. t: when it starts, o: which objective, k: the camera [x, y, z, look x, y, z, field of view] and f: the fighter [x, y, z, yaw], both every quarter second
//        v: [when, which point, how long] it is worked on, c: when the charge is [taken, set, blown up], gun: it is shot at
// Everything on the page keeps its place; only the big title makes way for the objective.
$('play').querySelector('h1').insertAdjacentHTML('afterend', '<div id="aso"><small></small><h2></h2><div class="ch"><button type="button" id="asop">Pause</button><div id="asoc" role="group" aria-label="Objectives"></div></div><div id="how"></div></div>');
// What to do, in a few words, for the two or three objectives of every arena: [attack, defend]. The seconds are those of the arena files and of SETS in goals.js
const HOWTO = (() => {
  const ring = 'Step into the ring too, or shoot them', aim = 'Shoot them before they can aim', car = 'Shoot the carrier, or step into the ring too', off = x => `Shoot them away from the ${x}`;
  return {
    seal: [['Stand in the ring for 7 seconds', ring], ['Shoot the big round door', aim], ['Stand 2.5 seconds at each switch', off('switches')]],
    freight: [['Stand in the ring for 7 seconds', ring], ['Shoot both locks: door and roof', aim], ['Stand in the ring for 10 seconds', ring]],
    fort: [['Carry the keg to the wall, stand 8 seconds', car], ['Stand 7 seconds at the winch', ring], ['Stand 14 seconds under the bell', ring]],
    mast: [['Shoot the big wooden shutter', aim], ['Stand 5 seconds at each winch', off('winches')], ['Stand 12 seconds between the engines', ring]],
    mine: [['Stand in the ring for 7 seconds', ring], ['Carry the charge to the crystal, stand 8 seconds', car], ['Stand 12 seconds in front of the heart', ring]],
    silo: [['Stand 8 seconds at the switch in each hut', off('switches')], ['Carry the charge to the door, stand 8 seconds', car], ['Stand 12 seconds behind the missile', ring]],
    rig: [['Stand 4 seconds at each valve', off('valves')], ['Shoot both locks beside the gate', aim], ['Stand 12 seconds under the tower', ring]],
    tomb: [['Carry the powder to the door, stand 8 seconds', car], ['Stand 4 seconds at each lever', off('levers')], ['Shoot the golden coffin', aim]],
    keep: [['Shoot both chains off the gate', aim], ['Stand 5 seconds at each winch', off('winches')], ['Carry the powder to the pillar, stand 8 seconds', car]],
    ward: [['Stand in the ring for 9 seconds', ring], ['Stand 4 seconds at each switch', off('switches')], ['Carry the charge to the thing, stand 8 seconds', car]],
    deep: [['Stand 8 seconds at each wheel', off('wheels')], ['Shoot both locks at the great lamp', aim], ['Carry the charge to the machine, stand 8 seconds', car]],
    ice: [['Shoot all four terminals, in any order', aim], ['Stand 10 seconds under the great pump', ring]],
    gun: [['Shoot the compressor, below deck at the stern', aim], ['Stand 10 seconds in the control room', ring]],
    express: [['Stand 6 seconds at each crank', off('cranks')], ['Carry the fuse to the fuse box, stand 8 seconds', car], ['Stand 11 seconds at the brake', ring]],
    museum: [['Stand 10 seconds at the desk', ring], ['Carry the hand to the statue, stand 8 seconds', car], ['Stand 8 seconds at each key', off('keys')]],
    beacon: [['Stand 8 seconds at the winch', ring], ['Carry the lens to the yard gate, stand 8 seconds', car], ['Stand 10 seconds in the lamp room', ring]],
    hush: [['Stand 7 seconds at each wheel', off('wheels')], ['Carry the book to the binding room, stand 8 seconds', car], ['Stand 11 seconds at the book stand', ring]],
    thorn: [['Shoot the three glowing knots', aim], ['Carry the serum to the great tree, stand 8 seconds', car], ['Stand 11 seconds under the heart', ring]],
    widow: [['Stand 8 seconds at each winch', off('winches')], ['Shoot both locks beside the door', aim], ['Stand in the ring for 12 seconds', ring]],
  };
})();
const FL = { all: null, on: null, u: 0, k: 0, go: 0, stop: false, s: null, map: '' };
asset('flights.json').then(u => fetch(u)).then(r => r.json()).then(j => { FL.all = j; }).catch(console.warn);
const flightWords = k => {
  FL.k = k; const s = FL.s?.[k - 1], w = s && HOWTO[FL.map][k - 1], [a, b] = $('aso').children; a.textContent = s ? `Objective ${k} of ${FL.s.length}` : 'Assault'; b.textContent = s ? s.n : MI[RULE.map].n;
  $('how').innerHTML = (w ? [`<b class="A">Attack</b> ${w[0]}`, `<b class="B">Defend</b> ${w[1]}`] : ['The attack starts here', `${['', 'One objective', 'Two objectives', 'Three objectives'][FL.s?.length] || 'Three objectives'}, one after the other`]).map(q => `<p>${q}</p>`).join('');
};
const flightMark = (t, f) => { const at = f ? [0, ...f.at.map(q => q[0]), f.end] : null; [...$('asoc').children].forEach((e, j) => { press1(e, j === FL.k); e.lastChild.style.width = at ? Math.max(0, Math.min(1, (t - at[j]) / (at[j + 1] - at[j]))) * 100 + '%' : 0; }); };
const press1 = (e, v) => { const s = String(v); if (e.getAttribute('aria-pressed') !== s) e.setAttribute('aria-pressed', s); };
// the block stands well above the description where the window has room for it. Its height is that of the longest objective, so the buttons stay where they are. On a phone the settings stand above it, in a low window the menu: the general description goes first, then lines of its own, until it fits
const flightNext = () => $('play').classList.contains('low') ? $('play').querySelector('.nick') : $('mdesc');
function flightFit() {
  const e = $('aso'), k = FL.k; if (!$('play').classList.contains('asl') || cur !== 'play') return; e.style.setProperty('--up', '0px');
  for (const [low, n] of narrow() ? [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] : [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3]]) {
    $('play').classList.toggle('low', !!low); e.dataset.lo = n; e.style.minHeight = ''; let h = 0; for (let i = 0; i <= (FL.s?.length || 0); i++) { flightWords(i); h = Math.max(h, e.offsetHeight); } e.style.minHeight = h + 'px';
    if (e.getBoundingClientRect().top >= (narrow() ? $('play').querySelector('.modes').getBoundingClientRect().bottom + 4 : 62)) break;
  }
  flightWords(k); if (narrow()) return; flightMid(); const r = e.getBoundingClientRect(), gap = flightNext().getBoundingClientRect().top - r.bottom; e.style.setProperty('--up', Math.max(0, Math.min(110 - gap, r.top - 66)) + 'px');
}
function flightShow() {
  const a = MODES[RULE.g][3] === 'asl' && !MP, m = MI[RULE.map]; $('play').classList.toggle('asl', a); if (!a) { FL.map = ''; return; } if (FL.map === m.k) return flightFit(); FL.map = m.k; FL.s = null; FL.u = FL.go = 0; $('asoc').innerHTML = ''; flightWords(0); flightFit();
  asset(`m_${m.k}.json`).then(u => fetch(u)).then(r => r.json()).then(j => { if (FL.map !== m.k) return; FL.s = j.stages; $('asoc').innerHTML = ['Start', ...j.stages.map(s => s.n)].map((n, i) => `<button type="button" data-v="${i}" aria-pressed="${!i}" title="${esc(n)}"><b>${i || n}</b>${i ? `<span>. ${esc(n)}</span>` : ''}<i></i></button>`).join(''); flightFit(); }).catch(console.warn);
}
$('asoc').onclick = e => { const b = e.target.closest('button'); if (!b) return; audio.play('tick'); FL.go = +b.dataset.v; flightWords(FL.go); if (FL.on) FL.u = flightAt(FL.go); else flightMark(0); };
$('asop').onclick = () => { FL.stop = !FL.stop; $('asop').textContent = FL.stop ? 'Go on' : 'Pause'; audio.play('tick'); };
const flightAt = k => k ? FL.all[FL.map].at[k - 1][0] : 0;
const flightOn = () => cur === 'play' && !MP && FL.all?.[FL.map] && MODES[RULE.g][3] === 'asl' && match && match.game === 'asl' && match.mode === 'menu' && !match.net && !NET.game && !BN.on && scene === match.sc && scene.kk === FL.map;
const flightTime = () => { const f = FL.all[FL.map], k = f.at.filter(q => FL.u >= q[0]).length; return still.matches && k ? f.at[k - 1][2] : FL.u; }; // without movement it stands at each objective
const flightScene = (f, t) => { let s = f.sc[0]; for (const q of f.sc) if (q.t <= t) s = q; return s; };
const flightMix = (K, x) => { const N = K.length - 1; x = Math.max(0, Math.min(N, x)); const i = Math.min(N - 1, Math.floor(x)), u = x - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(N, i + 2)]; return b.map((v, j) => v + .5 * u * (c[j] - a[j] + u * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + u * (3 * (v - c[j]) + d[j] - a[j])))); }; // a smooth line through the points
// true while it flies: then the fight behind the menu rests
function flight(dt) {
  if (FL.on && (FL.on !== match || !flightOn())) { const m = FL.on; FL.on = null; if (onBack() || m.mode !== 'menu') { view.clearViewOffset(); view.updateProjectionMatrix(); } /* the other pages have an offset of their own */ for (const b of m.bots) b.a.o.visible = b.bl.visible = true; for (const q of m.items) q.o.visible = !m.insta; if (m.mode === 'menu' && !m.net) m.setup(m.game, RULE.insta, m.size); if (!flightOn()) { FL.u = FL.go = 0; if (FL.map) flightWords(0); } }
  if (!flightOn()) return false; const m = match, f = FL.all[FL.map];
  if (!FL.on) { FL.on = m; FL.u = flightAt(FL.go); FL.go = 0; m.setup('asl', RULE.insta, m.size); for (const b of m.bots) { b.a.o.visible = b.bl.visible = false; b.dead = 0; } FL.b = m.bots.find(b => b.team === 'A'); FL.b.a.arm('verdict'); }
  for (const q of m.items) { q.o.visible = false; if (q.o.put && q.on) { q.o.visible = false; q.o.put(); } } // no weapons or health packs in the rings: they are not what the objective is about
  if (!FL.stop) FL.u += dt; if (FL.u >= f.end) FL.u = 0; const t = flightTime(), sc = flightScene(f, t), u = t - sc.t, st = Math.min(m.stages.length - 1, f.at.filter(q => t >= q[1]).length); if (m.as.stage !== st || FL.sc !== sc || u < FL.lu - .3) { m.as.stage = st; m.stage(); FL.gun = 0; } FL.sc = sc; FL.lu = u;
  m.t += dt; m.mt += dt; m.sc.anim(m.mt); const b = FL.b, s = m.as, it = s.it;
  if (sc.f) { // the fighter who does it
    const F = flightMix(sc.f, u * 4), G = flightMix(sc.f, u * 4 + .2), o = b.p.clone(); b.p.copy(B3(F)); b.v.copy(B3(G)).sub(b.p).multiplyScalar(20); b.v.y = 0; b.yaw = F[3]; b.g = true; b.air = 0; b.so = 0; m.show(b, dt);
    if (s.stage === sc.o) {
      if (it && sc.c) { it.by = null; const [a, z] = sc.c; if (u < a) it.st = 'home'; else if (u < sc.v[0][0]) { it.st = 'carry'; it.by = b; it.p.copy(b.p); } else if (u < z) { it.st = 'in'; it.p.copy(m.obj().p); } else { it.st = 'set'; it.p.copy(m.obj().p); } }
      s.v = m.obj().pts.map(() => 0); for (const [a, i, d] of sc.v || []) s.v[i] = Math.max(0, Math.min(1, (u - a) / d)); if (it) s.v[0] = Math.min(.999, s.v[0]); m.obj().pts.forEach((q, i) => { const e = m.brks[i]; if (s.v[i] >= 1 && e && !e.dead) m.gone(i); }); s.busy = it && s.v[0] > 0 ? 1 : 0; s.fuse = 0; m.sum_();
      if (sc.gun && (FL.gun -= dt) <= 0) { const i = (sc.v || []).findIndex(([a, , d]) => u >= a && u < a + d); if (i >= 0) { FL.gun = .34; const q = m.obj().pts[sc.v[i][1]].p.clone(), r = () => (Math.random() - .5) * .5, e = b.a.gun.getWorldPosition(b.p.clone()), d = q.add(V(r(), r(), r())).clone().sub(e), l = m.wall(e, d.clone().normalize(), d.length() + 2), h = e.clone().addScaledVector(d.normalize(), l); m.fx.beam(e, h); m.fx.sparks(h, 0xffb060, 16, 6, .4); } }
    } else if (sc.c && FL.boom !== sc) { FL.boom = sc; const p = m.stages[sc.o].p.clone(); p.y += 1; if (m.stages[sc.o].give) m.fx.sparks(p, 0x90ffb0, 46, 7, .9); else { m.fx.blast(p, 0xff9030, 7); m.fx.sparks(p, 0xffb060, 60, 14, 1); } }
    if (u < 1) FL.boom = 0;
  } else b.a.o.visible = b.bl.visible = false;
  m.ways(dt); m.sc.live?.(m, dt); m.signs(dt); m.fx.tick(dt); return true;
}
const flightMid = () => { FL.x = Math.max(.07, Math.min(.16, ([...$('play').querySelectorAll($('mdesc').offsetWidth ? '#mdesc' : '.who button')].pop().getBoundingClientRect().right + $('play').querySelector('.modes').getBoundingClientRect().left) / 2 / innerWidth - .5)) * innerWidth; }; // the middle of the free space between the words and the settings
function flightCam() {
  if (!FL.on || !flightOn()) return; const f = FL.all[FL.map], t = flightTime(), k = f.at.filter(q => FL.u >= q[0]).length; if (k !== FL.k) flightWords(k); flightMark(FL.u, f); const sc = flightScene(f, t), o = flightMix(sc.k, (t - sc.t) * 4);
  view.setViewOffset(innerWidth, innerHeight, narrow() ? 0 : -FL.x, 0, innerWidth, innerHeight); view.fov = o[6] * (narrow() ? 1.12 : 1); view.position.copy(B3(o)); view.lookAt(view.position.clone().add(B3(o.slice(3)))); view.updateProjectionMatrix();
}
addEventListener('resize', flightFit); document.fonts.ready.then(flightFit); flightShow();
