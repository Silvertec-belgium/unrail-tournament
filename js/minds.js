// Who a bot is: its favourite weapon, its style, what it says after a kill, and how it follows your orders. How well it aims and thinks stands in bots.js (LEVEL)
// st: rush runs at you, wait looks for a high place with a long view, steady holds the distance of its weapon, dance never stands still. r: how close it wants to be, next to what suits its weapon
const STYLE = { rush: { r: .55, n: 'Runs straight at you' }, wait: { r: 1.5, n: 'Waits for you far away' }, steady: { r: 1, n: 'Keeps the distance and holds the ground' }, dance: { r: .85, n: 'Never stands still' } };
const CHAR = { hallow: ['rush', 'bellows', 'dirge'], vane: ['wait', 'rail'], kosk: ['steady', 'ninepin'], null: ['rush', 'stitch'], sable: ['rush', 'bellows'], brannoch: ['steady', 'ninepin'], ixia: ['dance', 'stitch', 'magpie'], teodor: ['wait', 'rail'], kate: ['rush', 'tollgate'], osei: ['steady', 'dirge', 'coldlamp'], boss: ['steady', 'rail', 'ninepin'] };
const LIKES = (b, k) => !!CHAR[b?.fid] && CHAR[b.fid].indexOf(k) > 0, STY = b => STYLE[CHAR[b?.fid]?.[0]] || STYLE.steady;
const TAUNT = {
  hallow: ['That is one visor paid.', 'The company still owes me. You were interest.', 'I cut ships apart. You were easier.', 'Put it on the bill.', 'Still smoking.', 'You break like cheap plate.', 'One more off the list.', 'Good steel. Bad pilot.'],
  vane: ['You stopped moving. Never stop moving.', 'I saw you before you saw the door.', 'Tell them I am still not coming back.', 'One breath, one shot.', 'Next time, stay behind the wall.', 'You were in the open for four seconds.', 'My regiment taught me that one.', 'Quiet again.'],
  kosk: ['Back to your cell.', 'Nobody leaves without my word.', 'Lights out.', 'I have buried better prisoners.', 'The door is closed.', 'Count them again. One is missing.', 'You had your walk outside.', 'Rules are rules.'],
  null: ['It is louder on the other side.', 'You will see it too now.', 'Breathe in.', 'I have been where you are going.', 'It asked for you.', 'Nothing is missing. You are.', 'The gate is still open.', 'You were already gone.'],
  sable: ['Warm enough?', 'You burn slower than the shipyard.', 'I would say sorry, but no.', 'Stand closer next time.', 'Ashes suit you.', 'No regrets.', 'Somebody open a window.', 'I kept the coat. You kept nothing.'],
  brannoch: ['Mind your head.', 'Forty years in the ice, and you slipped.', 'Seen worse cave-ins.', 'I will send flowers.', 'Dig yourself out of that.', 'Young people. Always in a hurry.', 'That is how we break rock.', 'Shift is over, lad.'],
  ixia: ['I took your place. And your ammo.', 'Too slow. Again.', 'You left the door open.', 'Nice pockets.', 'Catch me next time.', 'I was never here.', 'That lock took two seconds.', 'Thanks for the way in.'],
  teodor: ['First blood was a courtesy.', 'You bowed too late.', 'I do not do draws.', 'Ten paces. You took nine.', 'A poor guard, and a worse exit.', 'Choose another weapon. It will not help.', 'I have a case for that eye.', 'Your second may collect you.'],
  kate: ['Order up.', 'Nobody leaves hungry.', 'You are tougher than you look. Not much.', 'Next!', 'That needs more salt.', 'Off the bone, nice and clean.', 'I will keep a piece of you.', 'Kitchen is open all night.'],
  osei: ['Nothing answered. I checked.', 'Kneel later.', 'I prayed for you once. Never again.', 'The gold was never holy. Neither were you.', 'Say hello to the silence.', 'I have heard louder last words.', 'Amen is not a shield.', 'Your turn to ask.'],
  boss: ['Paid.', 'Your account is closed.', 'That was the interest.', 'Overdue.', 'Next.', 'The debt is yours.', 'Everybody pays.', 'Sign here.']
};
// --- orders. The wheel gives them (talk.js), and the bot answers in the chat
const ORDERS = [{ k: 'attack', s: 'Attack' }, { k: 'cover', s: 'Cover me' }, { k: 'hold', s: 'Hold this place' }, { k: 'free', s: 'Do as you like' }, { k: 'defend', s: 'Defend' }];
const ANSWERS = { 1: ['On my way in', 'Attacking', 'Right behind you', 'I cover you', 'I stay here', 'Nobody gets past me', 'My own plan, then', 'Going my own way', 'I keep them out', 'Defending'], 2: ['Nobody is at our base', 'I am down', 'I have their flag', 'They took our flag', 'I am hurt, help me'] };
mixin(Match, {
  // the level as one bot plays it: its style colours it a little, and with the rule that follows you it moves between two levels
  lv_(b) {
    const x = Math.max(0, Math.min(LEVEL.length - 1, this.level + (this.law.adapt ? this.tune || 0 : 0))), s = CHAR[b?.fid]?.[0] || '', id = s + x.toFixed(2); return LV_[id] ||= (() => {
      const a = LEVEL[Math.floor(x)], z = LEVEL[Math.ceil(x)], k = x % 1, r = { ...a }; for (const n in a) if (typeof a[n] === 'number') r[n] = a[n] + (z[n] - a[n]) * k;
      if (s === 'rush') { r.rest *= .85; r.hop *= 1.4; r.wait *= 1.1; } if (s === 'wait') { r.hop *= .35; r.dodge *= .75; r.trig *= .85; r.see *= 1.15; } if (s === 'dance') { r.dodge = Math.min(1, r.dodge * 1.35); r.hop *= 1.9; r.wob *= 1.06; } return r;
    })();
  },
  get lv() { return this.lv_(null); },
  // somebody with a long rifle looks for a high place from which they see far, and stays there for a while
  camp(b, L, at) {
    if (CHAR[b.fid]?.[0] !== 'wait' || L.smart < .2 || b.foe || !this.able(b, 'rail') || Math.random() > .6) return null; const G = this.graph; let p = null, m = -1e9; for (let i = 0; i < 26; i++) { const k = Math.random() * G.n | 0, q = G.p[k], d = q.distanceTo(b.p); if (d > 60 || G.room[k] < .7 || q === b.camped) continue; const e = q.clone().setY(q.y + 1.5); let far = 0; for (let j = 0; j < 4; j++) { const a = j * PI / 2 + .4; far += Math.min(45, this.wall(e, V(Math.sin(a), 0, Math.cos(a)), 45)); } const s = far / 8 + q.y * .9 - d * .12 + RND(0, 5); if (s > m) { m = s; p = q; } }
    if (!p) return null; b.camped = p; return { ...at(p, 'camp', 1.2), look: this.dots?.[0]?.p || G.p[Math.random() * G.n | 0], stay: RND(5, 11) };
  },
  command(b, L, at) {
    const o = b.order; if (!o || SOLO(this.game)) return null; const G = this.graph, ctf = this.game === 'ctf', by = o.by; if (ctf && this.fl[other(b.team)]?.by === b) return null; if (!by || by.gone || by.team !== b.team) { b.order = null; return null; }
    if (o.k === 'hold') return { ...at(o.p, 'defend', 1.1), stay: RND(3, 6), look: G.p[Math.random() * G.n | 0] };
    if (o.k === 'cover') { if (by.dead) return { ...at(this.close_(b.p, 6), 'patrol', 2), re: 1.5 }; const f = by.foe?.v && !by.foe.dead ? by.foe : null; if (f) return { ...at(f.p.clone(), 'hunt', 6), re: 1.5 }; return { ...at(by.p, 'follow', 4), who: by, re: .8, fast: 1 }; }
    if (ctf) { b.duty = o.k === 'defend' ? 'defend' : 'attack'; return this.flagrun(b, L, at); }
    if (this.game === 'dom') { const l = this.dots.filter(q => (q.own === b.team) === (o.k === 'defend')).sort((x, y) => x.p.distanceTo(b.p) - y.p.distanceTo(b.p)); if (l[0]) { b.dot = l[0]; b.djob = o.k === 'defend' ? 'hold' : 'take'; } return null; }
    if (o.k === 'defend') return this.game === 'asl' && b.team !== this.as.atk ? null : { ...at(G.p[G.around(o.p, 14)], 'defend', 2), stay: RND(3, 6), look: G.p[Math.random() * G.n | 0] };
    if (this.game === 'asl') return null; let g = null, m = 1e9; for (const q of this.all) if (this.foe(b, q) && !q.dead && !q.gone && !q.fake) { const d = q.p.distanceTo(b.p); if (d < m) { m = d; g = q; } } return g && { ...at(g.p.clone(), 'hunt', 4), re: 4 };
  },
  // by: who gives the order, i: which one, id: the bot it is for, or nothing for all of them
  order(by, i, id = '', p = by.p) {
    const O = ORDERS[i]; if (!O || SOLO(this.game) || by.dead && by.out) return; if (!this.host()) return this.net.ev(this.p, 'o', [i, id, ...D3(p)]);
    const l = this.bots.filter(b => b.team === by.team && (!id || b.id === id)); if (!l.length) return; const at = this.graph.p[this.graph.near(p)]; l.forEach((b, j) => { b.order = O.k === 'free' ? null : { k: O.k, by, p: O.k === 'hold' && l.length > 1 ? this.graph.p[this.graph.around(at, 5)] : at.clone() }; b.duty = b.told = ''; b.boss = null; b.lead = 0; b.nest = null; b.gt = Math.min(b.gt || 0, RND(.05, .5)); });
    const w = l.filter(b => !b.dead).sort((x, y) => x.p.distanceTo(p) - y.p.distanceTo(p)).slice(0, l.length > 3 ? 2 : 1); w.forEach((b, j) => setTimeout(() => { if (match === this && !b.dead) this.utter(b, 1, i * 2 + (j + (Math.random() * 2 | 0)) % 2); }, 350 + j * 900 + Math.random() * 400));
  },
  // the bots of a team warn each other, and you
  warn(b, i, gap = 25) { if (!b?.bot || !this.host() || this.mode === 'menu' || this.phase !== 'play') return; const w = this.warned ||= {}, k = b.team + i; if (this.t - (w[k] ?? -99) < gap) return; w[k] = this.t; this.utter(b, 2, i); }
});
const LV_ = {};
