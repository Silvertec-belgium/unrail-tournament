// Play, with Assault chosen: the camera flies through the arena and stops at every objective, with the words for attack and defend beside it. The buttons jump to an objective.
// flights.json has a flight for each arena: k = [x, y, z, look x, y, z, field of view] every quarter second, at = [the words change, the objective falls, the camera arrives] for each objective.
// Everything on the page keeps its place; only the big title makes way for the objective.
$('play').querySelector('h1').insertAdjacentHTML('afterend', '<div id="aso"><small></small><h2></h2><p></p><p></p><div><button type="button" id="asop">Pause</button><div id="asoc" role="group" aria-label="Objectives"></div></div></div>');
const FL = { all: null, on: null, u: 0, k: 0, go: 0, stop: false, s: null, map: '' };
asset('flights.json').then(u => fetch(u)).then(r => r.json()).then(j => { FL.all = j; }).catch(console.warn);
const flightWords = k => { FL.k = k; const s = FL.s?.[k - 1], [a, b, c, d] = $('aso').children; a.textContent = s ? `Objective ${k} of ${FL.s.length}` : 'Assault'; b.textContent = s ? s.n : MI[RULE.map].n; c.innerHTML = s ? '<b class="A">Attack</b> ' + esc(s.a) : 'Three objectives, one after the other.'; d.innerHTML = s ? '<b class="B">Defend</b> ' + esc(s.d) : 'The attack starts here.'; };
const flightMark = (t, f) => { const at = f ? [0, ...f.at.map(q => q[0]), f.end] : null; [...$('asoc').children].forEach((e, j) => { press1(e, j === FL.k); e.lastChild.style.width = at ? Math.max(0, Math.min(1, (t - at[j]) / (at[j + 1] - at[j]))) * 100 + '%' : 0; }); };
const press1 = (e, v) => { const s = String(v); if (e.getAttribute('aria-pressed') !== s) e.setAttribute('aria-pressed', s); };
// the block stands well above the description where the window has room for it. Its height is that of the longest objective, so the buttons stay where they are. On a phone the settings stand above it: it gives up lines until it fits
function flightFit() {
  const e = $('aso'), k = FL.k; if (!$('play').classList.contains('asl') || cur !== 'play') return; e.style.setProperty('--up', '0px');
  for (let n = 0; n < 5; n++) { e.dataset.lo = n; e.style.minHeight = ''; let h = 0; for (let i = 0; i <= (FL.s?.length || 0); i++) { flightWords(i); h = Math.max(h, e.offsetHeight); } e.style.minHeight = h + 'px'; if (!narrow() || e.getBoundingClientRect().top >= $('play').querySelector('.modes').getBoundingClientRect().bottom + 4) break; } flightWords(k);
  if (narrow()) return; const r = e.getBoundingClientRect(), gap = $('mdesc').getBoundingClientRect().top - r.bottom; e.style.setProperty('--up', Math.max(0, Math.min(110 - gap, r.top - 66)) + 'px');
}
function flightShow() {
  const a = MODES[RULE.g][3] === 'asl', m = MI[RULE.map]; $('play').classList.toggle('asl', a); if (!a) { FL.map = ''; return; } if (FL.map === m.k) return flightFit(); FL.map = m.k; FL.s = null; FL.u = FL.go = 0; $('asoc').innerHTML = ''; flightWords(0); flightFit();
  asset(`m_${m.k}.json`).then(u => fetch(u)).then(r => r.json()).then(j => { if (FL.map !== m.k) return; FL.s = j.stages; $('asoc').innerHTML = ['Start', ...j.stages.map(s => s.n)].map((n, i) => `<button type="button" data-v="${i}" aria-pressed="${!i}" title="${esc(n)}"><b>${i || n}</b>${i ? `<span>. ${esc(n)}</span>` : ''}<i></i></button>`).join(''); flightFit(); }).catch(console.warn);
}
$('asoc').onclick = e => { const b = e.target.closest('button'); if (!b) return; audio.play('tick'); FL.go = +b.dataset.v; flightWords(FL.go); if (FL.on) FL.u = flightAt(FL.go); else flightMark(0); };
$('asop').onclick = () => { FL.stop = !FL.stop; $('asop').textContent = FL.stop ? 'Go on' : 'Pause'; audio.play('tick'); };
const flightAt = k => k ? FL.all[FL.map].at[k - 1][2] : 0;
const flightOn = () => cur === 'play' && FL.all?.[FL.map] && MODES[RULE.g][3] === 'asl' && match && match.game === 'asl' && match.mode === 'menu' && !match.net && !NET.game && !BN.on && scene === match.sc && scene.kk === FL.map;
// true while it flies: then the fight behind the menu rests
function flight(dt) {
  if (FL.on && (FL.on !== match || !flightOn())) { const m = FL.on; FL.on = null; if (onBack() || m.mode !== 'menu') { view.clearViewOffset(); view.updateProjectionMatrix(); } /* the other pages have an offset of their own */ for (const b of m.bots) b.a.o.visible = b.bl.visible = true; if (m.mode === 'menu' && !m.net) m.setup(m.game, RULE.insta, m.size); if (!flightOn()) { FL.u = FL.go = 0; if (FL.map) flightWords(0); } }
  if (!flightOn()) return false; const m = match, f = FL.all[FL.map];
  if (!FL.on) { FL.on = m; FL.u = flightAt(FL.go); FL.go = 0; m.setup('asl', RULE.insta, m.size); for (const b of m.bots) b.a.o.visible = b.bl.visible = false; }
  if (!FL.stop) FL.u += dt; if (FL.u >= f.end) FL.u = 0; const s = Math.min(m.stages.length - 1, f.at.filter(q => FL.u >= q[1]).length); if (m.as.stage !== s) { m.as.stage = s; m.stage(); }
  m.t += dt; m.mt += dt; m.sc.anim(m.mt); m.assault(dt); m.fx.tick(dt); return true;
}
function flightCam() {
  if (!FL.on || !flightOn()) return; const f = FL.all[FL.map], K = f.k, N = K.length - 1, k = f.at.filter(q => FL.u >= q[0]).length; if (k !== FL.k) flightWords(k); flightMark(FL.u, f);
  const t = still.matches ? flightAt(k) : FL.u, x = Math.min(N, t * 4), i = Math.min(N - 1, Math.floor(x)), u = x - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(N, i + 2)], o = b.map((v, j) => v + .5 * u * (c[j] - a[j] + u * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + u * (3 * (v - c[j]) + d[j] - a[j])))); // a smooth line through the points; without movement it stands at each objective
  view.setViewOffset(innerWidth, innerHeight, narrow() ? 0 : -innerWidth * .07, 0, innerWidth, innerHeight); view.fov = o[6] * (narrow() ? 1.12 : 1); view.position.copy(B3(o)); view.lookAt(view.position.clone().add(B3(o.slice(3)))); view.updateProjectionMatrix();
}
addEventListener('resize', flightFit); document.fonts.ready.then(flightFit); flightShow();
