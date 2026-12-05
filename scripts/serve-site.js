#!/usr/bin/env node
// Serve docs/ locally to check the published site before committing it.
//   node scripts/serve-site.js [-p 8080] [-d docs]
// Opening docs/index.html as a file:// URL is not enough: the viewer in docs/app/ fetches its
// JSON, which the browser refuses across file:// origins. This serves the folder over HTTP,
// the way GitHub Pages does. Static files only; nothing here touches the database.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
let port = 8080;
let dir = path.join(ROOT, 'docs');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '-p' || args[i] === '--port') port = Number(args[++i]);
  else if (args[i] === '-d' || args[i] === '--dir') dir = path.resolve(args[++i]);
  else {
    console.error(`unknown argument: ${args[i]}. Usage: node scripts/serve-site.js [-p 8080] [-d docs]`);
    process.exit(1);
  }
}
if (!fs.existsSync(dir)) {
  console.error(`${dir} does not exist: run \`npm run site\` first`);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  // Resolve inside dir, so "../" in a request cannot reach outside it.
  let file = path.join(dir, path.normalize(url));
  if (!file.startsWith(dir)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`404 ${url}`);
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`serving ${dir} on http://127.0.0.1:${port}/`);
});
