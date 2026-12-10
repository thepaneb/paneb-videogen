#!/usr/bin/env node
// Jev review advisory com o CLI vendorizado em scripts/vendor/jevReview.js.
// Por padrão roda em DRY-RUN (não chama a API e não envia diff). Para enviar:
//   $env:OPENCODE_API_KEY="..."; node scripts/jev-review.cjs --execute ...
// O CLI é MIT (vscode-utplsql); JEV_CLI=<path> permite apontar outro checkout.

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
let args = process.argv.slice(2);

// Packs/profiles têm runner próprio (reutiliza os mesmos exports do CLI).
if (
  args.some(
    (a) =>
      a === '--profile' ||
      a.startsWith('--profile=') ||
      a === '--pack' ||
      a.startsWith('--pack=') ||
      a === '--list-packs',
  )
) {
  const packsCli = path.join(__dirname, 'jev-packs.cjs');
  const r = spawnSync(process.execPath, [packsCli, ...args], {
    stdio: 'inherit',
    cwd: root,
    env: process.env,
  });
  process.exit(r.status === null ? 1 : r.status);
}

const cli = process.env.JEV_CLI || path.join(__dirname, 'vendor', 'jevReviewCli.cjs');

if (!fs.existsSync(cli)) {
  console.error(`JEV: CLI não encontrado em ${cli}`);
  console.error('Rode o checkout novamente ou defina JEV_CLI=<caminho para jevReview.js>.');
  process.exit(2);
}

const execute = args.includes('--execute');
args = args.filter((a) => a !== '--execute');

// O repo alvo é este (a menos que o chamador passe --repo).
if (!args.some((a) => a === '--repo' || a.startsWith('--repo='))) {
  args.push('--repo', root);
}

if (!execute) {
  if (!args.includes('--dry-run')) args.push('--dry-run');
  // O CLI exige uma chave mesmo em dry-run; esta é falsa e não sai da máquina.
  if (!process.env.OPENCODE_API_KEY) process.env.OPENCODE_API_KEY = 'dry-run-local';
} else if (!process.env.OPENCODE_API_KEY) {
  console.error('JEV: defina OPENCODE_API_KEY para --execute (o diff sai para o OpenCode Console).');
  process.exit(2);
}

const r = spawnSync(process.execPath, [cli, ...args], {
  stdio: 'inherit',
  cwd: root,
  env: process.env,
});
process.exit(r.status === null ? 1 : r.status);
