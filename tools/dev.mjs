// سيرفر محلي للتجربة: ADMIN_PASSWORD=... node tools/dev.mjs  ثم http://localhost:8899 (التخزين بالذاكرة ويروح من ينطفي)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../server/core.mjs';
export function memStore() {
  const m = new Map(); let v = 0; const wait = () => new Promise(r => setTimeout(r, Math.random() * 3));
  return {
    async get(k) { await wait(); return m.has(k) ? JSON.parse(m.get(k).d) : null; },
    async getWithMetadata(k) { await wait(); const x = m.get(k); return x ? { data: JSON.parse(x.d), etag: x.e, metadata: {} } : null; },
    async setJSON(k, d, o = {}) { await wait(); const x = m.get(k); if ((o.onlyIfNew && x) || (o.onlyIfMatch && x?.e !== o.onlyIfMatch)) return { modified: false }; m.set(k, { d: JSON.stringify(d), e: '"' + ++v + '"' }); return { modified: true }; },
    async delete(k) { m.delete(k); }, async list({ prefix }) { return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; }
  };
}
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', mp3: 'audio/mpeg' };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), store = memStore(), port = +process.env.PORT || 8899;
  const csp = (await readFile(path.join(root, '../netlify.toml'), 'utf8')).match(/Content-Security-Policy = "(.*)"/)[1];
  http.createServer(async (q, s) => {
    const url = `http://${q.headers.host}${q.url}`, p = decodeURIComponent(new URL(url).pathname);
    if (p.startsWith('/api/')) {
      const c = []; for await (const x of q) c.push(x);
      const r = await handle(new Request(url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(c) : undefined }), { store, ip: '127.0.0.1', adminPassword: process.env.ADMIN_PASSWORD || '' });
      s.writeHead(r.status, Object.fromEntries(r.headers)); return s.end(await r.text());
    }
    let f = path.join(root, p === '/' ? 'index.html' : p); if (!path.extname(f)) f += '.html';
    try { const d = await readFile(f); s.writeHead(200, { 'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream', 'content-security-policy': csp }); s.end(d); } catch (e) { s.writeHead(404); s.end(); }
  }).listen(port, () => console.log('http://localhost:' + port));
}
