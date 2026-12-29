// Talking to each other: typed lines, the message wheel, your own messages on keys, who is muted, and everything on the screen that belongs to voice and chat. The sound itself is in voice.js, the lobby passes the lines on (hub.js)
const ICON = (() => { const m = '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5"/>', s = '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>', c = '<path d="M3.5 5h17v11.5H11L6.5 20.5v-4h-3z"/>', x = '<path d="M3 3l18 18" stroke="#ff4a34" stroke-width="3"/>'; return { mic: m, micoff: m + x, spk: s + '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', spkoff: s + '<path d="M15.5 9l5.5 6M21 9l-5.5 6" stroke="#ff4a34" stroke-width="3"/>', chat: c, chatoff: c + x }; })();
const ic = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
// the message wheel, clockwise from the top. Words between [ ] are filled in at the moment you send
const TEAMW = ['Cover me', 'I need help', 'Follow me', 'Well done'], WHEELS = () => { const t = l => [...l, ...TEAMW].map(s => ({ s, a: 0 })); return {
  ctf: t(['Attack their base', 'I have the flag', 'They have our flag', 'Defend our base']), tdm: t(['Stay together', 'Enemies here', 'Push forward', 'Fall back']), dom: t(['Take the next point', 'Hold this point', 'They are taking our point', 'Spread out']),
  att: t(['Go for [the objective]', 'I have [the item]', 'Protect [the item]', 'Wait for the team']), def: t(['Hold [the objective]', 'They have [the item]', 'They are at [the objective]', 'Fall back']),
  dm: ['Nice shot', 'Good luck', 'Good game', 'That was close', 'Ha!', 'Sorry', 'Thanks', 'Well done'].map(s => ({ s, a: 1 })) }; };
// where there is nothing to carry
const NOITEM = { 'I have [the item]': 'I am at [the objective]', 'Protect [the item]': 'Stay at [the objective]', 'They have [the item]': 'Enemies are coming' };
// your own messages on keys. "all" works in every mode, the others only in theirs
const OWNS = () => { const l = (...r) => r.map(([k, s, a = 0]) => ({ k, s, a })); return { all: l(['KeyG', 'I have [my health] health left'], ['KeyB', 'Good game!', 1], ['KeyR', 'Back in a minute', 1]), ctf: l(['KeyE', 'Flag is coming home, clear the way'], ['KeyF', 'Watch out, a sniper'], ['KeyX', 'I stay at our flag']), tdm: l(['KeyE', 'Meet me in the middle'], ['KeyF', 'Watch out, a sniper'], ['KeyX', 'I have [my weapon]']), dom: l(['KeyE', 'I take the next one'], ['KeyF', 'I stay here'], ['KeyX', 'I have [my weapon]']), asl: l(['KeyE', 'I go left'], ['KeyF', 'I go right'], ['KeyX', 'Wait, we go together']) }; };
const TACT = [['mic', 'Microphone off and on'], ['tt', 'Type to my team'], ['ta', 'Type to everybody'], ['wheel', 'Message wheel']];
// the three objectives of every Assault arena in a word, for "Go for ..." and "They are at ..."
const OBJN = { fort: ['the sea wall', 'the winch', 'the command floor'], freight: ['the signal ring', 'the door locks', 'the brake'], rig: ['the valves', 'the pressure locks', 'the drill floor'], silo: ['the huts', 'the inner lock', 'the console'], mast: ['the customs gate', 'the winches', 'the engine deck'], ward: ['the washroom', 'the switches', 'the laboratory'], keep: ['the gate', 'the winches', 'the pillar'], widow: ['the winches', 'the citadel door', 'the bridge'], mine: ['the bridgehead', 'the crystal', 'the heart'], deep: ['the wheels', 'the garden locks', 'the machine'], tomb: ['the temple door', 'the levers', 'the coffin'], seal: ['the bridgehead', 'the seal', 'the switches'], ice: ['the terminals', 'the great pump'], gun: ['the compressor', 'the control room'], express: ['the cranks', 'the fuse box', 'the brake'], museum: ['the desk', 'the statue', 'the glass case'], beacon: ['the pier', 'the yard gate', 'the lamp room'], hush: ['the galleries', 'the binding room', 'the book stand'], thorn: ['the hedge', 'the great tree', 'the heart'] };
// where the eight sentences of the wheel stand around the crosshair
const SPOTW = [[0, -286], [348, -174], [384, 0], [348, 174], [0, 286], [-348, 174], [-384, 0], [-348, -174]];
const TALK = {
  WH: WHEELS(), OWN: OWNS(), log: [], to: 0, draft: '', now: false, wh: null, tab: false, ids: [], typ: new Map(), who: new Map(), sent: [], num: [],
  // --- settings
  std() { Object.assign(TK, TKS, { asked: TK.asked }); this.WH = WHEELS(); this.OWN = OWNS(); for (const [a] of TACT) KB[a] = STD()[a].map(c => c && Object.keys(KB).some(b => b !== a && KB[b].includes(c)) ? '' : c); for (const s in this.OWN) for (const r of this.OWN[s]) if (who(r.k)) r.k = ''; },
  saved() { const a = WHEELS(), b = OWNS(), not = (x, y) => Object.fromEntries(Object.keys(y).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => [k, x[k]])); return { ...TK, wh: not(this.WH, a), own: not(this.OWN, b) }; },
  restore(o, KBs) {
    if (o && typeof o === 'object') { for (const k in TKS) if (typeof o[k] === typeof TKS[k] && (typeof o[k] !== 'number' || (o[k] >= 0 && o[k] <= 100))) TK[k] = o[k]; const one = (v, l) => { if (!l.includes(TK[v])) TK[v] = TKS[v]; }; one('join', ['on', 'off', 'last']); one('how', ['speak', 'hold']); one('from', ['all', 'team']); TK.dev = TK.dev.slice(0, 200);
      const line = r => r && typeof r === 'object' && typeof r.s === 'string' ? { s: txt(r.s, 100), a: r.a ? 1 : 0 } : null; for (const k in this.WH) { const l = o.wh?.[k]; if (Array.isArray(l) && l.length === 8 && l.every(line)) this.WH[k] = l.map(line); } for (const k in this.OWN) { const l = o.own?.[k]; if (Array.isArray(l)) this.OWN[k] = l.slice(0, 12).filter(line).map(r => ({ k: typeof r.k === 'string' ? r.k.slice(0, 24) : '', ...line(r) })); } }
    // the new keys never take one that you already use for something else
    if (KBs) for (const [a] of TACT) if (!Array.isArray(KBs[a])) KB[a] = KB[a].map(c => c && Object.keys(KB).some(b => b !== a && KB[b].includes(c)) ? '' : c); for (const s in this.OWN) for (const r of this.OWN[s]) if (r.k && who(r.k)) r.k = '';
  },
  // --- what a key does during a match. true: it was for talking
  set() { const m = match, g = m.game; return g === 'asl' ? m.as.atk === m.p.team ? 'att' : 'def' : g; },
  input(c, on, e) {
    if (this.tab && /^Digit\d$/.test(c) && match.net) { if (on && !e?.repeat) this.mark((+c[5] + 9) % 10); return true; }
    if (this.wh) { if (/^Digit[1-8]$/.test(c)) { if (on) this.wheel(0, +c[5] - 1); return true; } if (c === 'Mouse0') { if (on && this.wh.i >= 0) this.wheel(0, this.wh.i); return true; } }
    const a = who(c); if (TACT.some(t => t[0] === a)) { if (a === 'mic') { if (!e?.repeat) this.mic(on); } else if (a === 'wheel') { if (!e?.repeat) this.wheel(on); } else if (on && !e?.repeat) this.type(a === 'ta' ? 1 : 0); return true; }
    if (a || match.spec) return false; const r = this.mine(c); if (!r) return false; if (on && !e?.repeat && r.s) this.send(this.fill(r.s), r.a); return true;
  },
  mine(c) { const g = match.game, l = this.OWN[g]; return (l && l.find(r => r.k === c)) || this.OWN.all.find(r => r.k === c); },
  alone() { if (NET.game?.cfg && match.net) return false; call('You play alone, so there is nobody to talk to'); return true; },
  mic(on) {
    if (TK.how === 'hold') { VOX.hold = !!on; if (!on) return; } else if (!on) return; if (atPlay() && this.alone()) return;
    if (!VOX.possible) return call('A deathmatch has no voices, only chat'); if (!TK.voice) return call('Voice is off. You can turn it on in the menu');
    const bad = !['', 'on', 'ask'].includes(VOX.state); if (atPlay() && VOX.perm !== 'granted' && VOX.state !== 'on' && (bad || !TK.asked)) { VOX.hold = false; pause(); if (!bad) VOX.flip(true); return; } // the browser wants to ask, and for that you need the mouse
    if (TK.how === 'hold') { if (!VOX.on || !TK.asked) VOX.flip(true); return; } VOX.flip(); this.flash(); save(); },
  flash() { const e = $('vx'); clearTimeout(this.fl); e.classList.add('fl'); mix('vt', VOX.on ? 'Microphone on' : 'Microphone off'); audio.play('tick', .7); this.fl = setTimeout(() => e.classList.remove('fl'), 1600); },
  // --- the message wheel
  wheel(on, i) {
    if (on) { if (this.alone() || this.now || match.film || match.spec) return; if (!TK.chat) return call('Chat is off. You can turn it on in the menu'); this.wh = { x: 0, y: 0, i: -1, l: this.WH[this.set()].map(r => ({ s: this.fill(r.s), a: r.a })) }; $('wh').innerHTML = this.wh.l.map((r, i) => { return `<div style="left:${SPOTW[i][0]}px;top:${SPOTW[i][1]}px"><i>${i + 1}</i>${esc(r.s)}</div>`; }).join('') + `<p>Move the mouse and let go of <b class="key">${esc(keyShort(KB.wheel.find(Boolean) || ''))}</b>, or press a number</p>`; $('wh').hidden = false; return; }
    const w = this.wh; if (!w) return; this.wh = null; $('wh').hidden = true; const r = w.l[i ?? w.i]; if (r?.s) this.send(r.s, r.a);
  },
  turn(x, y) { const w = this.wh; w.x += x; w.y += y; const n = Math.hypot(w.x, w.y); if (n > 130) { w.x *= 130 / n; w.y *= 130 / n; } const i = n < 34 ? -1 : (Math.round(Math.atan2(w.x, -w.y) / (PI / 4)) + 8) % 8; if (i !== w.i) { w.i = i; [...$('wh').children].forEach((e, j) => e.classList.toggle('s', j === i)); } },
  fill(s) { const m = match, p = m.p, a = m.game === 'asl', o = a ? m.obj() : null, n = OBJN[m.sc.kk]?.[m.as.stage] || 'the objective', it = o?.item ? 'the ' + o.item : ''; if (!it && NOITEM[s]) s = NOITEM[s]; return txt(s.replace(/\[my health\]/gi, Math.max(0, Math.ceil(p.hp))).replace(/\[my weapon\]/gi, 'the ' + WNAME[p.wp]).replace(/\[the item\]/gi, it || n).replace(/\[the objective\]/gi, n).replace(/[[\]]/g, ''), 100); },
  // --- sending and getting lines
  send(s, a) {
    s = txt(s, 100); if (!s || (inGame() && this.alone())) return false; if (!TK.chat) { NET.say('Chat is off. You can turn it on in the menu'); return false; } const n = performance.now(); this.sent = this.sent.filter(t => n - t < 5000); if (this.sent.length >= 3) { NET.say('Not so fast. That message was not sent.'); return false; }
    this.sent.push(n); if (NET.put({ t: 'say', s, a: a ? 1 : 0 })) return true; NET.say('The host is gone. That message was not sent.'); return false;
  },
  got(m) { // one line, from the lobby
    const G = NET.game, p = G.P.find(p => p.id === m.i), s = txt(m.s, 100); if (!p || !s || !TK.chat || (VOX.MUTE.get(p.id)?.c && !p.me)) return; const c = G.cfg, dm = MODES[c.m][3] === 'dm', mate = !c.on || dm || circle(c, p) === circle(c, G.P.find(q => q.me) || p); if (!mate && TK.from === 'team') return;
    this.typ.delete(p.id); this.put({ n: p.nm, c: p.w ? 'W' : dm ? 'C' : p.tm, a: !!m.a && !!c.on && !dm, s, me: p.me }); if (!p.me) audio.play('tick', .45, { rate: 1.4 });
  },
  typing(m) { if (m.on) this.typ.set(String(m.i), performance.now()); else this.typ.delete(String(m.i)); },
  put(l) { l.at = performance.now(); this.log.push(l); if (this.log.length > 80) this.log.shift(); this.lines = ''; this.chat(); },
  html: l => l.x ? `<p class="mut">${esc(l.x)}</p>` : `<p><b class="${l.c}">${esc(l.n)}</b> ${l.a ? '<em>to everybody</em> ' : ''}${esc(l.s)}</p>`,
  room(first) { // who came and who went, for the lobby
    const P = NET.game.P; if (first) { this.who.clear(); this.log = []; } const ids = new Map(P.map(p => [p.id, p.nm])); if (!first) { for (const [id, n] of ids) if (!this.who.has(id)) this.put({ x: `${n} joined` }); for (const [id, n] of this.who) if (!ids.has(id)) { this.put({ x: `${n} left` }); this.typ.delete(id); } } this.who = ids; this.lines = ''; this.draw();
  },
  leave() { this.log = []; this.who.clear(); this.typ.clear(); this.close(); this.draft = ''; this.lines = ''; this.chat(); this.draw(); },
  // --- typing during a match. Your fighter stands still, the mouse still looks and shoots
  type(a) {
    if (this.alone() || match.film) return; if (!TK.chat) return call('Chat is off. You can turn it on in the menu'); this.wheel(0, -1); this.now = true; this.to = a || match.game === 'dm' ? 1 : 0; for (const k of ['fwd', 'back', 'left', 'right', 'jump', 'down']) match.keys[k] = 0; const i = $('say'); i.value = this.draft; $('sayb').hidden = false; this.box(); i.focus({ preventScroll: true }); i.select(); NET.put({ t: 'typ', on: 1 }); this.lines = '';
  },
  box() { const dm = match.game === 'dm', k = ' Esc stops.'; $('sayb').className = this.to ? 'a' : ''; mix('sayt', this.to ? 'Everybody' : match.spec ? 'Spectators' : 'Team'); mix('sayh', 'Enter sends.' + (dm ? '' : this.to ? match.spec ? ' Tab: only spectators.' : ' Tab: only my team.' : ' Tab: everybody.') + k); },
  close(keep) { if (!this.now) return; this.now = false; const i = $('say'); this.draft = keep ? i.value : ''; $('sayb').hidden = true; i.blur(); NET.put({ t: 'typ', on: 0 }); this.lines = ''; },
  // --- muting. n: place in the scores, from 0
  mark(n) { const id = this.num[n]; if (!id) return; const m = VOX.mute(id), v = !(m.v && m.c); m.v = m.c = v; audio.play('tick'); VOX.listen(performance.now()); board(true); this.draw(); },
  click(e) {
    const b = e.target.closest?.('[data-mv],[data-mc],[data-sw]'); if (!b) return; audio.play('tick'); const { mv, mc, sw } = b.dataset;
    if (mv) { const m = VOX.mute(mv); m.v = !m.v; if (!m.v && !m.vol) m.vol = 100; } if (mc) { const m = VOX.mute(mc); m.c = !m.c; }
    if (sw === 'mic') { if (!TK.voice) TK.voice = true; VOX.flip(!this.micOn()); } if (sw === 'voice') TK.voice = !TK.voice; if (sw === 'chat') TK.chat = !TK.chat; if (sw === 'ask') VOX.flip(true); if (sw === 'no') { TK.asked = true; TK.join = 'off'; VOX.flip(false); } if (sw === 'again') VOX.flip(true); if (sw) { save(); VOX.tick(1); } VOX.listen(performance.now()); this.draw();
  },
  // --- pieces of the screen
  micOn() { return TK.voice && VOX.on && TK.asked && ['on', 'ask', ''].includes(VOX.state); },
  wave: id => `<span class="lv" data-lv="${id}">${'<i></i>'.repeat(5)}</span>`,
  btn(k, id, off, dis) { const n = k === 'v' ? 'spk' : 'chat', w = (k === 'v' ? 'voice' : 'chat'); return `<button type="button" class="bt${off ? ' x' : ''}" data-m${k}="${esc(id)}" aria-pressed="${!!off}" title="${off ? 'Turn the ' + w + ' of this player on' : 'Turn the ' + w + ' of this player off'}"${dis ? ' disabled' : ''}>${ic(off ? n + 'off' : n, 20)}</button>`; },
  // a player in the lobby
  row(p, c) { const m = VOX.MUTE.get(p.id) || {}, l = VOX.line(p.id), can = VOX.same(p); return `<div class="pl pl2"><b class="${m.v && m.c ? 'mut' : c}"><span>${esc(p.nm)}${p.me ? ' (you)' : ''}</span>${this.wave(p.id)}</b><span class="mut sm">${[p.host ? 'Host' : '', p.rl ? 'over the server' : '', p.me || l ? '' : 'no voice'].filter(Boolean).join(', ')}</span>${p.me ? '' : (can ? this.btn('v', p.id, m.v, !l) : '<i></i>') + this.btn('c', p.id, m.c)}${NET.hub && !p.me ? `<button type="button" class="rmv${DOOR.sure === p.id ? ' x' : ''}" data-out="${esc(p.id)}">${DOOR.sure === p.id ? 'Sure?' : 'Remove'}</button>` : ''}</div>`; },
  switches(key) { const s = (k, i, n, on, x = '') => `<button type="button" class="tsw" role="switch" data-sw="${k}" aria-checked="${on}">${ic(i)}<b>${n}</b>${x}<i></i></button>`, K = KB.mic.find(Boolean); return s('mic', this.micOn() ? 'mic' : 'micoff', 'My microphone', this.micOn(), key && K ? `<span class="key">${esc(keyShort(K))}</span>` : '') + s('voice', TK.voice ? 'spk' : 'spkoff', 'Voices', TK.voice) + s('chat', TK.chat ? 'chat' : 'chatoff', 'Chat', TK.chat); },
  // the question at the start, or what is wrong with the microphone
  note() {
    if (!NET.game || !TK.voice || !VOX.possible) return ''; if (!TK.asked) return `<div class="ask">${ic('mic', 40)}<div><h3>Talk with the others?</h3><p>Your browser then asks if the game may use your microphone. Without it you can still listen and type.</p></div><div class="row"><button type="button" class="cta" data-sw="ask">Turn on</button><button type="button" class="cta two" data-sw="no">Only listen</button></div></div>`;
    if (!VOX.on) return ''; const s = VOX.state, still = 'You still hear the others, and you can chat.', w = { deny: ['Your browser blocks the microphone', `${still} To talk: click the icon in front of the address of this page, and allow the microphone.`], none: ['No microphone found', `${still} Plug one in, and it works.`], busy: ['The microphone does not answer', `${still} Maybe another program uses it. Close that program, or choose another microphone under Options, Voice and chat.`], unsafe: ['No microphone on this address', `${still} Browsers give the microphone only to a page with https, or to a downloaded copy.`] }[s];
    return w ? `<div class="ask no">${ic('micoff', 34)}<div><b>${w[0]}</b><p>${w[1]}</p></div><button type="button" class="cta two" data-sw="again">Try again</button></div>` : s === 'ask' ? `<div class="ask">${ic('mic', 34)}<div><b>Your browser asks for the microphone</b><p>Choose Allow in the small window at the top of the page.</p></div></div>` : '';
  },
  into(id, h) { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } },
  draw() { this.lobby(); this.panel(); this.opts?.(); },
  lobby() {
    const G = NET.game; if (cur !== 'host' || !G?.cfg) return; const c = G.cfg, dm = MODES[c.m][3] === 'dm'; this.into('l-ask', this.note()); $('l-ask').hidden = !$('l-ask')._h; this.into('l-sw', this.switches() + `<span class="mut sm">${!TK.voice ? 'You hear nobody, and nobody hears you.' : !VOX.possible ? 'A deathmatch has no voices, only chat.' : c.on ? G.spec ? 'The other spectators hear you.' : 'Your team hears you.' : dm ? 'Everybody hears you here. A deathmatch has no voices, only chat.' : 'Everybody hears you here. In the match, only your team.'}</span>`);
    $('l-chat').placeholder = TK.chat ? 'Write to everybody' : 'Chat is off'; $('l-chat').disabled = !TK.chat; this.chat(); this.fit();
  },
  // the chat of the lobby ends where the screen ends, so that the line to type in is always there
  fit() {
    const c = document.querySelector('.lch'), s = c?.closest('.sheet'); if (!s || !c.offsetParent) return; const e = $('l-log'), end = e.scrollHeight - e.scrollTop - e.clientHeight < 40;
    const h = innerWidth > 940 ? Math.max(160, Math.floor(s.getBoundingClientRect().bottom - 16 - c.parentElement.getBoundingClientRect().top - s.scrollTop)) + 'px' : ''; if (c.style.maxHeight === h) return; c.style.maxHeight = h; if (end) e.scrollTop = e.scrollHeight;
  },
  chat() { if (cur !== 'host') return; const e = $('l-log'), end = e.scrollHeight - e.scrollTop - e.clientHeight < 40; const h = this.log.map(l => this.html(l)).join('') || '<p class="mut">Nobody has written anything yet.</p>'; if (e._h !== h) { e._h = h; e.innerHTML = h; if (end) e.scrollTop = 1e6; } },
  // all players beside the pause menu
  panel() {
    const m = match, on = held && cur === 'match' && !!m?.net && !!NET.game?.cfg && (m.net.P.length > 1 || MEET.wants.length > 0); document.body.classList.toggle('haspl', on); $('plp').hidden = !on; if (!on) return; const G = NET.game, c = G.cfg, dm = m.game === 'dm', P = G.P.filter(p => !p.me), mine = G.spec ? '' : G.tm, W = P.filter(p => p.w), O = P.filter(p => !p.w);
    const row = p => { const q = VOX.MUTE.get(p.id) || { vol: 100 }, v = VOX.same(p) && TK.voice, l = VOX.line(p.id), say = [q.v && q.c ? 'both off' : q.v ? 'voice off' : q.c ? 'chat off' : v && !l ? 'no voice' : q.vol < 100 && v ? q.vol + '%' : ''].filter(Boolean); return `<div class="r"><b class="${q.c && (q.v || !v) ? 'mut' : ''}"><span>${esc(p.nm)}</span>${say.length ? `<small>${say[0]}</small>` : ''}${this.wave(p.id)}</b>${v ? `<input type="range" min="0" max="100" step="5" value="${q.v ? 0 : q.vol}" data-vol="${esc(p.id)}" aria-label="Loudness of ${esc(p.nm)}"${l ? '' : ' disabled'}>${this.btn('v', p.id, q.v, !l)}` : ''}${this.btn('c', p.id, q.c)}</div>`; };
    const box = (k, n, l) => `<section><h3 class="${k}">${n}</h3>${l.map(row).join('') || `<p class="mut sm">${k === 'W' ? 'Nobody' : 'Only bots'}</p>`}</section>`, half = Math.ceil(O.length / 2), T = k => box(k, TNAME[k] + (mine === k ? ', your team' : ''), O.filter(p => p.tm === k)), a = mine || 'A';
    const wb = W.length ? box('W', 'Watching', W) : ''; const at = document.activeElement?.dataset?.vol; if (at && this.drag) return; this.into('plp', `<h2>Players</h2>${DOOR.wants()}${this.note()}<div class="mst">${this.switches(1)}</div><div class="tw">${dm ? box('C', 'Everybody', O.slice(0, half)) + (O.length > half ? box('C', '&nbsp;', O.slice(half)) : '') : `${T(a)}${c.vs ? '' : T(other(a))}`}${wb}</div><p class="mut sm">${dm ? 'A deathmatch has no voices, only chat.' : G.spec ? 'You hear the other spectators. The teams cannot hear you, and you cannot hear them.' : c.vs ? 'You hear only your own team.' : `You hear only your own team, so ${TNAME[other(a)].toLowerCase()} has no voice button here. In the lobby it has one.`}</p>`); if (at && document.activeElement === document.body) $('plp').querySelector(`[data-vol="${at}"]`)?.focus();
  },
  waves() { if (cur !== 'host' && !held) return; for (const e of document.querySelectorAll('[data-lv]')) { const me = e.dataset.lv === NET.me, v = me ? VOX.open ? Math.max(.25, VOX.level / 90) : 0 : VOX.lv(e.dataset.lv); const s = v ? Math.max(.25, Math.min(1, v * (.8 + Math.random() * .4))).toFixed(2) : '0'; if (e._v !== s) { e._v = s; e.style.setProperty('--l', s); e.classList.toggle('on', !!v); } } },
  // --- every picture of a match
  frame(m) {
    const net = !!m.net && !!NET.game?.cfg, show = net && TK.voice && VOX.possible, now = performance.now(), hide = k => HO.off.includes(k);
    const who = show && !hide('who') ? VOX.who : [], mic = show && !hide('mymic'); $('vx').hidden = !mic && !who.length && !$('vx').classList.contains('fl'); if (net) {
      const live = VOX.live && VOX.on; if ($('vm')._k !== live) { $('vm')._k = live; $('vm').innerHTML = ic(live ? 'mic' : 'micoff', 36); $('vm').classList.toggle('off', !live); } $('vm').classList.toggle('say', VOX.open); $('vw').hidden = !who.length;
      if (who.length) { const f = who.slice(0, 3).map(r => FIGHT[r.p.f]).join(); if ($('vf')._f !== f) { $('vf')._f = f; $('vf').innerHTML = f.split(',').map(() => '<i></i>').join(''); f.split(',').forEach((k, i) => asset(`face_${k}.webp`).then(u => { const e = $('vf').children[i]; if (e && $('vf')._f === f) e.style.backgroundImage = `url(${u})`; }, console.warn)); } mix('vn', who[0].p.nm + (who.length > 1 ? ` +${who.length - 1}` : '')); $('vl').style.setProperty('--l', Math.max(.2, VOX.lv(who[0].p.id)).toFixed(2)); }
    }
    // marks above the heads of your team
    const T = $('tks'), L = []; if (net && m.game !== 'dm' && !m.film) for (const q of m.peers) { if (q.gone || q.dead || !q.a || (m.w?.who === q && m.w.view === 'eyes')) continue; const p = NET.game.P.find(p => p.id === q.id); if (!p || !VOX.same(p)) continue; const ty = this.typ.get(q.id), k = ty && now - ty < 60000 && !hide('ymark') ? 'y' : VOX.says(q.id) && !hide('tmark') ? 's' : ''; if (!k) continue; const v = V(q.p.x, q.p.y + 2.15, q.p.z).project(m.cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue; L.push([k, (v.x + 1) * 50, (1 - v.y) * 50]); }
    while (T.childElementCount < L.length) T.append(document.createElement('div')); while (T.childElementCount > L.length) T.lastChild.remove(); L.forEach(([k, x, y], i) => { const e = T.children[i]; if (e._k !== k) { e._k = k; e.className = 'tk ' + k; e.innerHTML = k === 'y' ? ic('chat', 27) + 'typing' : ic('spk', 27); } e.style.left = x.toFixed(2) + '%'; e.style.top = y.toFixed(2) + '%'; });
    // the last lines
    const l = net && !hide('chat') ? this.log.filter(l => !l.x && now - l.at < (this.now ? 60000 : 9000)).slice(-5) : [], h = l.map(l => l.at).join(); if (this.lines !== h || !$('cl')._h) { this.lines = h; $('cl')._h = 1; $('cl').innerHTML = l.map(l => this.html(l)).join(''); } l.forEach((l, i) => { const o = this.now ? 1 : Math.min(1, Math.max(0, (9000 - (now - l.at)) / 700)), e = $('cl').children[i]; if (e && e._o !== o) { e._o = o; e.style.opacity = o; } });
    if (this.now && !atPlay()) this.close(1); if (this.now) this.box(); if (this.wh && !atPlay()) this.wheel(0, -1); if (this.tab && !atPlay()) this.tab = false;
  }
};
// --- the tab "Voice and chat" in the options
Object.assign(TALK, {
  wm: 'ctf', am: 'att', om: 'all', at: null, meter: false, dev: null,
  // sentences with the words between [ ] shown as a small plate. They are plain text again while you type in them
  show: s => esc(s).replace(/\[(my health|my weapon|the objective|the item)\]/gi, '<em>$1</em>'),
  line(r, i, key, own) { return `<div class="om">${own ? `<button type="button" class="k${key ? '' : ' w'}" data-ok="${i}" aria-label="Key of message ${i + 1}">${key ? esc(key) : '+'}</button>` : `<span class="k">${i + 1}</span>`}<div class="s"><input type="text" maxlength="100" data-oi="${i}" value="${esc(r.s)}" placeholder="New message" spellcheck="false" autocomplete="off" aria-label="Message ${i + 1}"><span>${this.show(r.s)}</span></div><button type="button" class="to" data-ot="${i}" title="Who gets it">${r.a ? 'All' : 'Team'}</button></div>`; },
  wk() { return this.wm === 'asl' ? this.am : this.wm; },
  opts() {
    if (!this.dev) return; const S = (i, v) => mix('ts-' + i, v), K = a => keyShort(KB[a].find(Boolean) || ''), mk = K('mic') || 'the key'; for (const [i, v] of [['t-voice', TK.voice], ['t-chat', TK.chat]]) $(i).setAttribute('aria-checked', v); $('t-vi').innerHTML = ic(TK.voice ? 'spk' : 'spkoff'); $('t-ci').innerHTML = ic(TK.chat ? 'chat' : 'chatoff');
    const bad = { deny: 'Blocked by your browser', none: 'Not found', busy: 'Does not answer', unsafe: 'Not on this address' }[VOX.state]; S('mic', !TK.voice ? 'Off' : bad || (NET.game ? this.micOn() ? 'On' : 'Off' : { on: 'On', off: 'Off', last: TK.last ? 'On' : 'Off' }[TK.join])); $('ts-mic').className = bad && TK.voice ? 'bad' : ''; S('voice', !TK.voice ? 'Off' : TK.vol + '%'); S('chat', !TK.chat ? 'Off' : TK.from === 'team' ? 'Only my team' : 'Team and everybody'); S('wheel', K('wheel') || 'No key'); { const n = Object.values(this.OWN).flat().filter(r => r.k && r.s).length; S('own', n ? `${n} ${n === 1 ? 'key' : 'keys'}` : 'None'); } S('keys', TACT.map(([a]) => K(a)).filter(Boolean).join(' ') || 'No keys');
    press($('t-join'), TK.join); press($('t-how'), TK.how); $('t-how').children[1].textContent = `While I hold ${mk}`; mix('t-howt', TK.how === 'hold' ? `Nothing is sent until you hold ${mk}.` : `When I speak: ${mk} turns the microphone off and on again.`); press($('t-from'), TK.from); $('t-vol').value = TK.vol; mix('t-volv', '' + TK.vol); $('t-soft').checked = TK.soft; $('t-gate').value = TK.gate; $('t-gatef').hidden = TK.how === 'hold'; $('t-mt').style.setProperty('--g', TK.gate + '%');
    const B = { deny: ['Your browser blocks the microphone', 'You still hear your team, and you can chat.<br>To talk: click the icon in front of the address of this page, and allow the microphone.'], none: ['No microphone found', 'Plug one in, and it works.'], busy: ['The microphone does not answer', 'Maybe another program uses it. Close that program, or choose another microphone here.'], unsafe: ['No microphone on this address', 'Browsers give the microphone only to a page with https, or to a downloaded copy.'] }[VOX.state]; this.into('t-bad', B ? `<b>${B[0]}</b><span>${B[1]}</span><button type="button" class="cta two" data-try="1">Try again</button>` : ''); $('t-bad').hidden = !B;
    const l = VOX.mics, i = l.findIndex(d => d.id === TK.dev), names = JSON.stringify([l.map(d => d.n), i]); if (this.dn !== names) { this.dn = names; this.dev.items(['Standard microphone', ...l.map(d => d.n)], i + 1); }
    const run = VOX.state === 'on' && VOX.meter; $('t-try').hidden = run; $('t-self').setAttribute('aria-pressed', VOX.self && run); press($('t-wm'), this.wm); press($('t-am'), this.am); $('t-am').hidden = this.wm !== 'asl'; press($('t-om'), this.om); for (const b of document.querySelectorAll('#t-wp [data-as]')) b.hidden = this.wm !== 'asl'; const typing = document.activeElement?.matches?.('[data-oi]'); if (!typing) this.lists();
    this.into('t-keys', TACT.map(([a, n]) => `<div><span>${a === 'mic' && TK.how === 'hold' ? 'Hold it to talk' : n}</span>${[0, 1].map(i => `<button data-a="${a}" data-i="${i}" aria-label="${n}, ${i ? 'second' : 'first'} key: ${keyName(KB[a][i])}" class="${KB[a][i] ? '' : 'mut'}">${esc(keyName(KB[a][i]))}</button>`).join('')}</div>`).join(''));
  },
  lists() { this.into('t-wl', this.WH[this.wk()].map((r, i) => this.line(r, i)).join('')); this.into('t-ol', [...this.OWN[this.om], { k: '', s: '', a: 0 }].slice(0, 12).map((r, i) => this.line(r, i, r.k ? keyShort(r.k) : '', 1)).join('')); },
  say(s) { $('t-msg').textContent = s; $('t-msg').hidden = !s; },
  // a key for one of your own messages. It is taken away from whatever used it before, and you hear what that was
  setKey(c) {
    const { own: s, i } = wait4; wait4 = null; const l = this.OWN[s]; if (c === 'Escape') this.say(''); else if (c === 'Delete' || c === 'Backspace') { if (l[i]) l[i].k = ''; this.say(''); } else {
      let m = ''; const o = who(c); if (o) { KB[o][KB[o].indexOf(c)] = ''; m = KB[o].some(Boolean) ? `${keyName(c)} was also "${aname(o)}". That still has its other key.` : `${keyName(c)} was "${aname(o)}". That has no key now, so give it a new one${TACT.some(t => t[0] === o) ? ' below' : ' under Keys'}.`; }
      for (const q in this.OWN) if (q === s || q === 'all' || s === 'all') for (const r of this.OWN[q]) if (r.k === c && r !== l[i]) { r.k = ''; m = `${keyName(c)} was the key of "${r.s}". That message has no key now.`; } if (!l[i]) l[i] = { k: '', s: '', a: 0 }; l[i].k = c; this.say(m); audio.play('tick'); }
    this.tidy(); drawKeys(); save(); this.draw(); if (l[i] && !l[i].s) $('t-ol').querySelector(`[data-oi="${i}"]`)?.focus();
  },
  freed(c) { let m = ''; for (const s in this.OWN) for (const r of this.OWN[s]) if (r.k === c) { r.k = ''; if (r.s) m = ` The message "${r.s}" has no key now.`; } return m; }, // an ordinary action took this key
  tidy() { for (const s in this.OWN) this.OWN[s] = this.OWN[s].filter(r => r.k || r.s); },
  // the meter runs while its section is open, but the browser is never asked before you click
  watch() { const open = cur === 'options' && !$('t-pane').hidden && $('t-pane').querySelector('[data-k=mic]').open; if (!open) { this.meter = false; VOX.self = false; } const on = open && (this.meter || VOX.perm === 'granted'); if (on !== VOX.meter) { VOX.meter = on; VOX.tick(1); this.opts(); } if (open) { const v = VOX.state === 'on' ? VOX.level : 0, e = $('t-mt'); e.style.setProperty('--v', v.toFixed(1) + '%'); } },
  startOpts() {
    this.dev = drop('t-dev', ['Standard microphone'], (v, q) => { if (q) return; VOX.pick(v ? VOX.mics[v - 1]?.id || '' : ''); save(); }); const set = (k, f) => v => { TK[k] = v; f?.(v); save(); this.draw(); }; chips('t-join', set('join', v => { if (v !== 'last') TK.last = v === 'on'; })); chips('t-how', set('how', () => { VOX.hold = false; })); chips('t-from', set('from')); chips('t-wm', v => { this.wm = v; this.opts(); }); chips('t-am', v => { this.am = v; this.opts(); }); chips('t-om', v => { this.om = v; this.say(''); this.opts(); });
    $('t-voice').onclick = () => { TK.voice = !TK.voice; audio.play('tick'); save(); VOX.tick(1); this.draw(); }; $('t-chat').onclick = () => { TK.chat = !TK.chat; audio.play('tick'); save(); this.draw(); }; $('t-vol').oninput = e => { TK.vol = +e.target.value; mix('t-volv', e.target.value); mix('ts-voice', TK.vol + '%'); VOX.listen(performance.now()); }; $('t-gate').oninput = e => { TK.gate = Math.max(2, Math.min(85, +e.target.value)); $('t-mt').style.setProperty('--g', TK.gate + '%'); }; for (const i of ['t-vol', 't-gate']) $(i).onchange = () => save(); $('t-soft').onchange = e => { TK.soft = e.target.checked; save(); };
    $('t-try').onclick = () => { this.meter = true; VOX.meter = true; VOX.again(); }; $('t-self').onclick = () => { this.meter = VOX.meter = true; VOX.self = !VOX.self; if (VOX.state !== 'on') VOX.again(); this.opts(); }; $('t-bad').onclick = e => { if (e.target.dataset.try) { this.meter = VOX.meter = true; VOX.again(); } }; $('t-reset').onclick = () => { this.std(); this.say(''); audio.play('tick'); drawKeys(); save(); VOX.tick(1); this.draw(); };
    $('t-keys').onclick = e => askKey(e);
    const L = own => own ? this.OWN[this.om] : this.WH[this.wk()]; for (const [id, own] of [['t-wl', 0], ['t-ol', 1]]) {
      const e = $(id); e.oninput = q => { const i = +q.target.dataset.oi, l = L(own); if (!l[i]) l[i] = { k: '', s: '', a: 0 }; l[i].s = txt(q.target.value, 100); q.target.nextSibling.innerHTML = this.show(l[i].s); }; e.addEventListener('focusin', q => { if (q.target.dataset.oi) this.at = q.target; }); e.onkeydown = q => { if (q.key === 'Enter' && !q.isComposing && q.target.dataset.oi) { q.preventDefault(); q.target.blur(); } };
      e.addEventListener('focusout', q => { if (!q.target.dataset.oi) return; if (own) this.tidy(); else { const i = +q.target.dataset.oi, l = L(0); if (!l[i].s) l[i].s = WHEELS()[this.wk()][i].s; } save(); setTimeout(() => this.opts()); });
      e.onclick = q => { const b = q.target.closest('button'); if (!b || wait4) return; if (b.dataset.ot) { const r = L(own)[+b.dataset.ot]; if (r) { r.a = +!r.a; audio.play('tick'); save(); this.opts(); } } if (b.dataset.ok) { const i = +b.dataset.ok; wait4 = { own: this.om, i }; b.classList.add('act'); b.textContent = '?'; this.say('Press the key for this message. Esc cancels, Delete empties it.'); } }; }
    // "Put in": a word that is filled in when you send. It goes where you were typing
    for (const id of ['t-wp', 't-op']) $(id).addEventListener('mousedown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); const box = $(id === 't-op' ? 't-ol' : 't-wl'), i = box.contains(document.activeElement) ? document.activeElement : this.at && box.contains(this.at) ? this.at : [...box.querySelectorAll('input')].at(-1); i.focus(); const t = `[${b.textContent}]`, a = i.selectionStart ?? i.value.length, v = i.value; if (v.length + t.length > 98) return; const pre = a && !/\s$/.test(v.slice(0, a)) ? ' ' : '', post = v.slice(i.selectionEnd) && !/^\s/.test(v.slice(i.selectionEnd)) ? ' ' : ''; i.setRangeText(pre + t + post, a, i.selectionEnd, 'end'); i.dispatchEvent(new Event('input', { bubbles: true })); });
    setInterval(() => this.watch(), 60); this.opts();
  }
});
TALK.start = () => { // --- listeners
  const say = $('say'), form = e => { const c = e.target; return c?.matches?.('input[type=text],textarea') || c?.isContentEditable; };
  say.onkeydown = e => { if (e.isComposing) return; if (e.repeat && !say.value && e.key.length === 1) return e.preventDefault(); if (e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; const s = say.value; if (!s.trim() || TALK.send(s, TALK.to)) TALK.close(); } else if (e.key === 'Tab') { e.preventDefault(); if (match.game !== 'dm' && !e.repeat) { TALK.to = +!TALK.to; TALK.box(); } } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); TALK.close(1); } };
  say.onblur = () => { if (TALK.now) setTimeout(() => { if (TALK.now && atPlay()) say.focus({ preventScroll: true }); }); };
  addEventListener('mousedown', e => { if (TALK.now) e.preventDefault(); }, true);
  // the microphone key also works in the menu and in the lobby, and letting go of it always counts
  addEventListener('keydown', e => { if (e.repeat || atPlay() || wait4 || form(e) || !NET.game || (cur !== 'host' && !held) || e.ctrlKey || e.metaKey) return; if (who(e.code) === 'mic') TALK.mic(1); });
  addEventListener('keyup', e => { if (VOX.hold && KB.mic.includes(e.code)) VOX.hold = false; }, true); addEventListener('mouseup', e => { if (VOX.hold && KB.mic.includes('Mouse' + e.button)) VOX.hold = false; }, true); addEventListener('blur', () => { VOX.hold = false; });
  document.addEventListener('click', e => TALK.click(e)); addEventListener('input', e => { const id = e.target.dataset?.vol; if (!id) return; const m = VOX.mute(id); m.vol = +e.target.value; m.v = !m.vol; TALK.drag = 1; VOX.listen(performance.now()); const s = e.target.parentElement.querySelector('small'); if (s) s.textContent = m.vol && m.vol < 100 ? m.vol + '%' : ''; }); addEventListener('change', e => { if (e.target.dataset?.vol) { TALK.drag = 0; TALK.panel(); } });
  $('l-say').onsubmit = e => { e.preventDefault(); const i = $('l-chat'); if (!i.value.trim() || TALK.send(i.value, 1)) i.value = ''; }; setInterval(() => TALK.waves(), 90); VOX.change = () => TALK.draw(); VOX.begin(); TALK.startOpts();
};
addEventListener('resize', () => TALK.fit());
