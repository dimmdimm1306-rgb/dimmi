import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;

// Konfigurasi koneksi PostgreSQL
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'stockkasir', // Pastikan database ini sudah dibuat di psql
  password: '123456',      // Sesuaikan dengan password postgres Anda
  port: 5432,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Helper functions (Async Wrapper meniru API better-sqlite3 / sql.js)
const db = {
  prepare(sql) {
    // Ubah ? menjadi $1, $2, dst. (jika tidak di dalam string literal, tp regex sederhana cukup untuk query kita)
    let i = 1;
    let pgSql = sql.replace(/\?/g, () => `$${i++}`);

    return {
      async all(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const res = await pool.query(pgSql, flatParams);
        return res.rows;
      },

      async get(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const res = await pool.query(pgSql, flatParams);
        return res.rows[0];
      },

      async run(...params) {
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;

        let finalSql = pgSql;
        // Jika INSERT dan belum ada RETURNING, tambahkan otomatis untuk lastInsertRowid
        if (finalSql.trim().toUpperCase().startsWith('INSERT') && !finalSql.toUpperCase().includes('RETURNING')) {
          finalSql = finalSql + ' RETURNING id';
        }

        const res = await pool.query(finalSql, flatParams);

        let lastInsertRowid = null;
        if (res.rows && res.rows.length > 0 && res.rows[0].id) {
          lastInsertRowid = res.rows[0].id;
        }
        return { changes: res.rowCount, lastInsertRowid };
      }
    };
  },

  async query(sql, params = []) {
    return await pool.query(sql, params);
  },

  transaction(callback) {
    return async (...args) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await callback(client, ...args);
        await client.query('COMMIT');
        return result;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    };
  }
};

async function initDB() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id          SERIAL PRIMARY KEY,
        name        TEXT NOT NULL UNIQUE,
        description TEXT DEFAULT '',
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS products (
        id             SERIAL PRIMARY KEY,
        sku            TEXT NOT NULL UNIQUE,
        name           TEXT NOT NULL,
        category_id    INTEGER REFERENCES categories(id),
        buy_price      REAL DEFAULT 0,
        sell_price     REAL NOT NULL,
        stock          INTEGER DEFAULT 0,
        min_stock      INTEGER DEFAULT 5,
        unit           TEXT DEFAULT 'pcs',
        image          TEXT DEFAULT '',
        is_deleted     INTEGER DEFAULT 0,
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS price_history (
        id          SERIAL PRIMARY KEY,
        product_id  INTEGER NOT NULL REFERENCES products(id),
        old_price   REAL NOT NULL,
        new_price   REAL NOT NULL,
        changed_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS stock_movements (
        id          SERIAL PRIMARY KEY,
        product_id  INTEGER NOT NULL REFERENCES products(id),
        type        TEXT NOT NULL CHECK(type IN ('in','out','opname')),
        quantity    INTEGER NOT NULL,
        reason      TEXT DEFAULT '',
        supplier    TEXT DEFAULT '',
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS discounts (
        id            SERIAL PRIMARY KEY,
        name          TEXT NOT NULL,
        type          TEXT NOT NULL CHECK(type IN ('percentage','nominal')),
        value         REAL NOT NULL,
        scope         TEXT NOT NULL CHECK(scope IN ('product','category','selected')),
        target_ids    TEXT DEFAULT '[]',
        start_date    TIMESTAMP NOT NULL,
        end_date      TIMESTAMP NOT NULL,
        status        TEXT DEFAULT 'scheduled' CHECK(status IN ('active','scheduled','expired')),
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id              SERIAL PRIMARY KEY,
        invoice_no      TEXT NOT NULL UNIQUE,
        total_amount    REAL NOT NULL DEFAULT 0,
        discount_amount REAL NOT NULL DEFAULT 0,
        final_amount    REAL NOT NULL DEFAULT 0,
        payment_method  TEXT DEFAULT 'cash',
        cash_received   REAL DEFAULT 0,
        change_amount   REAL DEFAULT 0,
        status          TEXT DEFAULT 'completed' CHECK(status IN ('completed','voided')),
        cashier_name    TEXT DEFAULT 'Admin',
        created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transaction_items (
        id              SERIAL PRIMARY KEY,
        transaction_id  INTEGER NOT NULL REFERENCES transactions(id),
        product_id      INTEGER NOT NULL REFERENCES products(id),
        product_name    TEXT NOT NULL,
        quantity        INTEGER NOT NULL,
        unit_price      REAL NOT NULL,
        discount_price  REAL DEFAULT 0,
        subtotal        REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS backup_logs (
        id          SERIAL PRIMARY KEY,
        filename    TEXT NOT NULL,
        filepath    TEXT NOT NULL,
        size_bytes  INTEGER DEFAULT 0,
        type        TEXT DEFAULT 'manual' CHECK(type IN ('auto','manual')),
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id            SERIAL PRIMARY KEY,
        name          TEXT NOT NULL,
        username      TEXT NOT NULL UNIQUE,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role          TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
        store         TEXT DEFAULT 'Butik StockKasir',
        is_active     INTEGER DEFAULT 1,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const defaults = [
      ['store_name', 'StockKasir Boutique'],
      ['currency', 'IDR'],
      ['timezone', 'Asia/Jakarta'],
      ['backup_frequency', 'daily'],
      ['backup_path', path.join(__dirname, 'backups')],
      ['auto_backup_enabled', 'true']
    ];

    for (const [k, v] of defaults) {
      await db.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [k, v]);
    }

    console.log('💾 Database PostgreSQL siap dikoneksikan');
  } catch (err) {
    console.error('Database connection failed:', err);
  }
}

const dbReady = initDB();

export default db;
export { db, pool, dbReady };
