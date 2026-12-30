// Graphics: every setting, which graphics card is at work, and the extra drawing steps that stronger cards get.
// The upscaler is AMD FidelityFX Super Resolution 1.0, rewritten here for the browser. Copyright (c) 2021 Advanced Micro Devices, Inc., MIT licence (see the credits). It runs on every make of card.
const GDEF = { scale: 100, up: 1, sharp: 50, aa: 4, tex: 1, shadow: 2, ao: 1, ssr: 0, bloom: 1, halo: 1, rays: 0, lights: 1, fx: 1, rain: 2, water: 1, bright: 100, keep: 60, lim: 0, fps: 0 }, GFX = { ...GDEF };
const GP = [ // the ready-made sets. The rest (brightness, limits, counter) is taste and stays as it is
  { n: 'Low', scale: 67, up: 1, sharp: 60, aa: 0, tex: 0, shadow: 0, ao: 0, ssr: 0, bloom: 0, rays: 0, lights: 0, fx: 0, rain: 1, water: 0 },
  { n: 'Medium', scale: 100, up: 1, sharp: 40, aa: 4, tex: 1, shadow: 2, ao: 1, ssr: 0, bloom: 1, rays: 0, lights: 1, fx: 1, rain: 2, water: 1 },
  { n: 'High', scale: 100, up: 1, sharp: 50, aa: 4, tex: 2, shadow: 3, ao: 2, ssr: 1, bloom: 1, rays: 1, lights: 2, fx: 1, rain: 2, water: 2 },
  { n: 'Ultra', scale: 100, up: 1, sharp: 50, aa: 8, tex: 2, shadow: 4, ao: 3, ssr: 2, bloom: 1, rays: 1, lights: 3, fx: 2, rain: 3, water: 3 }];
// The screen that the game is on, in its own pixels. With several screens the browser means the one that holds the middle of the window. Chrome leaves zooming out of screen.width but not out of devicePixelRatio, so the zoom is taken out again
const SCW = [1280, 1360, 1366, 1440, 1600, 1680, 1920, 2048, 2160, 2256, 2304, 2400, 2496, 2560, 2736, 2880, 3000, 3024, 3072, 3200, 3240, 3440, 3456, 3840, 4096, 4480, 5120, 5760, 6016, 6144, 7680], SCH = [720, 768, 800, 900, 1050, 1080, 1200, 1280, 1440, 1504, 1600, 1620, 1664, 1800, 1824, 1920, 1964, 2000, 2160, 2234, 2400, 2520, 2560, 2880, 3384, 3456, 4320];
const near = (l, v) => l.find(x => Math.abs(x - v) <= 3);
function scrPx() {
  const D = devicePixelRatio || 1; let w = screen.width || innerWidth, h = screen.height || innerHeight; if (touch && w > h !== innerWidth > innerHeight) [w, h] = [h, w];
  const q = outerWidth / innerWidth || 1, off = z => Math.abs(Math.log(z / q)), z = near(SCW, w * D) && off(1) < .06 ? 1 : [.5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3].filter(z => near(SCW, w * D / z) && off(z) < .15).sort((a, b) => off(a) - off(b))[0] || 1, fit = (v, l, i) => { const x = near(l, v) || Math.round(v), y = Math.round(i * D); return y > x + 3 ? y : x; };
  return [fit(w * D / z, SCW, innerWidth), fit(h * D / z, SCH, innerHeight)];
}
const px = () => { const [w, h] = scrPx(); return w * h; };
// What was found or chosen is kept for each screen resolution, because another screen asks for other settings
const SCR = { key: '', was: '', all: {} }, scrKey = () => scrPx().join('x'), scrName = k => k.replace('x', '\u00a0×\u00a0');
const picOf = o => Object.fromEntries(GR.filter(r => r[2] && r[0] !== 'bright' && r[0] !== 'fps' && r[2].includes(o[r[0]])).map(r => [r[0], o[r[0]]]));
function scrNote() { SCR.key = scrKey(); SCR.all[SCR.key] = picOf(GFX); save(); scrSay(); }
function scrSay() { const k = scrKey(); $('g-scr').textContent = SCR.all[k] ? `Your screen: ${scrName(k)}. The game remembers your settings for it.` : Object.keys(SCR.all).length ? `This screen is ${scrName(k)}, and it is not tested yet. "Best for my computer" finds its settings.` : `Your screen: ${scrName(k)}. Not tested yet.`; }
// The window went to another screen: that one's settings come back, if there are any
function scrWatch() {
  if (!window.__draw || BN.on || BN.old || document.hidden) return; const k = scrKey(); if (k === SCR.key) { SCR.was = ''; return; } if (k !== SCR.was) { SCR.was = k; return; } // seen twice, so that a window on its way does not count
  beforeAfter(false); if (SCR.key && SCR.all[SCR.key]) SCR.all[SCR.key] = picOf(GFX); SCR.key = k; SCR.was = ''; const p = SCR.all[k]; if (p && !Object.keys(p).every(x => p[x] === GFX[x])) { Object.assign(GFX, p); TOUR.ba = null; showBA(); gfx(); } else showGfx(); save(); scrSay();
}
const presetOf = i => { const { n, ...p } = GP[i], fit = m => Math.max(50, Math.min(100, Math.round(Math.sqrt(m / px()) * 20) * 5)); if (i === 1) p.scale = fit(2.8e6); if (i === 2) p.scale = fit(5.6e6); if (i === 3) p.scale = px() < 2.4e6 ? 125 : fit(8.8e6); return p; };
const presetIs = () => [0, 1, 2, 3].find(i => { const p = presetOf(i); return Object.keys(p).every(k => p[k] === GFX[k]); }) ?? 4;
const pct = v => v + '%', OO = ['Off', 'On'];
// key, name, choices, words for them, what it does, how much it asks of the card
const GR = [
  ['Picture'],
  ['scale', 'Resolution', [50, 59, 67, 77, 85, 100, 125, 150, 200], v => `${resOf(v)} (${v}%)`, 'How many pixels are drawn. 100% is every pixel of your window, and a lower one is faster and softer. This weighs more than any other setting. Above 100% every edge gets finer.', 'very much'],
  ['up', 'Upscaling', [0, 1], ['Simple', 'FSR 1'], 'Used when the resolution is below 100%. FSR 1 is AMD\'s method for a sharp picture from fewer pixels. It works on NVIDIA and Intel too.', 'little'],
  ['sharp', 'Sharpness', [0, 20, 40, 50, 60, 80, 100], pct, 'Brings out fine lines after everything is drawn.', 'little'],
  ['aa', 'Edge smoothing', [0, 2, 4, 8], ['Off', 'MSAA 2x', 'MSAA 4x', 'MSAA 8x'], 'Takes the steps out of slanted edges.', 'medium'],
  ['tex', 'Texture detail', [0, 1, 2], ['Low', 'Medium', 'High'], 'High keeps floors sharp far away and adds grain to stone close by.', 'little'],
  ['Light'],
  ['shadow', 'Shadows', [0, 1, 2, 3, 4], ['Off', 'Low', 'Medium', 'High', 'Ultra'], 'Ultra shadows are sharp at the feet and softer further away, as in real life.', 'much'],
  ['ao', 'Shade in corners', [0, 1, 2, 3], ['Off', 'Low', 'High', 'Ultra'], 'Darkens corners, seams and the ground under things. Games also call this ambient occlusion.', 'medium'],
  ['ssr', 'Reflections', [0, 1, 2], ['Off', 'On', 'Ultra'], 'Smooth floors and metal mirror the arena, the lamps and the fighters.', 'much'],
  ['water', 'Water', [0, 1, 2, 3], ['Low', 'Medium', 'High', 'Ultra'], 'How sharp the mirror image in water is.', 'medium'],
  ['lights', 'Light from shots', [0, 1, 2, 3], ['Off', '3 lights', '6 lights', '10 lights'], 'Shots and explosions really light up the walls and fighters around them.', 'medium'],
  ['bloom', 'Glow', [0, 1, 2], ['Off', 'Normal', 'Strong'], 'Bright lamps and energy shine past their edges.', 'little'],
  ['halo', 'Halos', [0, 1, 2], ['Off', 'Soft', 'Strong'], 'A glow around every lamp in sight, also from far away. Strong is bigger and brighter.', 'little'],
  ['rays', 'Sun rays', [0, 1], OO, 'Streaks of light round the sun.', 'little'],
  ['bright', 'Brightness', [70, 80, 90, 100, 110, 120, 130, 145, 160], pct, 'Lighter or darker for your screen. The score boards and menus stay the same.', 'nothing'],
  ['Weather and speed'],
  ['rain', 'Rain and snow', [0, 1, 2, 3], ['Off', 'Less', 'Normal', 'More'], 'How many drops and flakes fall, in every arena that has rain or snow. The floor stays wet, also without drops.', 'little'],
  ['fx', 'Sparks, smoke and debris', [0, 1, 2], ['Less', 'Normal', 'More'], 'How much flies around when something is hit.', 'little'],
  ['keep', 'Keep it smooth at', [0, 30, 60, 90, 120, 144], v => v ? v + ' FPS' : 'Off', 'Draws at a lower resolution for as long as the computer can\'t reach this many frames per second.', 'nothing'],
  ['lim', 'Limit', [0, 30, 60, 90, 120, 144, 240], v => v ? v + ' FPS' : 'None', 'The most frames per second. A limit keeps a laptop cooler and quieter. The browser never goes above what your screen can show.', 'nothing'],
  ['fps', 'Show frames per second (FPS)', [0, 1], OO, 'Shows the FPS in the corner during the match, and the lowest FPS of the last five seconds. A low second number means that the game stutters.', 'nothing']];
const gword = (r, v) => typeof r[3] === 'function' ? r[3](v) : r[3][r[2].indexOf(v)];
// Which card is this? Browsers give its name. Firefox hides the exact one: every NVIDIA card since 2014 is a "GTX 980, or similar" there, also an RTX 4090. So that name is never shown. Safari only says Apple
function cardOf(gl) {
  let s = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); s = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { } return readCard(s);
}
function readCard(s) {
  const like = /or similar/i.test(s); let n = s.replace(/,?\s*or similar/i, ''); const m = /^ANGLE \((.*)\)$/.exec(n.trim()); if (m) { const p = m[1].split(', '); n = p.length > 1 ? p[1] : p[0]; } n = n.replace(/^ANGLE Metal Renderer:\s*/, '').replace(/\s*(Direct3D|OpenGL|D3D|Vulkan)\w*.*$/i, '').replace(/\(0x[0-9a-f]+\)/ig, '').replace(/\/PCIe.*|\/SSE2.*/i, '').replace(/\((R|TM)\)/ig, '').replace(/Mesa (DRI )?/, '').replace(/\s*\((?!.*M\d).*$/, '').replace(/\s+/g, ' ').trim();
  const maker = /nvidia|geforce|quadro|\brtx\b|\bgtx\b/i.test(s) ? 'NVIDIA' : /\bamd\b|radeon|\bati\b/i.test(s) ? 'AMD' : /intel/i.test(s) ? 'Intel' : /apple/i.test(s) ? 'Apple' : /adreno|qualcomm/i.test(s) ? 'Qualcomm' : /mali|immortalis/i.test(s) ? 'ARM' : '';
  const soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(s), num = +(/(\d{3,4})\b/.exec(n)?.[1] || /(\d{3,4})/.exec(n)?.[1] || 0), lap = /laptop|mobile|max-q|\d{3,4}M\b/i.test(n); let t = 1, chip = 0;
  if (soft) t = 0; else if (maker === 'NVIDIA') { const g = Math.floor(num / 100), c = num % 100; if (/rtx/i.test(n)) t = num >= 5000 || g < 20 ? 3 : g >= 50 ? (c >= 60 ? 3 : 2) : g >= 40 ? (c >= 60 ? 3 : 2) : g >= 30 ? (c >= 70 ? 3 : 2) : c >= 80 ? 3 : 2; else if (/gtx/i.test(n)) t = like ? 2 : num >= 1660 || num >= 1070 && num < 1100 ? 2 : 1; else t = /\b(gt|mx|\d{3}m)\b/i.test(n) && !/rtx/i.test(n) ? (num >= 400 && /mx/i.test(n) ? 1 : 0) : 1; if (t === 3 && lap && (c < 70 || g < 30)) t = 2; }
  else if (maker === 'AMD') { if (/\brx\b/i.test(n)) t = num >= 9000 || num >= 7700 && num < 8000 || num >= 6800 && num < 7000 ? 3 : num >= 5500 ? 2 : num >= 570 && num < 1000 ? 2 : 1; else if (/pro w[67]/i.test(n)) t = 3; else { chip = 1; t = /[678]\d\dM|8060S|8050S/i.test(n) ? (/8060S|8050S|890M/i.test(n) ? 2 : 1) : like ? 1 : /vega (56|64)|radeon vii/i.test(n) ? 2 : 1; if (/vega (56|64)|radeon vii|r9|r7 \d/i.test(n)) chip = 0; } }
  else if (maker === 'Intel') { if (/arc.*\b[ab]\d{3}/i.test(n)) t = /b5[78]0|a7[57]0/i.test(n) ? 2 : 1; else { chip = 1; t = /iris|arc|xe/i.test(n) ? 1 : 0; } }
  else if (maker === 'Apple') t = /m\d+ (pro|max|ultra)/i.test(n) ? 3 : /m[3-9]/i.test(n) ? 2 : /m[12]/i.test(n) ? 2 : 1; else if (maker) t = 1;
  return { name: soft ? 'none' : n && n.length > 2 ? n : '', maker, like, soft, chip, tier: t, raw: s };
}
const WINDOWS = /windows/i.test(navigator.userAgent), cardText = c => c.soft ? ['No graphics card is in use', 'The browser draws the game with the normal processor now, and that is very slow. Turn on graphics acceleration in the browser\'s own settings, under System, and restart the browser.'] : [c.like && c.maker ? c.maker + (c.maker === 'NVIDIA' ? ' graphics card' : ' graphics') : c.name && !c.like ? c.name : 'Your browser does not give the name', (c.like ? 'Firefox hides the exact model to protect your privacy. The game measures the speed instead. ' : '') + (c.chip ? 'This is the small graphics chip inside the processor. ' + (WINDOWS ? 'Does your computer also have an NVIDIA or AMD card? Then the browser is not using it. In Windows, open Settings, System, Display, Graphics. Add your browser there, choose High performance and restart the browser.' : 'If your computer also has a separate graphics card, tell your system to use that one for the browser.') : '')];

// Smooth surfaces write how much they mirror into the spare fourth channel of the picture: 1 is dull, lower mirrors more. Smoke and glow drawn over them push it back to 1
T.ShaderChunk.opaque_fragment += `
#if defined( STANDARD ) && defined( OPAQUE )
{float sm=smoothstep(.72,.12,roughnessFactor);gl_FragColor.a=1.-sm*(.55+.45*metalnessFactor)*.98;}
#endif`;
// Ultra shadows: first look how far away the thing is that blocks the sun, then blur the edge by that distance. shadowRadius above 90 carries the width of the shadow box
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow( sampler2D shadowMap', `float sunShadow(sampler2D sm,vec2 sz,float box,vec3 c){
float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,bz=0.,bn=0.;
for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),a=float(i)*2.39996323+ph;float d=unpackRGBAToDepth(textureLod(sm,c.xy+vec2(cos(a),sin(a))*r*.3/box,0.));if(d<c.z-.0002){bz+=d;bn+=1.;}}
if(bn<.5)return 1.;float w=clamp((c.z-bz/bn)*419.*.0055,1.1*box/sz.x,.2)/box,s=0.;
for(int i=0;i<22;i++){float r=sqrt((float(i)+.5)/22.),a=float(i)*2.39996323+ph;s+=step(c.z-w*box*.00035,unpackRGBAToDepth(textureLod(sm,c.xy+vec2(cos(a),sin(a))*r*w,0.)));}return s/22.;}
float getShadow( sampler2D shadowMap`).replace('if ( frustumTest ) {', 'if ( frustumTest && shadowRadius > 90. ) return sunShadow( shadowMap, shadowMapSize, shadowRadius - 100., shadowCoord.xyz );\n\t\tif ( frustumTest ) {');

const QUAD = (() => { const m = new T.Mesh(new T.PlaneGeometry(2, 2)), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); m.frustumCulled = false; return (r, mat, to) => { m.material = mat; r.setRenderTarget(to); const a = r.autoClear; r.autoClear = false; r.render(m, c); r.autoClear = a; }; })();
const QM = (u, f, d = {}) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines: d, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;\n' + f });
const DEEP = `uniform sampler2D tD;uniform vec4 pj;uniform vec2 nf,px;
float dist(vec2 q){float z=textureLod(tD,q,0.).x;return nf.x*nf.y/(nf.y-(nf.y-nf.x)*z);}
vec3 at(vec2 q,float d){return vec3((q*2.-1.+pj.zw)*d/pj.xy,-d);}
vec3 pos(vec2 q){return at(q,dist(q));}
vec2 scr(vec3 p){return (p.xy*pj.xy/-p.z-pj.zw)*.5+.5;}
vec3 nrm(vec2 q,vec3 p){vec3 l=p-pos(q-vec2(px.x,0.)),r=pos(q+vec2(px.x,0.))-p,b=p-pos(q-vec2(0.,px.y)),t=pos(q+vec2(0.,px.y))-p;return normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
class DeepPass { // shade in corners and mirror images, worked out from the finished picture and its depth
  constructor() {
    this.enabled = false; this.needsSwap = true; this.clear = false; this.renderToScreen = false; this.w = this.h = 4; const base = () => ({ tD: null, pj: new T.Vector4(), nf: new T.Vector2(), px: new T.Vector2() }), rt = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }); this.A = [rt(), rt()]; this.S = [rt(), rt()];
    this.ao = QM({ ...base(), R: 1.1 }, DEEP + `uniform float R;void main(){float d=dist(u);if(d>70.){gl_FragColor=vec4(1.,d,0.,1.);return;}vec3 P=at(u,d),V=normalize(-P),N=nrm(u,P);float ph=ign(gl_FragCoord.xy),jt=fract(ph*7.31+.37),ao=0.;vec2 ur=min(R*pj.xy/d*.5,vec2(.22));
for(int s=0;s<SLICES;s++){float a=(float(s)+ph)*3.14159265/float(SLICES);vec2 o=vec2(cos(a),sin(a));vec3 D=vec3(o,0.),ax=normalize(cross(D,V)),pn=N-ax*dot(N,ax);float ln=max(length(pn),1e-4);vec3 od=D-dot(D,V)*V;float n=sign(dot(od,pn))*acos(clamp(dot(pn,V)/ln,0.,1.)),cn=cos(n);
for(int k=0;k<2;k++){float sd=k==0?-1.:1.,low=cos(n+sd*1.5707963),ch=low;for(int t=0;t<STEPS;t++){float q=(float(t)+jt)/float(STEPS);q=q*q+.02;vec3 v=pos(u+o*ur*q*sd)-P;float l=length(v);ch=max(ch,mix(low,dot(v/max(l,1e-4),V),clamp(1.-(l*l)/(R*R),0.,1.)));}
float h=sd*acos(clamp(ch,-1.,1.));h=n+clamp(h-n,-1.5707963,1.5707963);ao+=ln*(cn+2.*h*sin(n)-cos(2.*h-n))*.25;}}
ao=clamp(ao/float(SLICES),0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(45.,70.,d)),d,0.,1.);}`, { SLICES: 2, STEPS: 4 });
    this.ss = QM({ ...base(), tC: null, L: 45, up: new T.Vector3() }, DEEP + `uniform sampler2D tC;uniform vec3 up;uniform float L;void main(){float s=1.-texture2D(tC,u).a;float d=dist(u);gl_FragColor=vec4(0.);if(s<.04||d>90.)return;vec3 P=at(u,d),V=normalize(-P),N=nrm(u,P),D=reflect(-V,N);float tw=1.-smoothstep(.15,.6,D.z);if(tw<=0.)return;
float F=pow(1.-max(dot(N,V),0.),4.),j=ign(gl_FragCoord.xy),t0=0.,t=0.,hit=0.;vec3 q=P;P+=N*(.02+.0015*d);for(int i=0;i<STEPS;i++){t0=t;t=(float(i)+.35+j*.9)/float(STEPS);t=L*t*t+.04;q=P+D*t;if(q.z>-.12)break;vec2 a=scr(q);if(a.x<0.||a.x>1.||a.y<0.||a.y>1.)break;float g=-q.z-dist(a);if(g>0.){if(g<max(.35,(t-t0)*1.6)){hit=1.;break;}}}
if(hit<.5)return;for(int i=0;i<5;i++){float m=(t0+t)*.5;q=P+D*m;if(-q.z-dist(scr(q))>0.)t=m;else t0=m;}vec2 a=scr(P+D*t),e=smoothstep(vec2(0.),vec2(.09,.12),a)*smoothstep(vec2(0.),vec2(.09,.12),1.-a);
float w=mix(.34,1.,F)*mix(.22,1.,smoothstep(-.1,.85,dot(N,up)))*tw*e.x*e.y*(1.-smoothstep(.6,1.,t/L));gl_FragColor=vec4(min(textureLod(tC,a,0.).rgb,vec3(7.))*w,w);}`, { STEPS: 26 });
    const blur = c => QM({ tA: null, ds: new T.Vector2() }, `uniform sampler2D tA;uniform vec2 ds;void main(){vec4 c=textureLod(tA,u,0.),s=c*.28;float w=.28;for(int i=1;i<4;i++){float g=.24-.055*float(i);for(int k=0;k<2;k++){vec4 a=textureLod(tA,u+ds*(k==0?1.:-1.)*float(i)*STRIDE,0.);float q=g*KEY;s+=a*q;w+=q;}}gl_FragColor=s/w;}`, c);
    this.ba = blur({ STRIDE: '1.', KEY: 'exp(-abs(a.g-c.g)*28./(c.g*.6+1.))' }); this.bs = blur({ STRIDE: '1.', KEY: '1.' });
    this.mx = QM({ tC: null, tA: null, tS: null, tD: null, nf: new T.Vector2(), ap: new T.Vector2(), fd: 0, on: new T.Vector2() }, `uniform sampler2D tC,tA,tS,tD;uniform vec2 nf,ap,on;uniform float fd;void main(){vec4 c=texture2D(tC,u);float z=texture2D(tD,u).x,d=z<.0401?800.:nf.x*nf.y/(nf.y-(nf.y-nf.x)*z);
if(on.x>0.&&d<70.){vec2 q=u/ap-.5,f=fract(q);q=(floor(q)+.5)*ap;float s=0.,w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec2 a=textureLod(tA,q+o*ap,0.).rg;vec2 b=mix(1.-f,f,o);float k=(b.x*b.y+.002)*exp(-abs(a.g-d)*20./(d*.5+1.))+1e-5;s+=a.r*k;w+=k;}float ao=s/w,l=dot(c.rgb,vec3(.3,.5,.2));ao=mix(1.,ao,exp(-fd*d));ao=mix(ao,1.,smoothstep(.9,2.6,l)*.85);c.rgb*=mix(vec3(ao),vec3(1.),c.rgb*.25*step(l,1.));}
if(on.y>0.){vec4 r=texture2D(tS,u);float s=z<.0401?0.:1.-c.a;if(s>.02){r=min(r,vec4(8.,8.,8.,1.))*s;c.rgb=c.rgb*(1.-r.a*.7)+r.rgb;}}gl_FragColor=vec4(c.rgb,1.);}`); this.lev(1, 0);
  }
  lev(ao, ssr) { this.aoL = ao; this.srL = ssr; this.k = Math.max(ao, ssr === 2 ? 3 : 0) >= 3 ? 1 : .5; this.ao.defines.SLICES = [2, 1, 2, 3][ao]; this.ao.defines.STEPS = [4, 4, 5, 6][ao]; this.ao.needsUpdate = true; this.ss.defines.STEPS = ssr === 2 ? 48 : 26; this.ss.needsUpdate = true; this.enabled = !!(ao || ssr); this.setSize(this.w, this.h); }
  setSize(w, h) { this.w = w; this.h = h; const a = this.enabled ? [Math.max(1, Math.round(w * this.k)), Math.max(1, Math.round(h * this.k))] : [4, 4]; for (const r of this.A) r.setSize(...(this.aoL ? a : [4, 4])); for (const r of this.S) r.setSize(...(this.srL ? a : [4, 4])); }
  render(r, wr, rd) { this.work(r, rd); this.blend(r, wr, rd); }
  work(r, rd) { // shade and mirror images, in their own small pictures
    const c = this.cam, P = c.projectionMatrix.elements, set = m => { const n = m.uniforms; n.tD.value = rd.depthTexture; n.pj.value.set(P[0], P[5], P[8], P[9]); n.nf.value.set(c.near, c.far); n.px.value.set(1 / rd.width, 1 / rd.height); }, two = (m, X) => { for (const [i, x, y] of [[0, 1, 0], [1, 0, 1]]) { m.uniforms.tA.value = X[i].texture; m.uniforms.ds.value.set(x / X[0].width, y * (m === this.bs ? Math.max(1.5, X[0].height / 170) : 1) / X[0].height); QUAD(r, m, X[1 - i]); } };
    if (this.aoL) { set(this.ao); QUAD(r, this.ao, this.A[0]); two(this.ba, this.A); } if (this.srL) { set(this.ss); this.ss.uniforms.tC.value = rd.texture; { const e = c.matrixWorldInverse.elements; this.ss.uniforms.up.value.set(e[4], e[5], e[6]); } QUAD(r, this.ss, this.S[0]); two(this.bs, this.S); }
  }
  blend(r, wr, rd) { // and over the picture
    const c = this.cam, m = this.mx.uniforms; m.tC.value = rd.texture; m.tD.value = rd.depthTexture; m.tA.value = this.A[0].texture; m.tS.value = this.S[0].texture; m.nf.value.set(c.near, c.far); m.ap.value.set(1 / this.A[0].width, 1 / this.A[0].height); m.fd.value = this.fog || 0; m.on.value.set(this.aoL ? 1 : 0, this.srL ? 1 : 0); QUAD(r, this.mx, wr);
  }
  dispose() { }
}
class LastPass { // tone and colour, then FSR 1 up to the size of the screen, then sharpening
  constructor() { this.enabled = true; this.needsSwap = false; this.renderToScreen = true; this.up = false; this.sharp = .5; this.tone = new T.OutputPass(); const rt = () => new T.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.a = rt(); this.b = rt(); this.v = new T.Vector2();
    this.ea = QM({ t: null, is: new T.Vector2(), os: new T.Vector2() }, `uniform sampler2D t;uniform vec2 is,os;
void tap(inout vec3 aC,inout float aW,vec2 of,vec2 dir,vec2 len,float lob,float clp,vec3 c){vec2 v=vec2(of.x*dir.x+of.y*dir.y,-of.x*dir.y+of.y*dir.x)*len;float d2=min(dot(v,v),clp),wB=.4*d2-1.,wA=lob*d2-1.;wB*=wB;wA*=wA;wB=1.5625*wB-.5625;float w=wB*wA;aC+=c*w;aW+=w;}
void edge(inout vec2 dir,inout float len,float w,float lA,float lB,float lC,float lD,float lE){float x=lD-lB,m=max(abs(lD-lC),abs(lC-lB)),k=clamp(abs(x)/max(m,1e-5),0.,1.);dir.x+=x*w;len+=k*k*w;x=lE-lA;m=max(abs(lE-lC),abs(lC-lA));k=clamp(abs(x)/max(m,1e-5),0.,1.);dir.y+=x*w;len+=k*k*w;}
float lu(vec3 c){return c.b*.5+(c.r*.5+c.g);}
vec3 g(vec2 f,float x,float y){return texelFetch(t,ivec2(clamp(f+vec2(x,y),vec2(0.),is-1.)),0).rgb;}
void main(){vec2 pp=floor(gl_FragCoord.xy)*is/os+.5*is/os-.5,f=floor(pp);pp-=f;
vec3 b=g(f,0.,-1.),c=g(f,1.,-1.),e=g(f,-1.,0.),F=g(f,0.,0.),G=g(f,1.,0.),h=g(f,2.,0.),i=g(f,-1.,1.),j=g(f,0.,1.),k=g(f,1.,1.),l=g(f,2.,1.),n=g(f,0.,2.),o=g(f,1.,2.);
float bL=lu(b),cL=lu(c),eL=lu(e),fL=lu(F),gL=lu(G),hL=lu(h),iL=lu(i),jL=lu(j),kL=lu(k),lL=lu(l),nL=lu(n),oL=lu(o);vec2 dir=vec2(0.);float len=0.;
edge(dir,len,(1.-pp.x)*(1.-pp.y),bL,eL,fL,gL,jL);edge(dir,len,pp.x*(1.-pp.y),cL,fL,gL,hL,kL);edge(dir,len,(1.-pp.x)*pp.y,fL,iL,jL,kL,nL);edge(dir,len,pp.x*pp.y,gL,jL,kL,lL,oL);
float dr=dot(dir,dir);if(dr<1./32768.)dir=vec2(1.,0.);else dir/=sqrt(dr);len*=.5;len*=len;float st=dot(dir,dir)/max(abs(dir.x),abs(dir.y));vec2 l2=vec2(1.+(st-1.)*len,1.-.5*len);float lob=.5-.29*len,clp=1./lob;vec3 mn=min(min(F,G),min(j,k)),mx=max(max(F,G),max(j,k)),aC=vec3(0.);float aW=0.;
tap(aC,aW,vec2(0.,-1.)-pp,dir,l2,lob,clp,b);tap(aC,aW,vec2(1.,-1.)-pp,dir,l2,lob,clp,c);tap(aC,aW,vec2(-1.,1.)-pp,dir,l2,lob,clp,i);tap(aC,aW,vec2(0.,1.)-pp,dir,l2,lob,clp,j);tap(aC,aW,-pp,dir,l2,lob,clp,F);tap(aC,aW,vec2(-1.,0.)-pp,dir,l2,lob,clp,e);tap(aC,aW,vec2(1.,1.)-pp,dir,l2,lob,clp,k);tap(aC,aW,vec2(2.,1.)-pp,dir,l2,lob,clp,l);tap(aC,aW,vec2(2.,0.)-pp,dir,l2,lob,clp,h);tap(aC,aW,vec2(1.,0.)-pp,dir,l2,lob,clp,G);tap(aC,aW,vec2(1.,2.)-pp,dir,l2,lob,clp,o);tap(aC,aW,vec2(0.,2.)-pp,dir,l2,lob,clp,n);
gl_FragColor=vec4(min(mx,max(mn,aC/aW)),1.);}`);
    this.rc = QM({ t: null, k: .5 }, `uniform sampler2D t;uniform float k;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec3 e=texelFetch(t,min(p,m),0).rgb,b=texelFetch(t,clamp(p+ivec2(0,-1),ivec2(0),m),0).rgb,d=texelFetch(t,clamp(p+ivec2(-1,0),ivec2(0),m),0).rgb,f=texelFetch(t,clamp(p+ivec2(1,0),ivec2(0),m),0).rgb,h=texelFetch(t,clamp(p+ivec2(0,1),ivec2(0),m),0).rgb;
vec3 mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h)),lo=min(mn,e)/max(4.*mx,vec3(1e-4)),hi=(1.-max(mx,e))/min(4.*mn-4.,vec3(-1e-4)),q=max(-lo,hi);float l=max(-.1875,min(max(q.r,max(q.g,q.b)),0.))*k;gl_FragColor=vec4((l*(b+d+f+h)+e)/(4.*l+1.),1.);}`); }
  setSize(w, h) { this.w = w; this.h = h; this.tone.setSize?.(w, h); this.fit(); }
  fit() { const s = this.up || this.sharp > 0; this.a.setSize(...(s ? [this.w, this.h] : [4, 4])); if (!this.up) this.b.setSize(4, 4); }
  render(r, wr, rd, dt) {
    if (!this.up && !this.sharp) { this.tone.renderToScreen = true; this.tone.render(r, null, rd, dt); return; } this.tone.renderToScreen = false; this.tone.render(r, this.a, rd, dt); let s = this.a;
    if (this.up) { r.getDrawingBufferSize(this.v); this.b.setSize(this.v.x, this.v.y); const n = this.ea.uniforms; n.t.value = s.texture; n.is.value.set(s.width, s.height); n.os.value.copy(this.v); QUAD(r, this.ea, this.b); s = this.b; }
    this.rc.uniforms.t.value = s.texture; this.rc.uniforms.k.value = this.sharp; QUAD(r, this.rc, null);
  }
  dispose() { }
}
// Light from shots: a fixed handful of lamps per arena that jump to wherever something flashes
Gore.amt = 1; Gore.lamps = 0;
Object.assign(Gore.prototype, {
  rig() { const l = this.lp ||= []; while (l.length > Gore.lamps) { const x = l.pop(); this.sc.remove(x); x.dispose(); } while (l.length < Gore.lamps) { const x = new T.PointLight(0xffffff, 0, 15, 1.6); x.u = { t: 1, life: 1, I: 0 }; x.layers.enable(1); this.sc.add(x); l.push(x); } },
  lamp(p, c, I, life, q) { const l = this.lp; if (!l?.length) return; let b = null, bl = 1e9; for (const x of l) { const w = x.u.t >= x.u.life ? 0 : x.u.I * (1 - x.u.t / x.u.life) + (x.u.q ? 6 : 0); if (w < bl) { bl = w; b = x; } } if (q && bl > I) return; b.u = { t: 0, life, I, q }; b.color.set(c); b.position.copy(p); b.intensity = I; },
  lampTick(dt) { for (const x of this.lp || []) { const u = x.u; if (u.t >= u.life) { x.intensity = 0; continue; } u.t += dt; if (u.q) { if (u.q.dead) { u.t = u.life; x.intensity = 0; continue; } x.position.copy(u.q.p); x.intensity = u.I; } else x.intensity = u.I * Math.max(0, 1 - u.t / u.life) ** 1.6; } }
});

// The arena and your weapon share one smoothed picture: the weapon gets the nearest slice of the depth (0 to .04), so the shade and mirror images, worked out before it is drawn, stay behind it. Every step after that works on plain pictures
function lean() {
  if (comp.lean) return; comp.lean = true; const gl = ren.getContext(), old = comp.render.bind(comp), B = comp.renderTarget3, C = comp.renderTarget4, draw = hands.render;
  hands.render = (r, w, rd) => { const c = r.clearDepth; r.clearDepth = () => { }; gl.depthRange(0, .04); try { draw.call(hands, r, w, rd); } finally { gl.depthRange(0, 1); r.clearDepth = c; } };
  comp.render = dt => {
    if (!deep.enabled) return old(dt); const a = comp.renderTarget1; for (const t of [B, C]) if (t.width !== a.width || t.height !== a.height) t.setSize(a.width, a.height);
    rp.renderToScreen = false; rp.render(ren, null, a, dt); deep.work(ren, a); if (hands.enabled) hands.render(ren, null, a, dt); deep.blend(ren, B, a); let now = B;
    if (bloom.enabled) { bloom.renderToScreen = false; bloom.render(ren, null, now, dt, false); } if (post.enabled) { post.renderToScreen = false; post.render(ren, C, now, dt); now = C; }
    last.render(ren, null, now, dt); ren.setRenderTarget(null);
  };
}
