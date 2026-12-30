// Weather and time of day, chosen for a match. Every arena under the open sky has its light worked out apart: the lamps, the sky, what the day sun throws back, and what the sun of each
// time of day and the rain can reach. Here they are mixed again for the chosen moment. Without a choice an arena keeps the light it was made with, and nothing of this runs.
const AT = ['Arena\'s own', 'Dawn', 'Day', 'Dusk', 'Night'], AW = ['Arena\'s own', 'Clear sky', 'Cloudy', 'Rain', 'Thunderstorm', 'Snow', 'Fog'];
// Which arenas can: the time and weather that each was made for, and where its suns stand (day, dusk, dawn). Not in this list: indoors, underground or in space
const AIRS = {
  ring: {own: [4, 1], day: [-0.338, 0.615, 0.712], dusk: [-0.453, 0.824, 0.34], dawn: [0.464, -0.844, 0.27]},
  sluice: {own: [2, 1], sun: 1, day: [0.54, -0.645, 0.54], dusk: [0.868, 0.404, 0.29], dawn: [-0.873, -0.406, 0.27]},
  dam: {own: [2, 5], day: [-0.488, -0.505, 0.712], dusk: [-0.654, -0.676, 0.34], dawn: [0.669, 0.692, 0.27]},
  moss: {own: [1, 1], sun: 1, day: [0.518, 0.398, 0.757], dusk: [-0.367, 0.884, 0.29], dawn: [0.369, -0.889, 0.27]},
  ember: {own: [4, 1], sun: 1, day: [0.501, -0.567, 0.654], dusk: [0.857, 0.427, 0.29], dawn: [-0.862, -0.43, 0.27]},
  tide: {own: [4, 1], day: [-0.338, 0.615, 0.712], dusk: [-0.453, 0.824, 0.34], dawn: [0.464, -0.844, 0.27]},
  core: {own: [2, 1], day: [0.579, 0.398, 0.712], dusk: [-0.32, 0.902, 0.29], dawn: [-0.175, -0.947, 0.27]},
  wreck: {own: [3, 1], day: [-0.564, -0.418, 0.712], dusk: [-0.755, -0.56, 0.34], dawn: [0.773, 0.574, 0.27]},
  rope: {own: [2, 1], sun: 1, day: [-0.529, 0.46, 0.713], dusk: [-0.793, -0.535, 0.29], dawn: [0.798, 0.538, 0.27]},
  lantern: {own: [4, 3], sun: 1, day: [-0.406, -0.507, 0.76], dusk: [0.567, -0.771, 0.29], dawn: [-0.571, 0.776, 0.27]},
  root: {own: [2, 1], sun: 1, day: [0.426, -0.507, 0.75], dusk: [0.867, 0.405, 0.29], dawn: [-0.872, -0.407, 0.27]},
  stacks: {own: [2, 1], sun: 1, day: [-0.4, -0.34, 0.851], dusk: [0.41, -0.865, 0.29], dawn: [-0.412, 0.87, 0.27]},
  seal: {own: [4, 1], sun: 1, day: [-0.757, 0.368, 0.54], dusk: [-0.627, -0.723, 0.29], dawn: [0.63, 0.728, 0.27]},
  freight: {own: [1, 1], day: [-0.504, 0.488, 0.712], dusk: [-0.676, 0.654, 0.34], dawn: [0.692, -0.67, 0.27]},
  fort: {own: [4, 1], sun: 1, day: [-0.522, -0.382, 0.763], dusk: [0.345, -0.892, 0.29], dawn: [-0.347, 0.898, 0.27]},
  mill: {own: [3, 1], day: [0.622, -0.326, 0.712], dusk: [0.833, -0.437, 0.34], dawn: [-0.853, 0.448, 0.27]},
  glass: {own: [3, 5], day: [-0.609, -0.35, 0.712], dusk: [-0.824, -0.474, 0.309], dawn: [0.835, 0.48, 0.27]},
  quarry: {own: [2, 1], sun: 1, day: [-0.596, -0.516, 0.616], dusk: [0.418, -0.861, 0.29], dawn: [-0.421, 0.866, 0.27]},
  dome: {own: [4, 1], sun: 1, day: [-0.1, -0.619, 0.779], dusk: [0.873, -0.392, 0.29], dawn: [-0.878, 0.394, 0.27]},
  mast: {own: [1, 1], day: [-0.541, -0.448, 0.712], dusk: [-0.726, -0.602, 0.332], dawn: [0.741, 0.614, 0.27]},
  fair: {own: [2, 1], day: [-0.301, -0.622, 0.723], dusk: [0.724, -0.626, 0.29], dawn: [-0.729, 0.629, 0.27]} };
const airy = k => Object.hasOwn(AIRS, k), skyText = (k, tod, wx) => { if (!airy(k) || !tod && !wx) return ''; const [T_, W] = airPair(k, tod, wx); return `${AT[T_]}, ${AW[W].toLowerCase()}`; }, airPair = (k, tod, wx) => [tod || AIRS[k].own[0], wx || AIRS[k].own[1]];
// D, E, W, N: how much of the day, dusk, dawn and night sky. sun, pw: colour and strength of the sun or the moon. sky, sp: light of the sky. l: lamps. ex: how far the eye opens. hs, hg: soft light on fighters from above and below
const TOD = [null,
  { D: .12, E: 0, W: 1, N: .05, dir: 'dawn', sun: [1, .62, .42], pw: 2.7, sky: [.60, .64, .86], sp: .46, l: .85, ex: .98, fog: [.66, .52, .54], fd: .0052, hs: [.46, .48, .68], hg: [.40, .29, .25] },
  { D: 1, E: 0, W: 0, N: 0, dir: 'day', sun: [1, .94, .84], pw: 4.2, sky: [.52, .68, 1], sp: 1.2, l: .7, ex: .74, fog: [.60, .73, .90], fd: .0022, hs: [.55, .74, 1.05], hg: [.50, .49, .46] },
  { D: 0, E: 1, W: 0, N: 0, dir: 'dusk', sun: [1, .48, .20], pw: 3.4, sky: [.64, .48, .62], sp: .50, l: .9, ex: .98, fog: [.72, .42, .30], fd: .0030, hs: [.46, .40, .60], hg: [.46, .28, .18] },
  { D: 0, E: 0, W: 0, N: 1, dir: 'day', sun: [.56, .70, 1], pw: .72, sky: [.26, .38, .72], sp: .135, l: 1.1, ex: 1.3, fog: [.030, .042, .072], fd: .0040, hs: [.13, .18, .30], hg: [.15, .115, .08] }];
// s: sun that comes through, sp: light of the sky, g: how grey, cl: clouds, r: rain, w: wet, sn: snow, fd: thickness of the air, hz: how high the haze stands, wind
const WXC = [null,
  { s: 1, sp: 1, g: 0, cl: .20, r: 0, w: 0, sn: 0, fd: 1, hz: .10, wind: 0 },
  { s: 0, sp: .74, g: .62, cl: .95, r: 0, w: 0, sn: 0, fd: 1.6, hz: .25, wind: .35 },
  { s: 0, sp: .52, g: .75, cl: 1, r: 1, w: 1, sn: 0, fd: 2.3, hz: .45, wind: .3 },
  { s: 0, sp: .30, g: .72, cl: 1.12, r: 1.9, w: 1, sn: 0, fd: 2.6, hz: .4, wind: 1, storm: 1 },
  { s: 0, sp: .86, g: .55, cl: .92, r: 0, w: 0, sn: 1, fd: 2.8, hz: .5, wind: .45 },
  { s: 0, sp: .72, g: .70, cl: 1, r: 0, w: .25, sn: 0, fd: 1, hz: 1, wind: 0, fog: .026 }];
// The horizon that belongs to an arena stays: roofs with lit windows, the ridge along the salt flat, the sea of cloud, the glow of the lava
const HZN = {
  lantern: `{float a=atan(v.x,v.z),b=n3(vec3(floor(a*26.),1.,2.))*.17+.03,in_=step(h,b)*step(-.1,h);vec2 wq=vec2(fract(a*26.)*6.,h*120.);float wl=step(.62,h1(vec3(floor(a*156.),floor(wq.y),3.)))*step(.25,fract(wq.x))*step(.35,fract(wq.y));vec3 bc=mix(fc,col0*.22,.55*(1.-hz*.6))+mix(vec3(1.,.62,.3),vec3(.4,.8,1.),step(.7,h1(vec3(floor(a*156.),2.,floor(wq.y)))))*wl*.55*(1.-mx.x*.85)*(1.-hz*.5);col=mix(col,bc,in_);}`,
  freight: `{float a=atan(v.x,v.z)+t*.004,rg=.05+.07*n3(vec3(a*7.,1.,1.))+.03*n3(vec3(a*21.,2.,1.));col=mix(col,mix(fc,col0*.35,.45*(1.-hz)),smoothstep(rg+.004,rg,h));}`,
  cloudsea: `if(h<=0.){vec2 c=v.xz/(.035-h)*.55;c.x-=t*.012;vec2 q2=normalize(sd.xz)*.16;float a=fbm(vec3(c,2.)+fbm(vec3(c*2.1,5.))*.7),b=fbm(vec3(c+q2,2.)+fbm(vec3((c+q2)*2.1,5.))*.7);float li=clamp((a-b)*4.5+.5,0.,1.);vec3 lo=(vec3(.52,.60,.74)+vec3(.62,.50,.34)*li*sk)*mx.x+(vec3(.36,.27,.40)+vec3(.95,.52,.28)*li*sk)*mx.y+(vec3(.40,.38,.52)+vec3(.85,.50,.36)*li*sk)*mx.w+(vec3(.020,.026,.050)+vec3(.07,.09,.15)*li)*mx.z;lo=mix(lo,vec3(dot(lo,vec3(.33)))*.8,gy)*(.72+.45*a);col=mix(lo,fc,smoothstep(-.13,-.005,h));}`,
  ember: `col+=vec3(.42,.11,.035)*exp(-max(h,0.)*mix(7.,20.,mx.z))*(1.-.75*mx.x-.88*mx.z);` };
HZN.ring = HZN.mast = HZN.cloudsea;
const airSky = `float h=v.y,q=max(dot(v,sd),0.),az=dot(normalize(v.xz+1e-4),normalize(sd.xz))*.5+.5;
vec3 day=mix(vec3(.62,.76,.92),vec3(.09,.25,.58),smoothstep(-.02,.62,h));
vec3 eve=mix(mix(vec3(.62,.34,.30),vec3(1.25,.60,.24),az),mix(vec3(.24,.24,.42),vec3(.48,.32,.40),az),smoothstep(-.02,.30,h));eve=mix(eve,vec3(.07,.10,.27),smoothstep(.2,.95,h));
vec3 dwn=mix(mix(vec3(.52,.44,.56),vec3(1.22,.74,.52),az),mix(vec3(.34,.42,.66),vec3(.66,.56,.64),az),smoothstep(-.02,.26,h));dwn=mix(dwn,vec3(.13,.24,.50),smoothstep(.18,.9,h));
vec3 ng=mix(vec3(.040,.056,.095),vec3(.008,.014,.036),smoothstep(0.,.6,h));
vec3 col=day*mx.x+eve*mx.y+dwn*mx.w+ng*mx.z,sun=vec3(0.);
if(mx.z>.5){float st=step(.9986,h1(floor(v*420.)))*h1(floor(v*420.)+3.),mw=exp(-pow(dot(v,normalize(vec3(.6,.45,.5)))*3.2,2.));vec3 mr=normalize(cross(sd,vec3(0.,1.,0.))),mu=cross(mr,sd);vec2 m2=vec2(dot(v,mr),dot(v,mu));float md=length(m2),mo=smoothstep(.040,.0385,md)*step(0.,dot(v,sd));
col+=(st*vec3(.85,.92,1.)*1.2*smoothstep(.04,.3,h)+vec3(.07,.09,.17)*mw*(.3+1.5*fbm(v*7.))*smoothstep(0.,.3,h))*(1.-mo);sun=(vec3(.92,.96,1.)*1.5*(.45+.8*fbm(vec3(m2*55.,1.)))*mo+vec3(.5,.62,.9)*(pow(q,60.)*.20+pow(q,9.)*.06));}
else sun=sk*(pow(q,7.)*.12+pow(q,80.)*.55+smoothstep(.9992,.9997,q)*14.);
vec3 col0=col;
if(h>0.){vec2 c=v.xz/(h+.15);float dr=t*(.010+.012*wi),f=fbm(vec3(c*1.6,4.+t*.004))*.85,w=fbm(vec3(c*.75+dr,1.)+f),w2=fbm(vec3(c*.75+sd.xz*.13+dr,1.)+f),k=smoothstep(mix(.60,.10,min(cv,1.)),mix(.84,.46,min(cv,1.)),w)*smoothstep(0.,mix(.16,.05,min(cv,1.)),h),li=clamp((w-w2)*4.5+.5,0.,1.);k=max(k,smoothstep(.9,1.,cv)*.93);
vec3 cc=mix(vec3(.46,.51,.59),mix(vec3(1.12,1.1,1.06),vec3(.62,.66,.72),smoothstep(.5,1.,cv)),li)*mx.x+mix(vec3(.30,.22,.30),vec3(1.35,.70,.38),li*(.4+.6*az))*mx.y+mix(vec3(.34,.32,.44),vec3(1.30,.84,.70),li*(.4+.6*az))*mx.w+mix(vec3(.016,.020,.032),vec3(.075,.085,.115),li*.6+w*.3)*mx.z;
cc=mix(cc,vec3(dot(cc,vec3(.30,.45,.25)))*vec3(.94,1.,1.08),gy)*mix(1.,.35+.75*w,smoothstep(1.,1.12,cv));
cc+=vec3(.55,.62,.85)*fl*(.25+1.6*pow(max(0.,dot(v,fd)),5.))*(.3+w);col=mix(col+sun*(1.-k),cc+sun*(1.-k)*.12,k*.96);}
else col=fc;
col=mix(col,fc,max(smoothstep(hz,0.,h)*min(1.,.35+hz),smoothstep(.05+hz*.3,0.,h)));
HORIZON
col=mix(col,fc+vec3(.10,.12,.17)*fl,smoothstep(.9,1.,hz)*(1.-.35*smoothstep(.2,1.,h)));`;
const airImg = async f => { const u = await asset(f), i = new Image(); i.src = u; await i.decode(); return i; };
// Three grey pictures become the red, green and blue of one
async function airPack(l) {
  const im = await Promise.all(l.map(f => f && airImg(f))), n = im.find(Boolean).width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }), o = new Uint8Array(n * n * 4).fill(255);
  im.forEach((i, j) => { if (i) x.drawImage(i, 0, 0, n, n); const d = i && x.getImageData(0, 0, n, n).data; for (let k = 0; k < o.length; k += 4) o[k + j] = d ? d[k] : 0; }); const t = new T.DataTexture(o, n, n); t.channel = 1; t.anisotropy = 4; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
// How high the arena is at every spot, so that rain and snow stop at a roof: one look at it from straight above
function airTop(sc, ren) {
  const bb = new T.Box3(), cb = new T.Box3(), N = 384; for (const m of sc.stone) if (m.material.lightMap) bb.expandByObject(m); for (const t of sc.col.boundsTree.l) t.getBoundingBox(cb); bb.intersect(cb).expandByScalar(1); const w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z, h = bb.max.y + 60, a = new Float32Array(N * N).fill(-99);
  const c = new T.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, .1, h - bb.min.y + 200), g = new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), o = new T.Scene(), M = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(y,1.,0.,1.);}' }), b = new Float32Array(N * N * 4), rt = ren.getRenderTarget(), au = ren.autoClear, k = ren.getClearColor(new T.Color()), ka = ren.getClearAlpha();
  c.position.set(bb.min.x + w / 2, h, bb.min.z + d / 2); c.up.set(0, 0, -1); c.lookAt(c.position.x, 0, c.position.z); for (const m of sc.stone) { m.updateWorldMatrix(true, false); const q = new T.Mesh(m.geometry, M); q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld); q.frustumCulled = false; o.add(q); }
  try { ren.setClearColor(0, 0); ren.autoClear = true; ren.setRenderTarget(g); ren.render(o, c); ren.readRenderTargetPixels(g, 0, 0, N, N, b); } finally { ren.setRenderTarget(rt); ren.setClearColor(k, ka); ren.autoClear = au; g.dispose(); M.dispose(); }
  let n = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = ((N - 1 - j) * N + i) * 4; if (b[q + 1] > .5) { a[j * N + i] = b[q]; n++; } }
  if (!n) { const r = new T.Ray(V(), V(0, -1, 0)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { r.origin.set(bb.min.x + (i + .5) / N * w, h, bb.min.z + (j + .5) / N * d); const q = sc.col.boundsTree.raycastFirst(r, T.DoubleSide); if (q) a[j * N + i] = q.point.y; } }
  const t = new T.DataTexture(a, N, N, T.RedFormat, T.FloatType); t.needsUpdate = true; return [t, new T.Vector4(bb.min.x, bb.min.z, w, d)];
}
const TOPS = 'uniform sampler2D hm;uniform vec4 hr;float top(vec2 p){vec2 q=(p-hr.xy)/hr.zw;return q.x<0.||q.y<0.||q.x>1.||q.y>1.?-99.:texture2D(hm,q).r;}';
function airRain(A) {
  const n = 5200, b = [40, 22, 40], a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = b.map(s => (Math.random() - .5) * s); a.set([...p, ...p], i * 6); e[i * 2 + 1] = 1; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, b: { value: V(...b) }, hm: A.u.hm, hr: A.u.hr, wi: A.u.wi, c: A.u.rc, a: A.u.ra }, vertexShader: TOPS + 'uniform float t,wi;uniform vec3 b;attribute float e;varying float k;void main(){vec3 p=position;float s=19.+fract(p.x*7.)*6.,x=1.5+wi*6.5;p.y-=t*s;p.x+=t*x;vec3 c=cameraPosition;p=mod(p-c+b*.5,b)-b*.5+c;float l=.55+.25*wi;p.y+=e*l;p.x-=e*l*x/s;k=smoothstep(1.,5.,length(p-c));if(p.y<top(p.xz))k=0.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float k;uniform float a;uniform vec3 c;void main(){gl_FragColor=vec4(c,k*a);}' });
  const o = new T.LineSegments(g, m); o.frustumCulled = false; o.name = 'rain'; o.geometry.setDrawRange(0, o.base = n); return o;
}
function airSnow(A) { const n = 4200, o = flakes(n, [46, 24, 46], 0xffffff, .030, .62), m = o.material; Object.assign(m.uniforms, { hm: A.u.hm, hr: A.u.hr, c: A.u.nc }); m.vertexShader = TOPS + m.vertexShader.replace(/\}\s*$/, 'if(p.y<top(p.xz))k=0.;}'); o.name = 'rain'; o.geometry.setDrawRange(0, o.base = n / 2); return o; }
// The stone of an arena under a chosen sky. The lamps are its light map, the rest comes from two more pictures
function airMat(sc, m0, n, A) {
  if (!m0.lightMap) return m0; const w = { ...sc.w0, dir: A.u.sd.value }, u = A.u, m = litMat(n, A.lamp, w, A.masks), h = m.onBeforeCompile; m.lightMapIntensity = PI; m.side = m0.side; m.userData.air = 1;
  m.onBeforeCompile = s => {
    h(s); Object.assign(s.uniforms, { uDir: u.sd, uKey: u.key, uWm: u.wm, uCs: u.cs, uCb: u.cb, uCl: u.cl, uWet: u.wet, uRain: u.rain, uSn: u.sn, uAir: { value: A.air }, uT: U.t, hm: u.hm, hr: u.hr });
    const r = (a, b) => { if (!s.fragmentShader.includes(a)) console.warn('sky: missing ' + a.slice(0, 40)); s.fragmentShader = s.fragmentShader.replace(a, () => b); };
    r('varying vec3 vWp;', 'varying vec3 vWp;uniform vec3 uWm,uCs,uCb,uCl;uniform float uWet,uRain,uSn,uT;uniform sampler2D uAir;float wt,pd,upw,sno;vec3 air3;' + TOPS);
    r('float sb=texture2D(uSun,vLightMapUv).r;', 'float sb=dot(texture2D(uSun,vLightMapUv).rgb,uWm);');
    r('vec3 lmr=lightMapTexel.rgb*lightMapTexel.rgb*8.;', 'vec3 lmr=lightMapTexel.rgb*lightMapTexel.rgb*8.*uCl+air3.r*air3.r*2.*uCs+air3.g*air3.g*.5*uCb;');
    r('float occ=clamp(dot(texture2D(lightMap,vLightMapUv).rgb,vec3(.33))*2.4+texture2D(uSun,vLightMapUv).r*.5,.05,1.);', 'float occ=clamp(dot(texture2D(lightMap,vLightMapUv).rgb,vec3(.33))*1.6+air3.r*1.25,.05,1.);');
    r('#include <map_fragment>', `#include <map_fragment>
air3=texture2D(uAir,vLightMapUv).rgb;sno=0.;`);
    r('#include <roughnessmap_fragment>', `vec3 wn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz)*(gl_FrontFacing?1.:-1.);upw=smoothstep(.5,.95,wn.y);
if(uSn>0.||uWet>0.)air3.b*=smoothstep(-.9,-.35,vWp.y-top(vWp.xz));
if(uSn>0.){float nz=n3(vWp*vec3(.55,.2,.55))*.6+n3(vWp*2.3)*.4;sno=smoothstep(.30,.62,air3.b*smoothstep(.30,.86,wn.y)*uSn*(.62+.75*nz));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.72,.80)*(.86+.2*nz),sno*.95);}
#include <roughnessmap_fragment>
wt=air3.b*uWet;wt=min(1.,wt*1.15)*(.45+.55*upw);pd=0.;if(wt>.01)pd=smoothstep(.50,.62,n3(vWp*.42)*.65+n3(vWp*1.3)*.35)*upw*smoothstep(.25,.9,uWet);
roughnessFactor=mix(mix(roughnessFactor,mix(.36,.05,pd),wt),.82,sno);diffuseColor.rgb*=1.-.45*wt;`);
    r('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sno;');
    r('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(wt+sno>.01){vec3 gn=normalize(vNormal)*(gl_FrontFacing?1.:-1.);normal=normalize(mix(normal,gn,max(max(pd,.35)*wt,sno*.75)));if(uRain>.01&&upw>.5){vec2 rg=vec2(0.);for(int i=0;i<2;i++){vec2 rp=vWp.xz*(2.6+float(i)*1.7)+float(i)*3.7,ci=floor(rp),cf=fract(rp)-.5;float ph=fract(uT*1.25+h1(vec3(ci,float(i)+1.))),d=length(cf),k=d-ph*.46;rg+=cf/max(d,.02)*sin(k*46.)*exp(-abs(k)*20.)*(1.-ph)*smoothstep(.5,.4,d);}float nr=1.-smoothstep(8.,26.,length(vWp-cameraPosition));normal=normalize(normal+(viewMatrix*vec4(rg.x,0.,rg.y,0.)).xyz*.42*wt*min(1.,uRain)*nr*(.35+.65*pd));}}`);
  }; m.customProgramCacheKey = () => 'air' + w.grime + !!w.nz; return m;
}
// Snow on leaves, bushes and corn: on what they were made of, so that their own look stays the same without it
function leafSnow(m, A) { const h = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = s => { h.call(m, s); Object.assign(s.uniforms, { uSn: A.u.sn, hm: A.u.hm, hr: A.u.hr, uSd: A.u.sd, uOn: A.u.on }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSn,vSh;uniform vec3 uSd;uniform float uOn;' + TOPS).replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 sp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vSn=step(top(sp.xz),sp.y+2.6);vSh=1.;if(uOn>.5)for(int i=1;i<13;i++){vec3 q=sp+vec3(0.,1.1,0.)+uSd*(float(i)*float(i)*.24);if(top(q.xz)>q.y+.2)vSh=0.;}}'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSn;varying float vSn,vSh;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifndef USE_SHADOWMAP\nreflectedLight.directDiffuse*=vSh;reflectedLight.directSpecular*=vSh;\n#endif').replace('#include <map_fragment>', '#include <map_fragment>\nif(uSn*vSn>.3){float q=.5+.5*sin(vMapUv.x*41.+sin(vMapUv.y*23.)*2.)*sin(vMapUv.y*37.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.86)*(.6+dot(diffuseColor.rgb,vec3(.6))),uSn*(.52+.42*q));}'); }; m.customProgramCacheKey = () => 'sn' + k; m.needsUpdate = true; }
// Gets everything ready once per arena: pictures, materials, sky, rain and snow
async function airMake(sc, ren) {
  const k = sc.kk, I = AIRS[k], f = n => `m_${k}_${n}.webp`, lampP = new Promise(r => { const t = TL.load(f('glow'), () => r(t), undefined, () => r(t)); t.flipY = false; t.channel = 1; t.anisotropy = 4; t.minFilter = T.LinearFilter; t.generateMipmaps = false; });
  const [lamp, air, masks] = await Promise.all([lampP, airPack([f('sky'), f('bnc'), f('rain')]), airPack([f(I.sun ? 'sun' : 'day'), f('dusk'), f('dawn')])]), v = (...a) => ({ value: new T.Vector3(...a) }), n = (x = 0) => ({ value: x }), [hm, hr] = airTop(sc, ren), A = { lamp, air, masks, hmT: hm, k };
  A.u = { sd: v(0, 1, 0), sk: v(), mx: { value: new T.Vector4() }, cv: n(), gy: n(), hz: n(), fc: v(), fl: n(), fd: v(1, .3, 0), wi: n(), key: { value: new T.Color() }, wm: v(), cs: v(), cb: v(), cl: v(), wet: n(), rain: n(), sn: n(), hm: { value: hm }, hr: { value: hr }, rc: { value: new T.Color() }, ra: n(), nc: { value: new T.Color() }, wk: n(1), on: n(), wf: { value: new T.Vector4() } };
  sc.w0 = sc.w; const s = A.sky = sky(k); s.material = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: U.t, sd: A.u.sd, sk: A.u.sk, mx: A.u.mx, cv: A.u.cv, gy: A.u.gy, hz: A.u.hz, fc: A.u.fc, fl: A.u.fl, fd: A.u.fd, wi: A.u.wi }, vertexShader: s.material.vertexShader, fragmentShader: NOISE + 'uniform vec3 sd,sk,fc,fd;uniform vec4 mx;uniform float cv,gy,hz,fl,wi,t;varying vec3 d;void main(){vec3 v=normalize(d);' + airSky.replace('HORIZON', () => HZN[k] || '') + 'gl_FragColor=vec4(col,1.);}' }); s.visible = false; sc.add(s);
  A.rain = airRain(A); A.snow = airSnow(A); A.rain.off = A.snow.off = true; A.rain.visible = A.snow.visible = false; sc.add(A.rain, A.snow); const by = new Map(); A.mats = sc.stone.map(m => { let q = by.get(m.material); if (!q) by.set(m.material, q = airMat(sc, m.material, m.userData.n0, A)); return [m, m.material, q]; });
  // what the arena was made with, to go back to
  A.own = { fog: [sc.fog.color.clone(), sc.fog.density], sun: [sc.sun.color.clone(), sc.sun.intensity], hemi: [sc.hemi.color.clone(), sc.hemi.groundColor.clone(), sc.hemi.intensity], env: sc.environment, cast: sc.sun.castShadow, ray: sc.ray }; A.em = []; A.falls = []; A.motes = []; A.shafts = []; A.haze = []; A.water = []; const seen = new Set();
  sc.traverse(o => { if (o === A.rain || o === A.snow || o.name === 'shade') return; const m = o.material; if (o.name === 'rain') A.falls.push([o, !!o.off]); else if (o.name === 'motes') A.motes.push(o); else if (o.name === 'shaft') A.shafts.push([m, m.uniforms.c.value.clone(), m.uniforms.k.value]); else if (o.name === 'cloudsea') A.haze.push([m, m.uniforms.a.value.clone(), m.uniforms.b.value.clone()]); if (!m || seen.has(m)) return; seen.add(m);
    if (o.isInstancedMesh && m.alphaTest && m.map) leafSnow(m, A); if (k === 'ember' && m.isShaderMaterial && o.geometry.parameters?.width === 420) { m.uniforms.wf = A.u.wf; m.fragmentShader = m.fragmentShader.replace('varying vec3 q;', 'varying vec3 q;uniform vec4 wf;').replace('gl_FragColor=', 'float fd=length(vec3(q.x,-5.,q.z)-cameraPosition);c=mix(c,wf.rgb,(1.-exp(-fd*fd*wf.a*wf.a))*.85);gl_FragColor='); m.needsUpdate = true; } if (o.getRenderTarget) { A.water.push(m); m.uniforms.wk = A.u.wk; m.uniforms.wr = A.u.rain; m.uniforms.wf = A.u.wf; if (!m.fragmentShader.includes('wk*')) { m.fragmentShader = m.fragmentShader.replace('vec3 col=mix(', 'vec3 col=mix(wk*').replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;uniform float wk,wr;uniform vec4 wf;').replace('col=mix(col,', 'col=mix(col,wk*').replace(/gl_FragColor=vec4\(col,(.*?)\);\}\s*$/, (q, a) => `float ff=1.-exp(-d*d*wf.a*wf.a);gl_FragColor=vec4(mix(col,wf.rgb,ff),max(${a},ff));}`).replace('vec3 r=texture2DProj', `if(wr>.01)for(int i=0;i<2;i++){vec2 rp=p*(1.9+float(i)*1.3)+float(i)*5.3,ci=floor(rp),cf=fract(rp)-.5;float ph=fract(t*1.1+h1(vec3(ci,float(i)))),l=length(cf),k=l-ph*.46;g+=cf/max(l,.02)*sin(k*40.)*exp(-abs(k)*16.)*(1.-ph)*2.2*min(1.,wr);}
vec3 r=texture2DProj`); m.needsUpdate = true; } } });
  for (const m of new Set(sc.stone.map(o => o.material))) if (m.emissiveIntensity && !m.lightMap && m.emissive?.getHex()) A.em.push([m, m.emissiveIntensity]);
  sc.own.push(lamp, air, masks, hm, s.material, A.rain.material, A.rain.geometry, A.snow.material, A.snow.geometry); for (const q of new Set(A.mats.map(m => m[2]))) if (q.userData.air) sc.own.push(q); return A;
}
// The mirror picture of the surroundings, seen from the middle of the arena
function airEnv(sc, ren) { const A = sc.air, pm = new T.PMREMGenerator(ren), cr = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 400, cr), cs = sc.sun.castShadow, tm = ren.toneMapping, hid = [A.rain, A.snow].filter(o => o.visible); for (const o of hid) o.visible = false; sc.sun.castShadow = false; sc.environment = A.own.env; cc.position.copy(sc.B(sc.meta.probe || [0, 0, 5])); sc.add(cc); ren.toneMapping = T.NoToneMapping; cc.update(ren, sc); ren.toneMapping = tm; const et = pm.fromCubemap(cr.texture); if (A.env) { sc.own.splice(sc.own.indexOf(A.env), 1); A.env.dispose(); } A.env = et; sc.own.push(et); sc.environment = et.texture; cr.dispose(); pm.dispose(); sc.remove(cc); sc.sun.castShadow = cs; for (const o of hid) o.visible = true; }
// Puts an arena under a sky. 0, 0: back to its own
async function airSet(sc, tod, wx, ren) {
  const k = sc.kk; if (!airy(k)) tod = wx = 0; const key = tod || wx ? airPair(k, tod, wx).join() : ''; if ((sc.airKey || '') === key) return; if (sc.airWait) { await sc.airWait; return airSet(sc, tod, wx, ren); }
  let done; sc.airWait = new Promise(r => { done = r; });
  try {
    if (!key) { const A = sc.air, o = A.own; sc.w = sc.w0; for (const [m, a] of A.mats) m.material = a; A.sky.visible = false; sc.dome.visible = true; sc.fog.color.copy(o.fog[0]); sc.fog.density = o.fog[1]; sc.sun.color.copy(o.sun[0]); sc.sun.intensity = o.sun[1]; sc.sun.castShadow = o.cast; sc.sun.shadow.autoUpdate = true; sc.hemi.color.copy(o.hemi[0]); sc.hemi.groundColor.copy(o.hemi[1]); sc.hemi.intensity = o.hemi[2]; sc.environment = o.env; sc.ray = o.ray; for (const [m, e] of A.em) m.emissiveIntensity = e; for (const [f, x] of A.falls) f.off = x; for (const m of A.motes) m.off = false; for (const [m, c, q] of A.shafts) { m.uniforms.c.value.copy(c); m.uniforms.k.value = q; } for (const [m, a, b] of A.haze) { m.uniforms.a.value.copy(a); m.uniforms.b.value.copy(b); } A.rain.off = A.snow.off = true; A.u.wk.value = 1; A.u.on.value = 0; A.u.rain.value = A.u.sn.value = 0; A.u.wf.value.set(0, 0, 0, 0); sc.airNow = null; sc.airKey = ''; if (sc.wx) wxSet(WX.p); }
    else {
      const A = sc.air ||= await airMake(sc, ren), u = A.u, [ti, wi] = key.split(','), D = TOD[ti], W = WXC[wi], I = AIRS[k], own = A.own, w0 = sc.w0, d = I[D.dir], dir = sc.B(d).normalize(), night = D.N > .5, S = W.s, mix3 = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q), lum = a => a[0] * .3 + a[1] * .5 + a[2] * .2, grey = (a, q) => mix3(a, [.95, 1, 1.07].map(v => v * lum(a)), q), X = AIRFIX[k] || {}, open = 1 / Math.max(.3, W.sp) ** .32;
      const sky3 = grey(D.sky, W.g).map(v => v * D.sp * (night ? (.8 + .2 * W.sp) * (X.night || 1) : W.sp)), sun = D.sun.map(v => v * D.pw * S), fog = (S ? D.fog : grey(D.fog, W.g).map(v => v * (night ? 1.1 : .45 + .5 * W.sp))), dark = I.own[0] === 4 || I.own[0] === 3;
      const lm = w0.lm * D.l * (dark ? w0.expo / 1.3 : 1) * (X.lamp || 1) * (W.sn && !night ? .6 : 1); sc.w = { ...w0, dir, expo: D.ex * open * (X.ex || 1), low: k === 'ember' ? w0.low : [w0.low[0], w0.low[1], w0.low[2] * .8], lowC: k === 'ember' ? w0.lowC : new T.Color(...fog) };
      u.sd.value.copy(dir); u.sk.value.set(...D.sun).multiplyScalar(S); u.mx.value.set(D.D, D.E, D.N, D.W); u.cv.value = W.cl; u.gy.value = W.g; u.hz.value = W.hz; u.fc.value.set(...fog); u.wi.value = W.wind; u.fl.value = 0; u.key.value.setRGB(...mix3(D.sky, D.sun, .6)).multiplyScalar(.7); u.wm.value.set(+(D.dir === 'day'), +(D.dir === 'dusk'), +(D.dir === 'dawn')); A.cs = sky3; u.cs.value.set(...sky3); u.cb.value.set(...sun).multiplyScalar(D.dir === 'day' ? 1 : .55); u.cl.value.setScalar(lm); u.wet.value = W.w; u.rain.value = GFX.rain ? W.r : 0; u.sn.value = W.sn;
      for (const [m, , b] of A.mats) m.material = b; sc.dome.visible = false; A.sky.visible = true; sc.fog.color.setRGB(...fog); sc.fog.density = (W.fog || Math.min(.0078, D.fd * W.fd)) * (X.fog || 1); sc.sun.color.setRGB(...D.sun); sc.sun.intensity = Math.max(1e-4, D.pw * S); sc.sun.shadow.autoUpdate = S > 0; sc.ray = night ? .15 : S;
      const hm = S ? 1 : .35 + .6 * W.sp; A.hs = grey(D.hs, W.g).map(v => v * hm); sc.hemi.color.setRGB(...A.hs); sc.hemi.groundColor.setRGB(...(W.sn ? grey(D.hs, W.g).map(v => v * hm * .7) : grey(D.hg, W.g * .6).map(v => v * hm))); sc.hemi.intensity = .95;
      const wetSky = W.r || W.sn; for (const [m, e] of A.em) m.emissiveIntensity = e * (D.D > .5 ? .55 : .9); for (const [f] of A.falls) f.off = true; for (const m of A.motes) m.off = !!wetSky && k !== 'ember'; A.rain.off = !W.r; A.snow.off = !W.sn; const near = lum(sky3) * .9 + lm * .03 + (night ? .06 : .05); u.rc.value.setRGB(.86, .95, 1.08).multiplyScalar(near * 1.5 + .03); u.ra.value = Math.min(.5, .22 + .06 * W.r); u.nc.value.setRGB(.95, .98, 1.04).multiplyScalar(near * 1.5 + .06); A.rain.base = A.rain.geometry.attributes.position.count / 2 * (W.r > 1.5 ? 1 : .55) | 0;
      for (const [m, , q] of A.shafts) { m.uniforms.c.value.setRGB(...D.sun); m.uniforms.k.value = q * S * (night ? .35 : 1) * (D.dir === 'day' ? 1 : .0); } for (const m of A.motes) m.traverse?.(o => { if (o.isSprite) o.material.color.setRGB(...fog.map(v => v * .8)); }); for (const [m] of A.haze) { m.uniforms.a.value.setRGB(...fog.map(v => v * .7)); m.uniforms.b.value.setRGB(...fog.map(v => v * 1.15)); }
      u.on.value = 1; u.wf.value.set(...fog, sc.fog.density); u.wk.value = (night ? (I.own[0] === 4 ? .8 : .10) : (D.D > .5 ? 1 : .55) * (S ? 1 : .35 + .6 * W.sp) * (I.own[0] === 4 ? 1.6 : 1)); if (sc.wx) { WU.mx.value.set(D.D, D.E + D.W, D.N); WU.rain.value = 0; }
      sc.airNow = { T: +ti, W: +wi, W_: W, night }; sc.airKey = key; if (typeof scene === 'undefined' || scene !== sc) { await feed(sc, ren); await ahead(sc, ren, () => { const c = sc.sun.castShadow, e = sc.environment; sc.sun.castShadow = false; sc.environment = A.own.env; return () => { sc.sun.castShadow = c; sc.environment = e; }; }); } sc.use(); airEnv(sc, ren); if (typeof scene !== 'undefined') shown(sc);
    }
    if (typeof dressWorld === 'function') dressWorld(sc); KEEP.key = null; sc.airN = sc.airLate = 0;
  } catch (e) { console.warn(e); sc.airN = (sc.airN || 0) + 1; if (key && !sc.air && sc.airN < 6) sc.airLate = performance.now() + 3000 * sc.airN; else sc.airKey = key; } /* a piece of the sky did not arrive: the arena still has its own light, so try again a little later */ finally { sc.airWait = null; done(); }
}
const AIRFIX = { dam: { night: 1.6 }, rope: { night: 2, ex: 1.12 }, moss: { night: 2, ex: 1.12 }, sluice: { night: 1.6 }, root: { night: 1.6 }, stacks: { night: 1.6 }, tide: { ex: 1.15 }, mast: { night: 1.3 }, ember: { night: 1.5 }, core: { fog: .5 }, dome: { fog: .5 } };
// Lightning: now and then, never a fast flicker. The thunder follows after it
function airTick(sc, dt, calm) {
  const n = sc.airNow, A = sc.air; if (!n || !n.W_.storm) return; const a = A.bolt ||= { t: 3, k: 0 }; a.t -= dt; if (a.t <= 0) { a.t = 7 + Math.random() * 9; a.k = 1; a.p = .45 + Math.random() * .55; a.l = 0; const q = Math.random() * TAU; A.u.fd.value.set(Math.cos(q), .3, Math.sin(q)).normalize(); audio.play('thunder', .35 + .5 * a.p, { late: .5 + (1 - a.p) * 3.4, pure: false }); }
  if (a.k > 0) { a.l += dt; const x = a.l, f = (Math.exp(-x * 9) + (x > .22 ? .75 * Math.exp(-(x - .22) * 5) : 0)) * a.p * (calm ? .15 : 1); if (x > 1.4) a.k = 0; const F = a.k ? f : 0; A.u.fl.value = F * 2.2; A.u.cs.value.set(A.cs[0] + F * .40, A.cs[1] + F * .47, A.cs[2] + F * .62); sc.hemi.color.setRGB(A.hs[0] + F * .5, A.hs[1] + F * .58, A.hs[2] + F * .75); }
}
// What the sky should be now: the choice for this match, also behind the start and host pages. The start page always follows its own choice, also while an online match goes on without you. All other pages show an arena as it was made
function skyWant(sc) { const c = NET.game?.cfg; if (!inGame() && cur !== 'play' && cur !== 'host' && cur !== 'match' || BN.on) return [0, 0]; return c && (cur === 'host' || c.on && cur !== 'play') ? [c.tod || 0, c.wx || 0] : [RULE.tod, RULE.wx]; }
function skyOk(sc, a, b) { if (a === undefined) [a, b] = skyWant(sc); return (airy(sc.kk) && (a || b) ? airPair(sc.kk, a, b).join() : '') === (sc.airKey || ''); }
function skyTurn(dt) {
  const sc = scene; if (sc.airWait) return; if (!skyOk(sc)) { if (performance.now() < (sc.airLate || 0)) return; if (!onBack() || inGame() || backdrop.hold) airSet(sc, ...skyWant(sc), ren); else if (!backdrop.busy) backdrop(); return; }
  const n = sc.airNow, A = sc.air, W = n?.W_, play = cur === 'match' && inGame() && !frozen(); if (n) { A.u.rain.value = GFX.rain ? W.r : 0; airTick(sc, dt, still.matches); }
  let under = 0; if (W && (W.r || W.wind)) { const N = A.hmT.image.width, p = cam.getWorldPosition(EYE), h = A.u.hr.value, i = (p.x - h.x) / h.z * N | 0, j = (p.z - h.y) / h.w * N | 0; under = i >= 0 && j >= 0 && i < N && j < N && A.hmT.image.data[j * N + i] > p.y + .3 ? 1 : 0; }
  audio.air(play && W ? Math.min(1, W.r * .6) : 0, play && W ? W.wind * .8 : 0, under); audio.hum(play ? sc.hum : null);
}
