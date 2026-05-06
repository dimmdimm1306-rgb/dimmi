import React, { useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/ToastProvider';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>
      {name}
    </span>
  );
}

const QUICK_LOGINS = [
  { label: 'Admin', login: 'Admin', password: 'Admin123', role: 'admin' },
  { label: 'Kasir', login: 'User', password: 'User123', role: 'user' },
];

export default function Login({ onLogin }) {
  const toast = useToast();
  const [form, setForm] = useState({ login: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const doLogin = async (login, password) => {
    setLoading(true);
    try {
      const result = await api.login({ login: login.trim(), password });
      onLogin(result.user);
      toast.success('Berhasil masuk');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.login.trim() || !form.password) {
      toast.warning('Username dan kata sandi wajib diisi');
      return;
    }
    await doLogin(form.login, form.password);
  };

  const quickLogin = (cred) => {
    setForm({ login: cred.login, password: cred.password });
    doLogin(cred.login, cred.password);
  };

  return (
    <main className="serene-login-page">
      <div className="serene-login-container">
        {/* Brand pane */}
        <aside className="serene-login-brand-pane">
          <div className="serene-brand-mark">
            <Icon name="spa" filled size={28} />
          </div>
          <div className="serene-brand-text">
            <h1>StockKasir</h1>
            <p>Quietly Sophisticated POS</p>
          </div>

          <ul className="serene-brand-points">
            <li><Icon name="check_circle" filled size={18} /> Inventori produk dengan gambar</li>
            <li><Icon name="check_circle" filled size={18} /> Diskon kategori &amp; produk</li>
            <li><Icon name="check_circle" filled size={18} /> Cetak struk pembayaran</li>
            <li><Icon name="check_circle" filled size={18} /> Laporan terlaris real-time</li>
          </ul>

          <p className="serene-brand-footer">
            Butik StockKasir &middot; {new Date().getFullYear()}
          </p>
        </aside>

        {/* Form pane */}
        <section className="serene-login-form-pane">
          <form className="serene-login-form" onSubmit={submit}>
            <p className="serene-kicker">Masuk Aplikasi</p>
            <h2>Selamat datang</h2>
            <p className="serene-helper">Gunakan akun Anda untuk membuka kasir.</p>

            <label className="serene-label">Username atau Email</label>
            <input
              className="serene-input"
              value={form.login}
              onChange={e => setForm({ ...form, login: e.target.value })}
              placeholder="Admin"
              autoFocus
              required
            />

            <label className="serene-label">Kata Sandi</label>
            <div className="serene-password-field">
              <input
                className="serene-input"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                required
              />
              <button type="button" className="serene-eye" onClick={() => setShowPassword(v => !v)} title={showPassword ? 'Sembunyikan' : 'Tampilkan'}>
                <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={20} />
              </button>
            </div>

            <button className="serene-btn-primary" type="submit" disabled={loading}>
              {loading ? 'Memeriksa...' : 'Masuk'}
              <Icon name="arrow_forward" size={18} />
            </button>

            <div className="serene-divider"><span>Akses cepat</span></div>

            <div className="serene-quick-grid">
              {QUICK_LOGINS.map(cred => (
                <button
                  type="button"
                  key={cred.login}
                  className="serene-quick-chip"
                  disabled={loading}
                  onClick={() => quickLogin(cred)}
                >
                  <span className="serene-quick-icon">
                    <Icon name={cred.role === 'admin' ? 'admin_panel_settings' : 'point_of_sale'} filled size={18} />
                  </span>
                  <span className="serene-quick-text">
                    <strong>{cred.label}</strong>
                    <small>{cred.login} / {cred.password}</small>
                  </span>
                </button>
              ))}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
