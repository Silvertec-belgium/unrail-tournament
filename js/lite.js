// The same picture for less work: simpler shapes far away, one plain shape per fighter for its shadow, and arena shadows that are kept instead of drawn again
const LOD = asset('pk/lod.bin').then(u => fetch(u)).then(r => r.arrayBuffer()).then(b => { // shorter triangle lists on the same corners: a quarter from 10 metres on, a tenth from 24
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let at = 4 + n; for (const k in h) h[k] = h[k].map(l => l.map(c => { const a = new Uint16Array(b, at, c); at += c * 2; return a; })); return h;
}).catch(e => { console.warn(e); return {}; });
const SHADE = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false, depthWrite: false }); SHADE.visible = false; // only there while shadows are drawn
const NOCAST = /^(hair|lash|brow|eye|glass|lens)$/;
// Every piece of a fighter came with its own copy of the skeleton. The copies differ only by the scale of the piece, so that goes to the piece and all share one
function oneSkeleton(root) {
  const l = []; root.traverse(m => { if (m.isSkinnedMesh) l.push(m); }); if (!l.length) return; const s = l[0].skeleton, a = s.boneInverses[0].clone().invert(), D = new T.Matrix4(), E = new T.Matrix4();
  for (const m of l) { if (m.skeleton === s) continue; const q = m.skeleton; D.multiplyMatrices(a, q.boneInverses[0]); if (q.bones.length !== s.bones.length || q.boneInverses.some((x, i) => q.bones[i] !== s.bones[i] || E.multiplyMatrices(s.boneInverses[i], D).elements.some((v, j) => Math.abs(v - x.elements[j]) > 2e-4))) continue; m.bindMatrix.premultiply(D); m.skeleton = s; }
}
const share = root => { const by = new Map(); root.traverse(m => { if (!m.isSkinnedMesh) return; const k = m.skeleton.boneInverses, s = by.get(k); if (s) m.skeleton = s; else by.set(k, m.skeleton); }); };
// g: a loaded fighter or weapon. Hangs the shorter lists on every piece, and makes the shape that throws the shadow
async function simpler(g, name) {
  const s = g.scene; oneSkeleton(s); const L = (await LOD)[name], M = []; s.updateMatrixWorld(true); s.traverse(m => { if (m.isMesh) M.push(m); }); if (!L || L.length !== M.length) return g;
  const inv = s.matrixWorld.clone().invert(), skin = !!M[0].isSkinnedMesh, P = [], SI = [], SW = [], I = [[], []], v = V(), X = new T.Matrix4(); let ok = !skin || M.every(m => m.skeleton === M[0].skeleton);
  M.forEach((m, i) => {
    const G = m.geometry; if (L[i].some(a => a.some(q => q >= G.attributes.position.count))) { ok = false; return; } G.userData.lod = [G, ...L[i].map(a => { const c = new T.BufferGeometry(); for (const k in G.attributes) c.setAttribute(k, G.attributes[k]); c.setIndex(new T.BufferAttribute(a, 1)); G.boundingSphere || G.computeBoundingSphere(); c.boundingSphere = G.boundingSphere; c.boundingBox = G.boundingBox; return c; })];
    if (NOCAST.test(m.material.name)) return; if (skin) X.copy(m.bindMatrix); else X.multiplyMatrices(inv, m.matrixWorld); const p = G.attributes.position, a = G.attributes.skinIndex, b = G.attributes.skinWeight, to = new Map();
    L[i].forEach((l, k) => { for (const q of l) { let n = to.get(q); if (n === undefined) { to.set(q, n = P.length / 3); v.fromBufferAttribute(p, q).applyMatrix4(X); P.push(v.x, v.y, v.z); if (skin) for (let j = 0; j < 4; j++) { SI.push(a.getComponent(q, j)); SW.push(b.getComponent(q, j)); } } I[k].push(n); } });
  });
  if (ok) { const A = { position: new T.Float32BufferAttribute(P, 3) }; if (skin) { A.skinIndex = new T.Uint8BufferAttribute(SI, 4); A.skinWeight = new T.Float32BufferAttribute(SW, 4); } g.shade = I.map(l => { const c = new T.BufferGeometry(); for (const k in A) c.setAttribute(k, A[k]); c.setIndex(l); c.computeBoundingSphere(); return c; }); }
  return g;
}
// Gives one clone its shadow shape and the list of pieces that change with distance
function lighten(root, g) {
  const l = [], h = []; root.traverse(m => { if (m.isMesh && m.geometry.userData.lod) l.push([m, m.geometry.userData.lod]); }); if (!l.length) return; let s = null;
  if (g.shade) { const m0 = l[0][0]; if (m0.isSkinnedMesh) { s = new T.SkinnedMesh(g.shade[0], SHADE); m0.parent.add(s); s.updateMatrixWorld(true); s.bind(m0.skeleton, new T.Matrix4()); s.boundingSphere = m0.boundingSphere; s.frustumCulled = m0.frustumCulled; } else { s = new T.Mesh(g.shade[0], SHADE); root.add(s); } s.castShadow = true; s.raycast = () => { }; s.name = 'shade'; for (const [m] of l) m.castShadow = m.userData.mn === 'hair'; }
  for (const [m] of l) if (/^(lash|brow)$/.test(m.userData.mn)) h.push(m); root.userData.lite = { l, h, s, g: g.shade, n: 0 };
}
// d: how far away it looks, in metres at an ordinary field of view
function detail(root, d) { const q = root.userData.lite; if (!q) return; const n = q.n === 2 ? d < 22 ? d < 9 ? 0 : 1 : 2 : q.n === 1 ? d > 24 ? 2 : d < 9 ? 0 : 1 : d > 24 ? 2 : d > 10 ? 1 : 0; if (n === q.n) return; q.n = n; for (const [m, g] of q.l) m.geometry = g[n]; for (const m of q.h) m.visible = n < 2; if (q.s) q.s.geometry = q.g[n > 1 ? 1 : 0]; }
const EYE = new T.Vector3();
function details(m, cam) {
  if (!m.bots) return; cam.getWorldPosition(EYE); const z = Math.tan(cam.fov * PI / 360) / .84 * (innerHeight > 1500 ? .7 : 1); const far = p => EYE.distanceTo(p) * z; // a very sharp screen shows more, so it switches later
  for (const l of [m.bots, m.peers || []]) for (const b of l) if (b.a?.o.visible) { const d = far(b.a.o.position); detail(b.a.o, d); if (b.a.gun) detail(b.a.gun, d); } for (const i of m.items || []) if (i.o.gun && i.o.visible) detail(i.o.gun, far(i.o.position));
}
// Shadows. What stands still in an arena is drawn once into a kept map, and copied from there while the shadow box and the sun stay where they are
const KEEP = { on: 1, map: null, key: null, m: [], n: 0 };
function keepShadows(ren) {
  const S = ren.shadowMap, draw = S.render, gl = ren.getContext(), wipe = ren.clear; ren.domElement.addEventListener('webglcontextrestored', () => { KEEP.key = null; });
  const copy = (a, b) => { const s = ren.state, f = r => ren.properties.get(r).__webglFramebuffer, n = a.width; ren.setRenderTarget(b); s.bindFramebuffer(gl.READ_FRAMEBUFFER, f(a)); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); s.bindFramebuffer(gl.READ_FRAMEBUFFER, null); };
  S.render = (lights, scene, cam) => {
    if (!S.enabled || !S.autoUpdate && !S.needsUpdate || !lights.length) return draw(lights, scene, cam); const sun = scene.sun, l = scene.still; SHADE.visible = true;
    try {
      if (!KEEP.on || !l?.length || !lights.includes(sun) || !sun.shadow.autoUpdate) return draw(lights, scene, cam);
      let moved = false; for (let i = l.length; i--;) { const m = l[i], a = m.matrixWorld.elements, b = m.userData.at; let same = m.visible && m.parent?.visible; for (let j = 0; same && j < 16; j++) same = a[j] === b[j]; if (!same) { l.splice(i, 1); moved = true; } } // a piece that moves after all is drawn afresh from then on
      const sh = sun.shadow, n = sh.mapSize.x, a = sun.matrixWorld.elements, t = sun.target.matrixWorld.elements, key = [n, sh.camera.right, a[12], a[13], a[14], t[12], t[13], t[14]], K = KEEP, hit = !moved && K.sc === scene && sh.map && K.key && key.every((v, i) => v === K.key[i]);
      if (K.map?.width !== n) { K.map?.dispose(); K.map = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); }
      const was = ren.getRenderTarget(), af = ren.getActiveCubeFace(), am = ren.getActiveMipmapLevel();
      if (!hit) { draw([sun], { visible: true, layers: { test: () => false }, children: l.map(m => m.userData.cast) }, cam); copy(sh.map, K.map); K.key = key; K.sc = scene; K.n++; S.needsUpdate = S.needsUpdate || !S.autoUpdate; }
      for (const m of l) m.castShadow = false; ren.clear = (...q) => { if (ren.getRenderTarget() !== sh.map) wipe.apply(ren, q); else if (hit) copy(K.map, sh.map); };
      try { draw(lights, scene, cam); } finally { ren.clear = wipe; for (const m of l) m.castShadow = true; } ren.setRenderTarget(was, af, am);
    } finally { SHADE.visible = false; }
  };
}
// which pieces of an arena stand still: all of its own stone, until one is seen to move
function stillOf(sc) { sc.updateMatrixWorld(true); sc.still = sc.stone.filter(m => m.castShadow && m.visible); for (const m of sc.still) { m.userData.at = m.matrixWorld.elements.slice(); m.userData.cast = Object.create(m, { children: { value: [] } }); } }
// The mirror in the water is drawn every second picture. In between, last picture's mirror still lies in the right place, because it stays tied to the eye it was drawn for
const PIC = { n: 0, half: 1 };
function halfMirror(r) { const see = r.onBeforeRender, p = V(), q = new T.Quaternion(), P = V(), Q = new T.Quaternion(); let n = -9, w = 0, f = 0; r.onBeforeRender = function (a, b, c, ...z) { const W = r.getRenderTarget().width; c.getWorldPosition(P); c.getWorldQuaternion(Q); if (PIC.half && GFX.water < 3 && PIC.n - n < 2 && PIC.n >= n && W === w && c.fov === f && p.distanceTo(P) < .6 && q.angleTo(Q) < .06) return; n = PIC.n; w = W; f = c.fov; p.copy(P); q.copy(Q); return see.call(this, a, b, c, ...z); }; }
