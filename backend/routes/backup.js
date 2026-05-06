import { Router } from 'express';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import db from '../database.js';

const router = Router();
const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

async function getSetting(key, fallback) {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
  return row?.value || fallback;
}

function ensureBackupDir(targetPath) {
  const resolved = path.resolve(targetPath || path.join(backendRoot, 'backups'));
  fs.mkdirSync(resolved, { recursive: true });
  return resolved;
}

export async function runPgBackup(type = 'manual', targetPath) {
  const configuredPath = await getSetting('backup_path', path.join(backendRoot, 'backups'));
  const backupDir = ensureBackupDir(targetPath || configuredPath);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `stockkasir-${type}-${stamp}.dump`;
  const filepath = path.join(backupDir, filename);

  await execFileAsync('pg_dump', [
    '-h', process.env.PGHOST || 'localhost',
    '-p', process.env.PGPORT || '5432',
    '-U', process.env.PGUSER || 'postgres',
    '-d', process.env.PGDATABASE || 'stockkasir',
    '-F', 'c',
    '-f', filepath,
  ], {
    env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD || '123456' },
    windowsHide: true,
  });

  const stat = fs.statSync(filepath);
  const info = await db.prepare(`INSERT INTO backup_logs (filename, filepath, size_bytes, type) VALUES (?, ?, ?, ?)`)
    .run(filename, filepath, stat.size, type);

  return { id: info.lastInsertRowid, filename, filepath, size_bytes: stat.size, type, message: 'Backup berhasil dibuat' };
}

router.get('/logs', async (req, res) => {
  const rows = await db.prepare(`SELECT * FROM backup_logs ORDER BY created_at DESC LIMIT 50`).all();
  res.json(rows);
});

router.post('/', async (req, res) => {
  try {
    res.status(201).json(await runPgBackup('manual', req.body?.target_path));
  } catch (err) {
    res.status(500).json({
      error: 'Backup gagal. Pastikan pg_dump tersedia di PATH dan kredensial PostgreSQL benar.',
      detail: err.message,
    });
  }
});

router.post('/restore', async (req, res) => {
  res.status(501).json({
    error: 'Restore otomatis belum diaktifkan.',
    hint: 'Gunakan pg_restore dengan file backup yang tercatat di backup logs.',
  });
});

export default router;
