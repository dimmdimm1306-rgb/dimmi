// ============================================================
// routes/settings.js — Pengaturan Aplikasi
// ============================================================
import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET /api/settings — Semua pengaturan
router.get('/', async (req, res) => {
  const rows = await db.prepare(`SELECT * FROM settings`).all();
  const obj = {};
  for (const row of rows) obj[row.key] = row.value;
  res.json(obj);
});

// PUT /api/settings — Update pengaturan (batch)
router.put('/', async (req, res) => {
  const updates = req.body; // { key: value, key: value, ... }
  for (const [key, value] of Object.entries(updates)) {
    await db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value`).run(key, String(value));
  }
  res.json({ message: 'Pengaturan disimpan', data: updates });
});

export default router;
