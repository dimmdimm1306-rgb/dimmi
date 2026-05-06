// ============================================================
// routes/transactions.js — Kasir POS: Checkout, Void, Riwayat
// ============================================================
import { Router } from 'express';
import db from '../database.js';

const router = Router();

async function generateInvoice() {
  const date = new Date();
  const prefix = `INV-${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(date.getDate()).padStart(2,'0')}`;
  const last = await db.prepare(`SELECT invoice_no FROM transactions WHERE invoice_no LIKE ? ORDER BY id DESC LIMIT 1`).get(`${prefix}%`);
  const seq = last ? parseInt(last.invoice_no.slice(-4)) + 1 : 1;
  return `${prefix}-${String(seq).padStart(4, '0')}`;
}

// GET /api/transactions — Riwayat transaksi
router.get('/', async (req, res) => {
  const { date_from, date_to, status, page = 1, limit = 50 } = req.query;
  let where = [];
  let params = [];
  if (date_from) { where.push(`created_at >= ?`); params.push(date_from); }
  if (date_to) { where.push(`created_at <= ?`); params.push(date_to + ' 23:59:59'); }
  if (status) { where.push(`status = ?`); params.push(status); }
  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (parseInt(page) - 1) * parseInt(limit);
  
  // COUNT doesn't easily support params unpacking when dynamic without proper driver support. Wait, db.prepare handles it.
  const countRow = await db.prepare(`SELECT COUNT(*) as count FROM transactions ${whereClause}`).get(...params);
  const total = countRow.count;
  
  const rows = await db.prepare(`SELECT * FROM transactions ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);
  res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
});

// GET /api/transactions/:id — Detail transaksi + items
router.get('/:id', async (req, res) => {
  const trx = await db.prepare(`SELECT * FROM transactions WHERE id = ?`).get(req.params.id);
  if (!trx) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  const items = await db.prepare(`SELECT * FROM transaction_items WHERE transaction_id = ?`).all(trx.id);
  res.json({ ...trx, items });
});

// POST /api/transactions — Checkout / Buat transaksi baru
router.post('/', async (req, res) => {
  const { items, payment_method, cash_received, cashier_name, discount_amount } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Keranjang kosong' });

  const checkout = db.transaction(async () => {
    let totalAmount = 0;
    const resolvedItems = [];

    // Resolve harga diskon untuk setiap produk
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

    for (const item of items) {
      const product = await db.prepare(`SELECT * FROM products WHERE id = ? AND is_deleted = 0`).get(item.product_id);
      if (!product) throw new Error(`Produk ID ${item.product_id} tidak ditemukan`);
      if (product.stock < item.quantity) throw new Error(`Stok ${product.name} tidak cukup (sisa: ${product.stock})`);

      // Check for active discount
      const disc = await db.prepare(`SELECT * FROM discounts WHERE status = 'active' AND start_date <= ? AND end_date >= ? AND ((scope = 'product' AND target_ids LIKE '%' || CAST(? AS TEXT) || '%') OR (scope = 'category' AND target_ids LIKE '%' || CAST(? AS TEXT) || '%')) ORDER BY value DESC LIMIT 1`).get(now, now, product.id, product.category_id);

      let unitPrice = product.sell_price;
      let discountPrice = 0;
      if (disc) {
        discountPrice = disc.type === 'percentage' ? product.sell_price * (disc.value / 100) : disc.value;
        unitPrice = Math.max(0, product.sell_price - discountPrice);
      }

      const subtotal = unitPrice * item.quantity;
      totalAmount += subtotal;

      resolvedItems.push({ product_id: product.id, product_name: product.name, quantity: item.quantity, unit_price: product.sell_price, discount_price: discountPrice, subtotal });

      // Kurangi stok
      await db.prepare(`UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(item.quantity, product.id);
    }

    const trxDiscount = Math.min(totalAmount, Math.max(0, Number(discount_amount) || 0));
    const finalAmount = Math.max(0, totalAmount - trxDiscount);
    const cashIn = cash_received || finalAmount;
    const change = Math.max(0, cashIn - finalAmount);
    const invoiceNo = await generateInvoice();

    const trxInfo = await db.prepare(`INSERT INTO transactions (invoice_no, total_amount, discount_amount, final_amount, payment_method, cash_received, change_amount, cashier_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(invoiceNo, totalAmount, trxDiscount, finalAmount, payment_method || 'cash', cashIn, change, cashier_name || 'Admin');

    for (const ri of resolvedItems) {
      await db.prepare(`INSERT INTO transaction_items (transaction_id, product_id, product_name, quantity, unit_price, discount_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(trxInfo.lastInsertRowid, ri.product_id, ri.product_name, ri.quantity, ri.unit_price, ri.discount_price, ri.subtotal);
    }

    return { id: trxInfo.lastInsertRowid, invoice_no: invoiceNo, final_amount: finalAmount, change_amount: change };
  });

  try {
    const result = await checkout();
    res.status(201).json({ message: 'Transaksi berhasil', ...result });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// POST /api/transactions/:id/void — Void transaksi
router.post('/:id/void', async (req, res) => {
  const trx = await db.prepare(`SELECT * FROM transactions WHERE id = ? AND status = 'completed'`).get(req.params.id);
  if (!trx) return res.status(404).json({ error: 'Transaksi tidak ditemukan atau sudah di-void' });

  const voidTrx = db.transaction(async () => {
    const items = await db.prepare(`SELECT * FROM transaction_items WHERE transaction_id = ?`).all(trx.id);
    for (const item of items) {
      await db.prepare(`UPDATE products SET stock = stock + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(item.quantity, item.product_id);
    }
    await db.prepare(`UPDATE transactions SET status = 'voided' WHERE id = ?`).run(trx.id);
  });

  await voidTrx();
  res.json({ message: `Transaksi ${trx.invoice_no} berhasil di-void, stok dikembalikan` });
});

export default router;
