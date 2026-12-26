// Starts the game in a real browser, loads another arena, and plays a few seconds of it. node check.js <browser> <path to it> <address of index.html> [picture.png]
const puppeteer = require('puppeteer-core'), [, , kind, exe, url, png] = process.argv;
(async () => {
  const ff = kind === 'firefox', t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s', bad = [];
  const b = await puppeteer.launch({ browser: ff ? 'firefox' : 'chrome', executablePath: exe, headless: !process.env.WINDOW, protocolTimeout: 600000, args: ff ? [] : ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], extraPrefsFirefox: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'webgl.forbid-software': false } });
  const say = (...a) => console.log(kind.padEnd(8), sec().padStart(8), ...a);
  try {
    say(await b.version()); const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 });
    p.on('pageerror', e => bad.push('error: ' + (e.message || e))); p.on('console', m => { if (/did not load|No such piece/.test(m.text())) bad.push(m.text()); });
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const until = async (f, what, ms) => { const end = Date.now() + ms; while (!await p.evaluate(f)) { if (Date.now() > end) throw new Error(what + ' took too long: ' + await p.evaluate("document.getElementById('lt')?.textContent")); if (await p.evaluate("/WebGL|missing|completely/.test(document.getElementById('lt')?.textContent||'')")) throw new Error(await p.evaluate("document.getElementById('lt').textContent")); await new Promise(r => setTimeout(r, 400)); } };
    await until('!!window.__draw', 'The start', 420000); say('started');
    const r = await p.evaluate(async () => { const i = MI.findIndex(m => m.k === 'moss'); RULE.g = MODES.findIndex(m => MI[i].g.includes(m[3])); RULE.map = i; RULE.n = 6; location.hash = 'match'; await new Promise(r => setTimeout(r, 300)); await enterMatch(); const m = match; for (let k = 0; k < 240; k++) m.tick(1 / 60); document.getElementById('load')?.remove(); __draw(.016); return { arena: MI[i].n, right: m.sc.kk === 'moss', moving: m.all.filter(b => b.v.length() > 1).length, players: m.all.length }; });
    say('played', JSON.stringify(r)); if (!r.right || !r.moving) bad.push('the arena did not start');
    const s = await p.evaluate(async () => { const a = await asset('snd/boom_1.ogg').then(u => fetch(u)).then(r => r.arrayBuffer()); return (await new OfflineAudioContext(2, 1, 48000).decodeAudioData(a)).duration; }); if (!(s > .1)) bad.push('no sound'); say('sound', s.toFixed(2) + ' s');
    const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').length; }); say('fonts', fonts); if (!fonts) bad.push('no fonts');
    if (png) { await p.evaluate(() => __draw(.016)); await p.screenshot({ path: png }); }
  } catch (e) { bad.push(e.message); }
  await b.close(); say(bad.length ? 'BAD ' + bad.join(' | ') : 'all fine'); process.exit(bad.length ? 1 : 0);
})();
