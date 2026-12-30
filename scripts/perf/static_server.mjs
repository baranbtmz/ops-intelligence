// Serves a checkout the way the live site does: brotli, ETag and the cache rules written in _headers.
// The live API address inside the files is replaced, so a measurement can never reach production.
// node scripts/perf/static_server.mjs <folder> <port> <api address>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const root = path.resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || 18451);
const api = process.argv[4] || 'http://127.0.0.1:18442';
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const rules = [];
for (const line of fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  if (!/^\s/.test(line)) rules.push({ re: new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), headers: {} });
  else { const i = line.indexOf(':'); rules.at(-1).headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim(); }
}
const cache = new Map();
let stats = { files: 0, bytes: 0 };

http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (name === '/__stats') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(stats)); stats = { files: 0, bytes: 0 }; return; }
  stats.files += 1;
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  if (!cache.has(file)) {
    const ext = path.extname(file);
    let raw = fs.readFileSync(file);
    if (/\.(html|js)$/.test(ext) && raw.includes(LIVE)) raw = Buffer.from(raw.toString('utf8').replaceAll(LIVE, api));
    const squeeze = /html|javascript|css|json|svg/.test(types[ext] || '');
    cache.set(file, { body: squeeze ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : raw, squeeze, type: types[ext] || 'application/octet-stream', etag: '"' + crypto.createHash('sha1').update(raw).digest('hex') + '"' });
  }
  const f = cache.get(file);
  const headers = { 'content-type': f.type, etag: f.etag, 'cache-control': 'public,max-age=0,must-revalidate' };
  for (const r of rules) if (r.re.test(name)) Object.assign(headers, r.headers);
  delete headers['content-security-policy'];
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, headers); res.end(); return; }
  if (f.squeeze) headers['content-encoding'] = 'br';
  headers['content-length'] = f.body.length;
  res.writeHead(200, headers);
  stats.bytes += f.body.length;
  res.end(f.body);
}).listen(port, '127.0.0.1', () => console.log('static', root, port));
