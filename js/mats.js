// Shared materials, loaded from the tileable sheets in tex/.
const T = THREE, PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const FINE = { glaze: 3, hexa: 1.6, brick: 1.4, lattice: 2, subway: 2, herring: 2, velvet: 2 }; // small patterns repeat more often
// a picture from inside this file; the texture is there at once and fills in when the picture is unpacked
const TL = { load(f, ok, _, bad) { const t = new T.Texture(), no = e => { console.warn(e); bad?.(e); }; asset(f).then(u => new T.ImageLoader().load(u, i => { t.image = i; t.needsUpdate = true; ok?.(t); }, undefined, no), no); return t; } }, texCache = {}, waits = [];
function tx(f, srgb) { return texCache[f] ||= (() => { let t; waits.push(new Promise(r => { t = TL.load('tex/' + f, r, undefined, r); })); t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 8; const z = FINE[f.split('_')[0]]; if (z) t.repeat.set(z, z); if (srgb) t.colorSpace = T.SRGBColorSpace; return t; })(); }
const HAIR = { hallow: 'short04', vane: 'vane', brannoch: 'long', ixia: 'ixia', teodor: 'teodor', kate: 'long' }, BROW = { hallow: '006', vane: '001', null: '009', sable: '001', brannoch: '012', ixia: '011', teodor: '008', kate: '010' };
const HTINT = { hallow: 0x74685e, vane: 0xd8b078, sable: 0x2a1c18, ixia: 0x2a8fa0, teodor: 0x2e2420, kate: 0xb8481c, brannoch: 0xb8b2aa }, COATC = { sable: 0xb8a090, teodor: 0x38343a }, SKIN = { osei: 'kosk' };
// Each fighter's own cloth, leather and metal colours; the team colour sits on paint, robe and glow only
const KIT = {
  hallow: { suit: 0xb0a498, canvas: 0x6a5a48, hide: 0x7a5a3c, steel: 0xb8a898, alloy: 0xc8b8a8 },
  vane: { suit: 0xa8a890, camo: 0xffffff, canvas: 0x4e4c34, canvas2: 0x3c3a2a, hide: 0x5a4632, scarf: 0xb8a47c, gun: 0xb0b4a0 },
  kosk: { suit: 0x808488, steel: 0xe0e6ee, hide: 0x2c2826, gun: 0xa0a4a8, brass: 0xd8a860 },
  null: { suit: 0x9ab0b8, white: 0xa9c0b0, rubber: 0x1a1f22 },
  sable: { suit: 0x907870, canvas: 0x34302e, coat: 0x64423a, hide: 0x342a26, lining: 0xc07038 },
  brannoch: { suit: 0xa09888, quilt: 0xd09a48, canvas: 0x54585c, hide: 0x7a5434 },
  ixia: { suit: 0x78a0a8, coat: 0xc4b196, canvas2: 0x2c2c2a, hide: 0x4a4844 },
  teodor: { suit: 0x807898, coat: 0x38343a, hide: 0x2a2222, ivoryc: 0xf0e8d8 },
  kate: { suit: 0x988880, hide: 0x4c3a32, canvas: 0x3c3630, mail: 0xf0f0f4 },
  osei: { suit: 0x605c58, blackc: 0x24201e, scale: 0xe0a83c, gold: 0xf0b850 },
};
const pbr = (n, o = {}) => { const m = pbr0(n, o); if (m.metalnessMap && m.metalnessMap === m.roughnessMap && m.aoMap === m.roughnessMap) m.defines = { ...m.defines, ORM: '' }; return m; }, pbr0 = (n, o = {}) => new T.MeshStandardMaterial({ map: tx(n + '_c.jpg', 1), normalMap: tx(n + '_n.jpg'), roughnessMap: tx(n + '_o.jpg'), metalnessMap: tx(n + '_o.jpg'), aoMap: tx(n + '_o.jpg'), roughness: 1, metalness: 1, ...o });
// An instagib shot has the same orange for everybody, so that a beam never tells which team fired it
const SHOT = 0xff6a00, SILVER = 0xc4d2e0; // SILVER: the Tithe Rail, neutral for the same reason
const TEAM = { A: 0xff2a14, B: 0x1e78ff, C: 0xffb020 }, COAT = { A: 0xb01208, B: 0x0c3fa8, C: 0xb87c0a };
// The eyes come with a clear outer shell, painted as one plain spot in the corner of the picture. It would hide the iris, so it is left out
function eyeball(id) { const m = new T.MeshStandardMaterial({ map: tx(EYES.includes(id) ? `eye_${id}_c.jpg` : 'eye_c.jpg', 1), roughness: .12, color: 0xcccccc }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if(vMapUv.x>.855&&vMapUv.y>.855)discard;\n#include <map_fragment>'); }; m.customProgramCacheKey = () => 'eye'; return m; }
const BTINT = { vane: 0x8a6c50, sable: 0x5a463c, ixia: 0x54605e, kate: 0x96583a };
const EYES = ['vane', 'sable', 'ixia', 'kate', 'hallow', 'null', 'brannoch', 'teodor'], FEM = ['vane', 'sable', 'ixia', 'kate'];
// The clothes that are dyed in the colour of the team, so that you see from afar and from behind who is with you. No glow. In Deathmatch everybody wears their own colours
const DYE = { A: 0xd8200f, B: 0x1650d8 }, WORN = { vane: ['camo', 'canvas2'], null: ['white'], sable: ['coat'], brannoch: ['quilt'], ixia: ['coat', 'suit'], teodor: ['coat'], kate: ['canvas', 'mail'] };
function fmats(id, team = 'A') {
  const c = new T.Color(TEAM[team]);
  const s = pbr('sk_' + (SKIN[id] || id), { metalness: 0 }); if (FEM.includes(id)) s.normalScale.set(.45, .45); s.map.flipY = s.normalMap.flipY = s.roughnessMap.flipY = false;
  const card = (f, c = 0x40342c) => new T.MeshStandardMaterial({ map: tx(f, 1), alphaTest: .35, side: T.DoubleSide, roughness: .7, color: c });
  const K = KIT[id] || {}, kt = (n, tex, c, o) => pbr(tex, { color: K[n] ?? c, metalness: 0, ...o });
  const own = { robe: kt('robe', 'canvas', new T.Color(COAT[team]), { side: T.DoubleSide }), canvas: kt('canvas', 'canvas', 0x807868, { side: T.DoubleSide }), canvas2: kt('canvas2', 'canvas', 0x504c40), scarf: kt('scarf', 'canvas', 0xb8a47c), ivoryc: kt('ivoryc', 'canvas', 0xf0e8d8), blackc: kt('blackc', 'canvas', 0x24201e, { side: T.DoubleSide }), lining: kt('lining', 'hide', 0xc07038), hide: kt('hide', 'hide', 0x6a4630, { side: T.DoubleSide }), camo: kt('camo', 'camo', 0xffffff, { side: T.DoubleSide }), quilt: kt('quilt', 'quilt', 0xd09a48), mail: kt('mail', 'mail', 0xffffff, { metalness: 1 }), scale: kt('scale', 'scale', 0xe0a83c, { metalness: 1 }), white: pbr('gpaint', { color: K.white ?? 0xf4f6f4, metalness: .1, roughness: .75 }), hazard: pbr('hazard', { color: 0xffffff }), glass_: new T.MeshStandardMaterial({ color: 0x2a1408, roughness: .08, metalness: .1, emissive: 0x3a1000 }) };
  if (id === 'sable' || id === 'ixia') own.coat = kt('coat', 'hide', 0x5a3a30, { side: T.DoubleSide }); if (id === 'teodor') own.coat = kt('coat', 'canvas', 0x3c3468, { side: T.DoubleSide });
  const out = { skin: s, trouser: pbr('trouser', { metalness: 0, roughness: 1.7, color: 0xc8c0b8, envMapIntensity: .5, side: T.DoubleSide }), boot: pbr('boot', { metalness: 0, color: 0x9a8a80 }), eye: eyeball(id), lash: card('lash.png', 0x0c0908), hair: card('hair_' + (HAIR[id] || 'short04') + '.png', HTINT[id] || 0x5a4030), brow: card('brow_' + (BROW[id] || '003') + '.png', BTINT[id]), paint: pbr('paint', { color: COAT[team], envMapIntensity: .9 }), alloy: pbr('alloy'), suit: pbr('suit', { metalness: 0, color: 0xffffff }), steel: pbr('steel'), gun: pbr('gun'), leather: pbr('leather', { metalness: 0 }), cloth: pbr('cloth', { metalness: 0, side: T.DoubleSide }), coat: pbr('cloth', { metalness: 0, side: T.DoubleSide, color: COATC[id] || 0x9a7a70 }), lock: new T.MeshStandardMaterial({ color: id === 'vane' ? 0xcfa870 : 0x1c1412, roughness: .55 }), beard: new T.MeshStandardMaterial({ color: id === 'brannoch' ? 0x8f8a84 : 0x2a201a, roughness: .62 }), robe: pbr('cloth', { metalness: 0, side: T.DoubleSide, color: new T.Color(COAT[team]).lerp(new T.Color(0xffffff), .12) }), gold: pbr('alloy', { color: 0xe8b04a, envMapIntensity: 1.3 }), ivory: new T.MeshStandardMaterial({ color: 0xcfc4a8, roughness: .45 }), lampw: new T.MeshStandardMaterial({ color: 0, emissive: 0xffe2b0, emissiveIntensity: 4 }), brass: pbr('steel', { color: 0xc9a27a }), hot: new T.MeshStandardMaterial({ color: 0, emissive: 0xff4a10, emissiveIntensity: 5 }), lens: new T.MeshStandardMaterial({ color: 0x050708, roughness: .05, metalness: .3 }), rubber: new T.MeshStandardMaterial({ color: 0x121213, roughness: .72 }), copper: pbr('steel', { color: 0xd08050 }), flesh: pbr('flesh', { metalness: 0 }), edge: pbr('gun', { color: 0xffffff, map: null, roughness: .55, color: 0x5a5552, metalness: 1, metalnessMap: null }), glow: new T.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: 5 }) };
  for (const n of ['suit', 'steel', 'alloy', 'gun', 'brass', 'gold', 'rubber']) if (K[n]) out[n].color.set(K[n]); Object.assign(out, own);
  if (team !== 'C') for (const n of WORN[id] || []) { const m = out[n]; m.color.set(DYE[team]); if (n === 'mail') m.metalness = .3; } return out;
}
const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(T.MeshoptDecoder);
const glb = (f, then) => { let p = new Promise((r, j) => asset(f).then(u => loader.load(u, r, undefined, j), j)); if (then) p = p.then(then); p.then(g => p.v = g); return p; };

// Weapons: shared metal, one paint colour and one energy colour per weapon
const GUNC = { rail: [0xb9b2a2, 0xc4d2e0], stitch: [0xb8801c, 0xff7a20], bellows: [0xb04a16, 0xff6a18], gaff: [0x4f6b3c, 0xb6ff5a], dirge: [0x6a55a0, 0xb48cff], magpie: [0xa9b4bc, 0xffd27a], ninepin: [0x2f8478, 0x4dffd2], coldlamp: [0xbfd6e2, 0x6fdcff], tollgate: [0xa8973a, 0xd8ff4a], verdict: [0xe9edf0, 0xff8a18], ram: [0x8c3b2a, 0xff9a3c], hail: [0x5d6a72, 0xffa030], tocsin: [0x3d3a38, 0xff4430] };
const gunBank = {}; function gunMats(id, team) { return gunBank[id + team] ||= (() => { const m = fmats('kosk', team), [c, e] = GUNC[id], n = new T.Color(e || TEAM[team]); if (id === 'verdict' || id === 'rail') { m.glow = m.glow.clone(); m.glow.emissive.copy(n); } /* the two rifles do not show a team either */ return Object.assign(m, { gun: pbr('gmetal', { color: 0xe4e6ea }), steel: pbr('alloy', { color: 0xf0f0f0 }), coat: pbr('gpaint', { color: c, envMapIntensity: .9 }), copper: pbr('gmetal', { color: 0xffa468 }), nrg: new T.MeshStandardMaterial({ color: 0, emissive: n, emissiveIntensity: 2.4 }), glass: new T.MeshStandardMaterial({ color: 0xcfeeff, roughness: .05, metalness: 0, transparent: true, opacity: .22, envMapIntensity: 2, depthWrite: false }) }); })(); }
