// What comes after a match: the vote with its six pictures, your own list of arenas, and how far a match of several rounds is. The counting itself is in match.js (after, ballot, polling)
const VOTE = {
  past: [], big: null, x: 0, y: 0, key_: '',
  // what the host chose for the arenas. Alone it is what stands in the rules now
  how(m) { const c = m.net?.cfg; return c ? { ls: c.ls, mixed: c.mixed, only: c.only } : { ls: RULE.ls[MODES.findIndex(x => x[3] === m.game)], mixed: RULE.mixed, only: RULE.only }; },
  // the arenas of this mode with a place for every person who plays, and the one you are in
  field(m) { const g = MODES.findIndex(x => x[3] === m.game), n = m.net ? m.net.P.filter(p => !p.w).length : 1, room = i => (m.net?.cfg?.vs && m.game !== 'dm' ? MI[i].cap >> 1 : MI[i].cap) >= n, now = MI.findIndex(x => x.k === m.sc.kk), H = this.how(m); return { now, all: forG(g).filter(room), own: H.ls.filter(i => forG(g).includes(i) && room(i)), ...H, ls: undefined }; },
  mix(l) { l = [...l]; for (let i = l.length; i > 1;) { const j = Math.random() * i-- | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; },
  // five other arenas, not the ones of the last matches as long as there are enough, and the same one again
  cards(m) { const F = this.field(m), pool = (F.only && F.own.length ? F.own : F.all).filter(i => i !== F.now), age = i => { const k = this.past.indexOf(i); return k < 0 ? 99 : k; }, l = this.mix(pool).sort((a, b) => Math.min(age(b), 5) - Math.min(age(a), 5)).slice(0, 5); return [...this.mix(l), F.now]; },
  next(m) { const F = this.field(m), l = F.own.length ? F.own : [...F.all].sort((a, b) => MI[a].n.localeCompare(MI[b].n, 'en')); if (!F.mixed) return l[(l.indexOf(F.now) + 1) % l.length]; const o = this.mix(l.filter(i => i !== F.now)), n = Math.floor(l.length / 2), old = this.past.slice(0, n); return o.find(i => !old.includes(i)) ?? o[0]; },
  // to the next arena. Online the lobby tells everybody, alone you go by yourself
  go(i) {
    const m = match, G = m.net, k = MI.findIndex(x => x.k === m.sc.kk); this.past = [k, ...this.past.filter(x => x !== k)].slice(0, 12);
    if (G) { const c = G.cfg, cap = MI[i].cap; if (this.big?.at !== c.size) this.big = { size: c.size, bt: c.bt }; const size = c.vs && MODES[c.m][3] !== 'dm' ? cap : Math.min(this.big.size, cap); this.big.at = size; G.set({ map: i, size, bt: Math.min(this.big.bt, cap - 2) }); MEET.tell(); return; } // a small arena lowers the number of players only while you are in it
    SIT = !!m.spec; eager = touch && !m.spec || !inside(m) ? 0 : 1; if (inside(m)) release(); m.enter('menu'); RULE.map = i; showMode(); enterMatch();
  },
  // the line under the winner
  after(m) { const s = Math.ceil(Math.max(0, m.end)), t = m.last && m.rounds > 1 ? this.tale(m) + '. ' : ''; return t + (!m.last ? m.extra && m.rn === m.rounds - 1 ? `One more attack for each team, in ${s}` : `Round ${m.rn + 1} of ${m.rounds} starts in ${s}` : m.law.nx === 0 ? `The vote for the next arena starts in ${s}` : m.law.nx === 1 ? `The next arena comes in ${s}` : `The next match starts in ${s}`); },
  tale(m) { const [a, b] = Object.entries(m.wins).sort((x, y) => (y[0] === m.champ) - (x[0] === m.champ) || y[1] - x[1]).map(x => x[1]); return `${a || 0} to ${b || 0} in rounds`; },
  sudden() { const m = match; MQ.length = DQ.length = 0; mix('sdt', m.game === 'ctf' ? `The next capture wins${m.rounds > 1 ? ' the round' : ''}` : m.game === 'tdm' ? 'The next point decides' : 'You play on until somebody is in front'); const e = $('match'); e.classList.add('sud'); clearTimeout(this.st); this.st = setTimeout(() => e.classList.remove('sud'), 3600); anim($('sdn')); audio.play('alarm', .9, { pure: 1 }); },
  pips(e, n, of) { const h = Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join(''); if (e._h !== h) { e._h = h; e.innerHTML = h; } },
  // every picture: the rounds beside the clock, and the vote
  frame(m, top, p) {
    const n = m.rounds, on = n > 1 || !!m.ot, M = $('match').classList; $('rds').hidden = !on; M.toggle('rds', on); M.toggle('ot', !!m.ot);
    if (on) { const need = Math.min(3, (n >> 1) + 1), dm = m.game === 'dm', a = dm ? top ? top[0]?.id : p.id : 'A', b = dm ? top ? m.wins[top[1]?.id] || 0 : Math.max(0, ...Object.entries(m.wins).filter(([k]) => k !== a).map(x => x[1])) : m.wins.B || 0; mix('rdt', m.ot ? 'Sudden death' : `Round ${Math.min(n, m.rn + (m.still ? 0 : 1))} of ${n}`); this.pips($('rpA'), m.wins[a] || 0, n > 1 ? need : 0); this.pips($('rpB'), b, n > 1 ? need : 0); }
    const v = m.phase === 'vote' && m.cand.length > 1 && !m.going && m.mode !== 'menu'; if ($('vote').hidden === v) { $('vote').hidden = !v; M.toggle('voting', v); if (v) this.open(m); } if (v) this.draw(m);
  },
  open(m) { this.x = innerWidth / 2; this.y = innerHeight / 2; this.key_ = ''; if ($('board').classList.contains('on')) board(false); $('dead').classList.remove('on'); $('gore').dataset.o = 0; audio.play('point', .8, { pure: 1 }); },
  draw(m) {
    const G = m.net, me = m.p.id, k = m.cand.join(), all = m.voters(), V = all.filter(id => m.votes[id] !== undefined); if (this.key_ !== k) {
      this.key_ = k; $('vgrid').innerHTML = m.cand.map((i, j) => { const last = j === m.cand.length - 1; return `<button type="button" class="vcd" data-i="${j}"><img alt=""><kbd>${j + 1}</kbd><b class="n"></b><span class="t"><b>${esc(MI[i].n)}${last ? ' again' : ''}</b><span>${last ? 'The arena you just played' : upto(MI[i])}</span></span><span class="w"></span></button>`; }).join(''); [...$('vgrid').children].forEach((e, j) => picture(e.querySelector('img'), `shot_${MI[m.cand[j]].k}.jpg`)); this.set($('vfoot'), `<span class="key">1</span>to <span class="key">${m.cand.length}</span>or click to ${G ? 'vote. You can still change your mind.' : 'choose where you play next.'}`);
      const w = m.rounds > 1 ? m.champ : m.win, dm = m.game === 'dm', who = dm ? m.all.find(b => b.id === w)?.n || 'Nobody' : TNAME[w], sc = m.rounds > 1 ? this.tale(m) : dm ? '' : w === 'B' ? `${m.score.B} to ${m.score.A}` : `${m.score.A} to ${m.score.B}`; mix('vt1', `${w ? `${who === 'You' ? 'You' : who} won${sc ? ' ' + sc : ''}` : `A draw${sc ? ', ' + sc : ''}`} in ${MI[arena].n}. ${MODES.find(x => x[3] === m.game)[0]}.`);
    }
    const n = m.polls(), top = Math.max(...n); mix('vt2', all.length > 1 ? `${V.length} of ${all.length} voted` : 'Your choice'); mix('vt3', mmss(Math.ceil(m.end))); put('vbar', 'width', (m.end / VOTE_T * 100).toFixed(1) + '%');
    const lock = !!document.pointerLockElement && !held; $('vcur').hidden = !lock; let at = -1; if (lock) { $('vcur').style.transform = `translate(${this.x}px,${this.y}px)`; at = this.under(); }
    [...$('vgrid').children].forEach((e, j) => { e.classList.toggle('me', m.votes[me] === j); e.classList.toggle('lead', top > 0 && n[j] === top); e.classList.toggle('h', at === j); e.setAttribute('aria-pressed', m.votes[me] === j); const q = e.querySelector('.n'), s = n[j] && all.length > 1 ? '' + n[j] : ''; if (q.textContent !== s) q.textContent = s; this.set(e.querySelector('.w'), all.length < 2 ? '' : V.filter(id => m.votes[id] === j).slice(0, 5).map(id => { const f = FIGHT[G ? G.P.find(p => p.id === id)?.f || 0 : RULE.f]; this.face(f); return `<i data-f="${f}"${id === me ? ' class="y"' : ''}${this.F[f] ? ` style="background-image:url(${this.F[f]})"` : ''}></i>`; }).join('')); });
  },
  set(e, h) { if (e._h !== h) { e._h = h; e.innerHTML = h; } }, F: {}, face(f) { if (f in this.F) return; this.F[f] = ''; asset(`face_${f}.webp`).then(u => { this.F[f] = u; }, console.warn); },
  get on() { return cur === 'match' && match?.phase === 'vote' && !$('vote').hidden; },
  pick(i) { const m = match; if (!this.on || !(i >= 0 && i < m.cand.length)) return; if (m.votes[m.p.id] !== i) audio.play('tick'); m.ballot(m.p.id, i); },
  // the number keys. While you play the browser holds the mouse, so the vote has a pointer of its own: letting the mouse go would cost everybody a click in the next arena
  key(c, on) { if (!this.on || !on || $('lvd').open) return false; const n = /^(?:Digit|Numpad)([1-6])$/.exec(c); if (n) { this.pick(n[1] - 1); return true; } return c === 'Space' || c === 'Tab'; },
  under() { return +(document.elementsFromPoint(this.x, this.y).find(e => e.classList?.contains('vcd'))?.dataset.i ?? -1); }
};
Match.prototype.trip = VOTE;
$('vgrid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) VOTE.pick(+b.dataset.i); });
addEventListener('pointermove', e => { if (!VOTE.on || !document.pointerLockElement || held) return; e.stopImmediatePropagation(); VOTE.x = Math.max(0, Math.min(innerWidth - 4, VOTE.x + e.movementX)); VOTE.y = Math.max(0, Math.min(innerHeight - 4, VOTE.y + e.movementY)); }, true);
for (const t of ['pointerdown', 'mousedown']) addEventListener(t, e => { if (!VOTE.on || !document.pointerLockElement || held) return; e.stopImmediatePropagation(); if (t === 'pointerdown' && !e.button) VOTE.pick(VOTE.under()); }, true);
// --- your own list of arenas, for each mode
const LIST = {
  g: 0, open() { this.g = RULE.g; $('lsh').textContent = 'My arenas: ' + MODES[this.g][0].toLowerCase(); $('ls-g').innerHTML = forG(this.g).slice().sort((a, b) => MI[a].n.localeCompare(MI[b].n, 'en')).map(i => `<button type="button" class="vcd" data-i="${i}"><img alt=""><kbd></kbd><span class="t"><b>${esc(MI[i].n)}</b></span></button>`).join(''); for (const e of $('ls-g').children) picture(e.querySelector('img'), `shot_${MI[e.dataset.i].k}.jpg`); this.draw(); $('lsd').showModal(); $('ls-g').scrollTop = 0; },
  draw() {
    const l = RULE.ls[this.g]; for (const e of $('ls-g').children) { const n = l.indexOf(+e.dataset.i), k = e.querySelector('kbd'); e.setAttribute('aria-pressed', n >= 0); k.hidden = n < 0; k.textContent = n + 1; }
    $('ls-o').innerHTML = l.map((i, j) => `<li><i>${j + 1}</i><img alt="" data-k="${MI[i].k}"><b>${esc(MI[i].n)}</b><button type="button" class="bt" data-j="${j}" data-d="-1" aria-label="${esc(MI[i].n)} earlier"${j ? '' : ' disabled'}>↑</button><button type="button" class="bt" data-j="${j}" data-d="1" aria-label="${esc(MI[i].n)} later"${j < l.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="bt" data-j="${j}" data-d="0" aria-label="Take ${esc(MI[i].n)} out">✕</button></li>`).join(''); for (const e of $('ls-o').querySelectorAll('img')) picture(e, `shot_${e.dataset.k}.jpg`);
    $('ls-no').hidden = !!l.length; $('ls-cl').hidden = !l.length; $('ls-mx').setAttribute('aria-checked', RULE.mixed); $('ls-on').setAttribute('aria-checked', RULE.only);
  }, put(l) { RULE.ls[this.g] = l; audio.play('tick'); this.draw(); lawShow(); save(); }
};
$('ru-my').onclick = () => LIST.open(); $('lsx').onclick = () => $('lsd').close(); $('ls-cl').onclick = () => LIST.put([]);
$('ls-g').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, l = RULE.ls[LIST.g]; LIST.put(l.includes(i) ? l.filter(x => x !== i) : [...l, i]); };
$('ls-o').onclick = e => { const b = e.target.closest('button'); if (!b) return; const l = [...RULE.ls[LIST.g]], j = +b.dataset.j, d = +b.dataset.d, [x] = l.splice(j, 1); if (d) l.splice(j + d, 0, x); LIST.put(l); $('ls-o').querySelector(`[data-j="${Math.max(0, Math.min(l.length - 1, j + d))}"][data-d="${d}"]:not(:disabled)`)?.focus(); };
for (const [i, k] of [['ls-mx', 'mixed'], ['ls-on', 'only']]) $(i).onclick = () => { RULE[k] = !RULE[k]; LIST.put(RULE.ls[LIST.g]); };
