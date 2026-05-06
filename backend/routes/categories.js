// ============================================================
// routes/categories.js — CRUD Kategori Produk
// ============================================================
import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET /api/categories — Semua kategori
router.get('/', async (req, res) => {
  const rows = await db.prepare(`
    SELECT c.*, COUNT(p.id) as product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id AND p.is_deleted = 0
    GROUP BY c.id
    ORDER BY c.name ASC
  `).all();
  res.json(rows);
});

// POST /api/categories — Tambah kategori
router.post('/', async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi' });

  try {
    const info = await db.prepare(`INSERT INTO categories (name, description) VALUES (?, ?)`).run(name, description || '');
    res.status(201).json({ id: info.lastInsertRowid, name, description });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Kategori sudah ada' });
    throw e;
  }
});

// PUT /api/categories/:id — Edit kategori
router.put('/:id', async (req, res) => {
  const { name, description } = req.body;
  const info = await db.prepare(`UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description) WHERE id = ?`)
    .run(name, description, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  res.json({ message: 'Kategori diperbarui' });
});

// DELETE /api/categories/:id
router.delete('/:id', async (req, res) => {
  const products = await db.prepare(`SELECT COUNT(*) as count FROM products WHERE category_id = ? AND is_deleted = 0`).get(req.params.id);
  if (products.count > 0) return res.status(400).json({ error: 'Tidak bisa hapus kategori yang masih punya produk' });

  await db.prepare(`DELETE FROM categories WHERE id = ?`).run(req.params.id);
  res.json({ message: 'Kategori dihapus' });
});

export default router;
