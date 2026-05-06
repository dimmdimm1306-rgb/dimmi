// ============================================================
// routes/dashboard.js — Dashboard Stats & Laporan
// ============================================================
import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET /api/dashboard — Ringkasan utama
router.get('/', async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  const salesToday = await db.prepare(`SELECT COALESCE(SUM(final_amount), 0) as total, COUNT(*) as count FROM transactions WHERE status = 'completed' AND CAST(created_at AS TEXT) LIKE ?`).get(`${today}%`);

  const lowStock = await db.prepare(`SELECT COUNT(*) as count FROM products WHERE is_deleted = 0 AND stock <= min_stock AND stock > 0`).get();
  const outOfStock = await db.prepare(`SELECT COUNT(*) as count FROM products WHERE is_deleted = 0 AND stock = 0`).get();

  const totalProducts = await db.prepare(`SELECT COUNT(*) as count FROM products WHERE is_deleted = 0`).get();

  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const activeDiscounts = await db.prepare(`SELECT COUNT(*) as count FROM discounts WHERE status = 'active' AND start_date <= ? AND end_date >= ?`).get(now, now);

  // Penjualan 7 hari terakhir
  const weeklySales = await db.prepare(`
    SELECT DATE(created_at) as date, COALESCE(SUM(final_amount), 0) as total
    FROM transactions
    WHERE status = 'completed' AND created_at >= CURRENT_DATE - INTERVAL '7 days'
    GROUP BY DATE(created_at)
    ORDER BY date ASC
  `).all();

  // Transaksi terakhir
  const recentTransactions = await db.prepare(`SELECT * FROM transactions WHERE status = 'completed' ORDER BY created_at DESC LIMIT 5`).all();

  // Produk stok menipis
  const lowStockProducts = await db.prepare(`SELECT id, name, stock, min_stock FROM products WHERE is_deleted = 0 AND stock <= min_stock ORDER BY stock ASC LIMIT 10`).all();

  res.json({
    sales_today: { total: salesToday.total, count: salesToday.count },
    low_stock_count: lowStock.count,
    out_of_stock_count: outOfStock.count,
    total_products: totalProducts.count,
    active_discounts: activeDiscounts.count,
    weekly_sales: weeklySales,
    recent_transactions: recentTransactions,
    low_stock_products: lowStockProducts
  });
});

// GET /api/dashboard/reports — Laporan penjualan custom range
router.get('/reports', async (req, res) => {
  const { from, to, group_by = 'day' } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'Parameter from dan to wajib diisi' });

  let dateFormat = 'YYYY-MM-DD';
  if (group_by === 'month') dateFormat = 'YYYY-MM';
  if (group_by === 'week') dateFormat = 'IYYY-IW';

  const sales = await db.prepare(`
    SELECT to_char(created_at, ?) as period,
      COUNT(*) as transaction_count,
      COALESCE(SUM(final_amount), 0) as total_sales,
      COALESCE(SUM(discount_amount), 0) as total_discounts
    FROM transactions
    WHERE status = 'completed' AND created_at >= ?::timestamp AND created_at <= ?::timestamp
    GROUP BY to_char(created_at, ?) ORDER BY period ASC
  `).all(dateFormat, from, to + ' 23:59:59', dateFormat);

  const topProducts = await db.prepare(`
    SELECT ti.product_name, SUM(ti.quantity) as total_qty, SUM(ti.subtotal) as total_revenue
    FROM transaction_items ti
    JOIN transactions t ON t.id = ti.transaction_id
    WHERE t.status = 'completed' AND t.created_at >= ?::timestamp AND t.created_at <= ?::timestamp
    GROUP BY ti.product_id, ti.product_name ORDER BY total_qty DESC LIMIT 10
  `).all(from, to + ' 23:59:59');

  res.json({ sales, top_products: topProducts });
});

export default router;
