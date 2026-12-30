// Voices, straight from computer to computer over the same lines as the game (link.js). Nothing is recorded and no server is involved.
// In the lobby everybody hears everybody. In a match your voice only goes to the computers of your own team, and nobody else plays it.
// Your voice leaves your computer only while you speak, or only while you hold a key. In between a line carries silence, which costs next to nothing.
const TKS = { voice: true, chat: true, asked: false, join: 'on', last: true, how: 'speak', dev: '', gate: 23, vol: 80, soft: true, from: 'all', taunt: true }, TK = { ...TKS };
// Who may hear whom: people with the same word. In the lobby that is everybody. While the match is on it is your team, the spectators among themselves, and nobody in a deathmatch
const circle = (cfg, p) => !cfg?.on ? 'all' : p.w ?? p.watch ? 'W' : SOLO(MODES[cfg.m][3]) ? '' : SIDES.includes(p.tm ?? p.team) ? p.tm ?? p.team : 'A';
const thrifty = s => s.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)/g, '$1;usedtx=1'); // silence is not sent as sound
const VOX = {
  on: true, state: '', hold: false, open: false, level: 0, meter: false, self: false, R: new Map(), MUTE: new Map(), mics: [], change: () => { }, // state: '' not running, 'ask' waiting for the browser, 'on', or why not: 'deny', 'none', 'busy', 'unsafe'
  get game() { return NET.game?.cfg ? NET.game : null; }, get mine() { return this.game?.P.find(p => p.me); },
  same(p) { const c = this.game?.cfg, m = this.mine; return !!m && !!circle(c, m) && circle(c, m) === circle(c, p); },
  mute(id) { let m = this.MUTE.get(id); if (!m) this.MUTE.set(id, m = { v: false, c: false, vol: 100 }); return m; },
  // no direct line, no voice
  line(id) { const l = NET.links?.L.get(id); return l?.ok && !l.rl ? l : null; }, // nor over the server
  get possible() { return !!this.mine && !!circle(this.game.cfg, this.mine); },
  get live() { return this.state === 'on' && this.on && TK.voice; }, // your microphone is on, whether you speak or not
  // --- your own microphone
  want() { return this.meter || (TK.voice && this.on && TK.asked && this.possible); },
  async start() {
    if (this.state === 'ask' || this.state === 'on') return; if (!navigator.mediaDevices?.getUserMedia) return this.set('unsafe'); this.set('ask'); const a = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }; let s;
    try { try { s = await navigator.mediaDevices.getUserMedia({ audio: TK.dev ? { ...a, deviceId: { exact: TK.dev } } : a }); } catch (e) { if (!TK.dev || !/Overconstrained|NotFound/.test(e.name)) throw e; s = await navigator.mediaDevices.getUserMedia({ audio: a }); } }
    catch (e) { return this.set(/NotAllowed|Security/.test(e.name) ? 'deny' : /NotFound|Overconstrained/.test(e.name) ? 'none' : 'busy'); }
    if (!this.want()) { s.getTracks().forEach(t => t.stop()); return this.set(''); }
    const x = this.x = new (window.AudioContext || window.webkitAudioContext)(), src = x.createMediaStreamSource(s), hp = x.createBiquadFilter(), late = x.createDelay(.2), out = x.createMediaStreamDestination(); hp.type = 'highpass'; hp.frequency.value = 80; this.s = s; this.ear = x.createAnalyser(); this.ear.fftSize = 1024; this.door = x.createGain(); this.door.gain.value = 0;
    late.delayTime.value = .06; src.connect(hp); hp.connect(this.ear); hp.connect(late); late.connect(this.door); this.door.connect(out); this.late = late; this.track = out.stream.getAudioTracks()[0]; this.loop = null; x.resume().catch(() => { }); // the sound waits a moment behind the door, so that the start of a word is not cut off
    s.getAudioTracks()[0].onended = () => { this.stop(); this.set('none'); }; this.set('on'); this.list();
  },
  stop() { if (!this.s) { if (this.state !== 'ask') this.state = ''; return; } this.s.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.x.close().catch(() => { }); this.s = this.x = this.track = this.loop = null; this.open = false; this.level = 0; this.state = ''; this.feed(); },
  set(s) { if (this.state === s) return; this.state = s; this.change(); },
  again() { if (['deny', 'none', 'busy', 'unsafe'].includes(this.state)) this.state = ''; this.tick(1); this.change(); }, // after something changed in the browser
  async list() { try { this.mics = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && !['default', 'communications'].includes(d.deviceId)).map(d => ({ id: d.deviceId, n: txt(d.label, 60) || 'Microphone' })); } catch { this.mics = []; } this.change(); },
  pick(id) { TK.dev = id; if (this.s) { this.stop(); this.start(); } },
  // the switch in the lobby, in the menu and on the key V. Not remembered as a choice for the next match, except when you asked for that
  flip(v = !this.on) { this.on = v; TK.last = v; if (v) { TK.asked = true; if (this.state !== 'on') this.again(); } this.tick(1); this.change(); },
  // twenty-five times a second: how loud you are, whether the door is open, and who else is talking
  tick(now) {
    const want = this.want(), bad = ['deny', 'none', 'busy', 'unsafe'].includes(this.state); if (want && !this.s && !bad && this.state !== 'ask') this.start(); else if (!want && this.s) { this.stop(); this.change(); }
    const T = performance.now(); if (this.s) {
      const b = this.buf ||= new Float32Array(1024); this.ear.getFloatTimeDomainData(b); let q = 0; for (const v of b) q += v * v; const l = Math.max(0, Math.min(100, (20 * Math.log10(Math.sqrt(q / b.length) + 1e-7) + 60) / 60 * 100)); this.level = l > this.level ? l : this.level * .8 + l * .2;
      const free = this.on && TK.voice && this.possible; if (l >= TK.gate) this.heard = T; const o = free && (TK.how === 'hold' ? this.hold : T - (this.heard || -1e9) < 450); if (o !== this.open) { this.open = o; if (o) this.since = T; this.door.gain.setTargetAtTime(o ? 1 : 0, this.x.currentTime + (o ? 0 : .06), .012); }
      const lp = this.meter && this.self; if (lp !== !!this.loop) { if (lp) { this.loop = this.x.createGain(); this.loop.gain.value = .8; this.late.connect(this.loop); this.loop.connect(this.x.destination); } else { this.late.disconnect(this.loop); this.loop = null; } }
    } this.feed(); if (!now && T - (this.at || 0) < 90) return; this.at = T; this.listen(T);
  },
  // Gives the microphone to the lines that may have it, and takes it away from the others: those get nothing at all, not even silence.
  // It stays there while the door is shut. Taking it away between two words would make the next word come half a second late
  feed() { const P = this.game?.P || [], go = !!this.track && TK.voice; for (const [id, l] of NET.links?.L || []) { if (!l.tx) continue; const p = P.find(p => p.id === id), t = go && p && l.ok && this.same(p) ? this.track : null; if (l.tx.sender.track !== t && l.giving !== t) { l.giving = t; l.tx.sender.replaceTrack(t).catch(() => { l.giving = undefined; }); } } },
  // --- the others
  heard: 0, who: [],
  // On every line that opens, one of the two asks for sound in both directions, once. After that nothing has to be arranged any more
  async join(l) { if (NET.me > l.id || !window.RTCRtpTransceiver) return; try { l.tx = l.pc.addTransceiver('audio', { direction: 'sendrecv' }); this.tap(l, l.tx.receiver); await l.pc.setLocalDescription(); NET.links?.out(l, 'h', { t: 'vx', y: 'offer', d: thrifty(l.pc.localDescription.sdp) }); } catch (e) { console.warn('voice', e); } },
  async got(l, m) {
    if (typeof m.d !== 'string' || m.d.length > 20000) return; try {
      if (m.y === 'offer' && NET.me > l.id && l.pc.signalingState === 'stable') { await l.pc.setRemoteDescription({ type: 'offer', sdp: m.d }); const t = l.pc.getTransceivers().find(t => t.receiver.track.kind === 'audio'); if (!t) return; t.direction = 'sendrecv'; l.tx = t; this.tap(l, t.receiver); await l.pc.setLocalDescription(); NET.links?.out(l, 'h', { t: 'vx', y: 'answer', d: thrifty(l.pc.localDescription.sdp) }); this.rate(t); }
      else if (m.y === 'answer' && l.tx && l.pc.signalingState === 'have-local-offer') { await l.pc.setRemoteDescription({ type: 'answer', sdp: m.d }); this.rate(l.tx); }
    } catch (e) { console.warn('voice', e); }
  },
  rate(t) { try { const p = t.sender.getParameters(); if (p.encodings?.[0]) { p.encodings[0].maxBitrate = 32000; t.sender.setParameters(p).catch(() => { }); } } catch { } },
  tap(l, rx) { this.drop(l.id); const a = new Audio(); a.srcObject = new MediaStream([rx.track]); a.muted = true; this.R.set(l.id, { l, rx, a, ts: 0, at: -1e9, from: 0, lv: 0 }); },
  drop(id) { const r = this.R.get(id); if (r) { r.a.pause(); r.a.srcObject = null; this.R.delete(id); } },
  listen(T) {
    const G = this.game, P = G?.P || []; for (const [id, r] of [...this.R]) {
      const p = P.find(p => p.id === id), l = NET.links?.L.get(id); if (l !== r.l) { this.drop(id); continue; } const m = this.MUTE.get(id), ok = !!p && TK.voice && this.same(p) && !m?.v, v = TK.vol / 100 * (m ? m.vol / 100 : 1); r.a.volume = v; if (r.a.muted === ok) r.a.muted = !ok; if (ok && r.a.paused) r.a.play().catch(() => { });
      const s = r.rx.getSynchronizationSources?.()[0]; if (s && s.rtpTimestamp !== r.ts) { r.ts = s.rtpTimestamp; if ((s.audioLevel ?? 1) > .0015) { if (T - r.at > 700) r.from = T; r.at = T; } r.lv = s.audioLevel === undefined ? .4 : Math.min(1, Math.sqrt(s.audioLevel) * 1.6); } r.ok = ok; r.p = p;
    }
    // whoever talks longest stands first. A name comes after half a second and goes a second after the last word
    this.who = [...this.R.values()].filter(r => r.ok && T - r.at < 1000 && r.at - r.from > 450).sort((a, b) => a.from - b.from); const some = this.who.length > 0 && TK.soft; if (some !== this.softer) { this.softer = some; audio.soften(some); }
  },
  says(id) { const r = this.R.get(id); return !!r?.ok && performance.now() - r.at < 350; }, lv(id) { return this.says(id) ? this.R.get(id).lv : 0; },
  // a new match, or none any more
  enter() { this.on = TK.join === 'on' ? true : TK.join === 'off' ? false : TK.last; this.MUTE.clear(); if (this.state !== 'on') this.state = ''; },
  leave() { this.MUTE.clear(); for (const id of [...this.R.keys()]) this.drop(id); this.listen(performance.now()); this.tick(1); },
  begin() {
    beat(40, () => { if (this.s || this.R.size || this.want()) this.tick(); }); navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (this.state === 'none') this.again(); else if (this.s) this.list(); });
    // allowed or blocked in the browser itself, while the game is open: it counts at once
    navigator.permissions?.query({ name: 'microphone' }).then(p => { this.perm = p.state; p.onchange = () => { this.perm = p.state; if (p.state === 'granted') this.again(); else if (p.state === 'denied' && this.s) { this.stop(); this.set('deny'); } this.change(); }; }).catch(() => { });
  }
};
