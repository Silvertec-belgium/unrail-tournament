// The Classic HUD, laid out as in 1999: a figure that lights up with your armour, plates in your own colour, all ten weapon places, and how far you are behind the leader.
// Drawn in a picture of 1600 by 900; every group sits in its own corner (#cls in index.html) and scales with the window. The same drawing is used in a match and beside the options
const HCOL = [['#ff3b2f', 'Red'], ['#3f8cff', 'Blue'], ['#35d04f', 'Green'], ['#ffc21a', 'Gold'], ['#b56bff', 'Purple'], ['#e8edf2', 'White']], HTC = { A: '#ff3b2f', B: '#3f8cff', G: '#35d04f', Y: '#ffc21a' };
const CLS = {
  white: false,
  plate(x, y, w, h, on, c = 'var(--c)') { const k = h > 65 ? 12 : 9, d = `M${x + k} ${y}H${x + w}V${y + h - k}L${x + w - k} ${y + h}H${x}V${y + k}Z`; return `<path d="${d}" fill="${on ? c : '#0b0a14'}" fill-opacity="${on ? this.white ? .3 : .62 : .5}"/><path d="${d}" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="${h > 65 ? 3 : 2.5}"/>`; },
  num: (x, y, t, s = 66) => `<text x="${x}" y="${y}" font-size="${String(t).length > 3 ? s * .8 : s}" text-anchor="end">${t}</text>`, edge: 'class="s e"',
  // one half of the figure; the other half is its mirror. The number is the armour from which a piece lights up
  F: [[150, 'M80 14Q100 15 100 38L96 56 80 62Z'], [1, 'M80 74L108 68 118 86 112 118 80 128Z'], [50, 'M80 133L110 123 106 150 80 158Z'], [100, 'M113 65Q136 63 140 84L138 97 122 91Z'], [150, 'M124 96L139 102 141 133 128 134Z'], [150, 'M128 139L142 138 146 172 134 176Z'], [999, 'M134 181L147 177 148 194 138 198Z'], [100, 'M80 163L107 155 110 170 80 180Z'], [100, 'M84 185L111 175 113 222 92 226Z'], [150, 'M92 232L112 228 110 280 95 282Z'], [150, 'M94 287L110 285 120 304 94 306Z']],
  // q: finds a group by its id. o: { colour, hp, ar, belt, frags, time, rank, spread, gun, ammo: [how full, or null for a place without a weapon], keys, shots, note, insta, teams: [[colour, score, words]], face, who, said }. A group is only drawn again when something in it changed
  draw(q, o) {
    this.white = o.colour === '#e8edf2'; const c = q('cls'); if (c._c !== o.colour) { c._c = o.colour; c.style.setProperty('--c', o.colour); } const P = this.plate.bind(this), N = this.num, E = this.edge, W = this.white, set = (id, k, f) => { const e = q(id), v = k + '|' + W; if (e._k !== v) { e._k = v; e.innerHTML = f(); } }, ic = 'fill="var(--c)" stroke="#fff" stroke-width="1.5"';
    const ar = Math.ceil(o.ar + o.belt), lit = o.belt > 0 ? 999 : ar;
    set('cFg', lit + '/' + (o.belt > 0), () => { const h = this.F.map(([n, d]) => `<path d="${d}" fill="${lit >= n && ar ? o.belt > 0 ? '#ffd23f' : 'var(--c)' : '#0b0a14'}" fill-opacity="${lit >= n && ar ? 1 : .55}" stroke="${lit >= n && ar ? '#fff' : 'var(--c)'}" stroke-width="2.4" stroke-opacity=".85"/>`).join(''); return `<g transform="translate(1492 2) scale(.58)">${h}<g transform="translate(160) scale(-1 1)">${h}</g></g>`; });
    set('cAr', ar, () => P(1366, 8, 120, 54) + N(1440, 51, ar, 46) + `<path d="M1450 22l14-6 14 6v11q-2 11-14 17-12-6-14-17z" ${ic}/>`);
    set('cHp', o.hp, () => P(1366, 66, 120, 54, 0, o.hp <= 25 ? '#ff5a3c' : undefined) + N(1440, 109, o.hp, 46) + `<path d="M1459 79h10v9h9v10h-9v9h-10v-9h-9v-10h9z" ${ic}/>`);
    set('cFr', o.frags, () => P(10, 816, 150, 74, 1) + N(140, 876, o.frags));
    const row = (k, v, y) => `<text ${E} x="14" y="${y}" font-size="27">${k}</text><text class="e" x="158" y="${y}" font-size="31" text-anchor="end">${v}</text>`; set('cTi', o.time, () => row('Time', o.time, 732)); set('cRk', o.rank + o.spread, () => row('Rank', o.rank, 764) + row('Spread', o.spread, 796));
    set('cSh', o.shots, () => P(1412, 816, 178, 74, 1) + N(1570, 876, o.shots)); set('cNo', o.note || '', () => o.note ? `<text ${E} x="1588" y="806" font-size="25" text-anchor="end">${o.note}</text>` : '');
    const T = o.teams || []; set('cSc', JSON.stringify(T) + !!o.note, () => T.map(([c, n], i) => { const y = 800 - (T.length - i) * 64 + 8 - (o.note ? 26 : 0); return P(1470, y, 120, 56, 0, c) + N(1576, y + 44, n, 48) + (o.flags ? '' : `<path d="M1486 ${y + 14}h22v28h-22z" fill="${c}" stroke="#fff" stroke-width="1.6"/>`); }).join(''));
    set('cFl', o.flags ? JSON.stringify(T) + !!o.note : '', () => !o.flags ? '' : T.map(([c, , t], i) => { const y = 800 - (T.length - i) * 64 + 8 - (o.note ? 26 : 0); return `<g fill="${c}" stroke="#fff" stroke-width="1.6"><path d="M1486 ${y + 10}h4v36h-4z"/><path d="M1490 ${y + 11}l30 8-30 11z"/></g><text ${E} x="1460" y="${y + 37}" font-size="24" text-anchor="end">${t}</text>`; }).join(''));
    // the ten places. A place is a plate of its own, so that a shot only draws one small thing again
    const R = q('cRw'); if (!R.childElementCount) R.innerHTML = GUN.slice(0, 10).map((w, i) => `<div data-i="${i}"><svg viewBox="-3 -3 124 92"></svg><b></b><span class="gs g-${w}"></span><i><u></u></i></div>`).join('');
    [...R.children].forEach((e, i) => { const a = o.ammo[i], on = i === o.gun, k = (a !== null) + '/' + on + '/' + o.keys[i] + W; if (e._k !== k) { e._k = k; e.className = (on ? 'on' : '') + (a === null ? ' no' : ''); e.firstChild.innerHTML = P(0, on ? 0 : 12, 118, on ? 86 : 74, on); e.children[1].textContent = o.keys[i]; } const w = Math.round((a ?? 0) * 100) + '%', u = e.lastChild.firstChild; if (u._w !== w) { u._w = w; u.style.width = w; } e.classList.toggle('mt', a === 0); });
    // who talks, with what they say. The picture of the face comes when it is loaded
    const F = q('cFa'), k = (o.who || '') + '|' + (o.said || '') + '|' + o.face; if (F._k !== k) { F._k = k; F.hidden = !o.face; if (o.face) { asset(`face_${o.face}.webp`).then(u => { if (F._k === k) F.firstChild.style.backgroundImage = `url(${u})`; }, () => { }); const p = F.lastChild; p.innerHTML = o.who ? `<b class="${o.wc || 'C'}">${esc(o.who)}:</b> ${esc(o.said)}` : ''; p.hidden = !o.who; } }
  },
  // the numbers of a running match
  play(m, p) {
    const sp = !!m.spec, on = HO.style === 1 && !sp; $('match').classList.toggle('classic', on); if (!on) return; const s = WS[p.wp], solo = SOLO(m.game), o = m.all.filter(b => b !== p), best = Math.max(...o.map(b => b.sc)), d = o.length ? p.sc - best : 0, now = performance.now(), l = TALK.log.findLast?.(l => l.n && now - l.at < 5000), b = l && m.all.find(b => b.n === l.n);
    this.draw($, { colour: !solo && HO.team ? HTC[p.team] : HO.col, hp: Math.max(0, Math.ceil(p.hp)), ar: p.ar || 0, belt: p.belt || 0, frags: p.sc, time: $('clk').textContent, rank: `${1 + o.filter(b => b.sc > p.sc).length} / ${m.all.length}`, spread: d > 0 ? '+' + d : d < 0 ? '\u2212' + -d : '0', gun: GUN.indexOf(p.wp), keys: GUN.map((_, i) => keyShort(KB['w' + i]?.[0])),
      ammo: GUN.map(w => !p.have?.has(w) ? null : WS[w].most ? Math.min(1, m.ammo(p, w) / WS[w].most) : 1), shots: m.insta || !s.most ? '\u221e' : Math.ceil(p.mag), note: $('wt')._n || (GUN.indexOf(p.wp) > 9 ? WNAME[p.wp] : ''), teams: solo ? null : [...m.sides].map(t => [HTC[t], m.score[t], m.game === 'ctf' ? $('ft' + t).textContent : '']), flags: m.game === 'ctf', face: b ? b.fid : '', who: b?.n, wc: l?.c, said: l?.s });
  },
  // and the ones for the picture beside the options
  show(q, G, ig) {
    const solo = SOLO(G), [sa, sb] = { ctf: [2, 1], tdm: [31, 27], dm: [0, 0], asl: [2, 1], dom: [64, 52], lms: [0, 0] }[G]; this.draw(q, { colour: !solo && HO.team ? HTC.A : HO.col, hp: 87, ar: ig ? 0 : 50, belt: 0, frags: G === 'lms' ? 7 : 14, time: G === 'asl' ? '3:12' : '6:46', rank: '2 / 10', spread: '\u22123', gun: 8, keys: GUN.map((_, i) => keyShort(KB['w' + i]?.[0])), ammo: [1, .7, null, null, null, .6, .75, null, .75, .5], shots: ig ? '\u221e' : 18, note: '', teams: solo ? null : [[HTC.A, sa, 'Taken'], [HTC.B, sb, 'At base']], flags: G === 'ctf', face: 'kosk', who: 'Kosk', wc: solo ? 'C' : 'A', said: 'Stand still, this goes faster.' });
  },
  // the colours in the options
  menu() {
    $('o-hc').insertAdjacentHTML('afterbegin', HCOL.map(([c, n]) => `<button type="button" data-v="${c}" title="${n}" aria-label="${n}" style="--c:${c}"></button>`).join('')); const go = () => { audio.play('tick'); HPV.set(); };
    $('o-hk').onclick = e => { const b = e.target.closest('button'); if (b) { HO.style = +b.dataset.v; HPV.parts(); go(); } }; $('o-hc').onclick = e => { const b = e.target.closest('button'); if (b) { HO.col = b.dataset.v; go(); } }; $('o-hown').oninput = e => { HO.col = e.target.value; HPV.set(); }; $('o-htc').onchange = e => { HO.team = e.target.checked; go(); };
  },
  sum() { const n = HCOL.find(c => c[0] === HO.col); press($('o-hk'), HO.style); $('o-hcd').hidden = !HO.style; for (const b of $('o-hc').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === HO.col); $('o-hown').value = HO.col; $('o-htc').checked = HO.team; $('hs-col').textContent = n ? n[1] : 'Your own'; }
};
