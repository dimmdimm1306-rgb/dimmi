// ============================================================
// routes/discounts.js — Diskon Time-Based + Auto-Scheduler
// ============================================================
import { Router } from 'express';
import db from '../database.js';

const router = Router();

async function refreshDiscountStatuses() {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  await db.prepare(`UPDATE discounts SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE status = 'scheduled' AND start_date <= ?`).run(now);
  await db.prepare(`UPDATE discounts SET status = 'expired', updated_at = CURRENT_TIMESTAMP WHERE status = 'active' AND end_date < ?`).run(now);
}

// GET /api/discounts
router.get('/', async (req, res) => {
  await refreshDiscountStatuses();
  const { status } = req.query;
  let sql = `SELECT * FROM discounts`;
  let params = [];
  if (status && ['active', 'scheduled', 'expired'].includes(status)) {
    sql += ` WHERE status = ?`;
    params.push(status);
  }
  sql += ` ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'scheduled' THEN 2 ELSE 3 END, end_date ASC`;

  const rows = await db.prepare(sql).all(...params);
  const now = Date.now();
  const enriched = rows.map(d => {
    const remainingMs = new Date(d.end_date).getTime() - now;
    const remainingHours = Math.max(0, Math.floor(remainingMs / 3600000));
    const remainingDays = Math.floor(remainingHours / 24);
    return { ...d, target_ids: JSON.parse(d.target_ids || '[]'), remaining_hours: remainingHours, remaining_days: remainingDays, remaining_label: remainingDays > 0 ? `${remainingDays} Hari` : remainingHours > 0 ? `${remainingHours} Jam` : 'Habis' };
  });
  res.json(enriched);
});

// GET /api/discounts/:id
router.get('/:id', async (req, res) => {
  await refreshDiscountStatuses();
  const row = await db.prepare(`SELECT * FROM discounts WHERE id = ?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  row.target_ids = JSON.parse(row.target_ids || '[]');
  res.json(row);
});

// POST /api/discounts
router.post('/', async (req, res) => {
  const { name, type, value, scope, target_ids, start_date, end_date } = req.body;
  if (!name || !type || !value || !scope || !start_date || !end_date) return res.status(400).json({ error: 'Semua field wajib diisi' });
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const status = start_date <= now ? (end_date >= now ? 'active' : 'expired') : 'scheduled';
  const info = await db.prepare(`INSERT INTO discounts (name, type, value, scope, target_ids, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(name, type, value, scope, JSON.stringify(target_ids || []), start_date, end_date, status);
  res.status(201).json({ id: info.lastInsertRowid, message: 'Diskon berhasil dibuat', status });
});

// PUT /api/discounts/:id
router.put('/:id', async (req, res) => {
  const existing = await db.prepare(`SELECT * FROM discounts WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  const { name, type, value, scope, target_ids, start_date, end_date } = req.body;
  const finalStart = start_date || existing.start_date;
  const finalEnd = end_date || existing.end_date;
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const status = finalStart <= now ? (finalEnd >= now ? 'active' : 'expired') : 'scheduled';
  await db.prepare(`UPDATE discounts SET name=COALESCE(?,name), type=COALESCE(?,type), value=COALESCE(?,value), scope=COALESCE(?,scope), target_ids=COALESCE(?,target_ids), start_date=COALESCE(?,start_date), end_date=COALESCE(?,end_date), status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(name, type, value, scope, target_ids ? JSON.stringify(target_ids) : null, start_date, end_date, status, req.params.id);
  res.json({ message: 'Diskon diperbarui', status });
});

// PATCH /api/discounts/:id/status
router.patch('/:id/status', async (req, res) => {
  const existing = await db.prepare(`SELECT * FROM discounts WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Diskon tidak ditemukan' });

  const { status } = req.body;
  if (!['active', 'scheduled', 'expired'].includes(status)) {
    return res.status(400).json({ error: 'Status harus active, scheduled, atau expired' });
  }

  await db.prepare(`UPDATE discounts SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(status, req.params.id);
  res.json({ message: 'Status diskon diperbarui', status });
});

// DELETE /api/discounts/:id
router.delete('/:id', async (req, res) => {
  const info = await db.prepare(`DELETE FROM discounts WHERE id = ?`).run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  res.json({ message: 'Diskon dihapus' });
});

export default router;
