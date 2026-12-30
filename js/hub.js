// The lobby. It runs in the page of whoever hosts: who is in, the teams, and whose page runs the bots and the score. It is not on a server.
const HUB = (() => {
  const WAIT = 30000, THREE = 3000; // milliseconds: how long the others wait for somebody who does not press ready, and 3, 2, 1
  const clamp = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }, nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => typeof v === 'number' && Number.isFinite(v)), str = (s, n) => typeof s === 'string' ? txt(s, n) : '';
  const TOP = () => MODES.length - 1, sidesOf = c => MODES[c.m][3] === 'tdm' && !versus(c) ? SIDES.slice(0, c.tn) : 'AB', config = (o, old = {}) => ({ name: str(o.name ?? old.name, 40) || 'Match', m: clamp(o.m ?? old.m, 0, TOP(), 0), map: clamp(o.map ?? old.map, 0, 999, 0), ig: !!(o.ig ?? old.ig), lvl: clamp(o.lvl ?? old.lvl, 0, LEVEL.length - 1, 3), size: clamp(o.size ?? old.size, 2, 16, 10), lim: clamp(o.lim ?? (o.m === undefined || o.m === old.m ? old.lim : undefined), 0, 300, GOAL[MODES[clamp(o.m ?? old.m, 0, TOP(), 0)][3]]), min: clamp(o.min ?? old.min, 0, 60, LAW.min), ff: !!(o.ff ?? old.ff ?? LAW.ff), gl: !!(o.gl ?? old.gl ?? LAW.glow), tod: clamp(o.tod ?? old.tod, 0, 4, 0), wx: clamp(o.wx ?? old.wx, 0, 6, 0), vs: !!(o.vs ?? old.vs), bt: clamp(o.bt ?? old.bt, 0, 14, 0), ...lawFix(o, old), ls: arenasOf(o.ls ?? old.ls), mixed: !!(o.mixed ?? old.mixed), only: !!(o.only ?? old.only) }), versus = c => c.vs && !SOLO(MODES[c.m][3]); // vs: humans versus bots, everybody on the red team. bt: how many bots, 0 is as many as there are humans
  const DO = {
    me(c, m) { c.name = called(this.who, c, m.nm); if (m.f !== undefined) c.f = clamp(m.f, 0, 31, 0); this.tell(); },
    set(c, m) { // the host changes or starts the match
      if ((c.id !== this.host && c.id !== this.me) || !m.cfg || typeof m.cfg !== 'object') return; const o = m.cfg, was = this.cfg; this.cfg = config(o, was); this.fit(); if (versus(this.cfg)) for (const p of this.who.values()) p.team = 'A'; else if (versus(was)) [...this.who.values()].filter(p => !p.watch).forEach((p, i) => p.team = i % 2 ? 'B' : 'A'); { const L = sidesOf(this.cfg); for (const p of this.who.values()) if (!L.includes(p.team)) p.team = this.few(p); } const off = !this.on; if (o.on) this.on = true;
      const old = this.round, to = this.cfg.map !== was.map; if (to) for (const p of this.who.values()) p.arena = false; if (o.next || ['m', 'map', 'ig', 'size', 'lim', 'min', 'ff', 'push', 'gl', 'vs', 'bt', 'rd', 'sd', 'stay', 'gaff', 'atk', 'turns', 'more', 'fall', 'feign', 'hard', 'spd', 'tn', 'power', ...MUTA].some(k => this.cfg[k] !== was[k])) { this.round++; for (const w of [true, false]) for (const p of this.who.values()) if (p.want === w) { p.want = undefined; this.seat(p, w); } } this.beat = Date.now() + 60000; if (this.on && (off || to)) this.open(); else if (this.on && this.round !== old && this.gate?.s !== 1) this.three(1); else this.tell(); this.check();
    },
    // play or watch. Before the match starts you can change your mind as often as you like; once it is on, it counts from the next round
    watch(c, m) { const w = !!m.w; if (!this.on) this.seat(c, w); else c.want = w === c.watch ? undefined : w; this.tell(); this.check(); },
    team(c, m) { const L = sidesOf(this.cfg), w = typeof m.w === 'string' && m.w.length === 1 && L.includes(m.w) ? m.w : 'A'; if (c.watch || c.team === w || versus(this.cfg)) return; if (this.count(w, c) >= Math.ceil(this.cfg.size / L.length)) return c.send?.({ t: 'no', why: 'team' }); c.team = w; this.tell(); },
    arena(c, m) { if (c.arena === !!m.in) return; c.arena = !!m.in; c.out = !c.arena; if (c.arena && this.host === c.id) this.beat = Date.now() + 8000; if (!c.arena && this.on && this.host === c.id && [...this.who.values()].some(o => o !== c && o.arena)) this.next(c); this.tell(); this.check(); },
    // before the start: how far somebody is with loading, who is ready, and the host who does not want to wait
    load(c, m) { c.ld = clamp(m.p, 0, 99, 0); if (m.bad) c.out = true; if (this.gate?.s === 1) { this.tell(); this.check(); } },
    rdy(c) { if (this.gate?.s !== 1 || c.ok || c.watch || !c.arena) return; c.ok = true; this.tell(); this.check(); },
    begin(c) { if ((c.id === this.host || c.id === this.me) && this.gate?.s === 1) this.three(); },
    again(c) { if (c.id === this.host && this.on && !this.gate) this.three(1); },
    beat(c) { if (this.host === c.id) this.beat = Math.max(this.beat, Date.now()); },
    // a line of text: to everybody, or only to your own team. Who gets it is decided here, and the name is the one the lobby knows
    say(c, m) {
      const s = str(m.s, 100), now = Date.now(); if (!s) return; c.said = (c.said || []).filter(t => now - t < 5000); if (c.said.length >= 4) return c.send?.({ t: 'no', why: 'fast' }); c.said.push(now);
      const mine = this.ring(c), a = m.a || !this.on || !mine ? 1 : 0; for (const o of this.who.values()) if (a || this.ring(o) === mine) o.send?.({ t: 'say', i: c.id, a, s });
    },
    typ(c, m) { const mine = this.ring(c); if (this.on && mine) for (const o of this.who.values()) if (o !== c && this.ring(o) === mine) o.send?.({ t: 'typ', i: c.id, on: m.on ? 1 : 0 }); },
    sig(c, m) { const o = this.who.get(m.to); if (o && o !== c && m.d && typeof m.d === 'object') o.send?.({ t: 'sig', i: c.id, d: m.d }); },
    s(c, m) { if (!nums(m.s, 14)) return; const o = { t: 's', i: c.id, n: m.n, s: m.s }; if (this.host === c.id) { o.r = m.r; if (Array.isArray(m.b) && m.b.length <= 16 && m.b.every(b => nums(b, 14))) o.b = m.b; if (m.h && typeof m.h === 'object') o.h = m.h; } this.pass(c, m, o); },
    e(c, m) { if (Array.isArray(m.e) && m.e.length < 200) this.pass(c, m, { t: 'e', i: c.id, e: m.e }); }
  };
  // no two players with the same name: the second Geert becomes Geert 2
  const called = (who, c, nm) => { const had = new Set([...who.values()].filter(o => o !== c).map(o => (o.name || '').toLowerCase())), free = s => !had.has(s.toLowerCase()), n = str(nm, 16); let k = 2, s = n; if (!n) { if (/^Player \d+$/.test(c.name) && free(c.name)) return c.name; for (k = c.no; !free(s = `Player ${k}`); k++); return s; } for (; !free(s); k++) s = `${txt(n, 13)} ${k}`; return s; };
  return class {
    constructor(me, cfg, was) { // was: a match that goes on after its host left: { on, r, P }
      this.me = this.host = me; this.cfg = config(cfg); this.who = new Map(); this.fit(); this.on = !!was?.on; this.round = clamp(was?.r, 1, 1e9, 1); this.beat = Date.now() + 8000; this.no = 0;
      for (const p of was?.P || []) this.who.set(p.id, { id: p.id, no: ++this.no, name: p.nm, f: p.f, team: p.tm, watch: !!p.w, want: p.nx, arena: p.a, ok: !!p.rd, ld: p.ld, send: null, till: Date.now() + 20000, quota: 300 }); this.gate = was?.g ? { s: 1, till: 0 } : null; this.timer = setInterval(() => this.second(), 1000);
    }
    stop() { clearInterval(this.timer); clearTimeout(this.t3); this.who.clear(); }
    // The start of a match, as in the tournaments of UT99. gate.s 1: everybody loads the arena and presses ready. 2: 3, 2, 1. null: the match is on.
    // Once everybody has loaded, the others wait WAIT at most for somebody who does not press. A new round in the same arena only counts down
    open() { for (const c of this.who.values()) { c.ok = c.out = false; c.ld = 0; } this.gate = { s: 1, till: 0 }; this.tell(); }
    three(bare) { if (bare) for (const c of this.who.values()) c.ok = false; this.gate = { s: 2, till: Date.now() + THREE }; clearTimeout(this.t3); this.t3 = setTimeout(() => this.check(), THREE + 5); this.tell(); }
    check() {
      const g = this.gate, now = Date.now(); if (!g) return; if (g.s === 2) { if (now >= g.till) { this.gate = null; this.tell(); } return; }
      const l = [...this.who.values()].filter(c => c.send && !c.out && (!c.watch || c.id === this.host)); if (!l.length || g.till && now >= g.till) return l.length ? this.three() : undefined; // people who only watch are not waited for, except the host, who runs the match
      if (l.some(c => !c.arena)) return; if (l.every(c => c.watch || c.ok)) this.three(); else if (!g.till) { g.till = now + WAIT; this.tell(); }
    }
    ring(c) { return circle({ on: this.on, m: this.cfg.m }, { w: c.watch, tm: c.team }); }
    get room() { const c = this.cfg; return !versus(c) ? c.size : c.bt ? c.size - c.bt : c.size >> 1; } // how many people fit in
    fit() { const c = this.cfg, n = this.players(); if (!versus(c)) c.size = Math.max(c.size, n + n % 2); else { if (c.bt) c.bt = Math.max(1, Math.min(c.bt, 16 - n, 14)); c.size = Math.min(16, Math.max(c.size, c.bt ? c.bt + Math.max(2, n) : n * 2)); } } // nobody who is in falls out because of a change
    count(t, but) { let n = 0; for (const c of this.who.values()) if (c !== but && !c.watch && c.team === t) n++; return n; }
    few(but) { return versus(this.cfg) ? 'A' : [...sidesOf(this.cfg)].reduce((a, b) => this.count(b, but) < this.count(a, but) ? b : a); } // the team with the fewest people
    watchers() { let n = 0; for (const c of this.who.values()) if (c.watch) n++; return n; } players() { return this.who.size - this.watchers(); }
    seat(c, w) { // a chair beside the match, or a place in it
      if (c.watch === w) return; if (w ? this.watchers() >= SEATS : this.players() >= this.room) return c.send?.({ t: 'no', why: w ? 'seats' : 'size' }); if (!w) c.team = this.few(c); c.watch = w; this.fit();
    }
    hi(id, m, send) { // a player whose line is open says hello
      let c = this.who.get(id); if (!c) { const w = !!m.w; if (w ? this.watchers() >= SEATS : this.players() >= this.room) { send({ t: 'no', why: w ? 'seats' : 'size' }); return false; } c = { id, no: ++this.no, watch: w, team: this.few(), arena: false, quota: 300 }; this.who.set(id, c); }
      c.send = send; c.till = 0; c.name = called(this.who, c, m.nm); c.f = clamp(m.f, 0, 31, 0); if (m.ar !== undefined) c.arena = !!m.ar; this.tell(); return true;
    }
    hold(id) { const c = this.who.get(id); if (!c) return; c.send = null; c.till = Date.now() + 9000; } // the line broke: maybe they come back over the server
    gone(id) { if (!this.who.delete(id)) return; if (this.host === id) this.next(); this.tell(); this.check(); }
    next(not) { const l = [...this.who.values()].filter(c => c !== not && c.send), n = l.find(c => c.arena) || l[0]; if (!n || n.id === this.host) return; this.host = n.id; this.beat = Date.now(); }
    tell() { const g = this.gate, s = { t: 'room', g: g ? { s: g.s, l: g.till ? Math.max(1, g.till - Date.now()) : 0 } : undefined, cfg: { ...this.cfg, on: this.on ? 1 : 0, r: this.round }, host: this.host, p: [...this.who.values()].map(c => ({ id: c.id, nm: c.name, f: c.f, tm: c.team, a: c.arena ? 1 : 0, rd: c.ok ? 1 : 0, rl: NET.links?.L.get(c.id)?.rl, ld: c.arena ? 100 : c.ld || 0, w: c.watch ? 1 : 0, nx: c.want === undefined ? undefined : c.want ? 1 : 0 })) }; for (const c of this.who.values()) c.send?.(s); }
    second() { this.check(); const now = Date.now(); for (const c of [...this.who.values()]) { c.quota = 300; if (c.till && now > c.till) this.gone(c.id); } if (this.on && now - this.beat > 7000 && [...this.who.values()].some(c => c.arena && c.id !== this.host)) { this.next(this.who.get(this.host)); this.tell(); } }
    got(id, m) { const c = this.who.get(id); if (!c || (id !== this.me && --c.quota < 0) || !Object.hasOwn(DO, m.t)) return; try { DO[m.t].call(this, c, m); } catch (e) { console.warn(e); } }
    pass(c, m, o) { if (Array.isArray(m.to)) for (const id of new Set(m.to.slice(0, 16 + SEATS))) { const t = this.who.get(id); if (t && t !== c) t.send?.(o); } }
  };
})();
