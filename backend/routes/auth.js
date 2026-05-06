// ============================================================
// routes/auth.js - Login user database
// ============================================================
import { Router } from 'express';
import crypto from 'crypto';
import db, { dbReady } from '../database.js';

const router = Router();

export function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    store: user.store,
  };
}

async function ensureDefaultUsers() {
  await dbReady;
  const defaults = [
    {
      name: 'Admin StockKasir',
      username: 'Admin',
      email: 'admin@stockkasir.local',
      password: 'Admin123',
      role: 'admin',
      store: 'Butik StockKasir',
    },
    {
      name: 'User Kasir',
      username: 'User',
      email: 'user@stockkasir.local',
      password: 'User123',
      role: 'user',
      store: 'Butik StockKasir',
    },
  ];

  for (const user of defaults) {
    await db.query(
      `INSERT INTO users (name, username, email, password_hash, role, store)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         name = EXCLUDED.name,
         username = EXCLUDED.username,
         role = EXCLUDED.role,
         store = EXCLUDED.store,
         is_active = 1`,
      [user.name, user.username, user.email, hashPassword(user.password), user.role, user.store]
    );
  }
}

router.post('/login', async (req, res) => {
  const { login, password } = req.body;
  const cleanLogin = String(login || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanLogin || !cleanPassword) {
    return res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi' });
  }

  const result = await db.query(
    `SELECT * FROM users WHERE is_active = 1 AND (LOWER(username) = $1 OR LOWER(email) = $1)`,
    [cleanLogin]
  );
  const user = result.rows?.[0];

  if (!user || user.password_hash !== hashPassword(cleanPassword)) {
    return res.status(401).json({ error: 'Username/email atau kata sandi salah' });
  }

  res.json({ user: publicUser(user) });
});

ensureDefaultUsers().catch(err => console.error('Default user init gagal:', err.message));

export default router;
