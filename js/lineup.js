// Before the start of an online match, as in UT99: you stand in the arena already, and a click says that you are ready. Then 3, 2, 1. The lobby (hub.js) decides when, this draws it.
const LINEUP = {
  get G() { const G = NET.game; return G?.gate && match?.net === G && match.mode !== 'menu' ? G : null; },
  // how far this computer is with the arena, for the list of the others
  load(n, bad) { NET.game?.loading(Math.round(n), bad); },
  async along(p) { if (!NET.game?.cfg?.on) return p; let most = 1; const t = setInterval(() => { const l = asset.left(); most = Math.max(most, l); this.load(10 + 45 * (1 - l / most)); }, 400); try { return await p; } finally { clearInterval(t); } }, // the pieces that still have to come in
  warm(on) { if (!NET.game?.cfg?.on) return; let n = 0; if (!on) warm.on = null; else { this.load(58); warm.on = () => this.load(58 + 40 * Math.min(1, ++n / 13)); } },
  // the key with which the host starts without waiting: G, unless you use that one for something else
  get key1() { return ['KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'].find(k => !who(k)) || ''; },
  key(c) { // true: that key was for us
    const G = this.G; if (G?.gate.s !== 1) return false; if (c === this.key1 && G.host) { G.begin(); return true; } if (G.spec || c !== 'Mouse0' && who(c) !== 'fire') return false; this.ready(); return true;
  },
  ready() { if (this.G?.ready()) { audio.play('ready', .9); this.draw(); } },
  show() { this.draw(); if (this.G && !this.t) this.t = setInterval(() => this.draw(), 100); },
  draw() {
    const G = this.G, e = $('gate'), C = $('match').classList; e.hidden = !G; C.toggle('gated', !!G); C.toggle('g321', G?.gate.s === 2); if (!G) { clearInterval(this.t); this.t = this.n = 0; this.was = ''; return; }
    const g = G.gate, left = Math.max(0, g.end - performance.now()), me = G.P.find(p => p.me), P = G.P.filter(p => !p.w), no = P.filter(p => !p.rd), slow = P.filter(p => !p.a), n = Math.max(1, Math.min(3, Math.ceil(left / 1000))); e.classList.toggle('cnt', g.s === 2); e.classList.toggle('ride', !inside(match) && !touch); e.classList.toggle('wat', !!me?.w);
    if (g.s === 2) { mix('gh', no.length ? 'Get ready' : 'Everybody is ready'); if (this.n !== n) { this.n = n; anim($('gnum'), n); audio.play('pad', .9, { rate: .9 }); } return; }
    this.n = 0; mix('gh', !no.length ? 'Everybody is ready' : no.length === 1 && no[0].me ? 'Waiting for you' : `Waiting for ${no.length} player${no.length === 1 ? '' : 's'}`); $('gbtn').classList.toggle('on', !!me?.rd); mix('gt1', me?.rd ? 'You are ready' : touch ? 'Tap here when you are ready' : 'Click when you are ready'); mix('gt2', me?.rd ? 'Now the others' : 'You are NOT ready yet');
    mix('gwho', slow.length === 1 ? `${slow[0].nm} is still loading the arena` : slow.length ? `${slow.length} players are still loading the arena` : g.end ? `The match starts by itself in ${mmss(Math.ceil(left / 1000))}` : ''); mix('ghost', G.host && this.key1 ? `You are the host: ${keyName(this.key1)} starts the match now` : '');
    const dm = SOLO(match.game), h = (dm ? ['C'] : [...match.sides]).map(t => [t, P.filter(p => dm || p.tm === t)]).filter(([, l]) => l.length).map(([t, l]) => `<h3 class="${t}">${dm ? 'Players' : TNAME[t]}</h3>` + l.map(p => `<div class="${p.a ? p.rd ? 'ok' : '' : 'ld'}${p.me ? ' me' : ''}"><b>${esc(p.nm)}</b><span>${!p.a ? `Loading ${p.ld}%` : p.rd ? 'Ready' : 'Not ready'}</span></div>`).join('')).join(''); if (h !== this.was) { this.was = $('glist').innerHTML = h; $('glist').classList.toggle('many', P.length > 8); }
  }
};
$('gbtn').onclick = () => { LINEUP.ready(); if (!touch && atPlay() && !document.pointerLockElement) lock(); };
$('take').addEventListener('click', () => { if (!held) LINEUP.ready(); }, true); // whoever takes control is ready as well
