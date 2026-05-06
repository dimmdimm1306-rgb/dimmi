// ============================================================
// server.js — StockKasir Backend API Server
// Express + PostgreSQL
// ============================================================
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import db from './database.js'; // top-level await -> DB siap sebelum route diregistrasi

import categoriesRouter from './routes/categories.js';
import productsRouter from './routes/products.js';
import discountsRouter from './routes/discounts.js';
import transactionsRouter from './routes/transactions.js';
import backupRouter, { runPgBackup } from './routes/backup.js';
import dashboardRouter from './routes/dashboard.js';
import settingsRouter from './routes/settings.js';
import authRouter from './routes/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth', authRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/products', productsRouter);
app.use('/api/discounts', discountsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/backup', backupRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/settings', settingsRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'StockKasir Backend', version: '1.0.0', mode: 'online' });
});

async function getSetting(key, fallback) {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
  return row?.value || fallback;
}

async function startAutoBackupScheduler() {
  const enabled = await getSetting('auto_backup_enabled', 'true');
  if (enabled !== 'true') return;
  const frequency = await getSetting('backup_frequency', 'daily');
  const intervalMs = frequency === 'weekly' ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  setInterval(async () => {
    try {
      await runPgBackup('auto');
      console.log('Auto backup berhasil dibuat');
    } catch (err) {
      console.error('Auto backup gagal:', err.message);
    }
  }, intervalMs);
}

// Serve frontend build (production) — taruh hasil `npm run build` di backend/public
const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));
app.get(/^\/(?!api).*/, (req, res) => {
  const indexPath = path.join(publicPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).json({ error: 'Frontend belum di-build. Jalankan `npm run build` di root, lalu copy hasil dist/ ke backend/public.' });
  }
});

app.use((err, req, res, _next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error', detail: err.message });
});

app.listen(PORT, () => {
  console.log(`\n🏪 StockKasir Backend berjalan di http://localhost:${PORT}`);
  console.log(`📡 API tersedia di http://localhost:${PORT}/api`);
  console.log(`💾 Database: stockkasir (PostgreSQL)`);
  console.log(`🔌 Mode: Online\n`);
});

startAutoBackupScheduler().catch(err => console.error('Auto backup scheduler gagal:', err.message));
