// Backup do estado do VideoGen: SQLite consistente (VACUUM INTO) + inputs/vídeos,
// com rotação e verificação opcional (integrity_check + contagem de jobs).
//
// Uso: node --import tsx scripts/backup.ts [--out ../backups] [--keep 7] [--skip-videos] [--verify]
//   --out          pasta dos backups (padrão: BACKUP_DIR ou ./backups)
//   --keep N       mantém os N backups mais recentes (padrão 7)
//   --skip-videos  não copia data/videos (backup só do banco + inputs)
//   --verify       restaura o banco do backup e compara integridade/contagens com o banco vivo
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

interface Opts { out: string; keep: number; skipVideos: boolean; verify: boolean }

function help() {
  console.log("uso: node --import tsx scripts/backup.ts [--out DIR] [--keep N] [--skip-videos] [--verify]");
}

function parse(argv: string[]): Opts {
  const o: Opts = { out: path.resolve(process.env.BACKUP_DIR ?? "backups"), keep: 7, skipVideos: false, verify: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") o.out = path.resolve(argv[++i] ?? o.out);
    else if (a === "--keep") o.keep = Math.max(1, Number(argv[++i] ?? 7) || 7);
    else if (a === "--skip-videos") o.skipVideos = true;
    else if (a === "--verify") o.verify = true;
    else if (a === "--help" || a === "-h") { help(); process.exit(0); }
    else throw new Error(`argumento desconhecido: ${a}`);
  }
  return o;
}

const DATA_DIR = path.resolve(process.env.DATA_DIR ?? "data");
const DB_FILE = path.join(DATA_DIR, "videogen.db");

function tableCount(db: DatabaseSync, table: string): number | null {
  try { return Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as any).n); }
  catch { return null; } // banco antigo pode não ter a tabela
}

function dirStats(dir: string): { files: number; bytes: number } {
  let files = 0, bytes = 0;
  if (!fs.existsSync(dir)) return { files, bytes };
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const s = dirStats(p); files += s.files; bytes += s.bytes; }
    else { files++; bytes += fs.statSync(p).size; }
  }
  return { files, bytes };
}

function main() {
  const opts = parse(process.argv.slice(2));
  if (!fs.existsSync(DB_FILE)) throw new Error(`banco não encontrado: ${DB_FILE} (DATA_DIR=${DATA_DIR})`);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  const name = `videogen-${stamp}`;
  const dest = path.join(opts.out, name);
  fs.mkdirSync(dest, { recursive: true });

  // 1. Banco consistente mesmo com o servidor rodando (VACUUM INTO é uma leitura).
  const db = new DatabaseSync(DB_FILE);
  db.exec("PRAGMA busy_timeout = 5000");
  const counts = { jobs: tableCount(db, "jobs"), push_tokens: tableCount(db, "push_tokens") };
  const backupDb = path.join(dest, "videogen.db");
  db.exec(`VACUUM INTO '${backupDb.replace(/'/g, "''")}'`);
  db.close();

  // 2. Entradas e vídeos (o banco sem os arquivos não reproduz nada).
  const inputs = dirStats(path.join(DATA_DIR, "inputs"));
  if (inputs.files) fs.cpSync(path.join(DATA_DIR, "inputs"), path.join(dest, "inputs"), { recursive: true });
  const videos = opts.skipVideos ? null : dirStats(path.join(DATA_DIR, "videos"));
  if (videos?.files) fs.cpSync(path.join(DATA_DIR, "videos"), path.join(dest, "videos"), { recursive: true });

  const manifest = {
    createdAt: new Date().toISOString(), dataDir: DATA_DIR,
    db: { file: "videogen.db", ...counts },
    inputs, videos, skippedVideos: opts.skipVideos,
  };
  fs.writeFileSync(path.join(dest, "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.appendFileSync(path.join(opts.out, "audit.jsonl"),
    JSON.stringify({ ts: manifest.createdAt, event: "backup", dir: name, jobs: counts.jobs, inputs, videos }) + "\n");

  // 3. Verificação: o banco do backup abre, está íntegro e tem as mesmas contagens.
  if (opts.verify) {
    const b = new DatabaseSync(backupDb);
    b.exec("PRAGMA busy_timeout = 5000");
    const integrity = String((b.prepare("PRAGMA integrity_check").get() as any).integrity_check ?? "");
    const bJobs = tableCount(b, "jobs");
    b.close();
    const live = new DatabaseSync(DB_FILE);
    const lJobs = tableCount(live, "jobs");
    live.close();
    if (integrity !== "ok") throw new Error(`verificação falhou: integrity_check=${integrity}`);
    if (bJobs !== lJobs) throw new Error(`verificação falhou: jobs backup=${bJobs} != vivo=${lJobs}`);
    console.log(`verificado: integrity ok, ${bJobs} jobs`);
  }

  // 4. Rotação: só pastas videogen-AAAAMMDD-HHMMSS.
  const dirs = fs.readdirSync(opts.out, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^videogen-\d{8}-\d{6}$/.test(e.name))
    .map((e) => e.name).sort().reverse();
  for (const old of dirs.slice(opts.keep)) fs.rmSync(path.join(opts.out, old), { recursive: true, force: true });

  const kept = Math.min(dirs.length, opts.keep);
  console.log(`backup ok: ${dest} (mantidos: ${kept}; jobs: ${counts.jobs}; inputs: ${inputs.files}; vídeos: ${videos ? videos.files : "ignorados"})`);
}

try { main(); }
catch (e) { console.error(`backup falhou: ${(e as Error).message}`); process.exit(1); }
