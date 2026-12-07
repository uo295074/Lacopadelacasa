import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { POST } from '../api/game.js';

if (!process.env.SUPABASE_URL) process.env.COPA_LOCAL = '1';
const port = Number(process.env.PORT ?? 3000);
const root = resolve(import.meta.dirname, '../public');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (url.pathname === '/api/game' && req.method === 'POST') {
      const response = await POST(new Request(url, { method: 'POST', headers: req.headers, body: Readable.toWeb(req), duplex: 'half' }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const safePath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = resolve(root, '.' + safePath);
    if (!file.startsWith(root + sep)) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Copa de la Casa · http://localhost:${port} · ${process.env.COPA_LOCAL === '1' ? 'modo temporal en memoria' : 'Supabase'}`);
});
