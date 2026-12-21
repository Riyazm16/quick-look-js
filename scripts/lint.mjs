import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else if (/\.(m?js|cjs)$/.test(entry.name)) results.push(full);
  }
  return results;
}

const files = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'tests'))];
const forbidden = [
  { name: 'console.log', regex: /\bconsole\.log\s*\(/ },
  { name: 'debugger statement', regex: /\bdebugger\b/ },
  { name: 'personal path', regex: /\/Users\// },
  { name: 'POC marker', regex: /\b(?:poc|POC)\b/ },
];

let failed = false;

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  const content = fs.readFileSync(file, 'utf8');
  for (const rule of forbidden) {
    if (rule.regex.test(content)) {
      console.error(`Lint failed (${rule.name}) in ${path.relative(ROOT, file)}`);
      failed = true;
    }
  }
}

if (failed) process.exit(1);
console.log(`Lint passed across ${files.length} files.`);
