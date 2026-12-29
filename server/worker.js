// The invite server of UNR[AI]L TOURNAMENT. It keeps the list of public matches and introduces players to each other.
// The match goes straight between the computers of the players. Only for a player whose network does not allow that, the match and the chat pass through here (relay). Nothing of it is kept. Voices never come here.
// Runs on Cloudflare's free plan. How to put it online: README.md. There are no keys or passwords in here, and it needs none.
//
//   /v1/hello            answers that it is there
//   /v1/list             the public matches, the ones on your own network, and every change to them
//   /v1/host             a new lobby, or with an id: back to your own lobby
//   /v1/join/<id>        knock on the door of a lobby
//
// Every lobby is one Lobby object, and there is one List object. Both sleep while nothing happens and cost nothing then.
import { DurableObject } from 'cloudflare:workers';

const ABC = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 signs without l, o, 0 and 1
const word = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => ABC[v & 31]).join('');
const text = (s, n) => String(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '').trim();
const int = (v, a, b) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a; };
const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 16).map(v => v.toString(16).padStart(2, '0')).join('');
const plain = s => text(s, 24).toLowerCase().replace(/\s+/g, ' '); // "Tiger  7" is the same code as "tiger 7"
const say = (ws, o) => { try { ws.send(JSON.stringify(o)); } catch { } };
const bye = (ws, why, o = {}) => { say(ws, { t: 'no', why, ...o }); try { ws.close(4000, why); } catch { } };
const read = m => { if (typeof m !== 'string' || m.length > 9000) return null; try { const o = JSON.parse(m); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };
const CARD = /^KT\d{1,4}-[A-Za-z0-9+/]{60,4000}$/, GUEST = 60, MOST = 500; // guests at the door of one lobby, matches in the list
const MIN = 60e3;
// A network code is made by the game, never typed by hand: a word that people choose themselves is easy to guess
const NETC = /^[a-z]{3,8}-[a-z2-9]{6}$/, netOf = async s => typeof s === 'string' && NETC.test(s) ? hash('unrail network ' + s) : '';

// what players may know about a lobby before they are in it
const facts = o => ({ name: text(o.name, 40) || 'Match', nick: text(o.nick, 16) || 'Player', m: int(o.m, 0, 9), map: int(o.map, 0, 999), ig: o.ig ? 1 : 0, vs: o.vs ? 1 : 0, lim: int(o.lim, 0, 100), min: int(o.min, 0, 60), n: int(o.n, 0, 64), max: int(o.max, 0, 64), w: int(o.w, 0, 64), on: o.on ? 1 : 0 });

export default {
  async fetch(q, env) {
    const u = new URL(q.url), [, v, what, id = ''] = u.pathname.split('/'), open = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    if (u.pathname === '/') return new Response('This is an invite server of the game UNR[AI]L TOURNAMENT. It keeps the list of public matches.\nPlay: https://silvertec-belgium.github.io/unrail-tournament/\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (v !== 'v1' || q.method !== 'GET') return new Response('Not found', { status: 404, headers: open });
    if (what === 'hello') return Response.json({ game: 'unrail', v: 1 }, { headers: open });
    if (!['list', 'host', 'join'].includes(what) || (id && !/^[a-z2-9]{5}$/.test(id)) || (what === 'join' && !id)) return new Response('Not found', { status: 404, headers: open });
    if (q.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('This address is for the game', { status: 426, headers: open });
    // one address: an IPv6 connection owns a whole /64
    const ip = (q.headers.get('cf-connecting-ip') || 'local').toLowerCase(), who = await hash('unrail ' + (ip.includes(':') ? wide(ip) : ip));
    const gate = what === 'host' ? env.HOSTS : env.VISITS; if (gate && !(await gate.limit({ key: what + who })).success) return refuse('busy');
    const to = what === 'list' ? env.LIST.getByName('list') : null, h = new Headers({ upgrade: 'websocket', 'x-who': who });
    if (to) return to.fetch('https://list/', { headers: h });
    const n = id || word(5); h.set('x-what', what); h.set('x-id', n); h.set('x-new', id ? '' : '1'); return env.LOBBY.getByName(n).fetch('https://lobby/', { headers: h });
  }
};
const wide = ip => { const [a, b = ''] = ip.split('::'), A = a ? a.split(':') : [], B = b ? b.split(':') : []; if (ip.includes('::')) while (A.length + B.length < 8) A.push('0'); return [...A, ...B].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':'); };
// a browser cannot read why a connection was refused, so open it, say why, and close it
const refuse = why => { const [a, b] = Object.values(new WebSocketPair()); b.accept(); bye(b, why); return new Response(null, { status: 101, webSocket: a }); };

class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q')); this.pace = new WeakMap(); } // "p" is answered without waking up
  take(tag, me) { const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b, [tag]); b.serializeAttachment(me); return [new Response(null, { status: 101, webSocket: a }), b]; }
  // nobody may keep the server busy: 40 messages in 10 seconds is far more than the game sends
  // the relay has a count of its own: a match over it must not use up what the lobby may say
  calm(ws, most = 40, pace = this.pace) { const now = Date.now(), p = pace.get(ws) || { at: now, n: 0 }; if (now - p.at > 10e3) { p.at = now; p.n = 0; } p.n++; pace.set(ws, p); if (p.n <= most) return true; bye(ws, 'busy'); return false; }
  alive(ws, born) { const a = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || born || 0; return Date.now() - a < 4 * MIN; }
  webSocketError(ws) { return this.webSocketClose(ws); }
}

export class Lobby extends Room {
  constructor(ctx, env) { super(ctx, env); this.S = ctx.storage.kv.get('lobby') || null; } // { id, key, heir, code, kind, pw, salt, ask, v, f, own }
  keep() { this.ctx.storage.kv.put('lobby', this.S); }
  host() { return this.ctx.getWebSockets('host').find(w => w.readyState === 1 && w.deserializeAttachment()?.in); }
  guest(g) { return this.ctx.getWebSockets('guest').find(w => w.readyState === 1 && w.deserializeAttachment()?.g === g); }
  async fetch(q) {
    const h = q.headers, id = h.get('x-id'), who = h.get('x-who');
    if (h.get('x-what') === 'host') { if (h.get('x-new') && this.S) return refuse('again'); return this.take('host', { id, who, born: Date.now(), fresh: h.get('x-new') ? 1 : 0 })[0]; }
    if (!this.S) return refuse('gone'); if (this.ctx.getWebSockets('guest').length >= GUEST) return refuse('busy');
    const [r, ws] = this.take('guest', { g: 0, who, born: Date.now() }), S = this.S; say(ws, { t: 'lobby', v: S.v, lock: S.kind === 'code' ? 1 : 0, ask: S.ask, away: this.host() ? 0 : 1, ...(S.kind === 'priv' || S.kind === 'lan' ? { priv: 1 } : { f: S.f }) }); return r;
  }
  // --- the relay: a match for somebody whose network does not let the direct line through. "R" and then lines of text, which the server passes on without looking inside
  // from the host: the number of a guest and what is for them, by turns. To the host: the number of the guest, and what they said
  // a second line from a guest is for the other guests on the relay ("G", who it is from, and the text). That saves the way over the host, and Cloudflare does not count what the server sends
  relay(ws, raw) {
    const me = ws.deserializeAttachment(); if (raw.length > 262144 || !this.calm(ws, 450, this.busy)) return; if (++this.frames >= 1000) this.pay().catch(e => console.warn('pay', e.message));
    if (me?.rl) { if (raw.length > 32767) return; const h = this.host(), n = raw.indexOf('\n'); if (h) try { h.send(`R${me.g}\n${n < 0 ? raw.slice(1) : raw.slice(1, n)}`); } catch { } if (n > 0 && me.fan) { const s = `G${me.i}\n${raw.slice(n + 1)}`; for (const w of this.ctx.getWebSockets('guest')) if (w !== ws && w.readyState === 1 && w.deserializeAttachment()?.rl) try { w.send(s); } catch { } } return; } if (!me?.in || ws !== this.host()) return;
    const L = raw.slice(1).split('\n'), G = new Map(this.ctx.getWebSockets('guest').map(w => [w.deserializeAttachment(), w]).filter(([a, w]) => a?.rl && w.readyState === 1).map(([a, w]) => ['' + a.g, w])); for (let i = 0; i + 1 < L.length; i += 2) try { G.get(L[i])?.send('R' + L[i + 1]); } catch { }
  }
  frames = 0; busy = new WeakMap();
  // the list keeps count for all matches together, so that the relay never eats what the list and the links need
  async pay() { const n = this.frames; this.frames = 0; if (await this.env.LIST.getByName('list').spend(n)) return true; for (const w of this.ctx.getWebSockets('guest')) if (w.deserializeAttachment()?.rl) bye(w, 'spent'); return false; }
  async plug(ws, me, o) { // a guest who was let in before asks for the relay
    const g = int(o.g, 1, 1e9), t = this.ctx.storage.kv.get('t' + g); if (!t || !same(o.tk, t) || !/^p[a-z0-9]{9}$/.test(o.i)) return bye(ws, 'gone'); if (!await this.pay()) return bye(ws, 'spent'); if (!this.host() && !o.next) return bye(ws, 'away');
    for (const w of this.ctx.getWebSockets('guest')) if (w !== ws && w.deserializeAttachment()?.g === g) { w.serializeAttachment({ ...w.deserializeAttachment(), g: 0, rl: 0 }); try { w.close(4000, 'other'); } catch { } }
    ws.serializeAttachment({ ...me, g, i: o.i, ok: 1, done: 1, rl: 1 }); const h = this.host(); if (h) { say(h, { t: 'rl', g, i: o.i }); say(ws, { t: 'rl' }); }
  }
  ticket(g) { if (!this.S.rl) return {}; const tk = word(20); this.ctx.storage.kv.put('t' + g, tk); return { g, tk }; } // only if the page of the host knows the relay
  async webSocketMessage(ws, raw) {
    if (typeof raw === 'string' && raw[0] === 'R') return this.relay(ws, raw); if (!this.calm(ws)) return; const o = read(raw), me = ws.deserializeAttachment(); if (!o || !me) return bye(ws, 'bad'); const tag = this.ctx.getTags(ws)[0];
    if (tag === 'guest') return this.knock(ws, me, o); if (!me.in) return o.t === 'open' && me.fresh ? this.open(ws, me, o) : o.t === 'back' ? this.back(ws, me, o) : bye(ws, 'bad'); if (ws !== this.host() || !this.S) return;
    const S = this.S, to = () => this.guest(int(o.g, 1, 1e9)); switch (o.t) {
      case 'set': await this.set(o); this.keep(); say(ws, { t: 'set' }); return this.tell();
      case 'code': S.code = word(6); this.keep(); return say(ws, { t: 'code', code: S.code });
      case 'card': { const g = to(); if (g && g.deserializeAttachment().ok && CARD.test(o.s)) say(g, { t: 'card', s: o.s }); return; }
      case 'yes': { const g = to(), a = g?.deserializeAttachment(); if (!a || a.ok) return; g.serializeAttachment({ ...a, ok: 1, yes: 1 }); say(g, { t: 'soon', f: S.f, ...this.ticket(a.g) }); return say(ws, { t: 'new', g: a.g, nm: a.nm, w: a.w, tok: a.tok }); }
      case 'no': { const g = to(); if (g) bye(g, o.why === 'size' || o.why === 'seats' ? o.why : 'no'); return; }
      case 'out': { if (/^[a-z0-9]{16}$/.test(o.tok)) this.sql('INSERT OR REPLACE INTO bad VALUES (?, 1000000, ?)', 't' + o.tok, Date.now() + 864e5); const g = to(); this.ctx.storage.kv.delete('t' + int(o.g, 1, 1e9)); if (g) bye(g, 'out'); return; }
      case 'rl': { const g = to(), a = g?.deserializeAttachment(); if (!a?.rl || a.i !== o.i) return; g.serializeAttachment({ ...a, fan: 1 }); return say(g, { t: 'fan' }); } // the host knows this player: they may talk to the others on the relay
      case 'end': return this.end('end');
    }
  }
  sql(q, ...a) { this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS bad (k TEXT PRIMARY KEY, n INTEGER, till INTEGER)'); return this.ctx.storage.sql.exec(q, ...a).toArray(); }
  // --- the host
  async open(ws, me, o) {
    if (this.S) return bye(ws, 'again'); this.S = { id: me.id, key: word(24), heir: word(24), code: word(6), salt: word(12), kind: 'priv', pw: '', net: '', ask: 0, v: text(o.v, 12), f: facts(o.f || {}), own: me.who }; this.S.rl = o.rl ? 1 : 0; await this.set(o); this.keep(); this.sit(ws, me); await this.tell(1);
  }
  async set(o) {
    const S = this.S; if (o.f && typeof o.f === 'object') S.f = facts(o.f); if ('ask' in o) S.ask = o.ask ? 1 : 0;
    if (['pub', 'code', 'priv', 'lan'].includes(o.kind)) { S.kind = o.kind; S.net = o.kind === 'lan' ? await netOf(o.net) : ''; if (o.kind === 'code') { const p = plain(o.pw); if (p.length > 2) S.pw = await hash(S.salt + p); else if (!S.pw) S.kind = 'priv'; } else S.pw = ''; }
  }
  // back after a break in the connection. The key of the host always works, the key of the next in line only when the host is gone
  back(ws, me, o) {
    const S = this.S, own = S && same(o.key, S.key), h = this.host(); if (!S || !(own || same(o.key, S.heir))) return bye(ws, 'gone'); if (!own && h && this.alive(h, h.deserializeAttachment().born)) return bye(ws, 'wait');
    for (const w of this.ctx.getWebSockets('host')) if (w !== ws && w.deserializeAttachment()?.in) bye(w, 'other'); if (!own) { S.key = word(24); S.heir = word(24); S.own = me.who; } S.rl = o.rl ? 1 : 0; this.keep(); this.sit(ws, me);
    for (const w of this.ctx.getWebSockets('guest')) { const a = w.deserializeAttachment(); if (a?.g && !a.done) { a.ok = S.ask && !a.yes ? 0 : 1; w.serializeAttachment(a); say(ws, { t: a.ok ? 'new' : 'ask', g: a.g, nm: a.nm, w: a.w, tok: a.tok }); } } return this.tell(1);
  }
  sit(ws, me) { ws.serializeAttachment({ ...me, in: 1, born: Date.now() }); const S = this.S; say(ws, { t: 'open', id: S.id, code: S.code, key: S.key, heir: S.heir, kind: S.kind, rl: 2 }); for (const w of this.ctx.getWebSockets('guest')) { const a = w.deserializeAttachment(); if (a?.rl && w.readyState === 1) { say(ws, { t: 'rl', g: a.g, i: a.i }); say(w, { t: 'rl' }); } } this.wake(5); }
  // --- somebody at the door
  async knock(ws, me, o) {
    const S = this.S; if (!S) return bye(ws, 'gone'); if (o.t === 'rl') return me.g ? undefined : this.plug(ws, me, o);
    if (o.t === 'card') { const h = this.host(); if (me.ok && !me.done && h && CARD.test(o.s)) { ws.serializeAttachment({ ...me, done: 1 }); say(h, { t: 'card', g: me.g, s: o.s }); } return; }
    if (!['look', 'in'].includes(o.t) || me.g) return; if (text(o.v, 12) !== S.v) return bye(ws, 'old', { v: S.v }); // look: only read the invitation
    const tok = /^[a-z0-9]{16}$/.test(o.tok) ? o.tok : '', now = Date.now(), k = 'a' + me.who, b = this.sql('SELECT * FROM bad WHERE k IN (?, ?)', k, 't' + tok);
    if (tok && b.some(r => r.k === 't' + tok)) return bye(ws, 'out');
    const link = typeof o.code === 'string' && o.code !== '', guess = link || S.kind === 'code', mine = b.find(r => r.k === k);
    if (guess) {
      if (mine && mine.n >= 5 && now < mine.till) return bye(ws, 'slow', { s: Math.ceil((mine.till - now) / 1000) });
      const good = link ? same(o.code.toLowerCase(), S.code) : same(await hash(S.salt + plain(o.pw)), S.pw);
      if (!good) { if (link || plain(o.pw)) { const n = (mine && now < mine.till + 30 * MIN ? mine.n : 0) + 1; this.sql('INSERT OR REPLACE INTO bad VALUES (?, ?, ?)', k, n, now + (n < 5 ? 0 : Math.min(30, 2 ** (n - 5)) * MIN)); } return link ? bye(ws, 'link') : say(ws, { t: 'pw', bad: plain(o.pw) ? 1 : 0 }); } // the one who types a code may try again
    } else if (S.kind !== 'pub' && !(S.kind === 'lan' && (me.who === S.own || (S.net && same(await netOf(o.net), S.net))))) return bye(ws, 'gone');
    if (o.t === 'look') return say(ws, { t: 'look', f: S.f, ask: S.ask, away: this.host() ? 0 : 1 });
    const h = this.host(); if (!h) return bye(ws, 'away'); const f = S.f; if (o.w ? f.w >= 8 : f.n >= f.max) return bye(ws, o.w ? 'seats' : 'size');
    const g = (this.ctx.storage.kv.get('g') || 0) + 1; this.ctx.storage.kv.put('g', g); const a = { ...me, g, nm: text(o.nm, 16) || 'Player', w: o.w ? 1 : 0, tok, ok: S.ask ? 0 : 1 }; ws.serializeAttachment(a);
    say(h, { t: S.ask ? 'ask' : 'new', g, nm: a.nm, w: a.w, tok }); say(ws, S.ask ? { t: 'wait', f: S.f } : { t: 'soon', f: S.f, ...this.ticket(g) });
  }
  async webSocketClose(ws) {
    const me = ws.deserializeAttachment(), tag = this.ctx.getTags(ws)[0]; try { ws.close(); } catch { }
    if (tag === 'guest') { const h = this.host(); if (me?.g && !me.done && h) say(h, { t: 'left', g: me.g }); return; } if (me?.in && this.S && !this.host()) this.wake(.5); // half a minute to come back
  }
  // --- time
  wake(m) { return this.ctx.storage.setAlarm(Date.now() + m * MIN); }
  async alarm() {
    if (!this.S) return this.end('gone'); const h = this.host(), now = Date.now(); for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (w !== h && !a?.rl && now - (a?.born || 0) > 10 * MIN) bye(w, 'late'); }
    if (!h || !this.alive(h, h.deserializeAttachment().born)) return this.end('gone'); await this.wake(15); await this.tell(1);
  }
  async end(why) { const S = this.S; this.S = null; for (const w of this.ctx.getWebSockets()) bye(w, why); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); if (S?.listed || S?.kind !== 'priv') await this.list(S?.id, null); }
  // what the list may show: never the code, the link or an address
  async tell(all) { const S = this.S, on = S.kind !== 'priv', s = on ? JSON.stringify([S.kind, S.v, S.f, S.own, S.net]) : ''; if (!all && s === (S.told || '')) return; const was = S.listed; S.told = s; S.listed = on ? 1 : 0; this.keep(); if (on) { const ok = await this.list(S.id, { id: S.id, v: S.v, lock: S.kind === 'code' ? 1 : 0, ...(S.kind === 'lan' ? { lan: 1 } : {}), ...S.f }, S.own, S.kind === 'lan' ? { net: S.net || '' } : null), h = this.host(); if (h) say(h, { t: 'listed', ok: ok ? 1 : 0 }); } else if (was) await this.list(S.id, null); }
  async list(id, o, own, lan) { if (id) try { return await this.env.LIST.getByName('list').put(id, o, own, lan); } catch (e) { console.warn('list', e.message); } }
}

// The list. A match on a network has something in "lan": only who comes from the same address, or knows the network code, gets to see it. The address and the code are here only in a scrambled form
export class List extends Room {
  constructor(ctx, env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS l (id TEXT PRIMARY KEY, own TEXT, at INTEGER, o TEXT)'); if (!this.rows('SELECT 1 FROM pragma_table_info(?) WHERE name = ?', 'l', 'lan').length) ctx.storage.sql.exec('ALTER TABLE l ADD COLUMN lan TEXT'); }
  rows(q, ...a) { return this.ctx.storage.sql.exec(q, ...a).toArray(); }
  fetch(q) {
    if (this.ctx.getWebSockets().length > 3000) return refuse('busy'); const who = q.headers.get('x-who') || '', [r, ws] = this.take('eye', { born: Date.now(), who, net: '' });
    say(ws, { t: 'all', l: [...this.rows('SELECT o FROM l WHERE lan IS NOT NULL AND own = ? ORDER BY at DESC LIMIT 50', who), ...this.rows('SELECT o FROM l WHERE lan IS NULL ORDER BY at DESC LIMIT ?', MOST)].map(r => JSON.parse(r.o)) }); return r;
  }
  sees(a, r) { return !!r && (r.lan === null || (!!a?.who && a.who === r.own) || (!!a?.net && a.net === r.lan)); }
  // the only thing a visitor of the list can say: my network code
  async webSocketMessage(ws, raw) {
    if (!this.calm(ws, 5)) return; const o = read(raw); if (o?.t !== 'net') return; const net = await netOf(o.net), a = ws.deserializeAttachment(), b = { ...a, net }; if (a.net === net) return; ws.serializeAttachment(b);
    for (const r of this.rows('SELECT id, own, o, lan FROM l WHERE lan IS NOT NULL AND lan != ? AND lan IN (?, ?) LIMIT 100', '', a.net, net)) { const was = this.sees(a, r), is = this.sees(b, r); if (is && !was) say(ws, { t: 'set', o: JSON.parse(r.o) }); if (was && !is) say(ws, { t: 'del', id: r.id }); }
  }
  webSocketClose(ws) { try { ws.close(); } catch { } }
  put(id, o, own = '', lan = null) {
    const now = Date.now(), old = this.rows('SELECT id, own, o, lan FROM l WHERE id = ?', id)[0];
    if (!o) { if (!old) return; this.rows('DELETE FROM l WHERE id = ?', id); return this.all(old, null); }
    if (!old && (this.rows('SELECT count(*) n FROM l WHERE own = ?', own)[0].n >= 10 || this.rows('SELECT count(*) n FROM l')[0].n >= MOST)) return; // ten matches from one home is enough
    const r = { id, own, o: JSON.stringify(o), lan: lan ? lan.net : null }; this.rows('INSERT INTO l (id, own, at, o, lan) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET own = excluded.own, at = excluded.at, o = excluded.o, lan = excluded.lan', id, own, now, r.o, r.lan);
    if (!old || old.o !== r.o || old.lan !== r.lan || (r.lan !== null && old.own !== own)) this.all(old, r); this.ctx.storage.getAlarm().then(a => a || this.ctx.storage.setAlarm(now + 20 * MIN)); return true;
  }
  // the relay may use 80,000 of the 100,000 free requests a day; 20 messages count as one request
  spend(n) { const d = new Date().toISOString().slice(0, 10), k = this.ctx.storage.kv, s = k.get('spent'), v = (s?.d === d ? s.n : 0) + n; if (n) k.put('spent', { d, n: v }); return v < +(this.env.RELAY_MOST ?? 1.6e6); }
  // tells everybody who may see it, or who may not see it any more
  all(old, r) { for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (this.sees(a, r)) { if (old?.o !== r.o || !this.sees(a, old)) say(w, { t: 'set', o: JSON.parse(r.o) }); } else if (this.sees(a, old)) say(w, { t: 'del', id: old.id }); } }
  // a lobby tells every 15 minutes that it is still there
  async alarm() { for (const r of this.rows('SELECT id FROM l WHERE at < ?', Date.now() - 40 * MIN)) this.put(r.id, null); if (this.rows('SELECT count(*) n FROM l')[0].n) await this.ctx.storage.setAlarm(Date.now() + 20 * MIN); }
}
