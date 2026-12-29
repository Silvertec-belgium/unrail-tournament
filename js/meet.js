// Finding each other over an invite server (server/worker.js in the repository): one link for everybody, the list of public matches, a code or a private match.
// The server only passes on the invite and the reply that link.js makes. After that the pages are connected straight to each other, as always. Without a server everything works by hand.
const HOME_SERVER = 'unrail.silvertec-belgium.workers.dev'; // the address of the standard server. There is no key or password behind it. Empty: a version of the game without one
const PAGE = 'https://silvertec-belgium.github.io/unrail-tournament/'; // where an invite link of a downloaded copy goes
const MEET = {
  own: [], pick: 0, kind: 'pub', pw: '', ask: false, tk: '', H: null, J: null, next: null, eyes: new Map(), draw() { }, ui() { }, // door.js fills in the last two
  saved() { return { own: this.own, pick: this.pick, kind: this.kind, pw: this.pw, ask: this.ask, tk: this.tk }; },
  load(o) {
    if (!o || typeof o !== 'object') return; if (Array.isArray(o.own)) this.own = o.own.slice(0, 12).map(s => ({ n: txt(s?.n, 24), u: this.addr(s?.u) })).filter(s => s.u); this.pick = num(o.pick, 0, this.own.length) | 0; if (['pub', 'code', 'priv'].includes(o.kind)) this.kind = o.kind; this.pw = txt(o.pw, 24); this.ask = !!o.ask; if (/^[a-z0-9]{24}$/.test(o.tk)) this.tk = o.tk;
  },
  // --- servers
  get all() { return [{ n: 'Standard server', u: HOME_SERVER, std: 1 }, ...this.own, { n: 'Your network', u: this.lan, lan: 1 }].filter(s => s.u); },
  // the game as a program (app/ in the repository) is also an invite server for the own network. It takes over when the chosen server does not answer
  lan: '', at: [],
  // browsers hide the address on the home network. Our own program knows it, and tells it only to players on that network
  get ips() { return this.lan && (this.H ? this.H.u : this.via) === this.lan ? this.at : []; },
  async near() {
    if (location.protocol !== 'http:') return; const u = location.host; try { const o = await (await fetch('/v1/hello', { signal: AbortSignal.timeout(3000), cache: 'no-store' })).json(); if (o?.game !== 'unrail' || !o.lan) return; this.lan = u; if (Array.isArray(o.home)) this.at = o.home.filter(a => /^\d{1,3}(\.\d{1,3}){3}$/.test(a)).slice(0, 4); } catch { return; }
    const stay = () => this.dial(u, 'app', m => ['cut', 'down', 'no'].includes(m.t) && setTimeout(stay, 3000)); stay(); this.draw();
  },
  get server() { return this.pick ? this.own[this.pick - 1] : HOME_SERVER ? this.all[0] : this.lan ? this.all.at(-1) : null; },
  named(u) { return this.all.find(s => s.u === u)?.n || u; },
  addr(s) { const m = /^(?:(?:wss?|https?):\/\/)?([a-z0-9](?:[a-z0-9.-]{0,120}[a-z0-9])?(?::\d{2,5})?)(?:\/.*)?$/i.exec(String(s ?? '').trim()); return m ? m[1].toLowerCase() : ''; },
  // a server in a link of somebody else has to be an ordinary place on the internet: not a number, not this computer, nothing at home
  far(u) { return /^([a-z0-9-]+\.)+[a-z]{2,24}(:\d{2,5})?$/.test(u) && !/\.(local|localhost|internal|intranet|lan|home|corp|private|arpa|test|invalid)(:\d+)?$/.test(u); },
  url(u, p, web) { const here = u === this.lan || /^(localhost|127\.0\.0\.1)(:|$)/.test(u); return `${web ? 'http' : 'ws'}${here ? '' : 's'}://${u}/v1/${p}`; },
  async test(u) { try { const r = await fetch(this.url(u, 'hello', 1), { signal: AbortSignal.timeout(7000), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }), o = await r.json(); return o?.game === 'unrail'; } catch { return false; } },
  // a line to a server. on(message) hears everything; "down" means that it never answered, "cut" that it stopped
  dial(u, path, on) {
    let w, t, up = 0, end = 0; const l = { say: o => { try { if (w.readyState !== 1) return false; w.send(JSON.stringify(o)); return true; } catch { return false; } }, stop() { end = 1; clearInterval(t); clearTimeout(slow); try { w.close(); } catch { } }, get up() { return !end && w.readyState === 1; } }, off = why => { if (end) return; l.stop(); on({ t: why }); }, slow = setTimeout(() => up || off('down'), this.lan && u !== this.lan ? 4000 : 9000);
    try { w = new WebSocket(this.url(u, path)); } catch { setTimeout(() => off('down')); return l; } w.onopen = () => { up = 1; t = setInterval(() => { try { w.send('p'); } catch { } }, 45000); }; w.onclose = () => off(up ? 'cut' : 'down');
    w.onmessage = e => { if (end || typeof e.data !== 'string' || e.data.length > 6e5 || e.data === 'q') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'no') l.stop(); on(m); }; return l;
  },
  // what a server says about a match, checked: null if it makes no sense
  facts(o) {
    if (!o || typeof o !== 'object') return null; const m = num(o.m, 0, 9) | 0, map = num(o.map, 0, 999) | 0; if (!MODES[m] || !MI[map]?.g.includes(MODES[m][3])) return null;
    return { name: txt(o.name, 40) || 'Match', nick: txt(o.nick, 16) || 'Player', m, map, ig: !!o.ig, vs: !!o.vs, lim: num(o.lim, 0, 100) | 0, min: num(o.min, 0, 60) | 0, n: num(o.n, 0, 64) | 0, max: num(o.max, 0, 64) | 0, w: num(o.w, 0, 64) | 0, on: !!o.on };
  },
  // a sign by which a lobby knows somebody who was removed. It is another one for every lobby, so nobody can follow you with it
  async tok(u, id) { if (!this.tk) { this.tk = word(24); save(); } try { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${this.tk} ${u} ${id}`))); return [...h].slice(0, 8).map(v => v.toString(16).padStart(2, '0')).join(''); } catch { return word(16); } },
  get v() { return CARD.slice(0, -1); },

  // --- the link
  link(h = this.H) { if (h?.code && h.u === this.lan) return `http://${/^localhost|^127/.test(this.lan) && this.at?.[0] ? this.at[0] + ':' + this.lan.split(':')[1] : this.lan}/#join/${h.id}-${h.code}@${this.at?.[0] || 'localhost'}:${this.lan.split(':')[1]}`; const b = /^http/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : PAGE; return h?.code ? `${b}#join/${h.id}-${h.code}${h.u === HOME_SERVER ? '' : '@' + h.u}` : ''; },
  // finds an invite in whatever was pasted
  find(s) { const m = /(?:#join\/|^\s*)([a-z2-9]{5})-?([a-z2-9]{6})(?:@([a-z0-9.:-]{3,130}))?(?![a-z0-9@-])/i.exec(String(s)); if (!m) return null; const u = m[3] ? this.addr(m[3].replace(/[.:-]+$/, '')) : HOME_SERVER; return { id: m[1].toLowerCase(), code: m[2].toLowerCase(), u }; },

  // --- the host
  info() { const h = NET.hub, c = h?.cfg; if (!c) return null; return { name: c.name, nick: h.who.get(h.me)?.name || NET.nick, m: c.m, map: c.map, ig: c.ig ? 1 : 0, vs: c.vs ? 1 : 0, lim: c.lim, min: c.min, n: h.players(), max: h.room, w: h.watchers(), on: h.on ? 1 : 0 }; },
  set() { return { t: 'set', f: this.info(), kind: this.kind, ask: this.ask ? 1 : 0, ...(this.kind === 'code' ? { pw: this.pw } : {}) }; },
  // open the door: a new lobby on the server, or back to the one we had
  start(again) {
    const s = this.server; if (!again) this.halt(); if (!NET.hub || !s) return this.draw(); const h = this.H = again || { u: s.u, st: 'wait', G: new Map(), n: 0, id: '', code: '' }; h.l?.stop(); clearTimeout(h.t); h.st = h.key ? h.st : 'wait'; const mine = () => this.H === h;
    h.l = this.dial(h.u, h.key ? 'host/' + h.id : 'host', m => {
      if (!mine()) return; switch (m.t) {
        case 'open': if (!/^[a-z2-9]{5}$/.test(m.id) || !/^[a-z2-9]{6}$/.test(m.code)) return; Object.assign(h, { id: m.id, code: m.code, key: String(m.key), heir: String(m.heir), st: 'on', n: 0, told: '' }); this.tell(); this.pass(); break;
        case 'code': if (/^[a-z2-9]{6}$/.test(m.code)) h.code = m.code; this.pass(); break; case 'listed': h.full = !m.ok; break;
        case 'new': this.let(h, m); break; case 'ask': if (h.G.size < 40) h.G.set(m.g, { g: m.g, nm: txt(m.nm, 16) || 'Player', w: !!m.w, tok: m.tok, ask: 1 }); if (cur === 'match') call(`${txt(m.nm, 16) || 'Somebody'} wants to join`); break; case 'left': { const g = h.G.get(m.g); if (g && !g.i) h.G.delete(m.g); break; }
        case 'card': this.answer(h, m); break;
        case 'no': case 'down': case 'cut': { const lost = m.t === 'no' && ['gone', 'end', 'again', 'late'].includes(m.why); if (m.why === 'other') { h.st = 'down'; break; } if (m.t === 'down' && !h.key && this.lan && h.u !== this.lan) return this.start({ u: this.lan, st: 'wait', G: new Map(), n: 0, id: '', code: '' }); if (lost) { h.key = ''; h.id = h.code = ''; } h.st = h.key && h.n < 2 ? 'back' : 'down'; if (++h.n < 9) h.t = setTimeout(() => mine() && this.start(h), lost && h.n < 2 ? 200 : Math.min(60000, 1500 * 2 ** h.n)); break; }
      } this.draw();
    }); const say = () => { if (!mine()) return; if (!h.l.up) return void (h.w = setTimeout(say, 40)); h.l.say(h.key ? { t: 'back', key: h.key } : { ...this.set(), t: 'open', v: this.v }); }; clearTimeout(h.w); say(); this.draw();
  },
  halt() { const h = this.H; this.H = null; if (!h) return; clearTimeout(h.t); clearTimeout(h.w); clearTimeout(h.q); if (!h.more) h.l?.say({ t: 'end' }); /* others are still in: the next host goes on with this link */ const l = h.l; setTimeout(() => l?.stop(), 300); },
  // the server hears of a change at most once in two seconds
  tell() { const h = this.H; if (!h) return; if (!NET.hub) return this.halt(); h.more = NET.hub.who.size > 1; this.pass(); if (h.st !== 'on' || h.q) return; const o = this.set(), s = JSON.stringify(o); if (s === h.told) return; h.told = s; h.l.say(o); h.q = setTimeout(() => { h.q = 0; this.tell(); }, 2000); },
  // whoever would take over the lobby gets what is needed to keep the same link
  pass() { const h = this.H, k = NET.hub; if (!h?.key || !k) return; const c = [...k.who.values()].find(c => c.id !== k.me && c.send), s = c && JSON.stringify([c.id, h.heir, h.code, this.kind, this.pw, this.ask]); if (!c || h.to === s) return; h.to = s; c.send({ t: 'srv', u: h.u, id: h.id, code: h.code, key: h.heir, kind: this.kind, pw: this.kind === 'code' ? this.pw : '', ask: this.ask ? 1 : 0 }); },
  got(m) { const u = this.addr(m.u); this.next = u && (this.all.some(s => s.u === u) || this.via === u) && /^[a-z2-9]{5}$/.test(m.id) && /^[a-z2-9]{24}$/.test(m.key) ? { u, id: m.id, code: String(m.code), key: m.key, kind: ['pub', 'code'].includes(m.kind) ? m.kind : 'priv', pw: txt(m.pw, 24), ask: !!m.ask } : null; },
  heir() { const n = this.next; this.next = null; if (!n || !NET.hub) return; this.kind = n.kind; this.pw = n.pw; this.ask = n.ask; this.H = null; this.start({ u: n.u, st: 'back', G: new Map(), n: 0, id: n.id, code: n.code, key: n.key }); },
  async let(h, m) { // somebody may come in: make an invite for them
    const g = h.G.get(m.g) || { g: m.g, nm: txt(m.nm, 16) || 'Player', w: !!m.w, tok: m.tok }; g.ask = 0; h.G.set(m.g, g); const k = NET.hub; if (!k) return; if (g.w ? k.watchers() >= SEATS : k.players() >= k.room) { h.G.delete(g.g); return h.l.say({ t: 'no', g: g.g, why: g.w ? 'seats' : 'size' }); }
    try { const s = await NET.invite(); if (this.H === h) h.l.say({ t: 'card', g: g.g, s }); } catch (e) { console.warn(e); h.l.say({ t: 'no', g: g.g }); h.G.delete(g.g); }
  },
  async answer(h, m) { const g = h.G.get(m.g); if (!g || g.ask || g.i) return; const o = await NET.answer(String(m.s)); if (o.err) h.G.delete(m.g); else g.i = o.i; },
  yes(n, v) { const h = this.H, g = h?.G.get(+n); if (!g?.ask) return; h.l.say({ t: v ? 'yes' : 'no', g: g.g }); if (v) g.ask = 2; else h.G.delete(g.g); this.draw(); },
  get wants() { return this.H && NET.hub ? [...this.H.G.values()].filter(g => g.ask === 1) : []; },
  out(id) { const h = this.H, g = h && [...h.G.values()].find(g => g.i === id); if (g) { h.l.say({ t: 'out', g: g.g, tok: g.tok }); h.G.delete(g.g); } NET.kick(id); },
  fresh() { this.H?.l.say({ t: 'code' }); },

  // --- the guest. st: warn (another server), look, inv (the invitation), code (type the code), in, wait (the host decides), conn, bad
  visit(o) { this.leave(); if (this.lan && /^(localhost|\d+(\.\d+){3}):\d+$/.test(o.u)) o = { ...o, u: this.lan }; /* a match on the own network: our own program knows the way */ if (!o.u) return this.fail({}, 'none'); const j = this.J = { ...o, st: 'look' }; if (!this.all.some(s => s.u === o.u)) { if (!this.far(o.u)) return this.fail(j, 'place'); j.st = 'warn'; return this.draw(); } this.knock(j); },
  trust(keep) { const j = this.J; if (j?.st !== 'warn') return; if (keep && this.own.length < 12) { this.own.push({ n: j.u.slice(0, 24), u: j.u }); save(); } this.knock(j); },
  // straight from the list, without the page of the invitation
  enter(o, w) { this.leave(); const j = this.J = { ...o, st: 'in', go: 1, w }; this.knock(j); },
  leave() { const j = this.J; this.J = null; if (!j) return; clearTimeout(j.t); j.l?.stop(); if (j.card && !NET.game) NET.quit(); },
  fail(j, why, s) { clearTimeout(j.t); j.l?.stop(); if (j.card && !NET.game) NET.quit(); this.J = { ...j, st: 'bad', why, s, l: null, card: 0 }; this.draw(); },
  go(w, pw) { const j = this.J; if (!j) return; j.w = w ?? j.w; j.go = 1; if (pw !== undefined) j.pw = pw; j.st = 'in'; if (j.l?.up) this.beg(j); else this.knock(j); this.draw(); },
  async beg(j) { const tok = await this.tok(j.u, j.id); if (this.J !== j) return; j.l.say({ t: 'in', v: this.v, nm: NET.nick, w: j.w ? 1 : 0, tok, ...(j.code ? { code: j.code } : j.pw !== undefined ? { pw: j.pw } : {}) }); },
  knock(j) {
    if (!j.go) j.st = 'look'; j.l?.stop(); const mine = () => this.J === j; j.l = this.dial(j.u, 'join/' + j.id, async m => {
      if (!mine()) return; switch (m.t) {
        case 'lobby': j.asks = !!m.ask; if (m.v !== this.v) return this.fail(j, 'old'); if (j.go) this.beg(j); else j.l.say({ t: 'look', v: this.v, code: j.code }); return;
        case 'look': j.f = this.facts(m.f); j.asks = !!m.ask; if (!j.f) return this.fail(j, 'old'); j.st = 'inv'; break; case 'pw': j.st = 'code'; j.wrong = !!m.bad; break; case 'wait': j.st = 'wait'; j.f = this.facts(m.f) || j.f; break; case 'soon': j.st = 'conn'; break;
        case 'card': { if (j.card) return; j.card = 1; j.st = 'conn'; this.via = j.u; NET.sit = !!j.w; const r = await NET.enter(String(m.s)); if (!mine()) return; if (r.err) return this.fail(j, r.err === 'old' ? 'old' : 'line'); j.l.say({ t: 'card', s: r.reply }); j.t = setTimeout(() => mine() && !NET.game && this.fail(j, 'line'), 25000); break; }
        case 'no': return j.card && j.t ? undefined : this.fail(j, m.why, num(m.s, 0, 1e5)); case 'down': case 'cut': if (j.card) return; if (m.t === 'cut' && j.st === 'inv') return; return this.fail(j, 'down');
      } this.draw();
    }); this.draw();
  },
  // we are in: the server is not needed any more
  done() { const j = this.J; this.J = null; if (j) { clearTimeout(j.t); j.l?.stop(); } this.draw(); },

  // --- the list of public matches, open as long as you look at it
  watch(on) {
    if (!on) { for (const e of this.eyes.values()) { e.l?.stop(); clearTimeout(e.t); } this.eyes.clear(); return; } const S = this.all.map(s => s.u); for (const [u, e] of this.eyes) if (!S.includes(u)) { e.l?.stop(); clearTimeout(e.t); this.eyes.delete(u); }
    for (const u of S) if (!this.eyes.has(u)) { const e = { u, st: 'wait', R: new Map(), n: 0 }; this.eyes.set(u, e); this.eye(e); }
  },
  eye(e) {
    const mine = () => this.eyes.get(e.u) === e, put = o => { const f = this.facts(o); if (!f || !/^[a-z2-9]{5}$/.test(o.id) || (e.R.size >= 600 && !e.R.has(o.id))) return; if (o.v !== this.v) { e.R.delete(o.id); return; } e.R.set(o.id, { ...f, id: o.id, u: e.u, lock: !!o.lock }); };
    e.l = this.dial(e.u, 'list', m => { if (!mine()) return; if (m.t === 'all' && Array.isArray(m.l)) { e.R.clear(); e.st = 'on'; e.n = 0; m.l.slice(0, 600).forEach(o => o && put(o)); } else if (m.t === 'set' && m.o) put(m.o); else if (m.t === 'del') e.R.delete(m.id); else if (['no', 'down', 'cut'].includes(m.t)) { e.st = 'down'; e.R.clear(); e.t = setTimeout(() => mine() && this.eye(e), Math.min(60000, 4000 * 2 ** e.n++)); } this.draw(); });
  },
  get rows() { return [...this.eyes.values()].flatMap(e => [...e.R.values()]); }
};
