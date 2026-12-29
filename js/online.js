// Playing with other people. The page of whoever hosts also runs the lobby (hub.js); all other lines go straight from page to page (link.js). An invite server only helps to find each other (meet.js).
// Every player moves and hurts only their own fighter. The host's page also runs the bots, the score, the flags and the clock. If the host leaves, somebody else takes over.
const num = (v, a = -1e4, b = 1e4, d = 0) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }, txt = (s, n = 18) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '').trim();
const SEATS = 8, RATE = 1 / 30, SCORE = .1, SLOW = 2, R2 = v => Math.round(v * 100) / 100, R3 = v => Math.round(v * 1000) / 1000, D3 = d => [R2(d.x), R2(d.y), R2(d.z)], N3 = d => [R3(d.x), R3(d.y), R3(d.z)], VEC = a => Array.isArray(a) ? V(num(a[0]), num(a[1]), num(a[2])) : V();
const word = n => { const A = 'abcdefghijkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const v of r) s += A[v & 31]; return s; };
const NET = {
  state: 'wait', me: '', game: null, hub: null, boss: '', links: null, wait: null, sit: false, nick: '', home: '', early: {}, outs: new Set(), on: () => { }, say: () => { }, link: () => { },
  start() { this.state = window.RTCPeerConnection ? 'on' : 'none'; this.me = 'p' + word(9); beat(2000, () => this.pulse()); this.on(); addEventListener('pagehide', () => this.links?.stop()); addEventListener('beforeunload', e => { if (this.game?.P.length > 1) e.preventDefault(); }); },
  // every two seconds, also while the window is hidden
  pulse() {
    const l = this.links; if (!l) return; l.pings(); l.nudge(); if (this.wait && !this.game && !this.hub && l.L.get(this.boss)?.ok) this.put(this.hello()); // the lobby did not answer yet: say hello again
    if (this.state === 'lost' && performance.now() - this.since > 25000) this.drop('The connection to the match was lost');
  },
  lines() { this.links = new Links({ me: this.me, tell: (to, d) => this.put({ t: 'sig', to, d }), hear: m => m.t === 's' ? this.game?.state(m) : this.game?.news(m), hub: (id, m) => this.talk(id, m), up: id => this.up(id), down: (id, bye) => this.down(id, bye) }); },
  put(o) { if (this.hub) { this.hub.got(this.me, JSON.parse(JSON.stringify(o))); return true; } const l = this.links?.L.get(this.boss); return !!l?.ok && this.links.out(l, 'h', o); }, // to the lobby
  hello(ar) { return { t: 'hi', nm: this.nick, f: RULE.f, ar, w: this.sit ? 1 : 0 }; },
  toMe(o) { const s = JSON.stringify(o); queueMicrotask(() => this.hub && this.got(JSON.parse(s))); },
  // the channel of the lobby can be open a moment before the other two. Whoever says hello in that moment gets an answer too
  to(id) { return o => { const l = this.links?.L.get(id); if (l?.h?.readyState === 'open' && !(o.t === 's' && l.h.bufferedAmount > 65536)) this.links.out(l, 'h', o); }; },
  talk(id, m) { // what comes in over a lobby line
    if (this.hub) { if (this.outs.has(id)) return; if (m.t !== 'hi') return this.hub.got(id, m); if (!this.hub.hi(id, m, this.to(id))) setTimeout(() => this.links?.drop(id), 1500); return; }
    if (id === this.boss) return this.got(m); if (m.t === 'hi') this.early[id] = m; // they already know that the host is gone, we do not yet
  },
  up(id) { if (this.hub) return this.link('up', id); if (id === this.boss) this.put(this.hello(this.game ? !!this.game.m : undefined)); },
  down(id, bye) { if (this.hub) { this.hub.gone(id); this.link('down', id); } else if (id === this.boss) { if (this.game) this.heir(); else { const w = this.wait; this.shut(); if (w) this.link(bye ? 'gone' : 'broke', id); } } this.on(); },
  // the page that ran the lobby is gone: the next player in the list takes the lobby over, and everybody says hello there
  heir() {
    const g = this.game, P = g.P.filter(p => p.id !== this.boss), n = P.find(p => p.me || this.links.L.get(p.id)?.ok); if (!n) return this.drop('The connection to the match was lost'); this.boss = n.id; this.state = 'lost'; this.since = performance.now(); if (!n.me) return void this.put(this.hello(!!g.m));
    this.hub = new HUB(this.me, g.cfg, { on: g.cfg.on, r: g.cfg.r, P, g: !!g.gate }); this.hub.hi(this.me, this.hello(!!g.m), o => this.toMe(o)); for (const [id, m] of Object.entries(this.early)) if (this.links.L.get(id)?.ok) this.hub.hi(id, m, this.to(id)); this.early = {}; this.link('heir');
  },
  got(m) {
    const g = this.game; switch (m.t) {
      case 's': return g?.state(m); case 'e': return g?.news(m); case 'say': return void (g && TALK.got(m)); case 'srv': return MEET.got(m); case 'typ': return void (g && TALK.typing(m)); case 'sig': return void (g && m.d && typeof m.d === 'object' && this.links.got(m.i, m.d));
      case 'room': { this.state = 'on'; const first = !g; if (first) { this.game = new Game(); this.wait = null; VOX.enter(); } this.game.take(m); TALK.room(first); if (first) this.link('in'); break; }
      case 'no': if (m.why === 'out') return this.drop('The host removed you from the match'); if (m.why === 'fast') this.say('Not so fast. That message was not sent.'); else if (m.why === 'team') this.say('That team is full'); else if (g) this.say(m.why === 'seats' ? 'There are enough spectators' : 'All places for players are taken'); else if (!g) { this.shut(); this.link('full', m.why); } break;
    } this.on();
  },
  open(cfg) { this.quit(); this.outs.clear(); this.lines(); this.boss = this.me; this.hub = new HUB(this.me, cfg); this.hub.hi(this.me, this.hello(false), o => this.toMe(o)); }, // host a match
  kick(id) { const c = this.hub?.who.get(id); if (!c || id === this.me) return; c.send?.({ t: 'no', why: 'out' }); this.outs.add(id); this.hub.gone(id); setTimeout(() => this.links?.drop(id), 400); }, // the host removes a player
  invite() { return this.links.invite(this.nick, this.home); }, // text for one player
  async answer(s) { // the host pastes the reply of a player
    const o = card.read(s, 'r'); if (o.err) return o; if (!this.links || !this.hub) return { err: 'late' }; if (this.hub.players() >= this.hub.room && this.hub.watchers() >= SEATS) return { err: 'size' }; try { return await this.links.accept(o) ? o : { err: 'late' }; } catch (e) { console.warn(e); return { err: 'cut' }; }
  },
  async enter(s) { // a player pastes an invite and gets a reply to send back
    const o = card.read(s, 'i'); if (o.err) return o; if (o.i === this.me) return { err: 'own' }; this.quit(); this.lines(); this.boss = o.i; const L = this.links; try { const r = await L.reply(o, this.nick, this.home); if (this.links !== L) return { err: 'cut' }; this.wait = { by: o.nm, reply: r }; this.on(); return this.wait; } catch (e) { console.warn(e); this.shut(); return { err: 'cut' }; }
  },
  shut() { const l = this.links; this.links = null; this.hub?.stop(); this.hub = null; this.boss = ''; this.wait = null; this.early = {}; l?.stop(); if (this.state === 'lost') this.state = 'on'; },
  quit() { if (this.game || this.links) this.drop(); },
  drop(why) { const g = this.game; this.game = null; g?.stop(); this.shut(); if (g) TALK.leave(); VOX.leave(); if (why) this.say(why); this.on(); }
};
class Game {
  constructor() { this.cfg = null; this.host = false; this.boss = ''; this.P = []; this.q = []; this.acc = this.acc2 = 0; this.m = null; this.first = 0; this.no = 0; this.tm = 'A'; this.seen = {}; }
  get links() { return NET.links; } peers() { return this.P; } self() { return NET.me; }
  get spec() { return !!this.P.find(p => p.me)?.w; } // you watch this match
  get next() { return this.P.find(p => p.me)?.nx; } // what you asked for from the next round: true to watch, false to play, undefined for no change
  seat(w) { NET.sit = w; NET.put({ t: 'watch', w: w ? 1 : 0 }); }
  team(id) { return this.P.find(p => p.id === id)?.tm === 'B' ? 'B' : 'A'; }
  set(cfg) { if (this.host) NET.put({ t: 'set', cfg }); }
  // the lobby says what the match is, who is in it, and who is the host
  take(d) {
    const c = d.cfg || {}, g = num(c.m, 0, 3) | 0, map = num(c.map, 0, MI.length - 1) | 0; if (!MI[map].g.includes(MODES[g][3])) return; const old = this.cfg, was = this.host;
    this.P = (Array.isArray(d.p) ? d.p : []).slice(0, 16 + SEATS).map(p => ({ w: !!p.w, nx: p.nx === undefined ? undefined : !!p.nx, id: String(p.id), nm: txt(p.nm, 16) || 'Player', f: num(p.f, 0, FIGHT.length - 1) | 0, tm: p.tm === 'B' ? 'B' : 'A', a: !!p.a, ms: num(p.ms, 0, 999), rd: !!p.rd, ld: num(p.ld, 0, 100) | 0, me: p.id === NET.me, host: p.id === d.host })); this.boss = String(d.host); this.host = this.boss === NET.me; this.tm = this.team(NET.me); this.links?.sync(this.P.filter(p => !p.me).map(p => p.id));
    this.gate = d.g ? { s: d.g.s === 2 ? 2 : 1, end: d.g.l ? performance.now() + num(d.g.l, 0, 60000) : 0 } : null;
    this.cfg = { name: txt(c.name, 40), m: g, map, ig: !!c.ig, lvl: num(c.lvl, 0, 4) | 0, size: num(c.size, 2, 16) | 0, lim: num(c.lim, 0, 100, GOAL[MODES[g][3]]) | 0, min: num(c.min, 0, 60, LAW.min) | 0, ...lawFix(c), ls: arenasOf(c.ls), mixed: !!c.mixed, only: !!c.only, ff: !!c.ff, gl: c.gl !== false, tod: num(c.tod, 0, 4, 0) | 0, wx: num(c.wx, 0, 6, 0) | 0, vs: !!c.vs && MODES[g][3] !== 'dm', bt: num(c.bt, 0, 14) | 0, on: c.on ? 1 : 0, r: num(c.r, 0, 1e9) | 0 }; const m = this.m; if (m && m.p.id !== NET.me) m.p.id = NET.me;
    if (m && this.host && !was) { for (const b of m.bots) { b.path = null; b.goal = null; b.gone = 0; b.anch = null; if (b.wp !== 'verdict') { b.have.add(b.wp); if (WS[b.wp].most) b.mag = Math.max(b.mag, WS[b.wp].got); } } this.loose(); m.roles?.(); if (old) m.cb('note', 'You are the host now'); }
    if (this.cfg.on && (!old?.on || old.map !== map)) return NET.go?.(); if (m) { m.level = this.cfg.lvl; if (old && this.cfg.r !== old.r) this.fresh(); this.sync(); if (m.sc.kk === MI[map].k && !this.P.find(p => p.me)?.a) NET.put({ t: 'arena', in: 1 }); this.gated(); }
  }
  // Before the start (hub.js keeps the count): gate.s 1 is waiting until everybody is ready, 2 is 3, 2, 1. Until then the match stands in the phase 'ready'.
  gated() { const m = this.m, g = this.gate; if (!m) return; if (g && m.phase === 'play') m.phase = 'ready'; else if (!g && m.phase === 'ready') { m.phase = 'play'; m.cb('start'); } m.cb('gate'); }
  ready() { const p = this.P.find(p => p.me); if (this.gate?.s === 1 && p && !p.w && !p.rd) { p.rd = true; NET.put({ t: 'rdy' }); return true; } }
  begin() { if (this.host && this.gate?.s === 1) NET.put({ t: 'begin' }); }
  recount() { if (this.host && this.cfg.on) NET.put({ t: 'again' }); } // the sides change in Assault
  loading(n, bad) { if (this.cfg?.on && (bad || Math.abs(n - (this.ld || 0)) >= 8)) { this.ld = n; NET.put({ t: 'load', p: n, bad: bad ? 1 : 0 }); } } // how far this computer is with the arena
  // --- in a running arena
  attach(m) { if (this.m === m) return; this.detach(1); this.m = m; m.net = this; m.p.id = NET.me; m.p.n = this.P.find(p => p.me)?.nm || NET.nick || 'You'; this.fresh(); this.sync(1); NET.put({ t: 'arena', in: 1 }); }
  detach(quiet) { const m = this.m; if (!m) return; this.m = null; if (m.mode !== 'watch') m.sit(false); for (const p of m.peers) m.remove(p); m.peers = []; m.net = null; this.loose(m); m.p.id = 'me'; m.cut(); m.crew(m.spec ? 10 : 9); m.teams(); m.phase = 'play'; m.all = m.list(); if (!quiet) NET.put({ t: 'arena', in: 0 }); }
  loose(m = this.m) { for (const k of 'AB') { const f = m.fl[k]; if (f.st === 'carry' && !f.by) { f.st = 'drop'; f.t = 25; } } } // a carrier who left while somebody else kept the score
  stop() { this.detach(1); }
  // who is in the arena gets it straight away, or by way of the host if there is no direct line
  cast(k, o) { const ids = this.P.filter(p => !p.me && p.a).map(p => p.id); if (!ids.length || !NET.links) return; const rest = this.links.send(k, ids, JSON.stringify(o)); if (rest.length && (k === 'e' || this.no % SLOW === 0 || o.h)) NET.put({ ...o, to: rest }); }
  ping(id) { const l = this.links?.L.get(id); return l?.ok ? Math.max(1, Math.round(l.ms)) + '' : 'via the host'; }
  get bots() { const c = this.cfg, n = this.m.peers.length + (this.m.spec ? 0 : 1); return c.vs && MODES[c.m][3] !== 'dm' && n ? Math.max(1, Math.min(c.bt || n, 16 - n)) : Math.max(0, c.size - n); } // how many bots the match needs now
  fresh() { const m = this.m, c = this.cfg; if (!m || !c) return; m.sit(this.spec); m.level = c.lvl; for (const q of m.peers) q.team = this.team(q.id); this.first = 1; m.setup(MODES[c.m][3], c.ig, c.size, this.team(NET.me), lawOf(c)); this.first = 0; this.quiet = 1; this.gated(); }
  newRound() { if (this.host && this.m && !this.first) { this.set({ next: 1 }); this.cfg = { ...this.cfg, r: this.cfg.r + 1 }; } }
  seats(t) { return this.P.filter(p => !p.w && (!t || p.tm === t)).map(p => p.id).sort(); } // who gets which starting place in a new round, the same list on every computer
  get turn() { return this.cfg.r + (this.host && !this.first ? 1 : 0); } // the number of the round that starts now: the host counts it only after placing everybody
  sync(quiet) { // people who came or went, or changed between playing and watching
    const m = this.m; if (!m) return; const P = this.P.filter(p => !p.me && p.a && !p.w), ids = new Set(P.map(p => p.id)); let ch = 0; if (!!m.spec !== this.spec) { m.sit(this.spec); ch = 1; } for (const q of [...m.peers]) if (!ids.has(q.id)) { m.remove(q); m.peers.splice(m.peers.indexOf(q), 1); m.cb('note', `${q.n} ${this.P.find(p => p.id === q.id)?.w ? 'is watching now' : 'left'}`); ch = 1; }
    for (const p of P) { let q = m.peers.find(o => o.id === p.id); const t = m.game === 'dm' ? 'C' : p.tm; if (q && q.fid !== FIGHT[p.f]) { m.remove(q); m.peers.splice(m.peers.indexOf(q), 1); q = null; } if (!q) { q = { id: p.id, n: p.nm, team: t, p: V(0, -500, 0), v: V(), yaw: 0, pitch: 0, hp: 100, ar: 0, k: 0, de: 0, sc: 0, cap: 0, dead: 0, cd: 0, g: true, air: 0, wp: 'verdict', mag: 0, human: 1, far: 1, gone: 1, fid: FIGHT[p.f] }; loadFighter(q.fid, 1); m.body(q); m.peers.push(q); m.cb('note', `${q.n} joined`); ch = 1; } if (q.n !== p.nm) { m.cb('note', `${q.n} is now called ${p.nm}`); q.n = p.nm; } if (q.team !== t) { q.team = t; q.a.tint(t); } }
    m.p.n = this.P.find(p => p.me)?.nm || m.p.n; const mine = this.team(NET.me); if (!m.spec && m.game !== 'dm' && m.p.team !== mine) { m.p.team = mine; m.tintHands(); for (const k of 'AB') if (m.fl[k].by === m.p && this.host) m.drop(k); if (m.mode === 'play' || m.mode === 'auto') m.spawn(); } if (ch) { if (this.host) { const had = new Set(m.bots); m.crew(this.bots); m.teams(); for (const b of m.bots) if (!had.has(b)) m.place(b); } m.all = m.list(); } m.label(); if (!quiet && m.mode !== 'menu' && !!m.spec !== (m.mode === 'watch')) m.cb('seat');
  }
  who(id) { const m = this.m; return id === m.p.id ? m.p : m.all.find(b => b.id === id); }
  mine(t) { return !!t.me || (this.host && !!t.bot); }
  // --- moments: a shot, a hit, a death. Sent once, right after the picture in which they happened; the connection keeps them in order
  ev(b, k, a = []) {
    if (!this.mine(b)) return; const Q = this.q; if (k === 's') { const [w, o, d, alt = 0, pow = 0, tight = 0, lock = ''] = a; Q.push([k, b.id, GUN.indexOf(w), ...D3(o), ...N3(d), (alt ? 20 : 0) + (tight ? 40 : 0) + Math.round(pow * 10), lock]); }
    else if (k === 'h') { const l = Q.find(e => e[0] === 'h' && e[1] === b.id && e[2] === a[0] && e[7] === (a[3] || 0)); if (l) l[3] += Math.round(a[1]); else Q.push([k, b.id, a[0], Math.round(a[1]), ...D3(a[2] || V()), a[3] || 0]); } else if (k === 'd') Q.push([k, b.id, a[0], ...D3(a[1]), a[2]]); else Q.push([k, b.id, ...a]);
  }
  tick() { const m = this.m; if (m.all.length !== (m.spec ? 0 : 1) + m.bots.length + m.peers.length) m.all = m.list(); }
  pack(b) { return [R2(b.p.x), R2(b.p.y), R2(b.p.z), R2(b.yaw % TAU), R2(b.pitch || 0), Math.round(b.v.x * 10) / 10, Math.round(b.v.y * 10) / 10, Math.round(b.v.z * 10) / 10, Math.max(0, Math.round(b.hp)), Math.round(b.ar || 0), GUN.indexOf(b.wp), (b.dead ? 1 : 0) + (b.g ? 2 : 0) + (b.team === 'B' ? 4 : 0)]; }
  send(dt) {
    if (this.q.length) { for (let i = 0; i < this.q.length; i += 150) this.cast('e', { t: 'e', e: this.q.slice(i, i + 150) }); this.q = []; } this.acc += dt; this.acc2 += dt; if (this.acc < RATE) return; this.acc = Math.min(this.acc - RATE, RATE); const m = this.m; if (m.spec && !this.host) return; const o = { t: 's', n: ++this.no, s: this.pack(m.p) };
    if (this.host) { if (this.no % 30 === 1) NET.put({ t: 'beat' }); o.r = this.cfg.r; o.b = m.bots.map(b => this.pack(b)); if (this.acc2 >= SCORE) { this.acc2 = 0; const s = m.as, S = {}, F = k => { const f = m.fl[k]; return [f.st, ...D3(f.p), f.by?.id || '']; }; for (const b of m.all) S[b.id] = [b.k, b.de, b.cap, b.sc]; o.h = { t: R2(m.clock), mt: R2(m.mt), ph: m.phase, w: String(m.win ?? ''), sc: [m.score.A, m.score.B], as: [s.round, s.atk, s.stage, R3(s.prog), s.v.map(R3), s.first ? [s.first.done ? 1 : 0, s.first.st, Math.round(s.first.t)] : 0, s.busy || 0, s.it ? [s.it.st === 'in' ? 'drop' : s.it.st, ...D3(s.it.p), s.it.by?.id || '', s.it.st === 'in' ? 1 : 0] : 0 /* older versions do not know 'in': for them it lies there */], fl: [F('A'), F('B')], ro: [m.rn, m.last, m.champ, m.wins, m.ot, m.extra, m.end > 0 ? R2(m.end) : 0], vo: m.phase === 'vote' ? [m.cand, m.votes] : undefined, fm: m.phase === 'film' ? m.film?.done ? 1 : 0 : undefined, it: m.items.map(i => i.on ? 'z' : Math.min(34, Math.ceil(i.t / 3)).toString(36)).join(''), k: S }; } } this.cast('s', o);
  }
  state(d) { const m = this.m, n = num(d.n, 0, 1e12); if (!m || n <= (this.seen[d.i] || 0)) return; this.seen[d.i] = n;  const q = m.peers.find(o => o.id === d.i); if (q && Array.isArray(d.s)) this.hear(q, d.s); if (this.host || d.i !== this.boss || num(d.r, 0, 1e9) !== this.cfg.r) return; if (Array.isArray(d.b)) { const B = d.b.slice(0, 16); if (m.bots.length !== B.length) m.crew(B.length); B.forEach((s, i) => { if (Array.isArray(s)) this.hear(m.bots[i], s); }); } if (d.h) this.world(d.h); }
  news(d) { if (!this.m || !Array.isArray(d.e)) return; for (const e of d.e.slice(0, 200)) if (Array.isArray(e)) this.moment([0, ...e], d.i, d.i === this.boss); }
  moment(e, from, boss) { // somebody else's news. They may speak for themselves; only the host may speak for bots
    const m = this.m, [, k, id] = e, b = this.who(id); if (k === 'v') { if (this.host && id === from) m.ballot(from, num(e[3], -1, 9, -1) | 0); return; } /* a vote, also from somebody who watches */ if (k === 'b' && boss) return m.first(this.who(e[3]), this.who(e[4])); /* also from a host who only watches */ if (!b || b.me || !(id === from || (boss && b.bot))) return; if (k === 's') { const w = GUN[num(e[3], -1, GUN.length - 1)] || 'verdict', am = num(e[10], 0, 70) | 0, o = VEC(e.slice(4, 7)), d = VEC(e.slice(7, 10)); if (d.lengthSq() < .2) return; m.ghost(b, w, o, d.normalize(), am % 40 >= 20 ? 1 : 0, (am % 20) / 10, am >= 40 ? 1 : 0, e[11] ? this.who(e[11]) || null : null); }
    if (k === 'g') { const q = m.bell(b), f = num(e[3], 0, 2) | 0; if (!q) return; const P = VEC(e.slice(4, 7)); q.p.copy(P); if (f === 2) q.burst(); else { const d = VEC(e.slice(7, 10)); if (d.lengthSq() > .2) { q.aim = d.normalize(); q.v.copy(q.aim).multiplyScalar(WS.tocsin.alt.v); } } }
    if (k === 'z') { const o = this.who(e[3]), q = o && m.foe(b, o) && m.bell(o); if (q) q.fizzle(); } if (k === 'f' && this.host) for (const c of 'AB') if (m.fl[c].by === b) m.drop(c);
    if (k === 'h') { const n = num(e[4], 0, 999), d = VEC(e.slice(5, 8)); if (/^brk\d$/.test(e[3])) { if (this.host) m.crack(Math.min(n, 400), +e[3][3]); return; } const t = this.who(e[3]); if (t && this.mine(t) && m.hits(b, t)) m.wound(t, n, d, b, num(e[8], 0, 4) | 0); }
    if (k === 'd') { const by = this.who(e[3]) || (e[3] === 'powder' ? POWDER : e[3] ? NOBODY : null); m.down(b, by, VEC(e.slice(4, 7)), e[7] ? 99 : 20, 1); } if (k === 'p') { const it = m.items[num(e[3], 0, 999) | 0]; if (it && it.on && !m.stays(it.k)) m.showItem(it, false); }
  }
  hear(q, s) { const f = num(s[11], 0, 7) | 0, P = VEC(s), first = q.gone; q.gone = 0; q.to = P; q.age = 0; q.tv = V(num(s[5], -80, 80), num(s[6], -80, 80), num(s[7], -80, 80)); q.ty = num(s[3], -7, 7); q.pitch = num(s[4], -2, 2); q.hp = num(s[8], 0, MORE); q.ar = num(s[9], 0, 150); q.g = !!(f & 2); const w = GUN[num(s[10], -1, GUN.length - 1)] || 'verdict'; if (w !== q.wp) { q.wp = w; q.a?.arm(w); } if (first || q.p.distanceToSquared(P) > 36) { q.p.copy(P); q.yaw = q.ty; } if (!(f & 1) && q.dead) { q.dead = 0; q.down = 0; if (q.a) { q.a.o.visible = true; q.a.die = null; } q.p.copy(P); q.yaw = q.ty; if (!(this.m.w?.view === 'eyes' && this.m.w.who === q)) this.m.fx.blastIn(q.p, TEAM[q.team]); } else if ((f & 1) && !q.dead) { q.late = (q.late || 0) + 1; if (q.late > 15) { q.dead = 1; q.a.o.visible = false; } } if (!(f & 1)) q.late = 0; if (q.bot) { const t = this.m.game === 'dm' ? 'C' : f & 4 ? 'B' : 'A'; if (q.team !== t) { q.team = t; q.a.tint(t); } } }
  drive(q, dt) { const m = this.m; if (q.gone || !q.to) { q.a.o.visible = false; q.bl.visible = false; return; } if (q.dead) return m.lie(q, dt); q.age += dt; q.v.lerp(q.tv, Math.min(1, dt * 14)); q.air = q.g ? 0 : (q.air || 0) + dt; const a = Math.min(.14, q.age), k = 1 - Math.exp(-dt * 16); q.p.x += (q.to.x + q.tv.x * a - q.p.x) * k; q.p.y += (q.to.y + q.tv.y * a - q.p.y) * k; q.p.z += (q.to.z + q.tv.z * a - q.p.z) * k; const d = q.ty - q.yaw; q.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; m.show(q, dt); }
  world(h) { // what the host says about bots, score, flags, things and the clock
    const m = this.m; m.clock = num(h.t, 0, 9999); const mt = num(h.mt, 0, 1e7); m.mt = Math.abs(mt - m.mt) > 1 ? mt : m.mt + (mt - m.mt) * .1; const ph = ['end', 'film', 'vote'].includes(h.ph) ? h.ph : this.gate ? 'ready' : 'play';
    if (Array.isArray(h.ro)) { const [rn, la, ch, wi, ot, ex, en] = h.ro, was = m.ot; m.rn = num(rn, 0, 99) | 0; m.last = la ? 1 : 0; m.champ = txt(ch, 20); m.wins = {}; if (wi && typeof wi === 'object') for (const k of Object.keys(wi).slice(0, 40)) m.wins[k] = num(wi[k], 0, 9) | 0; m.ot = ot ? 1 : 0; m.extra = ex ? 1 : 0; m.end = num(en, 0, 60); if (m.ot && !was && !this.quiet) m.cb('sudden'); }
    if (Array.isArray(h.vo)) { m.cand = arenasOf(h.vo[0]).slice(0, 6); m.votes = {}; const v = h.vo[1]; if (v && typeof v === 'object') for (const k of Object.keys(v).slice(0, 40)) m.votes[k] = num(v[k], 0, 5) | 0; }
    if (ph !== m.phase) { m.phase = ph; if (ph === 'film') m.reel(!!h.fm); if (ph === 'play' || ph === 'ready') m.cut(); if (ph === 'end') { m.win = txt(h.w, 20); m.cb('end', m.win); } if (ph === 'vote') m.cb('vote'); } let won = ''; const q0 = this.quiet; this.quiet = 0; /* the first word after we came in is not news */ const old = m.score, sc = [num(h.sc?.[0], -999, 999), num(h.sc?.[1], -999, 999)]; m.score = { A: sc[0], B: sc[1] }; if (m.game === 'ctf' && !q0) for (const k of 'AB') if (m.score[k] > old[k]) { m.news(other(k), 'cap', m.all.find(b => num(h.k?.[b.id]?.[2], 0, 99) > b.cap)); won = k; } if (m.game === 'asl' && !q0 && m.score[m.as.atk] > old[m.as.atk]) { const t = m.obj().t; if (t === 'carry') m.bang(); if (t === 'break') m.brks.forEach((q, i) => q.dead || m.gone(i)); m.cb('ev', t === 'break' || t === 'carry' ? 'alarm' : 'point'); }
    if (h.k && typeof h.k === 'object') for (const b of m.all) { const v = h.k[b.id]; if (Array.isArray(v)) { b.k = num(v[0], 0, 9999); b.de = num(v[1], 0, 9999); b.cap = num(v[2], 0, 99); b.sc = num(v[3], -999, 9999) | 0; } }
    if (Array.isArray(h.fl)) for (const [i, k] of [[0, 'A'], [1, 'B']]) { const v = h.fl[i], f = m.fl[k]; if (!Array.isArray(v)) continue; const st = ['home', 'carry', 'drop'].includes(v[0]) ? v[0] : 'home', by = v[4] ? this.who(v[4]) : null; if (st === 'carry' && !by) continue; if (st !== f.st) { if (!q0) { if (st === 'carry') m.news(k, 'take', by); if (st === 'drop') m.news(k, 'drop', f.by); if (st === 'home' && won !== other(k)) m.news(k, 'ret'); } if (st === 'drop') f.t = 25; } f.st = st; f.by = by; if (st !== 'carry') f.p.copy(VEC(v.slice(1, 4))); }
    if (m.game === 'asl' && Array.isArray(h.as)) { const s = m.as, [r, a, st, pr, vs, fi, bz, th] = h.as, rd = num(r, 1, 2) | 0, sg = num(st, 0, m.stages.length - 1) | 0; s.busy = num(bz, 0, 2); s.first = Array.isArray(fi) ? { done: !!fi[0], st: num(fi[1], 0, 9), t: num(fi[2], 0, 999) } : null; const sw = rd !== s.round; if (sw || sg !== s.stage || s.atk !== a) { s.round = rd; s.atk = a === 'B' ? 'B' : 'A'; s.stage = sg; m.stage(); if (sw && rd === 2) { m.cb('swap', s.first || {}); if (m.mode !== 'menu') m.spawn(); } else m.cb('note', `Next: ${m.obj().n.toLowerCase()}`); } m.told(vs, th, num(pr, 0, 1), q0, i => this.who(i)); }
    if (!m.insta && typeof h.it === 'string') m.items.forEach((it, i) => { const c = h.it[i]; if (c === undefined) return; const on = c === 'z'; if (on !== it.on && !(it.on === false && on && (it.wt = (it.wt || 0) + 1) < 4)) { it.wt = 0; m.showItem(it, on); if (!on) it.t = parseInt(c, 36) * 3 || 1; } });
  }
}
