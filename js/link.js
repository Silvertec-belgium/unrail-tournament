// Lines between the pages of the players (WebRTC), straight from computer to computer. At home they stay on your own network. Only for somebody who cannot be reached that way, a line goes over the invite server: relay() here and OVER in meet.js.
// The first line of a new player needs an invite from the host and a reply from the player: an invite server passes them on (meet.js), or people do it by hand. All other lines are arranged over that one.
// Channels: "s" positions, where a late one may be lost; "e" shots and hits, all of them and in order; "h" talk with the lobby. Voices come on top of that (voice.js).
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }, CARD = 'KT16-'; // stun: tells a computer its own address on the internet; only needed for players outside your home
// plain letters, digits, + and /: chat programs turn _ and * into italics and bold
const b64 = { on: a => btoa(String.fromCharCode(...a)).replace(/=+$/, ''), off: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) };
const card = { // a connection description as one short piece of text
  write(o, sdp, home) {
    const g = r => r.exec(sdp)?.[1] || '', fp = Uint8Array.from(g(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':'), h => parseInt(h, 16)), c = [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gi)].map(m => [m[1], +m[2], /host/i.test(m[3]) ? 0 : 1]).slice(0, 10);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(home)) for (const p of new Set(c.filter(x => !x[2]).map(x => x[1]))) c.unshift([home, p, 0]); // browsers hide the address on the home network; the player can add it by hand
    return CARD + b64.on(new TextEncoder().encode(JSON.stringify({ ...o, u: g(/a=ice-ufrag:(\S+)/), w: g(/a=ice-pwd:(\S+)/), x: b64.on(fp), c })));
  },
  read(s, kind) { // finds the card in whatever was pasted, also in the middle of a chat message or broken over lines
    const m = /KT(\d+)-([A-Za-z0-9+/]{60,4000})/.exec(String(s).replace(/[\r\n]+ */g, '')) || /KT(\d+)-([A-Za-z0-9+/]{60,4000})/.exec(String(s)); if (!m) return { err: /KT\d+-/.test(s) ? 'cut' : 'none' }; if ('KT' + m[1] + '-' !== CARD) return { err: 'old' };
    let o; for (const q of [m[2], /KT\d+-([A-Za-z0-9+/]+)/.exec(s)?.[1]]) try { o = JSON.parse(new TextDecoder().decode(b64.off(q))); break; } catch { }
    if (!o || typeof o !== 'object' || !/^p[a-z0-9]{9}$/.test(o.i) || !/^[a-z0-9]{8}$/.test(o.k) || !/^[\w+/]{4,256}$/.test(o.u) || !/^[\w+/]{22,256}$/.test(o.w) || !/^[A-Za-z0-9+/]{43}$/.test(o.x) || !Array.isArray(o.c)) return { err: 'cut' }; if (o.t !== kind) return { err: kind === 'i' ? 'reply' : 'invite' }; o.nm = txt(o.nm, 16) || 'Player'; return o;
  },
  far(o) { return o.c.slice(0, 14).map((c, i) => Array.isArray(c) && /^[\w.:-]{3,60}$/.test(c[0]) && c[1] > 0 && c[1] < 65536 ? `candidate:${i + 1} 1 udp ${(c[2] ? 1677729535 : 2113937151) - i} ${c[0]} ${c[1] | 0} typ ${c[2] ? 'srflx raddr 0.0.0.0 rport 0' : 'host'}` : '').filter(Boolean); },
  sdp(o) {
    const f = [...b64.off(o.x)].map(v => v.toString(16).padStart(2, '0').toUpperCase()).join(':');
    return ['v=0', 'o=- 4611 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + o.u, 'a=ice-pwd:' + o.w, 'a=fingerprint:sha-256 ' + f, 'a=setup:' + (o.t === 'i' ? 'actpass' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ...this.far(o).map(c => 'a=' + c)].join('\r\n') + '\r\n';
  }
};
const gathered = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
class Links {
  constructor(o) { Object.assign(this, o); this.L = new Map(); this.open = new Map(); this.tr = {}; } // o: me, tell(id, signal), hear(message), hub(id, message), up(id), down(id, bye)
  // --- a line over the invite server, for somebody who cannot be reached directly. It looks like any other line. Everything that has to be said is put in one message, OVER.RATE times a second, and at once when there is a shot, a hit or a death in it
  relay(id, post) {
    const l = this.blank(id), old = this.L.get(id); l.hand = l.rl = 1; l.q = []; for (const k of ['s', 'e', 'h']) l[k] = { readyState: 'open', bufferedAmount: 0, send: s => { const m = JSON.parse(s); if (m.t === 's') { const i = l.q.findIndex(q => q[0] === k && q[1].t === 's' && q[1].i === m.i); if (i >= 0) { const [o] = l.q.splice(i, 1); if (o[1].h && !m.h) m.h = o[1].h; } } l.q.push([k, m]); OVER.urgent(m); } }; // of positions only the newest counts
    l.post = () => { if (!l.q.length) return; const s = JSON.stringify(l.q); l.q = []; post(s); }; this.L.set(id, l); if (old) this.shut(old); l.ok = true; this.tr[id] = 0; this.ping(l); this.up(id); return l;
  }
  heard(id, s) { const l = this.L.get(id); if (!l?.rl) return; let q; try { q = JSON.parse(s); } catch { return; } if (Array.isArray(q)) for (const [k, m] of q.slice(0, 400)) if (m && typeof m === 'object' && ['s', 'e', 'h'].includes(k) && this.L.get(id) === l) this.take(l, k, m); }
  get far() { return [...this.L.values()].filter(l => l.rl); }
  blank(id) { return { id, pc: null, ok: false, ms: 0, tries: this.tr[id] || 0, ice: [], at: performance.now() }; }
  wire(l) {
    const pc = l.pc, chan = (k, id, o) => {
      const c = l[k] = pc.createDataChannel(k, { negotiated: true, id, ...o }); c.onopen = () => { if (l.ok || l.dead || !['s', 'e', 'h'].every(q => l[q].readyState === 'open') || this.L.get(l.id) !== l) return; l.ok = true; l.at = performance.now(); this.tr[l.id] = 0; this.ping(l); this.up(l.id); if (this.L.get(l.id) === l) VOX.join(l); }; c.onclose = () => this.lost(l);
      c.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 65536 || this.L.get(l.id) !== l) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.take(l, k, m); };
    }; chan('s', 1, { ordered: false, maxRetransmits: 0 }); chan('e', 2); chan('h', 3);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'closed' || (pc.connectionState === 'failed' && (l.ok || !l.hand || MEET.tkt))) this.lost(l); };
  }
  take(l, k, m) {
    l.at = performance.now(); if (k === 'h') return m.t === 'bye' ? this.lost(l, 1) : m.t === 'vx' ? VOX.got(l, m) : this.hub(l.id, m); if (m.t === 'p') return void this.out(l, 's', { t: 'q', n: m.n }); if (m.t === 'q') { const d = performance.now() - num(m.n, 0, 1e12); if (d >= 0 && d < 5000) l.ms = l.ms ? l.ms * .7 + d * .3 : Math.max(.1, d); return; } if (m.t === 's' || m.t === 'e') { m.i = l.id; this.hear(m); }
  }
  // --- by hand
  // now and then a browser is not ready to make a connection yet, and half a second later it is
  async invite(nm, home, n = 3) { for (;;) try { return await this.invite1(nm, home); } catch (e) { if (--n < 1) throw e; await new Promise(r => setTimeout(r, 500)); } }
  async reply(o, nm, home, n = 3) { for (;;) try { return await this.reply1(o, nm, home); } catch (e) { if (--n < 1) throw e; await new Promise(r => setTimeout(r, 500)); } }
  async invite1(nm, home) { const k = word(8), l = this.blank(''); l.hand = 1; if (this.open.size > 34) { const [q, old] = this.open.entries().next().value; this.open.delete(q); old.pc.close(); } l.pc = new RTCPeerConnection(ICE); this.wire(l); this.open.set(k, l); try { await l.pc.setLocalDescription(); } catch (e) { this.open.delete(k); this.shut(l); throw e; } await gathered(l.pc); return card.write({ t: 'i', k, i: this.me, nm }, l.pc.localDescription.sdp, home); }
  async reply1(o, nm, home) { this.drop(o.i); const l = this.blank(o.i); l.hand = 1; l.far = card.far(o); l.pc = new RTCPeerConnection(ICE); this.wire(l); this.L.set(o.i, l); await l.pc.setRemoteDescription({ type: 'offer', sdp: card.sdp(o) }); await l.pc.setLocalDescription(); await gathered(l.pc); return card.write({ t: 'r', k: o.k, i: this.me, nm }, l.pc.localDescription.sdp, home); }
  async accept(o) { const l = this.open.get(o.k); if (!l) return false; this.open.delete(o.k); this.drop(o.i); l.id = o.i; l.at = performance.now(); l.mine = 1; l.far = card.far(o); this.L.set(o.i, l); await l.pc.setRemoteDescription({ type: 'answer', sdp: card.sdp(o) }); return true; }
  // people need time to copy and paste, and a browser stops trying after some seconds: so keep trying until the other side is there
  nudge() { for (const l of [...this.L.values()]) if (l.hand && !l.ok && l.pc) { if (l.mine && performance.now() - l.at > 45000) this.lost(l); else for (const c of l.far || []) l.pc.addIceCandidate({ candidate: c, sdpMid: '0' }).catch(() => { }); } }
  // --- arranged over the lobby
  sync(ids) { for (const [id, l] of [...this.L]) if (!ids.includes(id) && !l.hand && performance.now() - l.at > 3000) this.drop(id); for (const id of ids) if (!this.L.has(id)) this.make(id); }
  make(id) {
    const l = this.blank(id); this.L.set(id, l); try { l.pc = new RTCPeerConnection(ICE); } catch { return; } this.wire(l); const pc = l.pc; l.first = this.me < id; pc.onicecandidate = e => { if (e.candidate) this.tell(id, { c: e.candidate.toJSON() }); };
    if (l.first) pc.setLocalDescription().then(() => this.tell(id, { d: pc.localDescription.toJSON(), k: l.k = word(6) })).catch(() => this.lost(l));
  }
  async got(id, d) {
    let l = this.L.get(id); if (!l?.pc || l.hand) return; try {
      if (d.d?.type === 'offer') { if (l.first) return; if (l.pc.remoteDescription) { this.drop(id); this.make(id); l = this.L.get(id); } const pc = l.pc; await pc.setRemoteDescription(d.d); await this.late(l); await pc.setLocalDescription(); this.tell(id, { d: pc.localDescription.toJSON(), k: d.k }); }
      else if (d.d?.type === 'answer') { if (!l.first || d.k !== l.k || l.pc.signalingState !== 'have-local-offer') return; await l.pc.setRemoteDescription(d.d); await this.late(l); }
      else if (d.c) { if (l.pc.remoteDescription) await l.pc.addIceCandidate(d.c); else if (l.ice.length < 40) l.ice.push(d.c); }
    } catch { }
  }
  async late(l) { for (const c of l.ice.splice(0)) try { await l.pc.addIceCandidate(c); } catch { } }
  // bye: the other side said that it leaves. Without that the line just went dead
  lost(l, bye) { if (this.L.get(l.id) !== l || l.dead) return; const id = l.id; if (l.ok || l.hand) { this.drop(id); return this.down(id, bye, l.rl); } l.dead = 1; if (l.first && l.tries < 4) { this.tr[id] = l.tries + 1; l.t = setTimeout(() => { if (this.L.get(id) === l) { this.drop(id); this.make(id); } }, 1500 * (l.tries + 1)); } }
  shut(l) { l.ok = false; l.dead = 1; clearTimeout(l.t); try { l.pc?.close(); } catch { } }
  drop(id) { const l = this.L.get(id); if (l) { this.L.delete(id); this.shut(l); } }
  stop() { const L = [...this.L.values(), ...this.open.values()]; for (const l of this.L.values()) if (l.ok) { this.out(l, 'h', { t: 'bye' }); l.post?.(); } this.L.clear(); this.open.clear(); for (const l of L) { l.dead = 1; setTimeout(() => this.shut(l), 300); } } // the goodbye needs a moment to leave
  out(l, k, o) { try { if (k === 's' && l.s.bufferedAmount > 32768) return true; l[k].send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } catch { return false; } }
  ping(l) { this.out(l, 's', { t: 'p', n: Math.round(performance.now() * 10) / 10 }); }
  // a direct line that is silent for 5.5 s is replaced by one over the server. Not while arenas load: then a computer can stand still for a moment. A line over the server has nothing to go back to, so it waits longer
  pings() { for (const l of [...this.L.values()]) if (l.ok) { if (performance.now() - l.at > (l.id === NET.boss && MEET.tkt && !l.rl && !NET.game?.gate ? 5500 : 14000)) this.lost(l); else this.ping(l); } }
  send(k, ids, s) { const rest = []; for (const id of ids) { const l = this.L.get(id); if (!l?.ok || !this.out(l, k, s)) rest.push(id); } return rest; } // returns who has no direct line
}
