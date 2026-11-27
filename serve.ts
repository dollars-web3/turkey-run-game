// Turkey Run — a tiny local server for trying the game (Node 22, standard
// library only). `node serve.ts` serves the repository's game/ folder at
// http://localhost:8080 so the entry can be played exactly as the grader
// will open it: static files, no build step, no network beyond localhost.
// It answers only paths inside game/ and sends the content types a browser
// needs for HTML, CSS, ES modules and images.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = fileURLToPath(new URL('./game/', import.meta.url));
const port = Number(process.env.PORT ?? 8080);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/** Resolve a request path to a file inside game/, or null when it escapes. */
function resolveInside(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^[/\\]+/, '');
  const candidate = join(gameDir, clean === '' ? 'index.html' : clean);
  return candidate.startsWith(gameDir) ? candidate : null;
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const file = resolveInside(url.pathname);
  if (file === null || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found');
    return;
  }
  response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});

server.listen(port, () => {
  console.log(`turkey-run: serving game/ at http://localhost:${port}`);
});
