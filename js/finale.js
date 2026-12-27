// The end of an Assault round: a short film that belongs to the arena, one for when the attackers make it and one for when they do not.
// Everything in it happens in the real arena: pieces of the building are lifted out of the stone and moved, and put back afterwards.
// Places are written as in the arena files: [forward, left, up] in metres.
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, part01 = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const LIFTM = new WeakMap(), rockG = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .72 + .42 * Math.abs(Math.sin(v.x * 3.1 + v.y * 2) * Math.cos(v.z * 2.7 + v.x)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; })(), shardG = new T.OctahedronGeometry(1).scale(.34, 1, .34);
SHARED.add(rockG); SHARED.add(shardG);
// A copy of an arena's stone that may travel: its stains stay where they were on the wall, instead of swimming over it
function liftMat(m) {
  if (!m.lightMap) return m; let c = LIFTM.get(m); if (!c) { c = m.clone(); const off = { value: V() }; c.userData = { off }; c.onBeforeCompile = s => { m.onBeforeCompile(s); s.uniforms.uOff = off; }; c.customProgramCacheKey = m.customProgramCacheKey; LIFTM.set(m, c); } c.lightMapIntensity = m.lightMapIntensity; c.envMapIntensity = m.envMapIntensity; return c;
}
// Sorts every triangle of the arena by which moving piece it belongs to. of(x, y, z, name) gives the number of the piece, or -1 for what stays. Done once per arena and film
function carve(sc, key, of) {
  const all = sc.carved ||= {}; if (all[key]) return all[key]; const L = [], v = V();
  for (const m of sc.stone) {
    const g = m.geometry, p = g.attributes.position, ix = g.index?.array; if (!ix) continue; const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3);
    const by = [[]]; for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, n = of((P[a] + P[b] + P[c]) / 3, -(P[a + 2] + P[b + 2] + P[c + 2]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, m.userData.n0) + 1; (by[n] ||= []).push(ix[i], ix[i + 1], ix[i + 2]); }
    if (by.length < 2) continue; const mk = l => { const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new T.BufferAttribute(new ix.constructor(l), 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; sc.own.push(q); return q; };
    if (!g.boundingSphere) g.computeBoundingSphere(); L.push({ m, full: g, rest: mk(by[0]), by: by.slice(1).map(l => l && mk(l)) });
  }
  return all[key] = L;
}
// Somebody in the film. go: places to run through, at: when to start, sp: metres a second
class Extra {
  constructor(f, fid, team, go, o = {}) {
    this.f = f; this.id = fid; this.team = team; this.o = { at: 0, sp: 8, ...o }; this.go = go.map(p => f.P(p)); this.len = this.go.slice(1).map((p, i) => p.distanceTo(this.go[i])); this.p = this.go[0].clone(); this.a = new Actor(fid, team, 1, o.gun || (f.m.insta ? 'verdict' : 'stitch')); this.bl = new T.Mesh(blobG, blobM); this.bl.renderOrder = 1; f.add(this.a.o); f.add(this.bl); const q = o.face && f.P(o.face), n = this.go[1]; this.face = q || null; const d = q || n; this.yaw = d ? Math.atan2(d.x - this.p.x, d.z - this.p.z) : 0; this.a.o.rotation.y = this.yaw; this.a.ph = Math.random(); this.drop(1); this.show();
  }
  drop(now) { if (this.o.on !== undefined || this.o.fly) return; const h = this.f.m.fx.ray(V(this.p.x, this.p.y + 1.1, this.p.z), V(0, -1, 0), 6); if (h) this.p.y = now ? h.point.y : this.p.y + (h.point.y - this.p.y) * .4; }
  // thrown by a blast: through the air, then down on the ground
  fling(v) { if (this.gone || this.v) return; const w = this.at_(); this.p.copy(w); this.o.on = undefined; this.v = v.clone(); this.f.m.cry({ fid: this.id, p: this.p }, 'die', .8); }
  burst(d = V(0, .6, 0)) { if (this.gone) return; this.gone = 1; this.a.o.visible = this.bl.visible = false; this.f.m.fx.burst(this.id, this.team, this.at_(), this.yaw, d, 1.2); }
  at_() { const g = this.o.on !== undefined && this.f.part[this.o.on]; return g ? g.g.localToWorld(this.p.clone()) : this.p.clone(); }
  show() { const w = this.at_(); this.a.o.position.copy(w); this.a.o.rotation.y = this.yaw; this.bl.position.set(w.x, w.y + .035, w.z); this.bl.visible = !this.v && !this.gone; }
  tick(t, dt) {
    if (this.gone) return; if (this.v) { if (!this.down) { this.v.y -= 16 * dt; this.p.addScaledVector(this.v, dt); const h = this.f.m.fx.ray(V(this.p.x, this.p.y + 1.4, this.p.z), V(0, -1, 0), 1.5); if (h && this.v.y < 0 && !this.f.gap?.(h.point, t)) { this.p.y = h.point.y; this.down = 1; } this.a.move(dt, { air: true }); this.yaw += dt * 3; } else this.a.fall(dt, 1); return this.show(); }
    let s = Math.max(0, t - this.o.at) * this.o.sp, i = 0, run = 0; while (i < this.len.length && s > this.len[i]) s -= this.len[i++]; if (i < this.len.length) { const a = this.go[i], b = this.go[i + 1], y = this.p.y; this.p.lerpVectors(a, b, s / this.len[i]); if (this.o.on === undefined) this.p.y = i || s ? y : a.y; run = t > this.o.at ? this.o.sp : 0; if (run) this.want = Math.atan2(b.x - a.x, b.z - a.z); } else if (this.len.length) { this.p.x = this.go[i].x; this.p.z = this.go[i].z; if (this.o.on !== undefined) this.p.y = this.go[i].y; if (this.face) this.want = Math.atan2(this.face.x - this.p.x, this.face.z - this.p.z); }
    if (this.want !== undefined) { const d = Math.atan2(Math.sin(this.want - this.yaw), Math.cos(this.want - this.yaw)); this.yaw += d * Math.min(1, dt * 9); } this.drop(); this.a.move(dt, { air: false, f: run, s: 0 }); this.show();
  }
}
class Film {
  constructor(m, done) {
    this.m = m; this.sc = m.sc; this.done = done; this.t = 0; this.life = []; this.cast = []; this.own = []; this.part = []; this.cue = []; this.undo = []; this.jolt = 0; this.vt = m.mt; this.speed = 1; this.lit = 1; this.atk = m.as.atk; this.def = other(m.as.atk); this.used = Math.max(0, m.lim() - m.clock); this.over = false; this.P = p => p.isVector3 ? p.clone() : this.sc.B(p);
    dimStone(this.sc, 1, ['teal']); const c = m.cam, fov = c.fov; this.undo.push(() => { c.fov = fov; c.zoom = 1; c.updateProjectionMatrix(); }); m.fx.clear(); this.hid = [m.hold, m.ring, ...m.stages.map(s => s.thing).filter(Boolean), ...m.items.map(i => i.o), ...[...m.bots, ...m.peers].flatMap(b => [b.a?.o, b.bl]).filter(Boolean)]; for (const o of this.hid) { const v = o.visible; this.undo.push(() => { o.visible = v; }); } { const v = m.fill.intensity; this.undo.push(() => { m.fill.intensity = v; }); } this.hide();
    this.mats = [...new Set(this.sc.stone.map(o => o.material))].map(q => [q, q.lightMapIntensity, q.emissiveIntensity, q.envMapIntensity]); { const s = this.sc, h = s.hemi?.intensity; this.hemi = h; this.gk = new Map(); this.undo.push(() => { this.gk.clear(); this.light(1); }); }
    for (const g of this.sc.gate) { if (g.kind) { g.o.visible = true; g.set(g.open ? 1 : 0); continue; } g.o.visible = !g.open; g.o.position.y = g.y - (g.open ? g.h + .4 : 0); } // a gate still on its way is there at once
    Object.assign(this, { n: '', len: 10, shots: [] }, FILMS[this.sc.kk][done ? 'won' : 'lost'](this)); this.cue.sort((a, b) => a[0] - b[0]);
  }
  // nothing of the match itself in the picture: your weapon, the fighters, the ring
  hide() { for (const o of this.hid) o.visible = false; this.m.fill.intensity = this.m.vl.intensity = 0; }
  add(o) { this.sc.add(o); this.own.push(o); return o; }
  at(t, f) { this.cue.push([t, f]); }
  each(a, b, n, f) { for (let i = 0; i < n; i++) this.at(a + (b - a) * i / Math.max(1, n - 1), () => f(i)); }
  // your own fighter first if you are on that side, then the others who played
  side(team, n) { const m = this.m, l = [...(m.spec ? [] : [m.p]), ...m.peers, ...m.bots].filter(b => b.team === team).map(b => b.fid); for (let i = 0; l.length < n; i++) l.push(FIGHT[(i * 3 + 1) % FIGHT.length]); return l.slice(0, n); }
  men(team, l) { const s = this.side(team, l.length); return l.map(([go, o], i) => { const e = new Extra(this, s[i], team, go, o); this.cast.push(e); return e; }); }
  // take pieces out of the building. pivots: the point each piece turns round
  lift(key, pivots, of) {
    const L = carve(this.sc, key, of), pre = (o, g) => { o.geometry = g; for (const c of o.children) if (c.name === 'pre') c.geometry = g; }; this.part = pivots.map(p => ({ g: this.add(new T.Group()), c: this.P(p), o: V(), r: new T.Euler(), off: [] }));
    for (const q of L) { pre(q.m, q.rest); q.by.forEach((g, i) => { if (!g || !this.part[i]) return; const mt = liftMat(q.m.material), o = new T.Mesh(g, mt); o.matrixAutoUpdate = false; o.matrix.copy(q.m.matrixWorld); o.castShadow = q.m.castShadow; o.receiveShadow = true; o.frustumCulled = false; this.part[i].g.add(o); if (mt !== q.m.material) { const own = mt.clone(), off = { value: V() }; own.onBeforeCompile = s => { q.m.material.onBeforeCompile(s); s.uniforms.uOff = off; }; own.customProgramCacheKey = mt.customProgramCacheKey; o.material = own; this.part[i].off.push(off.value); this.mats.push([own, own.lightMapIntensity, own.emissiveIntensity, own.envMapIntensity]); } }); }
    KEEP.key = null; this.undo.push(() => { for (const q of L) pre(q.m, q.full); KEEP.key = null; }); for (const [o, w] of this.sc.loose || []) if (this.part[w[key]]) this.life.push(this.ride(o, w[key], 1)); return this.part;
  }
  // move piece i: x forward, y left, z up, and three small turns
  move(i, x = 0, y = 0, z = 0, roll = 0, pitch = 0, yaw = 0) { const p = this.part[i]; p.r.set(roll, yaw, pitch); p.g.rotation.copy(p.r); this.place(p, x, y, z); }
  place(p, x, y, z) { p.o.set(x, z, -y); p.g.position.copy(p.c).negate().applyQuaternion(p.g.quaternion).add(p.c).add(p.o); p.g.updateMatrixWorld(); for (const o of p.off) o.copy(p.o); }
  // piece i folds up like an arm that points outwards in direction az, seen from above
  fold(i, az, up, z = 0) { const p = this.part[i]; p.g.quaternion.setFromAxisAngle(V(Math.sin(az), 0, Math.cos(az)), up); this.place(p, 0, 0, z); }
  // things of the arena that were never part of the stone
  find(p, r = .5) { const q = this.P(p); return this.sc.children.filter(o => o !== this.m.cam && !o.isLight && o.position.distanceTo(q) < r && !this.own.includes(o)); }
  ride(o, i, all) { const p = o.position.clone(), q = o.quaternion.clone(), v = o.visible; this.undo.push(() => { o.position.copy(p); if (all) { o.quaternion.copy(q); o.visible = v; } }); return () => { const g = this.part[i].g; o.position.copy(g.localToWorld(p.clone())); if (all) { if (!o.turns) o.quaternion.copy(g.quaternion).multiply(q); o.visible = v && g.visible; } }; }
  clockOf(m) { const was = m.uniforms.t, own = m.uniforms.t = { value: was.value }; this.undo.push(() => { m.uniforms.t = was; if (m.uniforms.a) m.uniforms.a.value = 1; }); return own; }
  // the baked light of the whole arena, 1 is as always
  light(k) { this.lit = k; for (const [m, a, b, c] of this.mats) { m.lightMapIntensity = a * k; if (m.lightMap === null || !m.lightMap) m.emissiveIntensity = b * k * (this.gk.get(m) ?? 1); m.envMapIntensity = c * (.25 + .75 * k); } if (this.sc.hemi) this.sc.hemi.intensity = this.hemi * (.2 + .8 * k); }
  // only the lamps of one kind, 1 is as always. It goes on top of light()
  glow(n, k) { for (const o of this.sc.stone) if (o.userData.n0 === n) { const q = this.mats.find(l => l[0] === o.material); if (q) { this.gk.set(q[0], k); q[0].emissiveIntensity = q[2] * k * (q[0].lightMap ? 1 : this.lit); } } }
  // a gate of stage s goes shut: it comes up out of the floor
  shut(s, t0, d = .8) { const l = this.sc.gate.filter(g => g.s === s); for (const g of l) { if (g.kind) g.set(0); if (['slide', 'hoist', 'bar'].includes(g.kind)) { g.own = 1; g.set(1); continue; } g.o.visible = false; g.o.position.y = g.y - g.h; } this.at(t0, () => this.snd('lift', .8, { rate: .55 })); this.at(t0 + d, () => { this.snd('boom2', .7, { rate: .7 }); this.jolt = Math.max(this.jolt, .5); for (const g of l) for (const e of [-1, 1]) this.dust(g.p.clone().add(V(0, -g.h / 2 + .3, e * g.d[2] * .7)), 3, 0x8a8076, 3); }); this.life.push(t => { const k = part01(t, t0, t0 + d); for (const g of l) { if (g.own) { g.set(1 - k * k); continue; } g.o.visible = k > 0; g.o.position.y = g.y - g.h * (1 - k * k); } }); }
  // --- sounds and effects
  snd(k, v = 1, o = {}) { if (this.m.mode !== 'menu') audio.play(k, v, { room: .35, ...o }); }
  rumble(v = .8, rate = .6) { this.snd('thunder', v, { rate }); }
  puffs(p, n, c, s0, s1, life, spread = 1, up = 1, a = .7) { for (let i = 0; i < n; i++) { const m = this.m.fx.puff(p.clone().add(V(RND(-1, 1), RND(-.3, 1), RND(-1, 1)).multiplyScalar(spread)), Array.isArray(c) ? c[i % c.length] : c, s0, s1 * RND(.7, 1.2), life * RND(.7, 1.2), a, up * RND(.5, 1.4)); if (m) m.renderOrder = 3; } } // after the water, or the sea is drawn over the spray
  dust(p, s = 4, c = 0x6a6058, n = 5) { this.puffs(this.P(p), n, c, s * .3, s, 2.2, s * .35, .8, .55); }
  boom(p, R = 6, o = {}) { p = this.P(p); this.m.fx.blast(p, o.c || 0xff8a30, R); this.puffs(p, 4, o.s || [0x1c1a1a, 0x3a3230], R * .4, R * 1.9, 2.6, R * .35, 2.4, .75); if (!o.s) this.puffs(p, 2, 0xff9a40, R * .4, R * 1.4, .8, R * .3, 2.4, .75); if (R > 5) this.m.fx.sparks(p, 0xffb060, 50, R * 2.4, 1.1); const d = this.m.cam.position.distanceTo(p); this.snd('boom', Math.max(.25, Math.min(1.1, 14 * R / (d + 30) / 2)), { rate: R > 7 ? .6 : .8 }); this.jolt = Math.max(this.jolt, Math.min(1.2, R * 6 / (d + 12))); }
  // a column of water thrown up
  plume(p, h = 9, w = 3) { p = this.P(p); const l = []; for (let i = 0; i < 9; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: i % 3 ? 0xb8d4dc : 0xeaf6fa, transparent: true, opacity: 0, depthWrite: false, rotation: RND(TAU) })), k0 = i / 9; m.renderOrder = 3; this.m.fx.put(m, 1.9, k => { const u = k * 1.9, y = h * (1.15 - k0 * .8) * 1.6 * (u - u * u * .52); m.position.set(p.x + l[i][0] * (.4 + u), p.y + Math.max(-.5, y), p.z + l[i][1] * (.4 + u)); m.scale.set(w * (.5 + u * .9) * (1.2 - k0 * .3), w * (.9 + u) * 1.3, 1); m.material.opacity = Math.min(1, k * 14) * (1 - k) ** .8 * .85; }); l.push([RND(-w, w) * .32, RND(-w, w) * .32]); } }
  // loose stone: it is not in the baked light, so it brings a little of its own
  stone(c) { const l = this.rk ||= {}; if (l[c]) return l[c]; const m = l[c] = pbr('rock', { color: new T.Color(c).multiplyScalar(4), metalness: 0, emissive: c, emissiveIntensity: 5 * this.lit }); m.emissiveMap = m.map; this.mats.push([m, 1, 5, 1]); return m; }
  // the first thing below or beside a falling stone. A film says with gap(place, time) where the building is no longer what it was: a stone goes through there
  hit(p, dir, l, t) { const q = p.clone(); for (let i = 0; i < 5 && l > 0; i++) { const h = this.m.fx.ray(q, dir, l); if (!h || !h.face) return null; if (!this.gap?.(h.point, t)) return h; const s = h.distance + .02; q.addScaledVector(dir, s); l -= s; } return null; }
  // stones, planks or shards that fly, fall and stay lying. g, m: shape and material. roof: a height in the open; the stone starts under the ceiling above it. slide: the ground runs past at this speed
  debris(p, n, s, v, o = {}) { p = this.P(p); for (let i = 0; i < n; i++) { const m = this.add(new T.Mesh(o.g || rockG, o.m || this.stone(o.c || 0x9a8a80))), k = s * RND(.5, 1.3), d = { v: V(RND(-1, 1), RND(o.up ?? .3, 1), RND(-1, 1)).multiplyScalar(v).add(o.v || V()), w: V(RND(-5, 5), RND(-5, 5), RND(-5, 5)), r: k * .5, n: 0 }; m.castShadow = true; m.scale.setScalar(k); m.position.copy(p).add(V(RND(-1, 1), RND(-.5, .5), RND(-1, 1)).multiplyScalar(o.r ?? 1));
    if (o.roof !== undefined) { const h = this.m.fx.ray(V(m.position.x, o.roof, m.position.z), V(0, 1, 0), 40); if (h) m.position.y = h.point.y - k * RND(1, 2.4); }
    this.life.push((t, dt) => { if (d.rest) { if (!d.on || !this.gap?.(d.on, t)) return; d.rest = d.n = 0; } d.v.y -= 15 * dt; const l = d.v.length() * dt, dir = d.v.clone().normalize(), h = d.v.y < 0 && this.hit(m.position, dir, l + d.r, t);
      if (h) { const n = h.face.normal.clone(); if (n.dot(dir) > 0) n.negate(); d.on = h.point.clone();
        if (n.y < .5 && (d.side = (d.side || 0) + 1) < 40) { d.v.addScaledVector(n, -1.3 * d.v.dot(n)); m.position.addScaledVector(n, Math.max(0, d.r - V().subVectors(m.position, h.point).dot(n))); } // off a wall, and on down
        else { m.position.y = Math.max(m.position.y, h.point.y + d.r * .8); d.v.y = Math.abs(d.v.y) * .22; d.v.x *= .5; d.v.z *= .5; d.w.multiplyScalar(.4); if (o.slide) { d.v.x = -o.slide; if (m.position.x < -160) { d.rest = 1; d.on = null; m.visible = false; } } else if (d.n++ > 2 || d.v.length() < 1.2) d.rest = 1; } } else m.position.addScaledVector(d.v, dt); m.rotation.x += d.w.x * dt; m.rotation.y += d.w.y * dt; m.rotation.z += d.w.z * dt; if (m.position.y < -60) { d.rest = 1; d.on = null; m.visible = false; } }); } }
  // a fire that keeps burning, also on a piece that moves. end: when it goes out
  burn(p, s = 2, i, end) { const o = fire(s), w = this.P(p), z = o.scale.clone(); this.add(o); o.position.copy(w); this.life.push((t, dt) => { if (end) { const q = 1 - part01(t, end, end + .8); o.visible = q > 0; if (!q) return; o.scale.copy(z).multiplyScalar(q); } if (i !== undefined) o.position.copy(this.part[i].g.localToWorld(w.clone())); if ((o.nx = (o.nx ?? 0) - dt) <= 0) { o.nx = .28; this.m.fx.puff(o.position.clone().add(V(0, s * 1.4, 0)), 0x1c1816, s * .5, s * 2.2, 1.8, .6, 2.6); } }); return o; }
  flag(p, i) { const b = this.add(banner(this.atk)), w = this.P(p); b.scale.setScalar(1.5); this.life.push(t => { b.wave(t + 3); b.position.copy(i === undefined ? w : this.part[i].g.localToWorld(w.clone())); }); return b; }
  ringOut(p, c, R, life = 1.6) { p = this.P(p); for (let i = 0; i < 3; i++) { const q = new T.Mesh(ringG, lit(c, 2.6)); q.position.copy(p); q.rotation.x = PI / 2; this.m.fx.put(q, life + i * .25, k => { q.scale.set(1 + R * k ** .7, 1 + R * k ** .7, 8); q.material.opacity = (1 - k) ** 1.6; }); } }
  shoot(a, b, R = 4) { a = this.P(a); b = this.P(b); this.m.fx.streak(a, b, 0xffc070, .05, .18); this.m.fx.sparks(a, 0xffc070, 10, 5, .25); this.boom(b, R); }
  // --- one picture
  tick(dt) {
    const m = this.m; this.hide(); this.t += dt; const t = this.t; this.vt += dt * this.speed; this.sc.anim(this.vt); while (this.cue.length && this.cue[0][0] <= t) this.cue.shift()[1](); this.run?.(t, dt); for (const f of this.life) f(t, dt); for (const e of this.cast) e.tick(t, dt); this.eye(t, dt); m.fx.tick(dt);
    const k = m.keys, h = k.fire || k.jump || k.fb > 0 || k.jb > 0; if (!h) this.free = 1; k.fb = k.jb = k.ab = 0; m.mouse.x = m.mouse.y = 0; if (t >= this.len || (h && this.free && t > .6 && !m.net)) this.over = true;
  }
  eye(t, dt) {
    let i = this.shots.length - 1; while (i > 0 && this.shots[i].t > t) i--; const s = this.shots[i], end = this.shots[i + 1]?.t ?? this.len + 12 * .35, c = this.m.cam, u = (t - s.t) / (end - s.t), k = s.line ? u : u >= 1 ? 1 : u * (1.35 - .35 * u); // it starts already moving and slows down softly
    const at = l => { const a = this.P(l[0]), b = this.P(l[1] || l[0]); return a.lerp(b, k); }; const p = at(s.p), l = at(s.l); this.jolt *= Math.exp(-dt * 2.4); const j = still.matches ? 0 : this.jolt * .16, q = Math.max(1, p.distanceTo(l) / 14); p.x += Math.sin(t * 37) * j; p.y += Math.sin(t * 43 + 1) * j; l.x += Math.sin(t * 31 + 2) * j * q; l.y += Math.cos(t * 41) * j * q; const F = s.f || [55]; c.zoom = 1; c.fov = 2 * Math.atan(Math.tan((F[0] + ((F[1] ?? F[0]) - F[0]) * k) * PI / 360) * Math.max(1, 1.5 / c.aspect)) * 180 / PI; c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(l); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  // while the arena loads: one picture with everything the two films can show, so that neither of them freezes at its first fire or falling stone
  static warm(m, look) { for (const d of [true, false]) { const f = new Film(m, d), p = f.cast[0].at_().add(V(0, 1, 0)); f.debris(p, 1, .3, 1); f.debris(p, 1, .3, 1, { g: shardG }); f.burn(p); f.plume(p); f.flag(p); f.ringOut(p, 0xffffff, 2); f.eye(0, .02); for (const o of f.own) o.traverse(q => { q.frustumCulled = false; }); look(); f.stop(); } }
  // black for a moment at the start and before the next round
  get dark() { const t = this.t, e = this.m.phase === 'film' && this.m.as.round === 1 ? part01(t, this.len - .45, this.len) : 0; return Math.max(1 - part01(t, .05, .45), e); }
  stop() { for (const f of this.undo.reverse()) try { f(); } catch (e) { console.warn(e); } this.undo = []; for (const o of this.own) { this.sc.remove(o); } this.own = []; this.cast = []; this.life = []; this.m.fx.clear(); for (const g of this.sc.gate) { g.o.visible = true; if (g.kind) { g.o.position.y = g.y; g.set(g.k); } } }
}
