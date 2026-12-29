// The Gaff follows the teleport weapon of UT99. You throw the anchor, and the other button takes you there. Everybody has one in the modes of GAFFED, with normal weapons and in instagib, unless the host switches it off.
// What it copies: whoever stands where you arrive dies, teammates too. An anchor in the air stops at the body it hits. Opponents can shoot the anchor: it flies off, and more than BREAK damage breaks it.
// If you jump to a broken anchor or call it back, you die, and whoever broke it gets the kill. Walk over your anchor to pick it up: that is also the way out of a broken one. When you die, your anchor is gone.
// Online: the owner decides where the anchor lies ('a') and whom the jump hits ('u' to the victim), and whoever shoots decides whether the anchor is hit ('n')
const GAFFED = ['ctf', 'dom'], BREAK = 65;
Object.defineProperty(Match.prototype, 'geared', { get() { return GAFFED.includes(this.game) && !!this.law.gaff; } }); // does everybody start with a Gaff
Object.assign(Match.prototype, {
  anc(b) { return (this.fx.sh || []).find(q => q.kind === 'anchor' && q.by === b && !q.dead); },
  // no anchor of b lies about any more, or without b: nobody's. Every computer does this for itself
  weigh(b) { for (const q of this.fx.sh || []) if (q.kind === 'anchor' && (!b || q.by === b)) q.end(); },
  // who may hit whose anchor: opponents. In Deathmatch your own shots count as well
  prey(q, by) { return !!by && !!q.by && (this.game === 'dm' || by.team !== q.by.team); },
  // the first body in the way of a flying anchor
  block_(b, o, d, len) { let r = null, l = len; for (const t of this.all) { if (t === b || t.dead || t.gone || t.me && this.mode === 'menu') continue; for (const h of [.3, .9, 1.5]) { const c = t.p.clone(); c.y += h; c.sub(o); const k = c.dot(d); if (k > 0 && k <= l + .4 && c.addScaledVector(d, -k).length() < .5) { l = Math.min(l, k); r = t; break; } } } return r; },
  // what arms.js asks about anchors, for a shot of b. real: this computer decides what it hits
  hooks(b, real) { return { prey: q => this.prey(q, b), bump: (o, d, l) => this.block_(b, o, d, l), nick: real ? (q, n, d) => this.nick(b, q, n, d) : null, rest: real ? q => this.net?.ev(b, 'a', D3(q.p)) : null }; },
  nick(by, q, n, d) { n = Math.min(999, Math.round(n)); if (by.me) { this.cb('mark', n); audio.play('hit', .4); } this.net?.ev(by, 'n', [q.by.id, n, ...D3(d)]); this.chip(q, by, n, d); },
  chip(q, by, n, d) {
    q.knock(d, n); q.dis = (q.dis || 0) + n; this.fx.sparks(q.p.clone(), GUNC.gaff[1], 10, 5, .4); if (q.brk || q.dis <= BREAK) return; q.brk = by; this.fx.sparks(q.p.clone(), 0x9fd8ff, 40, 7, .7); this.hear('boom2', q.p, .7, 60); if (q.by.me) { this.cb('hint', 'Your anchor is broken. Walk over it to pick it up'); audio.play('empty', .8); }
  },
  // ends the anchor of b on every computer, whatever b has in hand
  haul(b) { const w = b.wp; b.wp = 'gaff'; this.shot(b, b.p.clone(), b.p.clone(), V(0, 0, -1), 0, 1); b.wp = w; if (b.me) b.anchor = null; },
  inway(b, to) { return this.all.filter(o => o !== b && !o.dead && !o.gone && Math.hypot(o.p.x - to.x, o.p.z - to.z) < .9 && Math.abs(o.p.y - to.y) < 1.6); },
  // b arrives where t stands. No armour and no rule about friendly fire helps
  crush(t, b) { b.kw = 'gaff'; if (b.me) { this.cb('mark', 999); audio.play('hit', .5); } if (this.net && !this.net.mine(t)) this.net.ev(b, 'u', [t.id]); else this.down(t, b, V(0, .3, 0), 999); },
  // the jump of your own fighter
  snap(a) {
    const p = this.p, to = a.p.clone(), brk = a.brk, h = this.fx.ray(to.clone().add(V(0, .2, 0)), V(0, -1, 0), 40); this.haul(p); if (!h || h.point.y < (this.sc.meta.kill ?? -40) + 2) { this.cb('hint', 'The anchor fell into nothing'); return; } to.y = a.stuck ? h.point.y + .05 : Math.max(h.point.y + .05, to.y - .8);
    for (const k of 'AB') if (this.fl[k].by === p) { if (this.host()) this.drop(k); else this.net.ev(p, 'f'); } this.fx.blastIn(p.p, GUNC.gaff[1]); for (const o of this.inway(p, to)) this.crush(o, p);
    p.p.copy(to); p.v.set(0, 0, 0); p.pad = null; p.g = false; for (let i = 0; i < 4; i++) this.capsule(p); this.pp.copy(p.p); p.so = p.s1 = p.s2 = p.so0 = 0; p.goal = null; this.fx.blastIn(p.p, GUNC.gaff[1]); audio.play('lift', .8); if (brk) return this.down(p, brk, V(0, .3, 0), 999); this.unhand();
  },
  // back to the weapon you had before the Gaff. The button that is still down does not fire it
  unhand() { const p = this.p, w = this.insta ? 'verdict' : p.prev; if (w === 'verdict' || w && w !== 'gaff' && this.able(p, w)) this.wield(w); else this.best(); audio.play('draw', .6); p.cd = Math.max(p.cd, .25); this.hush = this.keys.alt ? 'alt' : this.hush; },
  // whoever walks over their own anchor picks it up
  reclaim() { for (const q of this.fx.sh || []) { const b = q.by; if (q.kind !== 'anchor' || q.dead || !q.stuck || !b || b.dead || !(b.me ? this.mode !== 'menu' : b.bot && this.host()) || Math.hypot(b.p.x - q.p.x, b.p.z - q.p.z) > .6 || Math.abs(b.p.y - q.p.y) > 1) continue; this.haul(b); if (b.me) audio.play('ready', .8); return; } },
  gaffNews(k, b, e) { // from another computer
    if (k === 'u') { const t = this.who_(e[3]); if (t && this.net.mine(t)) { b.kw = 'gaff'; this.down(t, b, V(0, .3, 0), 999); } return; }
    if (k === 'a') { const q = this.anc(b); if (q) { q.p.copy(VEC(e.slice(3, 6))); q.stuck = 1; q.v.set(0, 0, 0); } return; }
    const o = this.who_(e[3]), q = o && this.anc(o), d = VEC(e.slice(5, 8)); if (q && this.prey(q, b) && d.lengthSq() > .2) this.chip(q, b, num(e[4], 0, 999), d.normalize());
  },
  who_(id) { return this.net.who(id); }
});
