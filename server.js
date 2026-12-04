// ETS-2G yerel sunucu — bağımlılıksız statik dosya sunucusu
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, 'public');
const EXPORT_DIR = path.join(__dirname, 'export');
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.csv': 'text/csv; charset=utf-8',
  '.kicad_sch': 'application/octet-stream', '.kicad_pcb': 'application/octet-stream',
  '.kicad_pro': 'application/json', '.zip': 'application/zip', '.md': 'text/markdown; charset=utf-8'
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let base = ROOT;
  if (urlPath.startsWith('/export/')) { base = EXPORT_DIR; urlPath = urlPath.slice('/export'.length); }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.normalize(path.join(base, urlPath));
  if (!file.startsWith(base)) { res.writeHead(403); return res.end('403'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404: ' + urlPath); }
    const ext = path.extname(file).toLowerCase();
    const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (base === EXPORT_DIR) headers['Content-Disposition'] = `attachment; filename="${path.basename(file)}"`;
    res.writeHead(200, headers);
    res.end(data);
  });
});
server.listen(PORT, '127.0.0.1', () => console.log(`ETS-2G tasarım ortamı: http://localhost:${PORT}`));
