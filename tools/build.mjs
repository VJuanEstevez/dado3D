// Build sin dependencias: la app es estatica (Three.js llega por CDN via
// importmap), asi que "compilar" es copiar los estaticos a dist/ dejando fuera
// los archivos de test.
import { cp, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

await cp(join(ROOT, 'index.html'), join(DIST, 'index.html'));
await cp(join(ROOT, 'manifest.webmanifest'), join(DIST, 'manifest.webmanifest'));
await cp(join(ROOT, 'sw.js'), join(DIST, 'sw.js'));
await cp(join(ROOT, 'src'), join(DIST, 'src'), {
  recursive: true,
  filter: (source) => !source.endsWith('.test.js'),
});

console.log('Build OK: dist/ listo para publicar.');
