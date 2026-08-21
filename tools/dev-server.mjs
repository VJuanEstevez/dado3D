// Servidor estatico sin dependencias externas (solo node:http/fs/path).
// Necesario porque los modulos ES6 (type="module") y el importmap de Three.js
// no cargan via file://.
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const REQUESTED_PORT = Number(process.env.PORT) || 5173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Comprueba si algo responde ya en ese puerto, host por host.
 *
 * Escuchar en el comodin no da EADDRINUSE si otro proceso tiene tomado solo
 * ::1, y entonces el navegador (que resuelve localhost a ::1 primero) acaba
 * hablando con el intruso en vez de con este servidor. Ha pasado: un Vite
 * huerfano servia la app rota sin que nada avisara.
 */
function isPortTaken(port, host) {
  return new Promise((resolve) => {
    const socket = connect({ port, host });
    const done = (taken) => {
      socket.destroy();
      resolve(taken);
    };
    socket.setTimeout(400);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function findFreePort(start) {
  for (let port = start; port < start + 20; port += 1) {
    const busy = await Promise.all([isPortTaken(port, '127.0.0.1'), isPortTaken(port, '::1')]);
    if (!busy.includes(true)) return port;
    console.warn(`Puerto ${port} ocupado por otro proceso; probando el siguiente.`);
  }
  throw new Error(`No hay puertos libres entre ${start} y ${start + 19}.`);
}

async function resolveFile(pathname) {
  const safePath = normalize(join(ROOT, decodeURIComponent(pathname)));
  // Corta cualquier intento de salir de la raiz del proyecto (../../etc/passwd).
  if (!safePath.startsWith(ROOT)) return null;
  try {
    const stats = await stat(safePath);
    if (stats.isDirectory()) return resolveFile(join(pathname, 'index.html'));
    return safePath;
  } catch {
    return null;
  }
}

const PORT = await findFreePort(REQUESTED_PORT);

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const filePath = await resolveFile(url.pathname);

  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 - No encontrado');
    return;
  }

  try {
    const content = await readFile(filePath);
    const type = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream';
    // Sin cache: en desarrollo interesa ver cada guardado al recargar.
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(content);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`500 - Error del servidor: ${error.message}`);
  }
});

server.listen(PORT, () => {
  console.log(`Dado 3D sirviendo en http://localhost:${PORT}`);
});

process.on('SIGINT', () => {
  server.close(() => process.exit(0));
});
