// What lies under the edge: lava and slime take your health bit by bit instead of all at once, and you can climb out. Deep water is for swimming.
// Each arena: [kind, height of the surface, how much it is lifted, box (left, right, front, back) or nothing for everywhere below that height, how deep]. An arena without a line here has only its fatal drop
const POOLS = {
  crater: [['lava', -4.2, 1]], ember: [['lava', -5, 1.8]], ladle: [['lava', -5.3, 1.6]], slag: [['lava', -5.48, 2.28]], tallow: [['lava', -8.85, 2.05]], molten: [['lava', -2.2, .4]],
  bilge: [['slime', -4.48, 1.28]], dye: [['slime', -2.7]], cells: [['slime', -2.75]], leak: [['slime', -2.86]], runoff: [['slime', -4.28, 1.08]], polder: [['slime', -2.6]],
  wharf: [['water', -.55, 0, [-13, 13, -11.4, 11.4], 7], ['water', -.55, 0, [13, 33.6, -14.2, -5.6], 6], ['water', -.55, 0, [-33.6, -13, 5.6, 14.2], 6]],
  cenote: [['water', -7.4, 0, [-53, 22, -20, 20], 9]],
  tank: [['water', -4.7, 0, [-8.8, 8.8, 18.2, 30.8], 3], ['water', -.6, 0, [-31, 31, -31, 18.2], 7]]
};
function poolsOf(sc, k) {
  const L = POOLS[k]; if (!L) return; sc.pools = L.map(([kind, z, up = 0, b = [-1e4, 1e4, -1e4, 1e4], d = kind === 'water' ? 6 : 5]) => {
    if (up) { const S = new Set(sc.stone), x = new T.Box3(), s = V(), m = []; sc.updateMatrixWorld(true); sc.traverse(o => { if (!o.isMesh || S.has(o) || o === sc.dome) return; x.setFromObject(o).getSize(s); if (s.y < .5 && s.x * s.z > 4 && Math.abs(x.max.y - z) < .4) m.push(o); }); for (const o of m) o.position.y += up; } // the glowing sheet comes up with it
    return { kind, x0: b[0], x1: b[1], y0: b[2], y1: b[3], z: z + up, d }; }); sc.fall = Math.min(sc.meta.kill ?? -40, ...sc.pools.map(q => q.z - q.d - 2.5)); // you fall through the surface now, so the fatal height lies below it
}
// ---- Deep water: one mirror for all the pools of an arena, the same surface seen from below, and the look of the world when your eyes are under it
const SEA = {
  // rects: [left, right, front, back] in the measures of the arena, all at the height z
  make(sc, ren, B, z, rects, o = {}) {
    const flat_ = d => { const P = [], I = []; rects.forEach(([a, b, c, e], i) => { P.push(a, c, 0, b, c, 0, b, e, 0, a, e, 0); const n = i * 4; I.push(...(d > 0 ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n + 2, n + 1, n, n + 3, n + 2, n])); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? d : 0), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(P.filter((_, i) => i % 3 < 2), 2)); g.setIndex(I); return g; };
    const w = water(B([0, 0, z]).y, 1, 1, ren); w.geometry.dispose(); w.geometry = flat_(1); w.material.fragmentShader = w.material.fragmentShader.replace('mix(.82,.98,f)', (o.clear ?? .55).toFixed(2) + '+' + (.98 - (o.clear ?? .55)).toFixed(2) + '*smoothstep(0.,.55,f)').replace('vec3(.004,.050,.062)', `vec3(${(o.deep || [.004, .070, .082]).map(x => x.toFixed(3)).join()})`); sc.add(w);
    const c = o.under || [.10, .52, .56], m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, c: { value: new T.Color(...c) } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: NOISE + 'uniform float t;uniform vec3 c;varying vec3 w;void main(){vec3 v=normalize(w-cameraPosition);float d=length(w-cameraPosition);vec2 p=w.xz;float a=fbm(vec3(p*.9,t*.3)),b=fbm(vec3(p*2.6+a*2.,t*.45));float r=pow(1.-abs(b*2.-1.),7.);float up=smoothstep(.45,.85,v.y+(a-.5)*.25);vec3 col=mix(c*.16,c*1.15,up)+vec3(.7,1.,.95)*r*(.12+.5*up);float f=exp(-d*.075);gl_FragColor=vec4(mix(c*.13,col,f),mix(.985,.62,up*f));}' });
    const u = new T.Mesh(flat_(-1), m); u.rotation.x = -PI / 2; u.position.y = B([0, 0, z]).y - .01; u.renderOrder = 3; sc.add(u); sc.deep = { fog: new T.Color(...(o.fog || [c[0] * .17, c[1] * .17, c[2] * .17])), d: o.d || .058 }; return w;
  },
  // every picture: are the eyes under water? Then the air is water
  tick(sc, cam) {
    const D = sc.deep, L = sc.pools, on = !!(D && L && L.some(q => q.kind === 'water' && cam.position.x > q.x0 && cam.position.x < q.x1 && -cam.position.z > q.y0 && -cam.position.z < q.y1 && cam.position.y < q.z - .02 && cam.position.y > q.z - q.d - 3)), M = SEA;
    if (on && !D.was) { D.was = { c: sc.fog.color.clone(), d: sc.fog.density }; sc.fog.color.copy(D.fog); sc.fog.density = D.d; } else if (!on && D?.was) { sc.fog.color.copy(D.was.c); sc.fog.density = D.was.d; D.was = null; }
    if (on !== M.on) { M.on = on; document.body.classList.toggle('sub', on); audio.sink?.(on); }
  }
};
