// What UT99 had on top of the match itself: the shield belt and the power-ups, weapons that the dead leave behind, bodies that stay solid, crouching, playing dead, swimming and burning, a closer look at the winner,
// the end of Last man standing for you, and the rules that change how a match feels. The match (match.js) asks for all this at the right moments
// --- what lies there only once in a while. first: seconds before it lies there for the first time. time: how long it works
const POWER = {
  belt: { n: 'Shield belt', c: 0xffc040, first: 12, most: 150, ok: b => (b.belt || 0) < 150 },
  dmg: { n: 'Triple damage', c: 0xb04cff, first: 30, time: 30, ok: () => true },
  inv: { n: 'Invisibility', c: 0x8fd8ff, first: 45, time: 45, ok: () => true },
  boots: { n: 'Jump boots', c: 0x5dff8a, first: 10, jumps: 3, ok: b => (b.boots || 0) < 3 }
};
const AIRT = 20, FLOAT = 1.02, BURN = { lava: 40, slime: 25 }, LEDGE = 3.4, LOOT_T = 15, BODY_T = 14; // AIRT: seconds under water. FLOAT: how far your feet hang below the surface. BURN: damage a second. LEDGE: how high above the surface you can still pull yourself out
const HAND = { get x() { return [1, 0, -1, 1][OPT.hand] ?? 1; }, get off() { return OPT.hand === 3; } }; // 0 right, 1 centre, 2 left, 3 hidden
// your own order of weapons, the best one first, and whether you take a better one in hand when you pick it up
const TASTE = { list: null, sw: true, get all() { return GUN.filter(g => g !== 'gaff').sort((a, b) => GTIER[b] - GTIER[a]); }, of(k) { if (k === 'gaff' || !this.list) return GTIER[k] ?? 0; const i = this.list.indexOf(k); return i < 0 ? 0 : this.list.length - i; } };
const wide = t => t.fat || 1, tall = t => t.cor || t.fake ? LOW3 : t.inw ? LOW2 : t.cr > .5 ? LOW2 : TALL, TALL = [.3, .75, 1.15, 1.6], LOW2 = [.3, .65, 1], LOW3 = [.15, .4];
mixin(Match, {
  // --- a fresh start for one fighter
  calm_(b) { b.belt = b.pd = b.iv = b.boots = b.fake = b.cr = b.hush = b.act = b.inw = b.burnt = b.heat = 0; b.breath = AIRT; b.how = ''; if (BOSS[b.fid]) b.ar = 100; b.ghost = !!this.law.veil; if (b.me) { b.zm = 1; b.ez = 1.66; } },
  // does this kind of thing lie in the arena under these rules
  lies(k) { if (this.game === 'lms') return false; if (k in POWER) return this.law.power; return !(this.law.snipe && k in WS); },
  rack() { this.tune = this.rn ? this.tune || 0 : 0; this.pod = null; this.showMe(0); if (!this.spec) this.w = null; for (const it of this.items) if (it.k[0] === '+') it.o.hue?.(this.law.snipe ? 'rail' : it.k.slice(1)); this.clearBodies(); },
  // --- damage
  left_over(t, n) { if (this.law.hard) n *= HARD; n -= Math.min(t.belt || 0, n); return n - Math.min(t.ar || 0, n * .6); },
  soak(t, n, raw) { if (t.belt > 0 && !raw) { const s = Math.min(t.belt, n); t.belt -= s; n -= s; if (t.belt <= 0) { t.belt = 0; this.hear('shieldoff', t.p, .9, 60, t.me ? { p: undefined } : {}); } } const a = raw === 'air' ? 0 : Math.min(t.ar || 0, n * .6); t.ar -= a; t.hp -= n - a; },
  // --- picking up. Every kind of thing has a sound of its own, and the rare ones are heard all over the arena
  empower(b, k) { if (k === 'belt') b.belt = 150; else if (k === 'dmg') b.pd = POWER.dmg.time; else if (k === 'inv') b.iv = POWER.inv.time; else b.boots = POWER.boots.jumps; if (b.bot) b.sw = Math.min(b.sw || 0, .2); },
  chime(b, k) { const s = k in POWER ? 'p_' + k : k in HEAL ? 'p_' + k : k[0] === '+' ? 'p_ammo' : k[0] === 'a' ? 'p_' + k : 'p_gun', far = k in POWER ? 400 : 32; if (b.me) audio.play(s, k in POWER ? 1 : .8); else this.hear(s, b.p, k in POWER ? .9 : .55, far, k in POWER ? { ref: 14 } : {}); },
  reborn(it) { if (this.mode === 'menu') return; const big = it.k in POWER || it.k === 'a100' || it.k === 'a50' || it.k === 'hk' || it.k === 'tocsin'; if (it.p.distanceTo(this.p.p) < 40) this.fx.sparks(it.p.clone().add(V(0, .8, 0)), it.k in POWER ? POWER[it.k].c : 0xffd090, 12, 3, .5); this.hear(big ? 'p_back' : 'p_backs', it.p, big ? .9 : .5, big ? 70 : 26); },
  get things() { return this.loot?.length ? this.items.concat(this.loot) : this.items; },
  // --- what the dead leave behind: the weapon in their hand, with what was still in it
  spill(t) {
    const k = t.wp; if (this.insta || this.game === 'lms' || this.law.snipe || !(k in WS) || ['ram', 'gaff', 'verdict'].includes(k) || this.phase !== 'play' || (WS[k].most && !(t.mag > 0))) return; const o = t.p.clone().add(V(0, .9, 0)), a = RND(TAU), d = V(Math.sin(a), 0, Math.cos(a)), l = Math.min(.9, this.wall(o, d, 1.2) - .3); if (l > 0) o.addScaledVector(d, l);
    const h = this.fx.ray(o, V(0, -1, 0), 14); if (!h || h.point.y < (this.sc.meta.kill ?? -40) + 1.5 || this.pool_(h.point)) return; t.ln = (t.ln || 0) + 1; this.lay(t.id + '.' + t.ln, k, h.point, t.mag); this.net?.ev(t, 'w', [t.ln, GUN.indexOf(k), ...D3(h.point), Math.round(t.mag || 0)]);
  },
  lay(id, k, p, mag) { if (this.mode === 'menu' && !this.bots.length) return; const o = lootMesh(k); o.position.copy(p); this.sc.add(o); this.loot.push({ id, k, p: o.position, o, on: true, t: LOOT_T, mag, i: 0, loot: 1, hi: false }); while (this.loot.length > 24) this.lift(this.loot[0]); },
  lift(l) { l.on = false; this.sc.remove(l.o); this.loot = this.loot.filter(q => q !== l); },
  clearLoot() { for (const l of [...(this.loot || [])]) this.lift(l); this.loot = []; },
  looting(dt, eye) {
    if (!this.loot?.length) return; for (const l of [...this.loot]) {
      if ((l.t -= dt) <= 0) { this.lift(l); continue; } l.o.visible = l.p.distanceToSquared(eye) < FAR && (l.t > 3 || Math.sin(this.t * 22) > -.3); const u = LOOT_T - l.t, q = l.o.thing; q.rotation.y = this.t * 1.4; q.position.y = u < .5 ? .5 + 2.6 * u * (.5 - u) * 4 : .5 + Math.sin(this.t * 2 + l.p.x) * .05;
      if (u < .35) continue; for (const b of this.all) { if (b.dead || b.gone || (b.me ? this.mode === 'menu' : !b.bot || !this.host())) continue; if (Math.abs(b.p.x - l.p.x) > 1.2 || Math.abs(b.p.z - l.p.z) > 1.2 || Math.abs(b.p.y - l.p.y) > 1.5 || !this.wantsLoot(b, l.k)) continue; const had = b.have.has(l.k), n0 = this.ammo(b, l.k); this.give(b, l.k); if (WS[l.k].most) { const v = Math.min(WS[l.k].most, n0 + Math.max(1, l.mag)); if (b.wp === l.k) b.mag = v; else b.mags[l.k] = v; } this.net?.ev(b, 'q', [l.id]); this.lift(l); break; } }
  },
  wantsLoot(b, k) { return !b.fake && (!b.have.has(k) || (k === 'magpie' && !b.two) || (WS[k].most && this.ammo(b, k) < WS[k].most)); },
  // --- power-ups run out, and everybody sees them on whoever has them
  powers(dt) {
    const f = this.law.fat, own = b => b.me || b.bot && this.host(); for (const b of this.all) {
      if (own(b)) { for (const k of ['pd', 'iv']) if (b[k] > 0) { const was = b[k]; b[k] = Math.max(0, was - dt); if (b.me && b[k] <= 0) { audio.play('p_end', .8); this.cb('note', k === 'pd' ? 'Triple damage is over' : 'Everybody can see you again'); } else if (b.me && was > 3 && b[k] <= 3) audio.play('p_soon', .7); } if (b.act && (b.actT = (b.actT || 0) - dt) <= 0) b.act = 0; if (b.act && !b.me && b.foe) b.act = 0; }
      b.ghost = this.law.veil || b.iv > 0; const w = f ? Math.max(.6, Math.min(1.7, 1 + (b.k - b.de) * .06)) : 1; b.fat = (b.fat || 1) + (w - (b.fat || 1)) * Math.min(1, dt * 2); if (b.dead) { b.act = 0; }
    }
    for (const q of this.carc || []) if ((q.t -= dt) < 0) { q.a.o.position.y -= dt * .5; if (q.t < -1.4) this.clearBody(q); }
  },
  dress_(b) { const a = b.a; if (!a) return; a.thin(b.ghost); const w = wide(b); if (Math.abs(a.o.scale.x - w) > .003) a.o.scale.set(w, 1, w); const both = b.belt > 0 && b.pd > 0, k = b.ghost ? '' : both ? Math.sin(this.t * 5) > 0 ? 'belt' : 'dmg' : b.belt > 0 ? 'belt' : b.pd > 0 ? 'dmg' : ''; a.aura(k, this.t, k === 'belt' ? .45 + .55 * b.belt / 150 : 1); },
  // the legs of the boots, and the mutator with the high jumps
  spring(p) { let k = this.law.hops ? 1.7 : 1; if (p.boots > 0) { p.boots--; k = Math.max(k, 1) * (k > 1 ? 1.25 : 1.75); if (p.me) { audio.play('boing', .9); this.cb('hp'); } else this.hear('boing', p.p, .8, 45); } return k; },
  // --- crouching and walking: slower, and nobody hears you
  gait(p, k) {
    if (k.crouch && !p.inw && !p.fake) p.cr = 1; else if (p.cr && !this.fx.ray(V(p.p.x, p.p.y + .5, p.p.z), V(0, 1, 0), 1.35)) p.cr = 0; p.hush = p.cr || k.down ? 1 : 0; return p.cr ? .4 : k.down ? .5 : 1;
  },
  eye_(p, dt) { const w = p.fake ? .34 : p.cr ? 1.04 : p.inw ? 1.4 : 1.66; p.ez ??= 1.66; p.ez += (w - p.ez) * (1 - Math.exp(-dt * 13)); return p.ez; },
  // --- playing dead: you fall down, drop what you carry and lie still. Bots that did not see it take you for a body
  lying(p, k) {
    const press_ = k.feign && !this.fd; this.fd = !!k.feign; if (p.fake) { if (press_ || k.jb > 0 || k.fb > 0) { k.jb = k.fb = 0; this.rise(p); } return p.fake || this.t < (p.up || 0); } if (press_ && !this.law.feign) { if (this.phase === 'play') this.cb('hint', 'Playing dead is off in this match'); } else if (press_ && p.g && !p.inw && !p.guide && this.phase === 'play') this.sham(p); return this.t < (p.up || 0);
  },
  sham(p) { p.fake = 1; p.fakeT = this.t; p.v.x = p.v.z = 0; p.ld = null; p.act = 0; for (const f of 'AB') if (this.fl[f].by === p) { if (this.host()) this.drop(f); else this.net.ev(p, 'f'); } if (p.me) { audio.play('fall', .7); this.cry(p, 'die', .7); this.cb('fake', 1); } this.sham_(p); },
  sham_(p) { for (const b of this.all) if (b.bot && b.foe === p) b.fooled = Math.random() < .75 - this.lv_(b).smart * .55 ? 1 : 0; },
  rise(p) { p.fake = 0; p.up = this.t + .4; p.cd = Math.max(p.cd || 0, .5); if (p.me) this.cb('fake', 0); },
  // can this bot still tell that somebody who lies there is alive
  tricked(b, q) { return !!q.fake && !(b.foe === q && !b.fooled) && !(this.t - (b.pain ?? -9) < 2 && b.by === q); },
  // --- the scope: it goes in for as long as you hold the button and stays where you let go. The next press takes it away
  scope(dt, off) {
    const p = this.p, k = this.keys, c = this.cam; if (off) { p.zm = 1; this.zn = this.za = !!k.alt; } else { if (k.alt && !this.za) { this.zn = p.zm > 1.02; if (this.zn) p.zm = 1; else audio.play('zoom', .5); } this.za = !!k.alt; if (k.alt && !this.zn) p.zm = Math.min(8, (p.zm || 1) * Math.exp(Math.min(.05, dt) * 1.7)); }
    const w = p.zm || 1, z = dt ? c.zoom + (w - c.zoom) * Math.min(1, dt * 22) : w; if (Math.abs(c.zoom - w) > .0005 || c.zoom !== w) { c.zoom = Math.abs(z - w) < .002 ? w : z; c.updateProjectionMatrix(); }
  },
  // --- deep water, slime and lava. sc.pools: boxes with a surface. kind: water, slime or lava
  pool_(p, up = 0) { const L = this.sc.pools; if (!L) return null; for (const q of L) if (p.x > q.x0 && p.x < q.x1 && -p.z > q.y0 && -p.z < q.y1 && p.y + up < q.z && p.y > q.z - q.d - 2 && !(q.not && q.not(p.x, -p.z))) return q; return null; },
  // at the edge you pull yourself out: move against it, no key needed
  climb_(p, q, w, me) { const l = Math.hypot(w.x, w.z), deep = q.z - p.p.y; if (l < .3 || deep < .3 || this.t < (p.out_ || 0)) return false; const x = w.x / l, z = w.z / l, up = this.fx.ray(V(p.p.x, q.z + .2, p.p.z), V(0, 1, 0), LEDGE + 1.6), room = up ? up.point.y - q.z : 99; for (const far of [.85, 1.6, 2.4]) { const o = V(p.p.x + x * far, q.z + LEDGE, p.p.z + z * far), h = this.fx.ray(o, V(0, -1, 0), LEDGE + .3), e = h ? h.point.y - q.z : -1; if (!h || !(hitN(h, V(0, -1, 0)).y > .6) || e < -.25 || e > LEDGE - .05 || room < e + 1.9 || this.fx.ray(V(o.x, h.point.y + .1, o.z), V(0, 1, 0), 1.7) || far > 1 && this.fx.ray(V(p.p.x, h.point.y + .5, p.p.z), V(x, 0, z), far)) continue; p.v.set(x * 2.4, Math.sqrt(2 * this.g * (e + deep + .15 + far * .25)), z * 2.4); p.hop = { x, z, y: h.point.y, t: this.t + 1.6, s: far > 1 ? 3 : .8 }; p.inw = 0; p.air = 1; p.out_ = this.t + .7; if (me) audio.play('climb', .7); else this.hear('climb', p.p, .6, 30); return true; } return false; },
  // every place where that is possible: a spot in the pool with nothing above it, and the floor beside it
  exits_(q) {
    if (q.ex) return q.ex; const G = this.graph, L = q.ex = [], ray = (o, d, l) => this.fx.ray(o, d, l); for (let i = 0; i < G.n; i++) { const n = G.p[i]; if (n.y < q.z - .25 || n.y > q.z + LEDGE - .1 || n.x < q.x0 - 4 || n.x > q.x1 + 4 || -n.z < q.y0 - 4 || -n.z > q.y1 + 4) continue;
      for (let a = 0; a < 8; a++) { const d = V(Math.cos(a * PI / 4), 0, Math.sin(a * PI / 4)), o = n.clone().addScaledVector(d, 1.9); if (!(o.x > q.x0 && o.x < q.x1 && -o.z > q.y0 && -o.z < q.y1) || (ray(o.clone().setY(n.y + .6), V(0, -1, 0), 40)?.point.y ?? -99) > q.z || ray(o.clone().setY(q.z + .1), V(0, 1, 0), LEDGE + 1.8) || ray(o.clone().setY(n.y + .6), d.clone().negate(), 1.9)) continue; L.push({ o, n }); if (L.length > 260) return L; } } return L;
  },
  shore_(p, q) { let b = null, m = 1e9; for (const e of this.exits_(q)) { const d = Math.hypot(e.o.x - p.x, e.o.z - p.z) + (e.n.y - q.z) * .5; if (d < m) { m = d; b = e; } } return b; },
  // true: this body swims, and the ordinary way of walking and falling does not count
  swim(p, i, dt, me) {
    const q = this.pool_(p.p); if (!q || p.dead) { if (p.inw) { p.inw = 0; p.pl = null; } if (p.breath < AIRT) p.breath = Math.min(AIRT, p.breath + dt * 8); p.pl = null; return false; } const deep = q.z - p.p.y; p.pl = q;
    if (deep < FLOAT - .15 && (p.g || p.inw !== 1)) { p.inw = 0; if (p.g) { const w = Math.exp(-dt * 3.4 * PACE * Math.min(1, deep * 1.4)); p.v.x *= w; p.v.z *= w; } p.breath = AIRT; if (q.kind !== 'water') this.climb_(p, q, V(i.x, 0, i.z), me); return false; } // it only comes up to your knees
    if (!p.inw) { p.inw = 1; p.dg = 0; p.pad = null; p.cr = 0; if (p.v.y < -4) { if (me) audio.play('dive', .8); else this.hear('dive', p.p, .7, 45); this.fx.splashAt?.(V(p.p.x, q.z, p.p.z), q.kind); } p.v.y *= .35; p.v.x *= .6; p.v.z *= .6; }
    const sp = RUN * .62 * Math.min(1, (i.sp || RUN) / RUN) * (this.as.it?.by === p ? HEAVY : 1), w = V(i.x, i.vy ?? ((i.dive || 0) + (i.up || 0)), i.z); if (w.lengthSq() > 1) w.normalize(); if (!p.inw) return false; const top = deep < FLOAT + .12, lay = q.kind === 'water' ? -.35 : 1.4; let ty = Math.abs(w.y) > .05 ? w.y * sp : top ? 0 : lay; if (top && ty > 0) ty = 0; if (q.kind !== 'water' && ty < 0) ty = 0;
    const k = 1 - Math.exp(-dt * 5); p.v.x += (w.x * sp - p.v.x) * k; p.v.z += (w.z * sp - p.v.z) * k; p.v.y += (ty - p.v.y) * k; if (q.kind !== 'water' && deep > 1.35) p.v.y = Math.max(p.v.y, 2.5); if (deep < FLOAT && p.v.y > 0) p.v.y = Math.min(p.v.y, (FLOAT - deep) * -4); p.g = false; p.air = 0;
    if (deep < FLOAT + .55 && this.climb_(p, q, w, me)) return false;
    if (deep > 1.55 && q.kind === 'water') { const was = p.breath; p.breath -= dt; if (p.breath < 0 && (this.host() || p.me) && (p.gasp = (p.gasp || 0) - dt) <= 0) { p.gasp = 1; this.wound(p, 10, V(0, .2, 0), null, 0, 'air'); if (p.me) this.cry(p, 'ow', .6); } } else if (p.breath < AIRT) { if (p.me && p.breath < 6) audio.play('gasp', .8); p.breath = AIRT; p.gasp = 0; }
    if ((p.stroke = (p.stroke || 0) + Math.hypot(p.v.x, p.v.y, p.v.z) * dt) > 3.4) { p.stroke = 0; if (me) audio.play(deep > 1.55 ? 'stroke' : 'splash', .4); else this.hear('splash', p.p, .4, 20); } return true;
  },
  // how far it is to air from every point of the graph, and which point comes next on the way there
  lungs_() {
    if (this.lung) return this.lung; const G = this.graph, d = new Float32Array(G.n).fill(1e9), to = new Int32Array(G.n).fill(-1), rev = Array.from({ length: G.n }, () => []); G.e.forEach((l, a) => l.forEach(e => rev[e.b].push([a, e.l]))); let Q = [];
    for (let i = 0; i < G.n; i++) { const p = G.p[i], q = this.pool_(p); if (!q || q.kind !== 'water' || !this.fx.ray(V(p.x, p.y + .8, p.z), V(0, 1, 0), Math.max(.1, q.z - p.y - .6))) { d[i] = 0; to[i] = i; Q.push(i); } }
    while (Q.length) { const N = []; for (const i of Q) for (const [a, l] of rev[i]) if (d[i] + l < d[a] - .01) { d[a] = d[i] + l; to[a] = i; N.push(a); } Q = N; } return this.lung = { d, to };
  },
  // a bot that runs out of air: straight up where nothing is in the way, otherwise to the nearest place where that is so
  gulp_(b) {
    if (b.breath > AIRT - 1 || b.pl.z - b.p.y < 1.5) { b.gulp = 0; return null; } const A = this.lungs_(), G = this.graph; if (!b.gulp) { const n = G.near(b.p); if (b.breath > 4 + Math.min(12, A.d[n] / 5)) return null; b.gulp = 1; b.gn = n; }
    if (!this.fx.ray(V(b.p.x, b.p.y + .8, b.p.z), V(0, 1, 0), b.pl.z - b.p.y - .5)) return { up: 1 }; let n = b.gn; if (A.to[n] < 0) return { up: 1 }; const q = G.p[n]; if (Math.hypot(q.x - b.p.x, q.z - b.p.z) < 1.1) b.gn = n = A.to[n]; return { to: G.p[n] };
  },
  // over the edge of the water: keep going forward until the feet are on it. And what lava and slime do, twice a second
  burn(p, dt) {
    const j = p.hop; if (j) { if (this.t > j.t || p.g || p.dead) p.hop = null; else if (p.p.y > j.y - .1) { p.v.x = j.x * 4.5; p.v.z = j.z * 4.5; } else { p.v.x = j.x * j.s; p.v.z = j.z * j.s; } }
    const q = p.pl; if (!q || q.kind === 'water' || p.dead || q.z - p.p.y < .05) { p.heat = 0; return; } if (!(p.me || p.bot && this.host())) return; if ((p.heat = (p.heat || 0) + dt) < .4) return; p.heat -= .4; this.wound(p, BURN[q.kind] * .4, V(0, .3, 0), null, 0, q.kind); this.fx.sparks(p.p.clone().setY(q.z), q.kind === 'lava' ? 0xff6a18 : 0x9fe83a, 10, 4, .5); if (p.me) audio.play('sizzle', .7); else this.hear('sizzle', p.p, .6, 30);
  },
  // --- bodies. When somebody comes back, the old body stays where it fell for a while, and it can still be shot to pieces
  corpses() { const l = []; for (const b of this.all) if (b.dead && b.down && b.a?.o.visible && !b.fore) l.push(b.corp ||= { cor: 1, b, p: b.p, hp: 60 }); for (const q of this.carc || []) if (q.t > 0) l.push(q); return l; },
  leaveBody(b) {
    if (!b.a || !b.dead && !b.down || !b.down || !b.a.o.visible || !(Gore.amt > .4) || this.mode === 'menu') { if (b.corp) b.corp = null; return; } const old = b.a, hp = b.corp?.hp ?? 60, at = b.p.clone(); b.corp = null; old.aura(''); old.thin(false); this.sc.remove(b.bl); const pool = this.spare ||= {}, l = pool[b.fid] ||= [], a = l.pop(); if (a) { a.o.visible = true; a.die = null; a.dt = 0; a.tint(b.team); if (a.gid !== b.wp) a.arm(b.wp); this.sc.add(a.o); b.a = a; this.sc.add(b.bl); } else { b.a = new Actor(b.fid, b.team, 1, b.wp); this.sc.add(b.a.o, b.bl); }
    (this.carc ||= []).push({ cor: 1, a: old, id: b.fid, tm: b.team, yaw: b.yaw, p: at, hp, t: BODY_T }); while (this.carc.length > 6) this.clearBody(this.carc[0]);
  },
  clearBody(q) { this.sc.remove(q.a.o); (this.spare[q.id] ||= []).push(q.a); this.carc = this.carc.filter(x => x !== q); },
  clearBodies() { for (const q of [...(this.carc || [])]) this.clearBody(q); for (const b of this.all) b.corp = null; },
  maul(c, n, d, at) { this.fx.drops(at, d, n > 30 ? 30 : 10, 5, .7, .02); if (Math.random() < .4) this.fx.spatter(at, d, 1, 4); this.hear('meat', at, .6, 35); if ((c.hp -= n) > 0) return; const b = c.b, a = c.a || b.a, id = c.id || b.fid; this.fx.burst(id, c.tm || b.team, c.p, (c.yaw ?? b.yaw) + PI, d, .8); this.hear('gib', c.p, .9, 60); this.hear('gore', c.p, .4, 40); if (b) { b.a.o.visible = false; b.down = 0; b.corp = null; } else this.clearBody(c); },
  // --- your own body, for the moments in which the camera looks at you
  showMe(on) { const p = this.p; if (!on) { if (this.my) this.my.o.visible = false; return null; } if (!this.my || this.my.id !== p.fid) { if (!bank[p.fid + '_lo']?.v) return null; if (this.my) this.sc.remove(this.my.o); this.my = new Actor(p.fid, p.team, 1, p.wp in guns ? p.wp : 'magpie'); this.sc.add(this.my.o); } this.my.tint(p.team); if (this.my.gid !== p.wp && guns[p.wp]?.v) this.my.arm(p.wp); this.my.o.visible = true; return this.my; },
  // who has won, as somebody you can look at
  victor() { if (this.phase !== 'end' || !this.win) return null; const w = this.win, l = this.all.filter(b => !b.gone && (SOLO(this.game) ? b.id === w : b.team === w)); return l.sort((a, b) => b.sc - a.sc)[0] || null; },
  camera_() { return this.w ||= { p: V(), hid: new Set(), d: 4, dist: 4, cut: 1, who: null }; },
  // The end: everybody looks at the winner, a little to the side, so that the scores do not hide them
  podium(dt, late = 0) {
    const dance = !this.still && this.p.act > 2 && !this.p.dead, b = dance ? this.p : this.victor(); if (!b) { if (this.pod) { this.pod = null; this.showMe(0); if (!this.spec) { this.unhide(); this.w = null; } } return false; } if (!this.pod || this.pod.b !== b) { const Y = b.me ? this.yaw : b.yaw, o = b.p.clone().add(V(0, 1.2, 0)), room = a => (this.fx.ray(o, V(Math.sin(a), .1, Math.cos(a)).normalize(), 4.4)?.distance ?? 4.4); let k_ = 0, m = -1; for (const k of [0, .7, -.7, 1.4, -1.4, 2.2, -2.2, 3.1]) { const v = (dance ? Math.min(3.8, room(Y + k)) : Math.min(room(Y + k + PI + .3), room(Y + k + PI + .8))) - Math.abs(k) * .35; if (v > m) { m = v; k_ = k; } } /* the side with the most room */ const y = dance ? Y : Y + k_; this.pod = { b, t: 0, y, k: dance ? k_ : 0 }; this.cam.zoom !== 1 && this.scope(0, 1); if (!dance && this.host() || b.me) { b.act = b.act > 2 ? b.act : Math.random() < .5 ? 3 : 4; b.actT = dance ? b.actT : 99; } this.camera_().cut = 1; }
    if (dance && !late) return false; /* you dance: the camera goes to its place after you have moved */ const s = this.pod, w = this.camera_(); s.t += dt; this.unhide(); if (dance) { this.behind(b, this.yaw + s.k, Math.min(-.08, this.pitch), 3.6, dt, 0); } else { this.mouse.x = this.mouse.y = 0; const y = s.y + PI + .55 + Math.sin(s.t * .22) * .5; this.behind(b, y, -.1, 3.3, dt, 0); this.cam.rotateY(-.36); }
    this.cam.updateMatrixWorld(true); this.hold.visible = false; const a = b.me ? this.showMe(1) : b.a; if (a) { if (b.dead) { a.die = null; } a.o.visible = true; if (b.me) { a.o.position.copy(b.p); a.o.rotation.y = s.y + PI; a.move(dt, { act: b.act || 0, f: 0, s: 0, air: false }); a.thin(false); } else if (b.dead) { a.o.position.copy(b.p); a.move(dt, { act: 3, f: 0, s: 0, air: false }); } } if (dance && (this.keys.fwd || this.keys.back || this.keys.left || this.keys.right || this.keys.fire || this.keys.jump)) this.p.act = 0; return !dance;
  },
  // the others who celebrate
  revel(b) { if (this.phase !== 'end' || b.act || !this.win) return; if (SOLO(this.game) ? b.id === this.win : b.team === this.win) { b.act = Math.random() < .5 ? 3 : 4; b.actT = 99; } },
  gesture(n) { const p = this.p; if (p.dead || p.fake || p.guide || p.inw || this.phase !== 'play') return; p.act = p.act === n ? 0 : n; p.actT = GEST[n].len; if (p.act) this.cb('hint', GEST[n].n); },
  // --- no lives left: you look at the others. Fire goes to the next one
  after_(dt) {
    const w = this.camera_(), k = this.keys; this.hold.visible = false; this.unhide(); if (this.phase === 'end' && this.podium(dt)) return; const l = this.all.filter(b => !b.me && !b.gone && !b.dead); if (k.fb > 0 || !l.includes(w.who) && (w.lost = (w.lost || 0) + dt) > 1.2 || !w.who) { k.fb = 0; w.lost = 0; w.who = l[(l.indexOf(w.who) + 1) % (l.length || 1)] || w.who; w.cut = 1; if (w.who) { this.yaw = w.who.yaw; this.pitch = -.16; } } k.fb = Math.max(0, (k.fb || 0) - dt); if (l.includes(w.who)) w.lost = 0; if (!w.who) return; this.turn(this.raw ?? dt); this.cam.zoom !== 1 && this.scope(0, 1); this.behind(w.who, this.yaw, this.pitch, 4, dt); this.cam.updateMatrixWorld(true);
  },
  leave_(t) { if (t.out) return; t.out = 1; if (t.dead) t.dead = Math.max(t.dead, .5); this.cb(t.me ? 'out' : 'note', `${t.n} is out`); },
  // may you come back now? Against bots alone it can wait for your click
  again_(k) { if (!this.law.click || this.net) return true; if (k.fire || k.fb > 0 || k.jb > 0) { k.fb = k.jb = 0; this.hush = 'fire'; return true; } this.p.dead = .0001; return false; },
  // the bots follow how you do, when the rules ask for it
  learn(t, by, foe) { if (!this.law.adapt || !foe || !by || by.none) return; const v = by.human && t.bot ? .16 : by.bot && t.human ? -.16 : 0; if (v) this.tune = Math.max(-3, Math.min(3, (this.tune || 0) + v)); },
  // a bot that has just killed somebody: now and then a line in the chat, or a gesture when nobody is near
  boast(by, t) {
    if (!by.bot || !this.host() || this.mode === 'menu' || !this.foe(by, t)) return; if (Math.random() < .3 && !this.all.some(q => !q.dead && this.foe(by, q) && q.p.distanceTo(by.p) < 14)) { by.act = Math.random() < .7 ? 2 : 1; by.actT = GEST[by.act].len; } if (this.t < (this.nextT || 0) || Math.random() > (t.human ? .4 : .13)) return; this.nextT = this.t + RND(7, 16); const i = Math.random() * 8 | 0; setTimeout(() => { if (match === this) this.utter(by, 0, i); }, RND(500, 1300));
  },
  // something a bot says: kind 0 is a taunt, 1 an answer to an order, 2 news for its team
  utter(b, kind, i) { if (!this.host()) return; this.net?.ev(b, 'c', [kind, i]); this.said(b, kind, i); },
  said(b, kind, i) { const s = kind ? ANSWERS[kind]?.[i] : TAUNT[b.fid]?.[i]; if (!s || !b.bot || this.mode === 'menu' || kind && (this.spec || b.team !== this.p.team)) return; TALK.bot(b, s, !kind); }
});
// a dropped weapon: without the plate on the floor, and it lies there only for a while
function lootMesh(k) { const g = new T.Group(), t = new T.Group(), o = guns[k].v.scene.clone(); dress(o, gunMats(k, 'C')); const c = new T.Box3().setFromObject(o).getCenter(V()); o.position.sub(c); t.add(o); t.scale.setScalar(1.05); g.add(t); g.thing = t; g.gun = o; o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); lighten(o, guns[k].v); return g; }
// --- the four new things on the floor
function powerMesh(k, t, E, S) {
  const M = (g, m, x = 0, y = 0, z = 0, r) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); if (r) q.rotation.set(...r); t.add(q); return q; };
  if (k === 'belt') { M(new T.TorusGeometry(.36, .055, 8, 40), S, 0, 0, 0, [PI / 2, 0, 0]); M(new T.TorusGeometry(.36, .02, 6, 40), E, 0, .065, 0, [PI / 2, 0, 0]); M(new T.TorusGeometry(.36, .02, 6, 40), E, 0, -.065, 0, [PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; M(new T.BoxGeometry(.13, .17, .07), i ? S : E, Math.sin(a) * .39, 0, Math.cos(a) * .39, [0, a, 0]); } }
  if (k === 'dmg') { M(new T.IcosahedronGeometry(.21, 0), E); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, q = M(new T.ConeGeometry(.075, .34, 5), S, Math.sin(a) * .36, 0, Math.cos(a) * .36); q.rotation.set(PI / 2, 0, 0); q.rotation.order = 'YXZ'; q.rotation.y = a; } M(new T.TorusGeometry(.36, .018, 6, 40), S, 0, 0, 0, [PI / 2, 0, 0]); }
  if (k === 'inv') { const g = new T.MeshStandardMaterial({ color: 0xcfeeff, roughness: .05, metalness: 0, transparent: true, opacity: .3, envMapIntensity: 2.5, depthWrite: false }); M(new T.SphereGeometry(.33, 28, 20), g); M(new T.TorusGeometry(.33, .016, 6, 44), E); M(new T.TorusGeometry(.33, .016, 6, 44), E, 0, 0, 0, [0, PI / 2, 0]); M(new T.SphereGeometry(.07, 12, 8), E); }
  if (k === 'boots') for (const s of [-1, 1]) { M(new T.CylinderGeometry(.1, .085, .34, 14), S, s * .15, .1, -.04); M(new T.BoxGeometry(.17, .12, .36), S, s * .15, -.12, .06); M(new T.BoxGeometry(.19, .045, .4), E, s * .15, -.2, .06); M(new T.TorusGeometry(.105, .018, 6, 24), E, s * .15, .26, -.04, [PI / 2, 0, 0]); for (const z of [-.06, .16]) M(new T.CylinderGeometry(.035, .05, .1, 8), S, s * .15, -.27, z); }
}

// --- death messages in words, a verb of its own for every weapon. {k}: who did it, {v}: who it happened to
const OBIT = {
  W: { ram: ['{k} flattened {v}', '{k} drove {v} into the ground'], magpie: ['{k} gunned {v} down', '{k} shot {v} with a sidearm'], bellows: ['{k} tarred {v}', '{k} burned {v} to a crisp'], coldlamp: ['{k} froze {v} solid', '{k} shattered {v}'], dirge: ['{k} sang {v} to pieces', '{k} shook {v} apart'], tollgate: ['{k} sliced {v} up', '{k} took a blade to {v}'], stitch: ['{k} riddled {v} with holes', '{k} mowed {v} down'], hail: ['{k} shredded {v}', '{k} filled {v} with scrap'], ninepin: ['{k} blew {v} up', '{k} bowled {v} over'], rail: ['{k} picked {v} off', '{k} ran {v} through'], gaff: ['{k} arrived right where {v} stood'], tocsin: ['{k} rang the bell for {v}', '{k} vaporised {v}'], verdict: ['{k} passed the verdict on {v}', '{k} erased {v}'], '': ['{k} killed {v}'] },
  own: ['{v} stood too close to the own blast', '{v} blew up without any help'], fall: ['{v} fell too far', '{v} forgot about the ground'], void: ['{v} fell into nothing', '{v} stepped off the edge'], lava: ['{v} burned in the lava'], slime: ['{v} dissolved in the slime'], air: ['{v} ran out of air'],
  line(t, by, g) {
    const m = match, q = by ? 0 : m.pool_?.(t.p, 0) || t.pl, why = by === t ? 'own' : t.how || (q ? q.kind === 'water' ? 'air' : q.kind : t.p.y < (m.sc.meta.kill ?? -40) + 3 ? 'void' : 'fall'), l = by && by !== t ? this.W[g] || this.W[''] : this[why] || this.fall, s = l[(t.de || 0) % l.length], n = (b, up) => b.n === 'You' && !up ? 'you' : b.n; t.how = '';
    return s.split(/(\{[kv]\})/).filter(Boolean).map((x, i) => x === '{v}' ? { n: n(t, !i), c: m.col(t) } : x === '{k}' ? { n: n(by, !i), c: m.col(by) } : x);
  }
};
