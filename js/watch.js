// Watching a match: you are not in it. Nobody sees you, nobody can hit you, and bots or other people have all the places.
// Four views: 'auto' a camera that directs itself, 'free' you fly, 'follow' behind a player, 'eyes' through the eyes of a player.
// match.spec: you watch. match.w: the camera. The picture is turned with the same this.yaw and this.pitch as when you play
const VIEWS = ['auto', 'free', 'follow', 'eyes'], LENS = .34; // LENS: how far the camera stays away from every wall
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const WATCH = {
  // everybody who is in the match
  list() { return [...(this.spec ? [] : [this.p]), ...this.bots, ...this.peers]; },
  // take your seat outside the match, or come back into it. Who fills your place is decided by whoever calls this
  sit(on) {
    on = !!on; if (!!this.spec === on) return; const p = this.p; p.ld = p.guide = p.anchor = p.lock = null; if (this.fl && this.host()) { for (const k of 'AB') if (this.fl[k].by === p) this.drop(k); if (this.as.it?.by === p) this.lose(); } this.unhide();
    this.spec = on; p.gone = on ? 1 : 0; p.hp = 100; p.ar = 0; p.k = p.de = p.sc = p.cap = p.streak = p.chain = 0; p.v.set(0, 0, 0);
    if (on) { const c = this.cam.getWorldPosition(V()); this.w = { view: 'auto', p: c, v: V(), who: null, eye: null, speed: 1, dist: 4, d: 4, idle: 9, s: null, last: [], seen: new Map(), z: 1, hid: new Set(), box: this.space() }; this.hold.visible = false; this.fill.intensity = this.vl.intensity = 0; }
    else { p.dead = 1; this.w = null; this.zoom_(1); if (this.own_ && p.fid !== this.own_) this.wear(this.own_); this.own_ = null; if (!this.sides.includes(p.team)) p.team = 'A'; this.tintHands(); } this.all = this.list();
  },
  // alone: change between playing and watching in a running match. A bot takes your place, or gives you one
  swap(on) { this.sit(on); const had = new Set(this.bots); this.crew(Math.max(0, this.size - (on ? 0 : 1))); this.teams(); for (const b of this.bots) if (!had.has(b)) this.place(b); },
  // how far you can fly: the places where people walk and the viewpoints of the arena, with some air around them. Not below the ground, and not into water or lava
  space() {
    if (this.sc.air_) return this.sc.air_; const b = new T.Box3(), M = this.sc.meta; for (const q of this.graph.p) b.expandByPoint(q); const lo = b.min.y; b.expandByVector(V(6, 0, 6)); b.max.y += 14; for (const v of this.views()) b.expandByPoint(v.p); b.expandByScalar(1.5); b.min.y = Math.max(lo + .3, M.wade !== undefined ? M.wade + .8 : -1e9); return this.sc.air_ = b;
  },
  views() { return MI.find(m => m.k === this.sc.kk).v.map(([, a, b, f]) => ({ p: this.sc.B(a), l: this.sc.B(b), f })); },
  // the camera is a small ball: out of whatever it touches
  bump(p) {
    const s = new T.Sphere(p, LENS), c = V(), n = V(); for (let i = 0; i < 4; i++) { let hit = 0; this.sc.col.boundsTree.shapecast({ intersectsBounds: b => b.intersectsSphere(s), intersectsTriangle: t => { t.closestPointToPoint(p, c); const d = n.copy(p).sub(c).length(); if (d < LENS - 1e-4 && d > 1e-6) { p.addScaledVector(n, (LENS - d) / d + 1e-5); hit = 1; } } }); if (!hit) return true; } return !this.tight(p);
  },
  tight(p) { const s = new T.Sphere(p, LENS * .7), c = V(); let r = false; this.sc.col.boundsTree.shapecast({ intersectsBounds: b => !r && b.intersectsSphere(s), intersectsTriangle: t => { t.closestPointToPoint(p, c); if (c.distanceTo(p) < s.radius) r = true; } }); return r; },
  // moves the camera by d, sliding along walls. Small steps, and never through anything
  glide(p, d) {
    const n = Math.max(1, Math.ceil(d.length() / (LENS * .5))), e = d.clone().divideScalar(n), q = V(), u = V(), b = this.w.box; for (let i = 0; i < n; i++) { q.copy(p).add(e).clamp(b.min, b.max); const ok = this.bump(q); u.copy(q).sub(p); const l = u.length(); if (l < 1e-5) break; if (!ok || this.wall(p, u.divideScalar(l), l + .05) < l) break; p.copy(q); }
  },
  // the clear distance from a point outwards, for a ball instead of a thin line
  clear(o, d, max) { let l = this.wall(o, d, max + LENS); const s = V(-d.z, 0, d.x).normalize(), u = V().crossVectors(s, d), q = V(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q.copy(o).addScaledVector(s, a * LENS * .8).addScaledVector(u, b * LENS * .8); const e = q.clone().sub(o), n = e.length(); if (this.wall(o, e.divideScalar(n), n + .02) < n) continue; l = Math.min(l, this.wall(q, d, max + LENS)); } return Math.max(0, Math.min(max, l - LENS)); },
  sees(a, b) { const d = b.clone().sub(a), l = d.length(); return this.wall(a, d.divideScalar(l || 1), l) >= l - .25; },
  zoom_(z) { const c = this.cam; if (Math.abs(c.zoom - z) > .001) { c.zoom = z; c.updateProjectionMatrix(); } },
  lens(f) { return Math.tan(this.cam.fov * PI / 360) / Math.tan(f * PI / 360); }, // the zoom that gives f degrees, whatever field of view you play with
  // --- what the keys do
  view(v, who) {
    const w = this.w; if (!w) return; if ((v === 'follow' || v === 'eyes') && !this.fit_(who || w.who)) who = this.next(0); if (who) w.who = who; if (v === 'follow' && w.view !== 'follow') { w.d = w.dist; if (w.who) { this.yaw = w.who.yaw; this.pitch = -.16; } w.idle = 9; }
    if (v === 'free') { const d = this.cam.getWorldDirection(V()); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(Math.max(-.99, Math.min(.99, d.y))); w.v.set(0, 0, 0); this.cam.getWorldPosition(w.p).clamp(w.box.min, w.box.max); this.bump(w.p); } if (v === 'auto') w.s = null; w.view = v; w.cut = 1; this.cb('seen');
  },
  fit_(b) { return !!b && this.all.includes(b) && !b.gone; },
  crowd() { const l = this.all.filter(b => !b.gone); return SOLO(this.game) ? l : [...this.sides].flatMap(k => l.filter(b => b.team === k)); }, // team by team, in the order of the score board
  next(d) { const l = this.crowd(), w = this.w; if (!l.length) return null; let i = l.indexOf(w.who); for (let n = 0; n < l.length; n++) { i = i < 0 ? d < 0 ? l.length - 1 : 0 : (i + (d || 1) + l.length) % l.length; if (!l[i].dead) break; } return l[i]; },
  key(a, on, rep) { // true: it was for the camera
    const w = this.w, k = this.keys; if (!w) return false; if (['fwd', 'back', 'left', 'right'].includes(a)) { k[a] = on; if (on && !rep && w.view !== 'free') this.view('free'); return true; }
    if (a === 'jump' || a === 'down') { k[a] = on; if (a === 'jump' && on && !rep && w.view === 'auto') { w.s = null; this.cb('seen'); } return true; } if (!on || rep) return /^(w\d|fire|alt|next|prev)/.test(a);
    if (a === 'fire' || a === 'alt') { this.view(w.view === 'eyes' ? 'eyes' : 'follow', this.next(a === 'fire' ? 1 : -1)); return true; }
    if (a === 'next' || a === 'prev') { const q = a === 'next' ? 1 : -1; if (w.view === 'free') w.speed = Math.max(.25, Math.min(4, w.speed * 1.25 ** -q)); else w.dist = Math.max(1.6, Math.min(12, w.dist * 1.15 ** q)); this.cb('seen'); return true; } if (/^w\d/.test(a)) { const v = VIEWS[+a.slice(1)]; if (v) this.view(v); return true; } return false;
  },
  // --- one picture
  watch(dt) {
    const w = this.w, v = w.view; w.idle += dt; if (Math.abs(this.mouse.x) + Math.abs(this.mouse.y) > .5) w.idle = 0; if (v === 'auto' || v === 'eyes') this.mouse.x = this.mouse.y = this.mouse.bx = this.mouse.by = 0; else this.turn(dt); if ((v === 'follow' || v === 'eyes') && !this.fit_(w.who)) w.who = this.next(1); w.eye = null;
    if (v === 'free') this.fly(dt); else if (v === 'auto') this.direct(dt); else if (!w.who) this.fly(dt); else if (v === 'eyes' && !w.who.dead) this.eyes(w.who, dt); else { this.zoom_(1); const q = w.who; if (w.idle > 1.6 && !q.dead) { const k = 1 - Math.exp(-dt * 3.2 * Math.min(1, (w.idle - 1.6) / 1.2)); this.yaw = turnTo(this.yaw, q.yaw, k); this.pitch += (-.16 - this.pitch) * k; } this.behind(q, this.yaw, this.pitch, w.dist, dt); }
    if (!w.eye) { this.hold.visible = false; this.fill.intensity = this.vl.intensity = 0; } this.cam.updateMatrixWorld(true); this.cam.getWorldPosition(this.p.p); this.near_(this.p.p); if (!w.eye) this.p.p.y -= 1.6; w.cut = 0;
  },
  put_(p, yaw, pitch) { this.cam.position.copy(p); this.cam.rotation.set(pitch, yaw, 0, 'YXZ'); },
  // flying: forward is where you look. The camera stops at walls, floors and shut gates and slides along them
  fly(dt) {
    const w = this.w, k = this.keys, cp = Math.cos(this.pitch), f = (k.fwd ? 1 : 0) - (k.back ? 1 : 0), s = (k.right ? 1 : 0) - (k.left ? 1 : 0), u = (k.jump ? 1 : 0) - (k.down ? 1 : 0), d = V(-Math.sin(this.yaw) * cp * f + Math.cos(this.yaw) * s, Math.sin(this.pitch) * f + u, -Math.cos(this.yaw) * cp * f - Math.sin(this.yaw) * s); if (d.lengthSq() > 1) d.normalize();
    this.zoom_(1); w.v.lerp(d.multiplyScalar(13 * w.speed), 1 - Math.exp(-dt * 9)); const p0 = w.p.clone(); if (w.v.lengthSq() > 1e-4) this.glide(w.p, w.v.clone().multiplyScalar(dt)); else this.bump(w.p); if (dt > 0) { const r = w.p.clone().sub(p0).divideScalar(dt); if (r.lengthSq() < w.v.lengthSq() * .8) w.v.lerp(r, .5); } this.put_(w.p, this.yaw, this.pitch);
  },
  // from behind, or from any other side of somebody: comes closer when there is a wall in the way
  behind(b, yaw, pitch, dist, dt, side = .45) {
    const w = this.w, o = b.p.clone(); o.y += (b.so || 0) + (b.dead ? .7 : side ? 1.55 : 1.15); if (w.cut || !w.o || w.o.distanceTo(o) > 5) { w.o = o.clone(); w.d = dist; w.cut = 1; } else { const k = 1 - Math.exp(-dt * 22), y = 1 - Math.exp(-dt * 11); w.o.x += (o.x - w.o.x) * k; w.o.z += (o.z - w.o.z) * k; w.o.y += (o.y - w.o.y) * y; }
    const cp = Math.cos(pitch), d = V(Math.sin(yaw) * cp, -Math.sin(pitch), Math.cos(yaw) * cp), f = w.o.clone(), r = V(Math.cos(yaw), 0, -Math.sin(yaw)); if (side) f.addScaledVector(r, this.clear(f, r, side)); const l = this.clear(f, d, dist); w.d = l < w.d || w.cut ? l : w.d + (l - w.d) * (1 - Math.exp(-dt * 4)); w.p.copy(f).addScaledVector(d, w.d); this.bump(w.p); this.put_(w.p, yaw, pitch); if (w.d < .95) this.hide(b);
  },
  // what somebody sees, with their own hands and weapon in the picture
  eyes(b, dt) {
    const w = this.w, p = this.p, k = w.cut || w.was !== b ? 1 : 1 - Math.exp(-dt * 26); w.eye = w.was = b; this.zoom_(1); this.yaw = turnTo(this.yaw, b.yaw, k); this.pitch += ((b.pitch || 0) - this.pitch) * k; w.p.copy(b.p); w.p.y += (b.fake ? .4 : b.cr > .5 ? 1 : 1.62) + (b.so || 0); this.put_(w.p, this.yaw, this.pitch + this.rec * .016); this.hide(b); this.own_ ??= p.fid;
    p.v.copy(b.v); p.g = b.g; p.air = b.air; p.dead = 0; p.two = 0; if (p.team !== b.team || p.fid !== b.fid) { const id = b.fid; if (w.ask !== id) { w.ask = id; loadFighter(id, 0).then(() => { w.ask = ''; if (this.w === w && w.eye?.fid === id && p.fid !== id) { this.wear(id); this.tintHands(); } }, console.warn); } if (p.fid === b.fid) { p.team = b.team; this.tintHands(); w.ask = ''; } } if (b.wp !== p.wp) this.wield(b.wp); this.fill.intensity = p.fid === b.fid ? 2.2 : 0;
  },
  kicked(b) { if (this.w?.eye === b) this.rec = mode(b.wp, 0).cd > .3 ? 1 : .32; b.fired = this.t; }, // somebody shoots
  // a body is left out of the picture while the camera is inside it
  hide(b) { this.w.hid.add(b); if (b.a) b.a.o.visible = false; if (b.bl) b.bl.visible = false; },
  unhide() { const h = this.w?.hid; if (!h?.size) return; for (const b of h) if (b.a && !(b.dead && !b.down)) b.a.o.visible = true; h.clear(); },
  near_(p) { for (const b of this.all) if (!b.gone && !b.dead && Math.hypot(b.p.x - p.x, b.p.z - p.z) < .95 && p.y > b.p.y - .4 && p.y < b.p.y + 2.3) this.hide(b); },
  // --- the camera that directs itself. It looks for whoever is worth watching, picks an angle that sees them, holds it for some seconds and cuts to another
  bearer(b) { return (this.game === 'ctf' && (this.fl.A.by === b || this.fl.B.by === b)) || (this.game === 'asl' && this.as.it?.by === b); },
  worth(b) {
    if (b.dead || b.gone) return -99; const w = this.w, t = this.t; let s = RND(0, 2) + (this.bearer(b) ? 6 : 0) + (t - (b.lastKill ?? -99) < 3 ? 3 : 0) + (t - (b.fired ?? -99) < 1.2 ? 1.5 : 0) + (t - (b.pain ?? -99) < 1.5 ? 1.5 : 0) + (b.human ? 2 : 0) + Math.min(2, (b.streak || 0) * .4) - 3.5 * Math.max(0, 1 - (t - (w.seen.get(b) ?? -99)) / 20);
    let n = 0; for (const o of this.all) if (!o.dead && !o.gone && this.foe(b, o)) { const d = o.p.distanceTo(b.p); if (d < 22) n = Math.max(n, 2.5 * (1 - d / 30)); } s += n; if (this.game === 'asl' && this.phase === 'play' && b.p.distanceTo(this.obj().p) < 16) s += 1.5; return s;
  },
  star() { if (this.still) { const l = this.all.filter(b => !b.gone && !b.dead && (SOLO(this.game) ? b.id === this.win : !(this.win in this.score) || b.team === this.win)); if (l.length) return l.sort((a, b) => b.sc - a.sc)[0]; } let best = null, bs = -50; for (const b of this.all) { const s = this.worth(b); if (s > bs) { bs = s; best = b; } } return best; },
  // a place for a camera beside the way of somebody, as at a sports match: it sees them now and a moment from now
  stand(b) {
    const G = this.graph, a = b.p.clone().add(V(0, 1.1, 0)), n = a.clone().addScaledVector(V(b.v.x, 0, b.v.z), 1.1), at = V(); let best = null, bs = -1e9; const L = []; for (let i = 0; i < G.n; i++) { const d = G.p[i].distanceTo(b.p); if (d > 6 && d < 17 && G.room[i] > .6) L.push(i); }
    for (let i = 0; i < 14 && L.length; i++) { const j = L.splice(Math.random() * L.length | 0, 1)[0]; at.copy(G.p[j]).y += 1.2; at.y += this.clear(at, V(0, 1, 0), RND(.4, 3.2)); if (this.tight(at) || !this.sees(at, a)) continue; const l = this.sees(at, n), c = V(b.v.x, 0, b.v.z), e = c.lengthSq() > 4 ? c.normalize().dot(at.clone().sub(b.p).setY(0).normalize()) : 0, s = (l ? 4 : 0) + e * 2 + RND(0, 2); if (s > bs) { bs = s; best = at.clone(); } } return best;
  },
  // the overview that shows the most people
  wide() {
    const w = this.w, V_ = this.views(), l = this.all.filter(b => !b.dead && !b.gone); let best = null, bs = -1e9; V_.forEach((v, i) => { const d = v.l.clone().sub(v.p).normalize(), c = Math.cos(Math.min(80, v.f) * PI / 360 * 1.5); let n = 0; for (const b of l) { const q = b.p.clone().setY(b.p.y + 1).sub(v.p), r = q.length(); if (r < 75 && q.divideScalar(r).dot(d) > c && this.sees(v.p, b.p.clone().setY(b.p.y + 1.2))) n += r < 45 ? 1 : .5; } const s = Math.min(n, 5) + (i ? 0 : 1) + RND(0, 1.5) - (w.lastV === i ? 5 : 0); if (s > bs) { bs = s; best = i; } }); w.lastV = best; return V_[best];
  },
  shot_() {
    const w = this.w, b = this.star(), had = w.last, fresh = !had.length, R = fresh || !b ? { wide: 1 } : { wide: .9, stand: 1.3, chase: 1.1, front: .5, orbit: .6, eyes: .6 }; if (b && this.bearer(b)) { R.wide *= .4; R.chase *= 1.4; } if (this.still && b) { R.orbit = 3; R.eyes = 0; }
    for (const k in R) R[k] *= k === had[0] ? .05 : k === had[1] ? .5 : 1; let x = Math.random() * Object.values(R).reduce((a, q) => a + q, 0), k = 'wide'; for (const q in R) if ((x -= R[q]) <= 0) { k = q; break; }
    let s = { k, t: 0, b, lost: 0 }; if (k === 'stand') { const p = this.stand(b); if (p) { s.p = p; s.len = RND(4.5, 8); } else s.k = k = 'chase'; } if (k === 'wide') { const v = this.wide(); Object.assign(s, { v, b: null, len: RND(5, 7.5), dir: Math.random() < .5 ? -1 : 1 }); } if (k === 'eyes') s.len = RND(4, 6.5); if (k === 'chase') Object.assign(s, { len: RND(5, 9), off: [0, 0, .5, -.5][Math.random() * 4 | 0], dist: RND(3, 4.6), pit: -RND(.1, .3) }); if (k === 'front') Object.assign(s, { len: RND(3.5, 5), off: PI + RND(-.5, .5), dist: RND(2.6, 3.6), pit: -RND(.02, .14) }); if (k === 'orbit') Object.assign(s, { len: RND(5, 7.5), dir: Math.random() < .5 ? -1 : 1, off: RND(0, TAU), dist: RND(3.4, 5), pit: -RND(.1, .35) });
    w.last = [k, ...had].slice(0, 2); w.s = s; w.cut = 1; w.who = s.b || null; if (s.b) w.seen.set(s.b, this.t);
  },
  direct(dt) {
    const w = this.w; let s = w.s; if (s) { s.t += dt; const b = s.b; if (b) { w.seen.set(b, this.t); if (!this.fit_(b)) s = null; else if (b.dead) { if ((s.dead = (s.dead || 0) + dt) > 1.7) s = null; } else if (s.dead) s = null; } if (s && s.t > s.len) s = null; if (s && s.t > 2.5 && this.phase === 'play') { const c = this.all.find(q => this.bearer(q) && !q.dead); if (c && c !== s.b && w.news !== c) { w.news = c; s = null; } } } // somebody took the flag: go and look
    if (!s) { this.shot_(); s = w.s; } const b = s.b, e = 1 - Math.exp(-dt * 6);
    if (s.k === 'wide') { // slowly past the arena, and a little towards where the people are
      const d = s.v.l.clone().sub(s.v.p).normalize(), y0 = Math.atan2(-d.x, -d.z), p0 = Math.asin(d.y); let ty = 0, tp = 0, n = 0; for (const q of this.all) if (!q.dead && !q.gone) { const c = q.p.clone().sub(s.v.p), a = Math.atan2(-c.x, -c.z) - y0, r = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(r) < 1) { ty += r; tp += Math.atan2(c.y, Math.hypot(c.x, c.z)) - p0; n++; } } ty = n ? Math.max(-.35, Math.min(.35, ty / n)) : 0; tp = n ? Math.max(-.15, Math.min(.15, tp / n)) : 0; s.y = (s.y ?? ty) + (ty - (s.y ?? ty)) * dt * .5; s.x = (s.x ?? tp) + (tp - (s.x ?? tp)) * dt * .5;
      w.p.copy(s.v.p); this.zoom_(this.lens(s.v.f * .92 * (1 - s.t * .008))); this.yaw = y0 + s.y + s.dir * (s.t - s.len / 2) * .035; this.pitch = p0 + s.x; this.put_(w.p, this.yaw, this.pitch); return;
    }
    if (s.k === 'stand') { // stands still and turns along
      const at = b.p.clone().setY(b.p.y + (b.dead ? .5 : 1.15)), c = at.clone().sub(s.p), l = c.length(), y = Math.atan2(-c.x, -c.z), p = Math.asin(c.y / l), f = Math.max(26, Math.min(72, 2 * Math.atan(2.5 / l) * 180 / PI)); w.p.copy(s.p); if (w.cut) { this.yaw = y; this.pitch = p; s.z = f; } else { const q = 1 - Math.exp(-dt * 9); this.yaw = turnTo(this.yaw, y, q); this.pitch += (p - this.pitch) * q; s.z += (f - s.z) * (1 - Math.exp(-dt * 2.5)); } this.zoom_(this.lens(s.z)); this.put_(w.p, this.yaw, this.pitch); s.lost = this.sees(s.p, at) && l < 34 ? 0 : s.lost + dt; if (s.lost > .7) s.len = 0; return;
    }
    this.zoom_(1); if (s.k === 'eyes' && !b.dead) return this.eyes(b, dt); const y = s.k === 'orbit' ? s.off + s.dir * s.t * .42 : b.yaw + (s.off || 0); if (w.cut) { this.yaw = y; this.pitch = s.pit ?? -.2; } else if (!b.dead || s.k === 'orbit') { this.yaw = turnTo(this.yaw, y, s.k === 'orbit' ? 1 : e * .55); this.pitch += ((s.pit ?? -.2) - this.pitch) * e; } this.behind(b, this.yaw, this.pitch, s.dist || 3.6, dt, s.k === 'chase' ? .45 : 0); if (w.d < 1.3) s.tight = (s.tight || 0) + dt; if (s.tight > 1) s.len = 0; // squeezed against a wall
  }
};
for (const k in WATCH) Match.prototype[k] = WATCH[k];
