// What a body does on top of its recorded movements: crouching, swimming and the gestures. It is worked out while you play, on the same skeleton, so every fighter can do it.
// The legs follow the feet: the hips go down and the knees bend by themselves, also while somebody creeps along
const GEST = [null, { n: 'Wave', len: 2.2 }, { n: 'Taunt', len: 1.7 }, { n: 'Victory dance', len: 6 }, { n: 'Victory dance 2', len: 6 }]; // len: seconds
{
  const Y = V(0, 1, 0), X = V(1, 0, 0), q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = V(), v2 = V();
  const rx = a => q1.setFromAxisAngle(X, a), ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  mixin(Actor, {
    // the bones by name, and how each one hangs on the one above it
    get B() { return this.B_ ||= (() => { const B = {}; this.o.traverse(m => { if (m.isBone) B[m.name.replace(/[._]/g, '')] ||= m; }); return B; })(); },
    // place and direction of a bone, seen from the skeleton as a whole
    at_(b, upto) { const p = V(), q = new T.Quaternion(); for (let c = b; c?.isBone && c !== upto; c = c.parent) { p.applyQuaternion(c.quaternion).add(c.position); q.premultiply(c.quaternion); } return { p, q }; },
    // turns a bone, so that it points along d. How it was rolled around its own length stays
    point_(b, d, k = 1) { const w = this.at_(b).q, up = b.parent.isBone ? this.at_(b.parent).q : new T.Quaternion(), a = v1.copy(Y).applyQuaternion(w); q2.setFromUnitVectors(a, v2.copy(d).normalize()); const n = up.invert().multiply(q2.multiply(w)); if (k < 1) b.quaternion.slerp(n, k); else b.quaternion.copy(n); },
    // hips down by h and turned by lean, and the feet stay where they were
    knees_(h, lean, dx = 0, dz = 0, twist = 0) {
      const B = this.B, R = B.root, F = ['L', 'R'].map(s => ({ s, t: B['thigh' + s], k: B['shin' + s], f: B['foot' + s] })); if (!R || !F[0].t) return; for (const l of F) l.to = this.at_(l.f); R.position.x += dx; R.position.y -= h; R.position.z += dz; R.quaternion.premultiply(rx(lean)); if (twist) R.quaternion.premultiply(q1.setFromAxisAngle(Y, twist));
      for (const l of F) {
        const H = this.at_(l.t).p, a = l.k.position.length(), b = l.f.position.length(), to = l.to.p.clone().sub(H), d = Math.min(to.length(), (a + b) * .999), dir = to.normalize(), c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), pole = V(l.s === 'L' ? .25 : -.25, .1, 1).addScaledVector(dir, -V(l.s === 'L' ? .25 : -.25, .1, 1).dot(dir)).normalize();
        const K = H.clone().addScaledVector(dir, a * c).addScaledVector(pole, a * Math.sqrt(1 - c * c)), A = H.clone().addScaledVector(dir, d); this.point_(l.t, K.clone().sub(H)); this.point_(l.k, A.sub(K)); l.f.quaternion.copy(this.at_(l.k).q.invert().multiply(l.to.q));
      }
    },
    arm_(s, up, fore, k = 1) { const B = this.B; if (!B['uarm' + s]) return; this.point_(B['uarm' + s], up, k); this.point_(B['farm' + s], fore, k); },
    bend_(b, a, k = 1) { const c = this.B[b]; if (c) c.quaternion.multiply(rx(a * k)); },
    // The recorded movements only write a bone when it changes, so whatever is added here has to be taken away again before the next picture
    keep_() { if (this.kept) return; const l = this.bones_ ||= (() => { const l = []; this.o.traverse(b => { if (b.isBone) l.push([b, new T.Quaternion(), V()]); }); return l; })(); for (const [b, q, p] of l) { q.copy(b.quaternion); p.copy(b.position); } this.kept = 1; },
    undo_() { if (!this.kept) return; this.kept = 0; for (const [b, q, p] of this.bones_) { b.quaternion.copy(q); b.position.copy(p); } },
    // st: { low: 0 to 1 crouched, wet: in the water, act: which gesture, f, s: speed }
    extra(dt, st) {
      const r = Math.min(1, dt * 10); this.lowK = (this.lowK || 0) + ((st.low || 0) - (this.lowK || 0)) * r; this.wetK = (this.wetK || 0) + ((st.wet ? 1 : 0) - (this.wetK || 0)) * r; const act = st.act || 0; if (act !== this.actN) { this.actN = act; this.actT = 0; } this.actT += dt; this.clock = (this.clock || 0) + dt; const hide = act > 2; if (this.gun && this.gun.visible === hide) this.gun.visible = !hide;
      if (this.wetK > .02 || this.lowK > .02 || act) this.keep_();
      if (this.wetK > .02) { // swimming: the body lies forward with its speed, the legs kick
        const k = this.wetK, sp = Math.min(1, Math.hypot(st.f || 0, st.s || 0) / 4), t = this.clock * (3.2 + sp * 3.5), B = this.B; if (B.root) { B.root.quaternion.premultiply(rx(k * (.25 + .8 * sp))); B.root.position.y += k * (.1 + .12 * sp); for (const [s, o] of [['L', 0], ['R', PI]]) { this.bend_('thigh' + s, (.18 + Math.sin(t + o) * .42) * k); this.bend_('shin' + s, (-.25 - Math.max(0, Math.sin(t + o + 1.2)) * .5) * k); } this.bend_('neck', -.35 * k * sp); }
      }
      if (this.lowK > .02) { const k = this.lowK; this.knees_(.47 * k, .30 * k, 0, -.06 * k); this.bend_('head', -.22 * k); }
      if (!act) return; const g = GEST[act]; if (!g) return; const t = this.actT, k = ease(0, .22, t) * (act > 2 ? 1 : 1 - ease(g.len - .3, g.len, t)); if (k <= 0) return;
      if (act === 1) { const w = Math.sin(t * 11); this.arm_('L', V(.75, .75, .15), V(.15 + w * .5, 1, .1), k); this.bend_('head', -.08, k); this.knees_(.02 * k, 0, .02 * k); }
      else if (act === 2) { const w = Math.max(0, Math.sin(t * 9.5)); this.knees_((.1 + .05 * w) * k, (-.12 - .22 * w) * k, 0, (.02 + .15 * w) * k); this.bend_('chest', .12, k); this.arm_('L', V(.55, -.8, -.1 - .25 * w), V(-.15, -.35, 1), k); this.arm_('R', V(-.55, -.8, -.1 - .25 * w), V(.15, -.35, 1), k); }
      else if (act === 3) { const b = t * TAU * 1.05, s = Math.sin(b), u = Math.abs(Math.cos(b)); this.knees_((.08 + .11 * u) * k, .04 * k, .11 * s * k, 0, s * .3 * k); this.arm_('L', V(.5, .55 + .4 * s, .25), V(.05, 1, .15 + .2 * s), k); this.arm_('R', V(-.5, .55 - .4 * s, .25), V(-.05, 1, .15 - .2 * s), k); this.bend_('head', -.12 * u, k); }
      else { const b = t * TAU * .95, s = Math.sin(b), c = Math.sin(b * 2); this.knees_((.13 + .06 * c) * k, .12 * k, .06 * Math.sin(b / 2) * k, .03 * c * k, Math.sin(b / 2) * .55 * k); this.arm_('L', V(.8, -.2 + .2 * s, .35), V(-.5 * s, .3, 1), k); this.arm_('R', V(-.8, -.2 - .2 * s, .35), V(-.5 * s, .3, 1), k); this.bend_('head', .1 * c, k); }
    }
  });
}
// --- light around a body: the shield belt and triple damage. One plain shape on the skeleton of the fighter, a little larger than the body, so it costs one drawing
const auraM = c => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.FrontSide, fog: false }); m.userData.u = { t: { value: 0 }, k: { value: 1 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAp;varying vec3 vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=position;transformed+=normalize(normal)*.045;').replace('#include <project_vertex>', '#include <project_vertex>\nvAp=mvPosition.xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAp;varying vec3 vAo;uniform float t,k;').replace('#include <opaque_fragment>', 'vec3 N=normalize(cross(dFdx(vAp),dFdy(vAp)));float e=1.-abs(dot(N,normalize(vAp)));float w=.5+.5*sin(vAo.y*17.-t*6.);diffuseColor.a=(.05+pow(e,1.9)*.85+.12*w*w)*k;outgoingLight=diffuse*(1.+1.6*pow(e,3.));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'aura'; return m; };
const AURA = { belt: auraM(0xffc040), dmg: auraM(0xb04cff) }, DARK = {};
mixin(Actor, {
  // which: 'belt', 'dmg' or nothing. k: how strong
  aura(which, t, k = 1) {
    const l = this.o.userData.lite, s = l?.s; if (!s?.isSkinnedMesh) return; let a = this.aur; if (!which) { if (a) a.visible = false; return; }
    if (!a) { a = this.aur = new T.SkinnedMesh(s.geometry, AURA.belt); s.parent.add(a); a.bind(s.skeleton, s.bindMatrix); a.boundingSphere = s.boundingSphere; a.raycast = () => { }; a.castShadow = false; a.renderOrder = 3; a.name = 'aura'; a.onBeforeRender = () => { const u = a.material.userData.u; u.t.value = a.tm; u.k.value = a.k; }; } const g = l.g[0]; if (!g.attributes.normal) for (const q of l.g) { q.computeVertexNormals(); } a.geometry = s.geometry; a.material = AURA[which]; a.visible = true; a.tm = t; a.k = k;
  },
  // nearly invisible: everything is drawn with one thin, glassy coat
  thin(on) {
    if (!!this.thin_ === !!on) return; this.thin_ = on; const M = DARK.m ||= (() => { const m = new T.MeshBasicMaterial({ color: 0x9fc8e8, transparent: true, opacity: .1, blending: T.AdditiveBlending, depthWrite: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAp;').replace('#include <project_vertex>', '#include <project_vertex>\nvAp=mvPosition.xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAp;').replace('#include <opaque_fragment>', 'vec3 N=normalize(cross(dFdx(vAp),dFdy(vAp)));float e=1.-abs(dot(N,normalize(vAp)));diffuseColor.a=.012+pow(e,2.2)*.16;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'thin'; return m; })();
    this.o.traverse(o => { if (!o.isMesh || o === this.aur || o.name === 'shade') return; if (on) { o.userData.full = o.material; o.material = M; } else if (o.userData.full) { o.material = o.userData.full; o.userData.full = null; } }); const s = this.o.userData.lite?.s; if (s) s.castShadow = !on; const g = this.gun?.userData.lite?.s; if (g) g.castShadow = !on; if (!on) { const t = this.team; this.team = ''; this.tint(t); }
  }
});
