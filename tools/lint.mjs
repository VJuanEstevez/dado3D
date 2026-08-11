// Chequeo ligero sin instalar ESLint: sintaxis (node --check) + las reglas
// concretas que AGENTS.md marca para este proyecto.
import { readdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, relative } from 'node:path';
import process from 'node:process';

const run = promisify(execFile);
const ROOT = process.cwd();
const JS_DIR = join(ROOT, 'src', 'js');

// Cada regla recibe el codigo y devuelve los numeros de linea que la incumplen.
const RULES = [
  {
    id: 'no-var',
    message: 'Usa const/let en lugar de var.',
    test: (line) => /(^|[^.\w])var\s+[A-Za-z_$]/.test(line),
  },
  {
    id: 'no-console-log',
    message: 'Deja console.log fuera del codigo de produccion (console.error/warn si hace falta).',
    test: (line) => /\bconsole\.log\s*\(/.test(line),
  },
  {
    id: 'camelCase',
    message: 'Los nombres de funciones y variables deben ir en camelCase.',
    test: (line) => /\b(?:const|let|function)\s+[a-z]+_[a-z]/.test(line),
  },
];

async function collectJsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return collectJsFiles(full);
      return entry.name.endsWith('.js') ? [full] : [];
    })
  );
  return files.flat();
}

const files = (await collectJsFiles(JS_DIR)).sort();
let hasErrors = false;

for (const filePath of files) {
  const name = relative(ROOT, filePath);
  const problems = [];

  try {
    await run(process.execPath, ['--check', filePath]);
  } catch (error) {
    problems.push(`  sintaxis: ${error.stderr.trim().split('\n')[0]}`);
  }

  const source = await readFile(filePath, 'utf8');
  source.split('\n').forEach((line, index) => {
    // Las lineas comentadas no cuentan: solo interesa el codigo real.
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const rule of RULES) {
      if (rule.test(line)) problems.push(`  ${index + 1}:${rule.id} ${rule.message}`);
    }
  });

  if (problems.length > 0) {
    hasErrors = true;
    console.error(`ERR ${name}\n${problems.join('\n')}`);
  } else {
    console.log(`OK  ${name}`);
  }
}

if (hasErrors) {
  console.error('\nLint fallido.');
  process.exit(1);
}

console.log(`\nLint OK: ${files.length} archivos sin problemas.`);
