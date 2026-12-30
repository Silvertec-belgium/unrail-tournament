// Domination: places that two teams fight over (meta.dom of an arena). Whoever walks over one takes it for the team, and it stays theirs until somebody
// of the other side does the same. While people of both sides stand on it nothing changes. Every place you hold gives your team 1 point in HOLD seconds.
// The host decides who takes what and counts; online.js sends the owners as one string, and word() tells everybody what is new.
const HOLD = 5, REACH = 2, TAKEN = 3, EMBC = { '': 0xc8d2d8, A: TEAM.A, B: TEAM.B };
// The post: a foot in the floor and a sign in the air. Its shape says the owner as well as its colour: a cross for nobody, a triangle for red, a ring for blue
function domPost() {
  const g = new T.Group(), foot = new T.Mesh(new T.CylinderGeometry(.5, .72, .16, 28), new T.MeshStandardMaterial({ color: 0x3a4046, metalness: .6, roughness: .45 })), M = new T.MeshBasicMaterial({ color: EMBC[''], fog: false }), H = new T.MeshBasicMaterial({ color: EMBC[''], transparent: true, opacity: .30, depthTest: false, depthWrite: false, fog: false });
  const bar = a => { const b = new T.BoxGeometry(1.15, .24, .2); b.rotateZ(a); return b; }, tri = new T.Shape([[0, .62], [.62, -.46], [-.62, -.46]].map(p => new T.Vector2(...p))); tri.holes.push(new T.Path([[0, .24], [-.28, -.25], [.28, -.25]].map(p => new T.Vector2(...p))));
  const G = { '': [bar(PI / 4), bar(-PI / 4)], A: [new T.ExtrudeGeometry(tri, { depth: .2, bevelEnabled: false }).translate(0, 0, -.1)], B: [new T.TorusGeometry(.46, .13, 10, 36)] }, spin = new T.Group(), S = {};
  for (const k in G) { S[k] = new T.Group(); for (const q of G[k]) { const m = new T.Mesh(q, M), h = new T.Mesh(q, H); h.renderOrder = 24; S[k].add(m, h); } spin.add(S[k]); }
  const beam = new T.Mesh(new T.CylinderGeometry(.42, .5, 2.3, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(EMBC['']) }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k;void main(){float a=pow(1.-u.y,1.6);gl_FragColor=vec4(c*a*.55*k,1.);}' }));
  foot.position.y = .08; beam.position.y = 1.2; foot.receiveShadow = true; g.add(foot, beam, spin); g.visible = false;
  g.own = k => { for (const q in S) S[q].visible = q === k; M.color.set(EMBC[k]).multiplyScalar(1.15); H.color.set(EMBC[k]); beam.material.uniforms.c.value.set(EMBC[k]); g.pop = 1; }; g.pop = 0; g.own('');
  g.show = (t, dt, hot) => { g.pop = Math.max(0, g.pop - dt * 1.6); spin.position.y = 2.75 + Math.sin(t * 1.8) * .1; spin.rotation.y = t * 1.3 + g.pop * g.pop * 9; spin.scale.setScalar(1 + g.pop * .7); beam.material.uniforms.k.value = 1 + g.pop * 2 + (hot ? .7 * Math.sin(t * 14) : 0); }; return g;
}
Object.assign(Match.prototype, {
  setDots() { this.dots = (this.sc.meta.dom || []).map((q, i) => { const p = this.sc.B(q.p), h = this.fx.ray(p.clone().add(V(0, 1.2, 0)), V(0, -1, 0), 3), o = domPost(); if (h) p.y = h.point.y; o.position.copy(p); this.sc.add(o); return { i, n: q.n, p, o, own: '', by: '', hot: 0 }; }); this.dacc = { A: 0, B: 0 }; },
  clearDots() { const on = this.game === 'dom'; for (const q of this.dots) { q.own = q.by = ''; q.hot = 0; q.o.own(''); q.o.pop = 0; q.o.visible = on; } this.dacc = { A: 0, B: 0 }; this.jobt = 0; for (const b of this.all) b.dot = null; },
  dotsOf(k) { return this.dots.filter(q => q.own === k).length; },
  domin(dt) {
    if (this.game !== 'dom') return; for (const q of this.dots) q.o.show(this.t, dt, q.hot); if (this.phase !== 'play') return;
    for (const q of this.dots) { let a = null, b = null; for (const f of this.all) if (!f.dead && !f.gone && !f.fake && !(f.me && this.mode === 'menu') && Math.hypot(f.p.x - q.p.x, f.p.z - q.p.z) < REACH && Math.abs(f.p.y - q.p.y) < 2.3) f.team === 'A' ? a ||= f : b ||= f; q.hot = a && b ? 1 : 0; const w = a && b ? null : a || b; if (w && w.team !== q.own && this.host()) this.took(q, w.team, w); }
    if (!this.host() || this.mode === 'menu') return; for (const k of 'AB') { this.dacc[k] += dt * this.dotsOf(k) / HOLD; while (this.dacc[k] >= 1) { this.dacc[k]--; this.score[k]++; } }
  },
  took(q, k, b, quiet) {
    q.own = k; q.by = b?.n || ''; q.o.own(k); if (quiet) return; if (b && this.host() && this.phase === 'play') { b.sc += TAKEN; b.cap++; } for (const f of this.bots) if (f.dot === q) f.gt = Math.min(f.gt, .3); this.jobt = 0; if (!k) return; if (this.mode !== 'menu') this.fx.blastIn(q.p, TEAM[k]); this.hear('toll', q.p, .5, 60, { rate: 1.7 });
    const all = this.dots.length > 1 && this.dotsOf(k) === this.dots.length, mine = this.spec ? null : k === this.p.team; this.cb('ev', mine === false ? 'drop' : 'take'); this.cb('note', all ? `${mine === null ? TNAME[k] + ' holds' : mine ? 'You hold' : 'They hold'} every point` : b?.me ? `You took ${q.n}` : `${b?.n || TNAME[k]} took ${q.n}${mine === null ? ` for ${TNAME[k].toLowerCase()}` : mine ? '' : ' from us'}`);
  },
  dotsOut() { return this.game === 'dom' ? this.dots.map(q => [q.own, q.own ? this.all.find(b => b.n === q.by)?.id || '' : '']) : undefined; },
  dotsIn(l, quiet) { if (this.game === 'dom' && Array.isArray(l)) this.dots.forEach((q, i) => { const v = l[i]; if (!Array.isArray(v)) return; const k = v[0] === 'A' || v[0] === 'B' ? v[0] : ''; if (k !== q.own) this.took(q, k, v[1] ? this.net?.who(v[1]) : null, quiet); }); },
  // --- computer players. Now and then each side deals out the work: who takes which point, and who stays with one that is already ours
  dealDots(dt) {
    if (this.game !== 'dom' || this.phase !== 'play' || (this.jobt = (this.jobt || 0) - dt) > 0) return; this.jobt = .8; const L = this.lv, live = this.all.filter(b => !b.dead && !b.gone && !(b.me && this.mode === 'menu')), G = this.graph;
    for (const k of 'AB') {
      const us = live.filter(b => b.team === k), M = us.filter(b => b.bot && !b.order || (b.me && this.mode === 'auto')), left = new Set(M), foes = live.filter(b => b.team !== k && !b.fake), W = [], way = (b, q) => { const d = b.p.distanceTo(q.p) + Math.abs(b.p.y - q.p.y) * 2; return d - (b.dot === q ? 14 : 0); };
      for (const q of this.dots) { const f = foes.filter(e => e.p.distanceTo(q.p) < 14 && (e.sh < .8 || us.some(u => u.foe === e))).length, ours = us.filter(u => u.human && !M.includes(u) && u.p.distanceTo(q.p) < 9).length; W.push(q.own === k ? { q, job: 'hold', n: Math.max(0, (f ? Math.min(3, f + 1) : L.smart > .4 && M.length > 3 ? 1 : 0) - ours), v: f ? 2 : 0 } : { q, job: 'take', n: Math.max(1, 1 + Math.min(2, f) - ours), v: 1 }); }
      W.sort((a, b) => b.v - a.v); const give = (w, n) => { for (let i = 0; i < n && left.size; i++) { let best = null, bd = 1e9; for (const b of left) { const d = way(b, w.q); if (d < bd) { bd = d; best = b; } } left.delete(best); if (best.dot !== w.q || best.djob !== w.job) { best.dot = w.q; best.djob = w.job; if (Math.random() < L.team) best.gt = Math.min(best.gt, L.wake * RND(.2, .6)); } } };
      for (const w of W) give(w, w.n); const T_ = W.filter(w => w.job === 'take'); let i = 0; while (left.size) give(T_.length ? T_[i++ % T_.length] : W[i++ % W.length], 1); // the others go along, first of all to what is not ours yet
    }
  },
  dotrun(b, L, at) {
    const q = b.dot || this.dots[Math.random() * this.dots.length | 0]; if (!q || (Math.random() > Math.max(.35, L.team) && this.heeds && !this.heeds(b, L))) return null; if (q.own !== b.team) return { ...at(q.p, 'attack', .5), re: 2.5, fast: L.smart > .5 ? 1 : 0 };
    const near = this.all.some(e => this.foe(b, e) && !e.dead && !e.gone && e.p.distanceTo(q.p) < 9 && Math.abs(e.p.y - q.p.y) < 3); if (near) return { ...at(q.p, 'defend', 1.2), re: 2, fast: 1 }; const l = this.cover_(q, 2.2, 11); return { ...at(l[Math.random() * l.length | 0], 'defend', 1.2), stay: RND(2, 4.5) };
  }
});
// the three points under the clock: who holds what. The name of one that is being fought for blinks
const DOTS = { draw(m, e) { const on = m.game === 'dom'; if (e.hidden === on) e.hidden = !on; if (!on) return; const s = m.dots.map(q => `${q.own || 'N'}${q.hot}`).join() + m.sc.kk; if (e._s === s) return; e._s = s; e.innerHTML = DOTS.html(m.dots); }, html: l => l.map(q => `<div class="${q.own || 'N'}${q.hot ? ' hot' : ''}"><svg viewBox="-12 -12 24 24" width="30" height="30" aria-hidden="true">${{ A: '<path d="M0-9 10 8H-10z"/>', B: '<circle r="8"/>', N: '<path d="M-7-7 7 7M7-7-7 7"/>' }[q.own || 'N']}</svg><b>${q.n[0].toUpperCase() + q.n.slice(1)}</b><span class="vh">${{ A: 'red', B: 'blue', N: 'nobody' }[q.own || 'N']}</span></div>`).join('') };
