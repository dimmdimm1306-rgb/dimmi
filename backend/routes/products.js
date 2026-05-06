// ============================================================
// routes/products.js — CRUD Produk + Sortir/Filter + Stok
// ============================================================
import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import db from '../database.js';

const router = Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');

function ensureUploadsDir() {
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
}

function buildPublicImageUrl(req, value) {
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) return value;
  if (value.startsWith('/uploads/')) return value;
  return value;
}

function toDbImagePath(image, req) {
  const raw = String(image || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/')) return raw;
  if (raw.startsWith('/uploads/')) return raw;
  const appPrefix = `${req.protocol}://${req.get('host')}/uploads/`;
  if (raw.startsWith(appPrefix)) return `/uploads/${raw.slice(appPrefix.length)}`;
  return raw;
}

async function persistProductImage(image, req) {
  const normalized = toDbImagePath(image, req);
  if (!normalized.startsWith('data:image/')) return normalized;
  const match = normalized.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Format gambar tidak valid');
  const mime = match[1];
  const b64 = match[2];
  const extMap = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
  const ext = extMap[mime] || 'bin';
  const filename = `product-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  ensureUploadsDir();
  fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(b64, 'base64'));
  return `/uploads/${filename}`;
}

// ─── GET /api/products — Daftar produk dengan filter & sortir ───
router.get('/', async (req, res) => {
  const {
    search,
    category_id,
    sort = 'name_asc',
    stock_status,
    discount_only,
    date_from,
    date_to,
    page = 1,
    limit = 50
  } = req.query;

  let where = ['p.is_deleted = 0'];
  let params = [];

  if (search) {
    where.push(`(p.name ILIKE ? OR p.sku ILIKE ?)`);
    params.push(`%${search}%`, `%${search}%`);
  }

  if (category_id) {
    where.push(`p.category_id = ?`);
    params.push(category_id);
  }

  if (stock_status === 'empty') {
    where.push(`p.stock = 0`);
  } else if (stock_status === 'low') {
    where.push(`p.stock > 0 AND p.stock <= p.min_stock`);
  } else if (stock_status === 'available') {
    where.push(`p.stock > p.min_stock`);
  }

  if (date_from) {
    where.push(`p.created_at >= ?::timestamp`);
    params.push(date_from);
  }
  if (date_to) {
    where.push(`p.created_at <= ?::timestamp`);
    params.push(date_to + ' 23:59:59');
  }

  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  let discountJoin = '';
  if (discount_only === 'true') {
    discountJoin = `
      INNER JOIN discounts d ON (
        (d.scope = 'product' AND d.target_ids LIKE '%' || CAST(p.id AS TEXT) || '%')
        OR (d.scope = 'category' AND d.target_ids LIKE '%' || CAST(p.category_id AS TEXT) || '%')
        OR d.scope = 'selected'
      )
    `;
    where.push(`d.status = 'active' AND d.start_date <= ? AND d.end_date >= ?`);
    params.push(now, now);
  }

  const sortMap = {
    name_asc: 'p.name ASC',
    name_desc: 'p.name DESC',
    date_asc: 'p.created_at ASC',
    date_desc: 'p.created_at DESC',
    price_asc: 'p.sell_price ASC',
    price_desc: 'p.sell_price DESC',
    stock_asc: 'p.stock ASC',
    stock_desc: 'p.stock DESC',
    bestseller: 'sold_qty DESC NULLS LAST, p.name ASC',
  };
  const orderBy = sortMap[sort] || 'p.name ASC';

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const countSQL = `SELECT COUNT(DISTINCT p.id) as total FROM products p ${discountJoin} WHERE ${where.join(' AND ')}`;
  const countRow = await db.prepare(countSQL).get(...params);
  const total = countRow ? countRow.total : 0;

  const bestsellerJoin = sort === 'bestseller'
    ? `LEFT JOIN (
         SELECT ti.product_id, COALESCE(SUM(ti.quantity), 0) AS sold_qty
         FROM transaction_items ti
         JOIN transactions t ON t.id = ti.transaction_id
         WHERE t.status = 'completed'
         GROUP BY ti.product_id
       ) bs ON bs.product_id = p.id`
    : '';
  const selectExtras = sort === 'bestseller' ? ', COALESCE(bs.sold_qty, 0) AS sold_qty' : '';

  const dataSQL = `
    SELECT DISTINCT p.*, c.name as category_name${selectExtras}
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${bestsellerJoin}
    ${discountJoin}
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `;
  const rows = await db.prepare(dataSQL).all(...params, parseInt(limit), offset);

  // Attach active discount info to each product
  const enriched = [];
  for (const p of rows) {
    const disc = await db.prepare(`
      SELECT d.id, d.name as discount_name, d.type, d.value, d.end_date
      FROM discounts d
      WHERE d.status = 'active' AND d.start_date <= ? AND d.end_date >= ?
        AND (
          (d.scope = 'product' AND d.target_ids LIKE '%' || CAST(? AS TEXT) || '%')
          OR (d.scope = 'category' AND d.target_ids LIKE '%' || CAST(? AS TEXT) || '%')
        )
      ORDER BY d.value DESC
      LIMIT 1
    `).get(now, now, p.id, p.category_id);

    if (disc) {
      const discountedPrice = disc.type === 'percentage'
        ? p.sell_price * (1 - disc.value / 100)
        : p.sell_price - disc.value;
      enriched.push({
        ...p,
        image: buildPublicImageUrl(req, p.image),
        discount: {
          ...disc,
          discounted_price: Math.max(0, Math.round(discountedPrice)),
          remaining: disc.end_date
        }
      });
    } else {
      enriched.push({ ...p, image: buildPublicImageUrl(req, p.image), discount: null });
    }
  }

  res.json({ data: enriched, total, page: parseInt(page), limit: parseInt(limit) });
});

// ─── GET /api/products/bestsellers — Top produk berdasarkan kuantitas terjual ───
router.get('/bestsellers', async (req, res) => {
  const { period = 'all', limit = 10 } = req.query;
  let timeWhere = '';
  if (period === '7d') timeWhere = "AND t.created_at >= CURRENT_DATE - INTERVAL '7 days'";
  else if (period === '30d') timeWhere = "AND t.created_at >= CURRENT_DATE - INTERVAL '30 days'";

  const rows = await db.prepare(`
    SELECT p.id, p.name, p.sku, p.image, p.unit, p.stock, p.sell_price,
           c.name AS category_name,
           COALESCE(SUM(ti.quantity), 0) AS sold_qty,
           COALESCE(SUM(ti.subtotal), 0) AS revenue
    FROM transaction_items ti
    JOIN transactions t ON t.id = ti.transaction_id
    JOIN products p ON p.id = ti.product_id AND p.is_deleted = 0
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE t.status = 'completed' ${timeWhere}
    GROUP BY p.id, c.name
    ORDER BY sold_qty DESC
    LIMIT ?
  `).all(parseInt(limit));

  res.json(rows.map(r => ({ ...r, image: buildPublicImageUrl(req, r.image) })));
});

// ─── GET /api/products/:id — Detail produk ───
router.get('/:id', async (req, res) => {
  const product = await db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.id = ? AND p.is_deleted = 0
  `).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  res.json({ ...product, image: buildPublicImageUrl(req, product.image) });
});

// ─── POST /api/products — Tambah produk ───
router.post('/', async (req, res) => {
  const { sku, name, category_id, buy_price, sell_price, stock, min_stock, unit, image } = req.body;
  if (!sku || !name || !sell_price) return res.status(400).json({ error: 'SKU, Nama, dan Harga Jual wajib diisi' });

  try {
    const imagePath = await persistProductImage(image || '', req);
    const info = await db.prepare(`
      INSERT INTO products (sku, name, category_id, buy_price, sell_price, stock, min_stock, unit, image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(sku, name, category_id || null, buy_price || 0, sell_price, stock || 0, min_stock || 5, unit || 'pcs', imagePath || '');

    // Log stok awal
    if (stock > 0) {
      await db.prepare(`INSERT INTO stock_movements (product_id, type, quantity, reason) VALUES (?, 'in', ?, 'Stok awal')`)
        .run(info.lastInsertRowid, stock);
    }

    res.status(201).json({ id: info.lastInsertRowid, message: 'Produk berhasil ditambahkan' });
  } catch (e) {
    if (e.message.includes('unique') || e.message.includes('duplicate')) return res.status(409).json({ error: 'SKU sudah digunakan' });
    throw e;
  }
});

// ─── PUT /api/products/:id — Edit produk ───
router.put('/:id', async (req, res) => {
  const existing = await db.prepare(`SELECT * FROM products WHERE id = ? AND is_deleted = 0`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan' });

  const { name, category_id, buy_price, sell_price, min_stock, unit, image } = req.body;
  const hasImageField = Object.prototype.hasOwnProperty.call(req.body || {}, 'image');
  const imagePath = hasImageField ? await persistProductImage(image || '', req) : existing.image;

  // Log price change if sell_price changed
  if (sell_price && sell_price !== existing.sell_price) {
    await db.prepare(`INSERT INTO price_history (product_id, old_price, new_price) VALUES (?, ?, ?)`)
      .run(existing.id, existing.sell_price, sell_price);
  }

  await db.prepare(`
    UPDATE products SET
      name = COALESCE(?, name),
      category_id = COALESCE(?, category_id),
      buy_price = COALESCE(?, buy_price),
      sell_price = COALESCE(?, sell_price),
      min_stock = COALESCE(?, min_stock),
      unit = COALESCE(?, unit),
      image = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(name, category_id, buy_price, sell_price, min_stock, unit, imagePath, req.params.id);

  res.json({ message: 'Produk diperbarui' });
});

// ─── DELETE /api/products/:id — Soft delete ───
router.delete('/:id', async (req, res) => {
  const info = await db.prepare(`UPDATE products SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_deleted = 0`)
    .run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  res.json({ message: 'Produk dihapus (soft delete)' });
});

// ─── POST /api/products/:id/stock — Stok masuk/keluar/opname ───
router.post('/:id/stock', async (req, res) => {
  const { type, quantity, reason, supplier } = req.body;
  if (!type || !quantity) return res.status(400).json({ error: 'Type dan quantity wajib diisi' });
  if (!['in', 'out', 'opname'].includes(type)) return res.status(400).json({ error: 'Type harus in/out/opname' });

  const product = await db.prepare(`SELECT * FROM products WHERE id = ? AND is_deleted = 0`).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Produk tidak ditemukan' });

  let newStock = product.stock;
  if (type === 'in') {
    newStock += quantity;
  } else if (type === 'out') {
    if (product.stock < quantity) return res.status(400).json({ error: 'Stok tidak mencukupi' });
    newStock -= quantity;
  } else if (type === 'opname') {
    newStock = quantity;
  }

  await db.prepare(`UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(newStock, product.id);
  await db.prepare(`INSERT INTO stock_movements (product_id, type, quantity, reason, supplier) VALUES (?, ?, ?, ?, ?)`)
    .run(product.id, type, quantity, reason || '', supplier || '');

  res.json({ message: `Stok diperbarui: ${product.stock} → ${newStock}`, new_stock: newStock });
});

// ─── GET /api/products/:id/history — Riwayat harga ───
router.get('/:id/history', async (req, res) => {
  const rows = await db.prepare(`SELECT * FROM price_history WHERE product_id = ? ORDER BY changed_at DESC`).all(req.params.id);
  res.json(rows);
});

// ─── GET /api/products/:id/movements — Riwayat stok ───
router.get('/:id/movements', async (req, res) => {
  const rows = await db.prepare(`SELECT * FROM stock_movements WHERE product_id = ? ORDER BY created_at DESC`).all(req.params.id);
  res.json(rows);
});

export default router;
