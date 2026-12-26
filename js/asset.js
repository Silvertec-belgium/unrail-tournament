// Everything the game shows is a small script file in data/, one for each piece, and is only loaded when the game asks for it. asset('tex/x.jpg') loads a piece and gives an address the browser can load.
// They are scripts because that is the one kind of file a page may load both from a website and from a folder on your own computer. FILES (js/files.js) has the version and the size of every piece.
const asset = (() => {
  const done = {}, got = {}, MIME = { glb: 'model/gltf-binary', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', ogg: 'audio/ogg', bin: 'application/octet-stream' }; let left = 0, since = 0;
  const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  globalThis.PIECE = (f, zipped, data) => { got[f] = [zipped, data]; }; // what every file in data/ calls
  const once = (f, v) => new Promise((r, j) => { const e = document.createElement('script'), end = () => { e.remove(); const g = got[f]; delete got[f]; g ? r(g) : j(new Error('This piece did not load: ' + f)); }; e.onload = e.onerror = end; e.src = `data/${f}.js?${v}`; document.head.append(e); });
  const piece = async f => { const q = FILES[f]; if (!q) throw new Error('No such piece: ' + f); const [v, n] = q.split(' '); if (!left) since = performance.now(); left += +n; try { for (let i = 0; ; i++) try { return await once(f, v); } catch (e) { if (i > 3 || location.protocol === 'file:') throw e; await new Promise(r => setTimeout(r, 600 * 2 ** i)); } } finally { left -= n; } }; // a bad connection gets five chances
  const get = f => done[f] ||= (async () => { const [zipped, data] = await piece(f), type = MIME[f.split('.').pop()]; let b = new Blob([bytes(data)], { type }); if (zipped) b = new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()], { type }); return URL.createObjectURL(b); })().catch(e => { delete done[f]; throw e; });
  // the loading texts say how much is still on its way, but only when that takes longer than a moment
  setInterval(() => { const s = left && performance.now() - since > 900 ? `${left < 1e6 ? 'less than 1' : Math.round(left / 1e6)} MB to go` : ''; for (const i of ['lt', 'pload', 'mwait']) { const e = document.getElementById(i); if (e && (e.dataset.mb || '') !== s) e.dataset.mb = s; } }, 250);
  return get;
})();
const picture = (e, f) => { e.dataset.f = f; asset(f).then(u => { if (e.dataset.f === f) e.src = u; }, console.warn); };
// a beat that also goes on while the window is hidden
const beat = (ms, f) => { try { new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))).onmessage = f; } catch { setInterval(f, ms); } };
