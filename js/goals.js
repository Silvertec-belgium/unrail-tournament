// Assault: what the attackers have to do, one objective after the other. Four kinds:
//   hold: stand in a circle    break: shoot one or more targets    turn: throw every switch or winch, in any order    carry: bring a thing to a place
// Every objective is a list of points; as.v says how far each of them is, from 0 to 1. The host decides, online.js sends v and the thing that is carried.
// The thing (it): home, carry, drop (it stays where its carrier fell, until an attacker picks it up), in (put down in the ring: from then on the ring works like every other one, for SETS seconds) and set (it burns).
// it.last is where it lay before: it goes back there when nobody can reach it.
const HULL = 900, FUSE = 4, BLAST = 11, SETS = 8, HEAVY = .7, SPOTC = 0xffb229;
function stagesOf(sc) {
  return (sc.meta.stages || []).map(s => ({ ...s, p: sc.B(s.p), sp: { A: [...s.spA, ...(s['spA+'] || [])].map(p => sc.B(p)), B: [...s.spB, ...(s['spB+'] || [])].map(p => sc.B(p)) }, it: s.it && sc.B(s.it),
    pts: (s.pts || [{ p: s.p }]).map((q, i, l) => ({ r: s.r, ...q, i, p: sc.B(q.p), hp: (s.hp || HULL) / l.length })) }));
}
const near_ = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r && Math.abs(a.y - b.y) < 3;
const GOALS = {
  obj() { return this.stages[Math.min(this.stages.length - 1, this.as.stage)]; }, // the one we are at
  stage() { // open and shut the gates for the objective we are at, and start it from nothing
    const s = this.as, gs = this.sc.gate || [], on = this.game === 'asl', shut = on ? gs.filter(g => g.s >= s.stage) : [], solid = on ? this.props.filter(q => q.tree) : []; for (const g of gs) g.open = shut.includes(g) ? 0 : 1; this.walls_(); this.graph.close([...shut, ...solid, ...gs.filter(g => on && g.open && g.rest).flatMap(g => g.rest.filter(q => !q.low))]);
    for (const t of this.brks) t.dead = 1; this.brks = []; s.prog = s.fuse = s.busy = 0; s.v = []; s.it = null; this.ring.visible = on; for (const b of this.bots) { b.goal = null; b.pick = -1; } if (!on) return;
    const o = this.obj(), k = o.t; s.v = o.pts.map(() => 0); if (k === 'break') this.brks = o.pts.map(q => ({ brk: 1, i: q.i, p: q.p, r: q.w || 3.2, dead: 0, team: other(s.atk), hp: 1, n: '' })); if (k === 'carry') s.it = { st: 'home', by: null, p: o.it.clone(), last: o.it.clone() };
    this.marks.forEach((m, i) => { const q = o.pts[i]; m.visible = !!q; if (q) { m.position.copy(q.p); m.kind(k !== 'break', q.r, q.my); } });
  },
  // what you can bump into besides the arena itself: gates that are shut or only just begin to open, what is left of the others, and switches
  walls_() { const on = this.game === 'asl', M = this.sc.col.boundsTree; M.l = [...M.l.slice(0, M.n), ...(this.sc.gate || []).flatMap(g => !g.open || (on && g.kind && g.k < g.pass) ? [g.tree] : on && g.rest ? g.rest.map(q => q.tree) : []), ...(on ? this.props.filter(q => q.tree).map(q => q.tree) : [])]; },
  // the gates on their way. The ones with a kind (live.js) know themselves how they open, the others sink into the floor
  ways(dt) {
    const s = this.as; let re = 0; for (const g of this.sc.gate) {
      if (!g.kind) { const y = g.y + (g.open ? -g.h - .4 : 0); g.o.position.y += Math.max(-dt * 5, Math.min(dt * 5, y - g.o.position.y)); g.o.visible = g.o.position.y > g.y - g.h; continue; }
      if (!g.open) { if (g.k) { g.k = 0; g.set(0); g.reset?.(); re = 1; } g.harm?.(g.s === s.stage ? s.prog : 0, g.s === s.stage, this); continue; } if (g.k >= 1) continue;
      const was = g.k; if (!was) { if (g.sound) this.hear(g.sound, g.p, .9, 100, { rate: .5 }); if (g.snap) { this.hear('boom2', g.p, 1, 160, { rate: .6 }); this.fx.sparks(g.p, 0xffb060, 50, 11, .9); for (let i = 0; i < 14; i++) this.fx.puff(g.p.clone().add(V(RND(-1, 1), RND(-1, 1) * g.d[1], RND(-1, 1) * g.d[2])), 0x6a6058, 1.2, RND(3, 6), RND(1.4, 2.6), .5, .7); } }
      g.k = Math.min(1, was + dt * g.rate); g.set(g.k); if (was < g.pass && g.k >= g.pass) { re = 1; this.aside(g); } if (g.thud && was < .6 && g.k >= .6) this.hear('boom2', g.p, .6, 110, { rate: .75 });
    } if (re) this.walls_();
  },
  // whoever stands where the rubble comes down is pushed out of it, towards the middle of the way
  aside(g) { for (const b of [...(this.spec ? [] : [this.p]), ...(this.host() ? this.bots : [])]) for (const q of g.rest || []) if (!q.low && !b.dead && Math.abs(b.p.x - q.p.x) < q.d[0] + .4 && Math.abs(b.p.z - q.p.z) < q.d[2] + .4 && b.p.y < q.p.y + q.d[1] && b.p.y + 1.8 > q.p.y - q.d[1]) b.p.z = q.p.z + (q.p.z < g.p.z ? 1 : -1) * (q.d[2] + .5); },
  // --- progress. tally_ is the bar on the screen
  crack(n, i = 0) { const s = this.as, o = this.obj(), q = o.pts[i]; if (this.game !== 'asl' || o.t !== 'break' || this.phase !== 'play' || !q || s.v[i] >= 1) return; s.v[i] = Math.min(1, s.v[i] + n / q.hp); this.sum_(); if (s.v[i] >= 1) this.did(i); },
  sum_() { const s = this.as, o = this.obj(), it = s.it; if (it) { const f = q => Math.hypot(q.x - o.p.x, q.z - o.p.z); s.prog = s.fuse > 0 ? 1 : it.st === 'in' ? s.v[0] : Math.max(0, Math.min(1, 1 - f(it.p) / f(o.it))); } else s.prog = s.v.reduce((a, b) => a + b, 0) / (s.v.length || 1); },
  // one point is finished. On the host this can finish the objective; everybody hears about it
  did(i) { const s = this.as, o = this.obj(), l = s.v.filter(v => v < 1).length; this.gone(i); if (!l) { if (this.host()) this.won(); return; } this.cb('ev', 'point'); if (o.one) this.cb('note', `${o.one[0]}. ${l === 1 ? 'One' : l} to go`); for (const b of this.bots) { b.goal = null; b.pick = -1; } },
  gone(i) { const o = this.obj(), t = this.brks[i]; if (t) { t.dead = 1; if (o.kind) { this.fx.blast(t.p.clone(), 0xff8a30, 2.4); this.fx.sparks(t.p, 0xffb060, 40, 9, .8); this.hear('boom2', t.p, .9, 110); } } },
  assault(dt) {
    if (this.game !== 'asl') return; const s = this.as, o = this.obj(); this.ways(dt); if (s.it?.st === 'set' && this.phase === 'play' && (this.tk = (this.tk || 0) - dt) <= 0) { const l = Math.max(0, FUSE - (this.t - (this.lit || 0))); this.tk = .10 + .10 * l; this.hear('tick', s.it.p, .9, 45, { rate: 1.5 - .1 * l }); }
    if (this.phase === 'play') { if (this.host()) this.siege(dt, s, o); else if (s.it?.by) s.it.p.copy(s.it.by.p); if (s.it) this.sum_(); } this.sc.live?.(this, dt); this.signs(dt);
  },
  siege(dt, s, o) {
    const L = this.all.filter(b => !b.dead && !b.gone && !(b.me && this.mode === 'menu')), at = (b, p, r) => Math.hypot(b.p.x - p.x, b.p.z - p.z) < r && Math.abs(b.p.y - p.y) < 2.4;
    if (o.t === 'hold' || o.t === 'turn' || s.it?.st === 'in') { s.busy = 0; for (const q of o.pts) { if (s.v[q.i] >= 1) continue; let a = 0, d = 0; for (const b of L) if (at(b, q.p, q.r)) b.team === s.atk ? a++ : d++; if (a) s.busy = Math.max(s.busy, d >= a ? 2 : 1); if (a > d) s.v[q.i] = Math.min(1, s.v[q.i] + dt / (o.s || SETS) * (.75 + .25 * Math.min(3, a - d))); else if (!a) s.v[q.i] = Math.max(0, s.v[q.i] - dt * .025); if (s.v[q.i] >= 1 && s.it && o.give) { this.gift(); return this.won(); } if (s.v[q.i] >= 1 && s.it) { const b = L.find(b => b.team === s.atk && at(b, q.p, q.r)); s.it.st = 'set'; s.fuse = FUSE; s.v[0] = .999; s.busy = 0; this.word('set', b); return; } if (s.v[q.i] >= 1) { this.did(q.i); if (this.obj() !== o || this.phase !== 'play' || !s.v.length) return; } } this.sum_(); return; }
    const it = s.it; if (!it) return; if (s.fuse > 0) { s.fuse -= dt; if (s.fuse <= 0 || this.clock <= dt * 1.5) { s.fuse = 0; this.bang(); this.won(); } return; } // it burns: too late to stop it
    if (it.st === 'carry') { const b = it.by; if (!b || b.dead || b.gone || !this.all.includes(b)) this.lose(); else { it.p.copy(b.p); if (at(b, o.p, o.r)) { it.st = 'in'; it.by = null; it.p.copy(o.p); s.v[0] = 0; this.word('in', b); } } return; }
    for (const b of L) if (b.team === s.atk && at(b, it.p, 1.8)) { it.last = it.p.clone(); it.st = 'carry'; it.by = b; this.word('take', b); break; }
  },
  // the carrier fell: it lies there, on the ground below. Out of the arena, or where nobody can walk to: back to where it lay before
  lose() { const s = this.as, o = this.obj(), it = s.it, b = it.by; s.v[0] = s.busy = 0; it.by = null; const p = this.lies_(it.p); it.p.copy(p || it.last); it.st = p || it.last.distanceTo(o.it) > .1 ? 'drop' : 'home'; this.word(p ? 'drop' : 'back', b); },
  lies_(from) { const h = this.fx.ray(from.clone().add(V(0, 1, 0)), V(0, -1, 0), 30), G = this.graph; if (!h || h.point.y < (this.sc.meta.kill ?? -40) + 1.4) return null; const p = h.point.clone(), i = G.near(p), q = G.p[i]; return Math.hypot(q.x - p.x, q.z - p.z) < 3 && Math.abs(q.y - p.y) < 1.5 && G.path(i, G.near(this.obj().p)) ? p : null; },
  word(k, b) { // what happened to the thing, told once to everybody
    const o = this.obj(), n = o.item; for (const q of this.bots) { q.goal = null; } if (k === 'take') { this.cb('ev', 'pad'); this.cb('note', b?.me ? `You have the ${n}. Bring it to ${o.to}` : `${b?.n || 'Somebody'} has the ${n}`); } else if (k === 'in') { this.cb('ev', 'pad'); this.cb('note', `The ${n} is in the ring. ${SETS} seconds to go`); } else if (k === 'set') { this.setter = b || null; this.lit = this.t; this.tk = 0; this.cb('ev', 'point'); this.cb('note', 'The fuse is burning. Get away from it'); } else this.cb('note', k === 'drop' ? `The ${n} is on the ground` : k === 'back' ? `The ${n} fell out of reach. It is back where it lay before` : `The ${n} is back at its place`);
  },
  // a thing that is only handed over: a flash, and nobody gets hurt
  gift() { const p = this.obj().p.clone().add(V(0, 1, 0)); this.fx.sparks(p, 0x90ffb0, 46, 7, .9); this.hear('toll', p, .8, 160, { rate: 1.3 }); },
  bang() { const o = this.obj(), p = o.p.clone().add(V(0, 1, 0)), s = this.as.stage; this.fx.blast(p, 0xff9030, 9); this.fx.sparks(p, 0xffb060, 90, 16, 1.1); this.hear('boom', p, 1, 220); this.hear('toll', p, .7, 220); this.caught(p); for (const g of this.sc.gate) if (g.s === s && !g.kind) { g.o.position.y = g.y - g.h - .4; for (const e of [-.3, .3]) this.fx.blast(g.p.clone().add(V(0, e * g.h, e * g.d[2] * 2)), 0xff7a28, 5); } },
  // the blast does not ask whose side you are on. Every computer decides about its own fighters; a wall in between takes most of it
  caught(p) { const w = this.setter; if (this.mode === 'menu') return; for (const b of this.all) { if (b.dead || b.gone || (this.net && !this.net.mine(b))) continue; const to = b.p.clone().add(V(0, 1.1, 0)).sub(p), l = to.length(); if (l > BLAST) continue; to.divideScalar(l || 1); const n = 165 * (1 - l / BLAST) * (this.wall(p, to, l) < l - .5 ? .35 : 1); if (n > 3) this.wound(b, n, to, w && w !== b && this.foe(w, b) ? w : POWDER, Math.min(12, n * .13) * .123); } },
  // on the other computers: what the host says about this objective, and what is new in it
  told(v, th, prog, quiet, who) {
    const s = this.as, o = this.obj(); s.prog = prog; if (Array.isArray(v)) o.pts.forEach((q, i) => { const n = num(v[i], 0, 1), was = s.v[i] || 0; s.v[i] = n; if (n >= 1 && was < 1) { if (quiet) { if (this.brks[i]) this.brks[i].dead = 1; } else this.did(i); } });
    const it = s.it; if (!it || !Array.isArray(th)) return; const st = ['home', 'carry', 'drop', 'set'].includes(th[0]) ? th[0] === 'drop' && th[5] === 1 && near_(VEC(th.slice(1, 4)), o.p, .5) ? 'in' : th[0] : 'home', by = th[4] ? who(th[4]) : null; if (st === 'carry' && !by) return; const w = it.by, nw = st !== it.st || (st === 'carry' && by !== w); it.st = st; it.by = st === 'carry' ? by : null; if (st !== 'carry') { it.p.copy(VEC(th.slice(1, 4))); } if (nw && !quiet) this.word(st === 'carry' ? 'take' : w && (st === 'home' || (st === 'drop' && Math.hypot(it.p.x - w.p.x, it.p.z - w.p.z) > 6)) ? 'back' : st, st === 'carry' ? by : w);
  },
  // --- the line under the clock
  line() {
    const s = this.as, o = this.obj(), atk = this.spec || s.atk === this.p.team, it = s.it, n = s.v.filter(v => v >= 1).length; if (s.busy === 2) return 'Contested'; if (it) { const c = `The ${o.item}`, w = it.by?.n; if (s.fuse > 0 || it.st === 'set') return 'The fuse is burning. Get away from it'; if (it.st === 'in') return s.busy ? atk ? `Setting it at ${o.to}` : 'They are setting it. Get into the ring' : `${c} is in the ring. ${atk ? this.spec ? '' : 'Get into it' : 'Keep them out'}`.trim(); if (it.st === 'carry') return it.by?.me ? `You carry it. Run to ${o.to}` : atk ? `${w} carries it${this.spec ? '' : '. Stay close'}` : `${w} carries it. Stop them`; if (it.st === 'drop') return `${c} lies on the ground. ${atk ? this.spec ? '' : 'Pick it up' : 'Keep them off'}`.trim(); }
    return (atk ? o.a : o.d) + (s.v.length > 1 && n ? `. ${n} of ${s.v.length} done` : '');
  },
  // --- what you see: the marks in the air, the switches and locks, and the thing itself
  signs(dt) {
    const s = this.as, o = this.obj(), t = this.t, it = s.it, go = this.phase === 'play'; this.marks.forEach((m, i) => { if (s.v[i] >= 1) m.visible = false; else if (m.visible) m.show(s.v[i] || 0, t); });
    for (const q of this.props) { const v = q.s < s.stage ? 1 : q.s === s.stage ? s.v[q.i] || 0 : 0; q.at += Math.max(-dt * 1.5, Math.min(dt * 1.5, v - q.at)); if (v >= 1 && q.s < s.stage) q.at = 1; q.o.set(q.at, v >= 1, t, q.s === s.stage); }
    this.stages.forEach((q, i) => { if (!q.thing) return; const g = q.thing, on = i === s.stage && !!it && go; g.visible = on && !(it.by?.me && this.mode !== 'menu'); if (!on) return; const c = it.by; if (c) { const a = Math.sin(c.yaw), b = Math.cos(c.yaw); g.position.set(c.p.x + a * .42, c.p.y + .82, c.p.z + b * .42); g.rotation.set(0, c.yaw, .16); g.scale.setScalar(.82); } else { g.position.copy(it.p); g.rotation.set(0, i, it.st === 'drop' ? .12 : 0); g.scale.setScalar(1); } g.live(t, it.st === 'set'); });
    const m = this.thing; m.visible = go && !!it && !['in', 'set'].includes(it.st) && !it.by?.me; if (m.visible) { const c = it.st === 'carry'; m.kind(!c, 1.4, c ? 3.1 : 2.3); m.position.copy(it.p); if (!c) m.position.y += .06; m.show(0, t); } // a ring of light round it wherever it lies
  },
  setGoals() { // once for every arena: the marks and the models
    this.stages = stagesOf(this.sc); this.brks = []; this.props = []; this.ring = new T.Group(); this.ring.visible = false; this.sc.add(this.ring); this.marks = [0, 1, 2, 3].map(() => sign(SPOTC)); this.thing = sign(SPOTC); this.ring.add(...this.marks, this.thing);
    this.stages.forEach((s, i) => { if (s.item) { s.thing = MODEL[s.kind](); s.thing.visible = false; this.sc.add(s.thing); } else if (s.kind) for (const q of s.pts) { if (q.bare) continue; const o = MODEL[s.kind](), e = { s: i, i: q.i, o, at: 0 }; o.position.copy(q.p); o.rotation.y = q.f || 0; o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); this.sc.add(o); if (o.size) { const [w, h, d] = o.size, c = Math.abs(Math.cos(q.f || 0)) > .7, x = c ? w : d, z = c ? d : w, g = new T.BoxGeometry(x, h, z).toNonIndexed(); g.translate(q.p.x, q.p.y + h / 2, q.p.z); Object.assign(e, { p: q.p.clone().setY(q.p.y + h / 2), d: [x / 2, h / 2, z / 2], tree: new T.MeshBVH(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(g.attributes.position.array.slice(), 3))) }); } this.props.push(e); } });
  },
  // --- computer players
  close_(p, r, a = 0) { const G = this.graph, l = [], C = [G.near(p)]; for (let i = 0; i < G.n; i++) { const q = G.p[i], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < r && d >= a && Math.abs(q.y - p.y) < 2 && G.room[i] > .6 && (!a || G.e[i].some(e => !G.bad.has(e.id)))) l.push(i); } return G.p[(l.length ? l : C)[Math.random() * (l.length || 1) | 0]]; },
  view_(q) { if (q.see) return q.see; const G = this.graph, l = []; for (let i = 0; i < G.n; i++) { const p = G.p[i], d = p.distanceTo(q.p); if (d > 19 || d < 3 || G.room[i] < .7) continue; const e = p.clone().setY(p.y + 1.45), v = q.p.clone().sub(e), n = v.length(); if (this.wall(e, v.divideScalar(n), n) >= n - ((q.w || 3.2) > 2 ? 2.4 : .7)) l.push(i); } return q.see = l.length ? l : [G.around(q.p, 17)]; }, // where you can shoot it from
  raid(b, L, at) {
    const s = this.as, o = this.obj(), G = this.graph, atk = b.team === s.atk, it = s.it, open = o.pts.filter(q => !(s.v[q.i] >= 1)), P = p => G.p[p]; if (!open.length) return at(o.p, 'attack', 2);
    if (this.coop(b.team) && L.smart > .2 && this.heeds(b, L)) { const g = this.squadraid(b, L, at, open); if (g) return g; }
    if (it && it.st !== 'in') {
      const w = it.by, far = b.p.distanceTo(it.p); if (atk) { if (w === b) return at(o.p, 'attack', .5); if (w) return b.role === 'defend' || far < 24 ? { ...at(w.p, 'escort', 3.5), who: w } : at(this.close_(o.p, 13), 'escort', 3); if (it.st === 'set') return at(this.close_(o.p, 19, BLAST + .5), 'escort', 3); return b.role === 'defend' && far > 30 ? at(this.close_(it.p, 12), 'escort', 3) : at(it.p, 'attack', .4); }
      if (it.st === 'set') return at(this.close_(o.p, 25, BLAST + 1), 'defend', 2); if (w) return b.role === 'defend' && L.smart > .2 ? at(this.close_(o.p, 11), 'defend', 2) : { ...at(w.p, 'chase', 3), who: w }; if (it.st === 'drop') return at(this.close_(it.p, b.role === 'defend' ? 14 : 8), 'defend', 2); return at(this.close_(o.p, b.role === 'defend' ? 9 : 20), 'defend', 2);
    }
    const T_ = this.bots.filter(q => q.team === b.team), k = Math.max(0, T_.indexOf(b)); if (!open.some(q => q.i === b.pick) || Math.random() < .12) b.pick = open[Math.random() < .12 ? Math.random() * open.length | 0 : (k >> 1) % open.length].i; const q = o.pts[b.pick];
    if (atk) { if (o.t === 'break') { const l = this.view_(q); return at(P(l[Math.random() * l.length | 0]), 'attack', 3); } return at(q.bare || o.t === 'hold' && !o.mid ? q.p : this.close_(q.p, q.r - .3, o.mid || .9), 'attack', .8); }
    const hot = o.t !== 'break' && Math.random() < L.team * L.smart && open.find(q => this.all.some(e => e.team === s.atk && !e.dead && !e.gone && !(e.me && this.mode === 'menu') && Math.abs(e.p.y - q.p.y) < 3 && Math.hypot(e.p.x - q.p.x, e.p.z - q.p.z) < q.r + 1.5)); if (hot) { b.pick = hot.i; return { ...at(q.bare || o.t === 'hold' && !o.mid ? hot.p : this.close_(hot.p, hot.r - .3, o.mid || .9), 'defend', 1), re: 2, fast: 1 }; } // somebody is at work there: go and stop them
    return at(P(G.around(V(q.p.x, q.p.y - (o.t === 'break' ? 1.5 : 0), q.p.z), b.role === 'defend' ? 9 : 17)), 'defend', 2);
  },
  // listens to the team for a while, or does its own thing for a while: how often depends on the level
  heeds(b, L) { if (this.t > (b.again ?? -1)) { b.again = this.t + 10; b.heed = Math.random() < L.team; } return b.heed; },
  // places around a point from where you see it: to cover somebody who works there, or to guard it
  cover_(q, a, z) { const C = this.cov_ ||= new Map(), key = [q.p.x | 0, q.p.y | 0, q.p.z | 0, a, z].join(); if (C.has(key)) return C.get(key); const G = this.graph, l = []; for (let i = 0; i < G.n; i++) { const p = G.p[i], d = Math.hypot(p.x - q.p.x, p.z - q.p.z); if (d >= a && d < z && Math.abs(p.y - q.p.y) < 6 && G.room[i] > .7 && G.e[i].some(e => !G.bad.has(e.id)) && this.clear_(p, q.p)) l.push(p); } if (!l.length) l.push(this.close_(q.p, z)); C.set(key, l); return l; },
  squadraid(b, L, at, open) {
    const s = this.as, o = this.obj(), G = this.graph, atk = b.team === s.atk, it = s.it, d = p => b.p.distanceTo(p), S = this.crews?.[b.team], us = this.all.filter(q => q.team === b.team && !q.dead && !q.gone && !(q.me && this.mode === 'menu')), foes = this.all.filter(q => q.team !== b.team && !q.dead && !q.gone && !(q.me && this.mode === 'menu')), order = p => us.filter(q => q !== b && q.p.distanceTo(p) < d(p)).length, pickp = l => l[Math.random() * l.length | 0], free = l => { let m = -1, r = l[0]; for (let i = 0; i < 5; i++) { const q = pickp(l), v = Math.min(9, ...us.filter(u => u !== b && u.goal).map(u => u.goal.p.distanceTo(q))); if (v > m) { m = v; r = q; } } return r; };
    if (!S) return null; if (S.stage !== s.stage + '/' + s.round) { S.stage = s.stage + '/' + s.round; S.meet = null; for (const q of us) { q.go = 0; q.wt = undefined; } }
    if (it && it.st !== 'in') {
      const w = it.by; if (atk && w && w !== b) { // one half runs ahead and clears the way, the other half stays behind the carrier
        if (!S.route || S.w !== w || this.t - S.rt > 1) { S.w = w; S.rt = this.t; S.route = this.line_(G.path(G.near(w.p), G.near(o.p))); } const n = order(w.p); if (n % 2 && S.route) { const q = S.route.find(q => q.s > 11); if (q) return { ...at(q.p, 'escort', 2), re: 1, fast: 1 }; } return { ...at(w.p, 'escort', 4), who: w, fast: 1 }; }
      if (atk && !w && it.st !== 'set') return order(it.p) < 2 ? { ...at(it.p, 'attack', .4), fast: 1 } : at(free(this.cover_({ p: it.p }, 3, 12)), 'escort', 2); // the two nearest fetch it, the others cover them
      if (!atk && w) { // cut the carrier off between them and where they must go
        if (d(w.p) < 14 || b.foe === w) return { ...at(w.p, 'chase', 2.5), who: w, fast: 1 }; if (!S.route || S.w !== w || this.t - S.rt > 1) { S.w = w; S.rt = this.t; S.route = this.line_(G.path(G.near(w.p), G.near(o.p))); } const v = RUN * L.sp; if (L.smart > .5 && S.route && order(o.p) > 0) for (const q of S.route) if (q.s > 3 && d(q.p) * 1.25 / v < q.s / (v * HEAVY) - .4) return { ...at(q.p, 'chase', 1.5), re: 1.2, fast: 1 }; return at(free(this.cover_(o, 2, 11)), 'defend', 1.5); }
      return null;
    }
    const near = (q, r) => foes.filter(e => Math.abs(e.p.y - q.p.y) < 4 && Math.hypot(e.p.x - q.p.x, e.p.z - q.p.z) < r);
    if (atk) {
      const g = L.smart > .5 && !foes.some(e => d(e.p) < 15) && open.every(q => d(q.p) > 24) && this.gather(b, S, b.spot || b.p, o.p, at); if (g) return g; if (o.t === 'break') return null;
      const q = open.length > 1 ? open.slice().sort((x, y) => d(x.p) - d(y.p) + (s.v[y.i] - s.v[x.i]) * 12)[0] : open[0], n = order(q.p), hold = q.bare || o.t === 'hold' && !o.mid, most = near(q, q.r).length ? 9 : 3; b.pick = q.i; // three in the ring is as fast as it goes: the others keep the defenders away from it
      if (open.length > 1 && n >= 3) { const e = open.find(e => e !== q); if (e) { b.pick = e.i; return { ...at(this.close_(e.p, e.r - .3, e.bare ? 0 : .9), 'attack', .8), re: 4 }; } } if (n < most) return { ...at(hold ? q.p : this.close_(q.p, q.r - .3, o.mid || .9), 'attack', .8), re: 4 }; return { ...at(free(this.cover_(q, q.r + 1, 13)), 'escort', 1.2), stay: 2.5, re: 4 };
    }
    if (o.t === 'break') return null; const hot = open.map(q => [q, near(q, q.r + 6).length]).sort((x, y) => y[1] - x[1])[0]; if (hot[1]) { const q = hot[0]; b.pick = q.i; if (near(q, q.r + .5).length) return { ...at(q.bare || o.t === 'hold' && !o.mid ? q.p : this.close_(q.p, q.r - .3, o.mid || .9), 'defend', 1), re: 1.5, fast: 1 }; }
    const q = hot[1] ? hot[0] : open[us.indexOf(b) % open.length]; return { ...at(free(this.cover_(q, 2, 12)), 'defend', 1.2), stay: RND(2.5, 5), look: S.look?.[q.i] }; // guards spread out around it, each with a view of it
  },
  mark_(b, eye, reach) { let best = null, bd = Math.min(reach, 40); for (const o of this.brks) { if (o.dead) continue; const to = o.p.clone().sub(eye), l = to.length(); if (l < bd && this.wall(eye, to.divideScalar(l), l) >= l - (o.r > 2 ? 2.4 : .7)) { best = o; bd = l; } } return best; }
};
// A ring on the floor to stand in, or only the mark in the air above something
function sign(c) {
  const g = new T.Group(), M = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), M2 = M.clone(), a = new T.Mesh(new T.TorusGeometry(1, .02, 6, 72), M), w = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 64, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { p: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float p;void main(){float k=(1.-u.y);float on=step(u.x,p);gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(.9,1.,1.),on)*k*k*(on>0.?1.1:.45),1.);}' })), m = new T.Mesh(new T.OctahedronGeometry(.4), M2); M2.depthTest = false; M2.opacity = .9; m.renderOrder = 25; a.rotation.x = PI / 2; g.add(a, w, m);
  g.kind = (h, r, my) => { a.visible = w.visible = h; if (!h) r = 1; a.scale.setScalar(r); w.scale.set(r, 1.3, r); w.position.y = .65; g.my = my || (h ? 4.2 : 4.6); }; g.show = (p, t) => { w.material.uniforms.p.value = p; m.position.y = g.my + Math.sin(t * 2.4) * .18; m.rotation.y = t * 1.5; }; g.visible = false; return g;
}
// Their materials glow a little by themselves: most of these stand in dark corners, and people have to find them
const own = (n, c = 0xffffff) => { const m = pbr(n, { color: c, metalness: .35 }); m.emissive = new T.Color(c); m.emissiveMap = m.map; m.emissiveIntensity = .16; return m; };
// The models. set(how far, done, time, is it now): moves them. size: what you bump into
const gleamM = (c, k = 1.6) => new T.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: k }), girdle = (g, m, r, y) => { const q = new T.Mesh(new T.TorusGeometry(r, .02, 6, 26), m); q.rotation.x = PI / 2; q.position.y = y; g.add(q); };
const toCarry = (g, E) => { const k = E.emissiveIntensity; g.live = t => { E.emissiveIntensity = k * (1 + .35 * Math.sin(t * 4)); }; g.traverse(m => { m.castShadow = m.receiveShadow = true; }); return g; };
const MODEL = {
  lever() { // a reactor switch: a post with a big lever, amber until it is thrown
    const g = new T.Group(), S = own('gmetal'), P = own('panel', 0x9aa4a8), H = own('gpaint', 0xc23a18), E = new T.MeshStandardMaterial({ color: 0, emissive: 0xff7a1a, emissiveIntensity: 5 }), b = (m, w, h, d, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); return q; };
    const f = new T.Mesh(new T.CylinderGeometry(.62, .72, .14, 24), S); f.position.y = .07; g.add(f); b(P, .62, 1.06, .5, 0, .66, 0); b(S, .72, .1, .6, 0, 1.22, 0); for (const s of [-1, 1]) { b(S, .1, .5, .34, s * .27, 1.46, 0); b(E, .05, .7, .03, s * .22, .68, .262); b(E, .05, .7, .03, s * .22, .68, -.262); } const e = new T.Mesh(new T.CylinderGeometry(.09, .09, .12, 14), E); e.position.set(0, 1.32, 0); g.add(e);
    const a = new T.Group(), r = new T.Mesh(new T.CylinderGeometry(.04, .05, .95, 10), S), k = new T.Mesh(new T.CylinderGeometry(.075, .075, .46, 14), H), x = new T.Mesh(new T.CylinderGeometry(.08, .08, .5, 14), S); r.position.y = .47; k.position.y = .95; k.rotation.z = x.rotation.z = PI / 2; a.add(r, k, x); a.position.y = 1.56; g.add(a);
    g.size = [.9, 1.5, .8]; g.set = (v, done, t, now) => { a.rotation.x = -.95 + 1.9 * v; E.emissive.setHex(done ? 0x2dff7a : 0xff7a1a); E.emissiveIntensity = done ? 4 : now ? 4 + 2 * Math.sin(t * 6) : 1.6; }; return g;
  },
  winch() { // a drum of cable between two plates, with a hand wheel on each side
    const g = new T.Group(), S = own('gmetal'), P = own('panel'), C = own('steel'), B = own('gpaint', 0xb87a24), E = new T.MeshStandardMaterial({ color: 0, emissive: 0xff8a20, emissiveIntensity: 4 }), b = (m, w, h, d, x, y, z, o = g) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); o.add(q); return q; };
    b(S, 2.2, .14, 1.3, 0, .07, 0); for (const s of [-1, 1]) { b(P, .16, 1.25, 1.0, s * .78, .75, 0); b(E, .02, .08, .7, s * .872, 1.2, 0); } const r = new T.Group(); r.position.y = .86; g.add(r); const cy = (m, R, l, x) => { const q = new T.Mesh(new T.CylinderGeometry(R, R, l, 24), m); q.rotation.z = PI / 2; q.position.x = x; r.add(q); return q; }; cy(C, .36, 1.4, 0); for (let i = 0; i < 11; i++) { const q = new T.Mesh(new T.TorusGeometry(.4, .052, 6, 24), S); q.rotation.y = PI / 2; q.position.x = -.55 + i * .11; r.add(q); } cy(S, .07, 2.3, 0);
    for (const s of [-1, 1]) { const w = new T.Mesh(new T.TorusGeometry(.46, .045, 8, 28), B); w.rotation.y = PI / 2; w.position.x = s * 1.1; r.add(w); for (let i = 0; i < 3; i++) { const q = b(B, .05, .9, .06, s * 1.1, 0, 0, r); q.rotation.x = i * PI / 3; } } b(S, .1, .1, .1, 0, 1.5, -.4); b(S, 1.7, .12, .12, 0, 1.36, -.42);
    g.size = [2.1, 1.35, 1.1]; g.set = (v, done, t, now) => { r.rotation.x = v * 14; E.emissive.setHex(done ? 0x2dff7a : 0xff8a20); E.emissiveIntensity = done ? 4 : now ? 4 + 2 * Math.sin(t * 6) : 1.6; }; return g;
  },
  lock() { // a bolted lock on a door. It glows hotter with every hit, and is gone when it breaks
    const g = new T.Group(), S = own('gmetal'), P = own('gpaint', 0xb8902a), E = new T.MeshStandardMaterial({ color: 0, emissive: 0xff5a14, emissiveIntensity: 4 }), b = (m, w, h, d, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); return q; };
    b(P, .3, 1.15, 1.15, 0, 0, 0); for (const y of [-.4, .4]) b(S, .34, .16, 2.2, .02, y, 0); for (const y of [-.4, .4]) for (const z of [-.9, .9]) { const q = new T.Mesh(new T.CylinderGeometry(.1, .1, .14, 6), S); q.rotation.z = PI / 2; q.position.set(-.18, y, z); g.add(q); }
    const w = new T.Mesh(new T.TorusGeometry(.26, .05, 8, 28), E), c = new T.Mesh(new T.CylinderGeometry(.17, .2, .16, 20), S); w.rotation.y = PI / 2; w.position.x = -.17; c.rotation.z = PI / 2; c.position.x = -.18; g.add(w, c); g.set = (v, done, t, now) => { g.visible = !done; E.emissiveIntensity = now ? 4 + v * 12 + 2 * Math.sin(t * (6 + v * 20)) : 2; }; return g;
  },
  keg() { // black powder: a barrel with iron hoops and a cord in the lid
    const g = new T.Group(), W = own('timber', 0xc89a68), S = own('gmetal'), E = new T.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xff9a30, emissiveIntensity: 1 }), R = [[0, 0], [.3, 0], [.36, .16], [.4, .4], [.4, .5], [.36, .74], [.3, .9], [.27, .9], [.27, .86], [0, .86]].map(q => new T.Vector2(...q)), b = new T.Mesh(new T.LatheGeometry(R, 22), W); g.add(b); for (const [y, r] of [[.1, .345], [.26, .385], [.64, .387], [.8, .345]]) { const h = new T.Mesh(new T.CylinderGeometry(r + .012, r + .012, .06, 22, 1, true), S); h.position.y = y; g.add(h); }
    const c = new T.Mesh(new T.CylinderGeometry(.024, .03, .26, 8), own('canvas')), e = new T.Mesh(new T.SphereGeometry(.05, 10, 8), E); c.position.set(.03, .98, 0); c.rotation.z = -.3; e.position.set(.07, 1.1, 0); g.add(c, e); g.live = (t, lit) => { E.emissiveIntensity = lit ? 16 + 8 * Math.sin(t * 40) : 3 + Math.sin(t * 5); e.scale.setScalar(lit ? 2.2 : 1); }; g.traverse(m => { m.castShadow = m.receiveShadow = true; }); return g;
  },
  // --- things to deliver: they glow a little, so that you find them
  hand() { // the hand of a statue, in green bronze
    const g = new T.Group(), M = own('gpaint', 0x4c9a78), E = gleamM(0x70ffc0), b = (w, h, d, x, y, z, rx = 0, rz = 0) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), M); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); }; b(.34, .2, .28, 0, .1, 0); b(.46, .44, .2, 0, .4, 0); [[-.17, .34], [-.055, .42], [.06, .4], [.17, .32]].forEach(([x, h], i) => b(.095, h, .12, x, .6 + h / 2, .02, .12, (1.5 - i) * .07)); b(.1, .32, .12, .29, .5, .03, 0, -.8); girdle(g, E, .33, .04); return toCarry(g, E);
  },
  book() { // a heavy book that shines between its pages
    const g = new T.Group(), C = own('velvet', 0xa02c30), P = own('canvas', 0xf0e4c4), S = own('brassp', 0xe0b050), E = gleamM(0x78ff9c), b = (m, w, h, d, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); }; b(C, .62, .07, .84, 0, .035, 0); b(P, .56, .17, .76, .015, .15, 0); b(E, .575, .03, .775, .015, .15, 0); b(C, .62, .07, .84, 0, .27, 0); b(C, .07, .3, .84, -.31, .152, 0); for (const z of [-.36, .36]) for (const x of [-.26, .26]) b(S, .13, .03, .13, x, .305, z); b(S, .2, .03, .2, 0, .305, 0); return toCarry(g, E);
  },
  fuse() { // a fuse as long as an arm: glass between two caps of copper
    const g = new T.Group(), S = own('brassp', 0xd88848), G = new T.MeshStandardMaterial({ color: 0xa8d0d8, transparent: true, opacity: .35, roughness: .1 }), E = gleamM(0x70c8ff), c = (m, R, l, x) => { const q = new T.Mesh(new T.CylinderGeometry(R, R, l, 18), m); q.rotation.z = PI / 2; q.position.set(x, .22, 0); g.add(q); }; c(S, .2, .2, -.42); c(S, .2, .2, .42); c(S, .07, .2, -.6); c(S, .07, .2, .6); c(E, .035, .7, 0); c(G, .16, .68, 0); return toCarry(g, E);
  },
  lens() { // the lens of a lighthouse: rings of glass in a brass frame
    const g = new T.Group(), S = own('brassp', 0xe0b050), G = new T.MeshStandardMaterial({ color: 0xc8f0f0, transparent: true, opacity: .5, roughness: .08 }), E = gleamM(0xfff0b0, 2); for (const [R, t] of [[.42, .05], [.31, .035], [.2, .03]]) { const q = new T.Mesh(new T.TorusGeometry(R, t, 8, 30), R > .4 ? S : G); q.position.y = .5; g.add(q); } const d = new T.Mesh(new T.SphereGeometry(.17, 18, 12), G), e = new T.Mesh(new T.SphereGeometry(.07, 10, 8), E), f = new T.Mesh(new T.CylinderGeometry(.2, .26, .08, 20), S); d.scale.z = .5; d.position.y = e.position.y = .5; f.position.y = .04; g.add(d, e, f); return toCarry(g, E);
  },
  serum() { // a flask in a steel cradle
    const g = new T.Group(), S = own('gmetal'), G = new T.MeshStandardMaterial({ color: 0xc8ffd0, transparent: true, opacity: .35, roughness: .08 }), E = gleamM(0x70ff50, 2.4), c = (m, a, b, h, y) => { const q = new T.Mesh(new T.CylinderGeometry(a, b, h, 18), m); q.position.y = y; g.add(q); }; c(S, .26, .28, .1, .05); c(E, .15, .15, .46, .34); c(G, .2, .2, .62, .41); c(S, .22, .22, .08, .74); c(S, .07, .07, .14, .84); for (let i = 0; i < 4; i++) { const q = new T.Mesh(new T.CylinderGeometry(.02, .02, .66, 6), S); q.position.set(Math.cos(i * PI / 2 + .8) * .235, .42, Math.sin(i * PI / 2 + .8) * .235); g.add(q); } return toCarry(g, E);
  },
  knot() { // a glowing bulb between thorns. It beats faster with every hit, and is gone when it breaks
    const g = new T.Group(), W = own('bark', 0xa08060), E = gleamM(0x78ff40, 3), q = new T.Mesh(new T.IcosahedronGeometry(.46, 2), E); q.scale.set(.8, 1.15, 1); g.add(q); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - i / 5.5, r = Math.sqrt(Math.max(0, 1 - y * y)), d = V(r * Math.cos(a), y, r * Math.sin(a)), c = new T.Mesh(new T.ConeGeometry(.085, .62, 6), W); c.position.copy(d).multiplyScalar(.62); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.add(c); }
    for (let i = 0; i < 3; i++) { const t = new T.Mesh(new T.TorusGeometry(.6, .075, 6, 22), W); t.rotation.set(i * 1.05, i * 1.9, .4); g.add(t); } g.set = (v, done, t, now) => { g.visible = !done; q.scale.setScalar(1 + (now ? .08 + .1 * v : .03) * Math.sin(t * (3 + v * 14))); E.emissiveIntensity = now ? 3 + v * 8 + Math.sin(t * (3 + v * 14)) : 1.6; }; return g;
  },
  charge() { // for the crystal: four sticks in a steel cradle, with a clock on top
    const g = new T.Group(), S = own('gmetal'), R = own('gpaint', 0xb02a14), Y = own('hazard'), E = new T.MeshStandardMaterial({ color: 0, emissive: 0x4fe0ff, emissiveIntensity: 4 }), b = (m, w, h, d, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); }; b(S, .84, .08, .5, 0, .05, 0); for (const y of [.2, .42]) for (const z of [-.12, .12]) { const q = new T.Mesh(new T.CylinderGeometry(.115, .115, .8, 16), R); q.rotation.z = PI / 2; q.position.set(0, y, z); g.add(q); }
    for (const x of [-.27, .27]) b(Y, .1, .54, .54, x, .31, 0); b(S, .34, .16, .3, 0, .62, 0); b(E, .24, .02, .18, 0, .71, 0); for (const s of [-1, 1]) b(S, .05, .26, .05, s * .27, .7, 0); b(S, .6, .05, .06, 0, .84, 0); g.live = (t, lit) => { E.emissive.setHex(lit ? 0xff4a20 : 0x4fe0ff); E.emissiveIntensity = lit ? (Math.sin(t * 34) > 0 ? 14 : 1) : 4 + 2 * Math.sin(t * 4); }; g.traverse(m => { m.castShadow = m.receiveShadow = true; }); return g;
  }
};
