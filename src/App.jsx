import React, { useEffect, useMemo, useState } from 'react';
import './index.css';

import { api, formatRupiah } from './api';
import Dashboard from './views/Dashboard';
import POS from './views/POS';
import Inventory from './views/Inventory';
import Discounts from './views/Discounts';
import Settings from './views/Settings';
import Transactions from './views/Transactions';
import Login from './views/Login';

const NAV_ITEMS = [
  { key: 'dashboard', icon: 'dashboard', label: 'Ringkasan' },
  { key: 'pos', icon: 'point_of_sale', label: 'Kasir' },
  { key: 'inventory', icon: 'inventory_2', label: 'Inventori' },
  { key: 'discounts', icon: 'sell', label: 'Diskon' },
  { key: 'transactions', icon: 'receipt_long', label: 'Transaksi' },
];

const SEARCH_PLACEHOLDERS = {
  dashboard: 'Cari produk atau transaksi...',
  pos: 'Cari produk, merek, atau SKU...',
  inventory: 'Cari inventori...',
  discounts: 'Cari diskon...',
  transactions: 'Cari invoice atau kasir...',
  settings: 'Cari pengaturan...',
};

const DEFAULT_PROFILE = {
  name: 'Admin StockKasir',
  username: 'admin',
  email: 'admin@stockkasir.local',
  role: 'admin',
  store: 'Butik StockKasir',
};

function Icon({ name, filled, size, style }) {
  return (
    <span
      className={`material-symbols-outlined${filled ? ' filled' : ''}`}
      style={{ fontSize: size || 22, ...style }}
    >
      {name}
    </span>
  );
}

function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('stockkasir_user') || 'null'); } catch { return null; }
  });
  const [currentView, setCurrentView] = useState(() => {
    try {
      const user = JSON.parse(localStorage.getItem('stockkasir_user') || 'null');
      return user?.role === 'user' ? 'pos' : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const [globalSearch, setGlobalSearch] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [discounts, setDiscounts] = useState([]);

  useEffect(() => {
    if (currentUser?.role === 'user' && currentView !== 'pos') setCurrentView('pos');
  }, [currentUser, currentView]);

  const isAdmin = currentUser?.role === 'admin';
  const visibleNavItems = useMemo(
    () => (isAdmin ? NAV_ITEMS : NAV_ITEMS.filter(item => item.key === 'pos')),
    [isAdmin]
  );

  useEffect(() => {
    if (!visibleNavItems.some(item => item.key === currentView) && currentView !== 'settings') {
      setCurrentView(visibleNavItems[0]?.key || 'pos');
    }
    if (!isAdmin && currentView === 'settings') setCurrentView('pos');
  }, [currentView, isAdmin, visibleNavItems]);

  useEffect(() => {
    Promise.all([
      api.products({ stock_status: 'low', limit: 20 }).then(r => setProducts(r.data || [])).catch(() => []),
      api.discounts('active').then(setDiscounts).catch(() => []),
    ]);
  }, [currentView]);

  const notifications = useMemo(() => {
    const lowStock = products.map(p => ({
      id: `stock-${p.id}`,
      icon: 'inventory',
      title: `${p.name} stok rendah`,
      body: `${p.stock} ${p.unit || 'pcs'} tersisa`,
      target: { view: 'inventory', filter: 'low', search: p.name },
    }));
    const activeDiscounts = discounts.map(d => ({
      id: `discount-${d.id}`,
      icon: 'sell',
      title: d.name,
      body: `${d.type === 'percentage' ? `${d.value}%` : formatRupiah(d.value)} aktif`,
      target: { view: 'discounts', search: d.name },
    }));
    return [...lowStock, ...activeDiscounts].slice(0, 8);
  }, [products, discounts]);

  const handleNotificationClick = (notif) => {
    if (!notif?.target) return;
    if (notif.target.view === 'inventory' && !isAdmin) return;
    setCurrentView(notif.target.view);
    setGlobalSearch(notif.target.search || '');
    if (notif.target.filter) {
      try { sessionStorage.setItem('inventory_stock_filter', notif.target.filter); } catch {}
    }
    setNotificationsOpen(false);
  };

  const renderView = () => {
    if (!isAdmin && currentView !== 'pos') return <POS searchTerm={globalSearch} currentUser={currentUser} />;
    switch (currentView) {
      case 'dashboard': return <Dashboard searchTerm={globalSearch} />;
      case 'pos': return <POS searchTerm={globalSearch} currentUser={currentUser} />;
      case 'inventory': return <Inventory searchTerm={globalSearch} />;
      case 'discounts': return <Discounts searchTerm={globalSearch} />;
      case 'transactions': return <Transactions searchTerm={globalSearch} />;
      case 'settings': return <Settings searchTerm={globalSearch} />;
      default: return <Dashboard searchTerm={globalSearch} />;
    }
  };

  const handleLogin = (profile) => {
    const user = { ...DEFAULT_PROFILE, ...profile };
    localStorage.setItem('stockkasir_user', JSON.stringify(user));
    setCurrentUser(user);
    setCurrentView(user.role === 'user' ? 'pos' : 'dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('stockkasir_user');
    setCurrentUser(null);
    setCurrentView('dashboard');
    setGlobalSearch('');
    setAccountOpen(false);
  };

  if (!currentUser) return <Login onLogin={handleLogin} />;

  return (
    <div className="app-layout">
      {/* ─── Sidebar ─── */}
      <nav className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">
            <Icon name="spa" filled />
          </div>
          <div>
            <h1>StockKasir</h1>
            <p>Retail Kecantikan</p>
          </div>
        </div>

        <ul className="nav-list">
          {visibleNavItems.map(item => (
            <li key={item.key}>
              <button
                className={`nav-item${currentView === item.key ? ' active' : ''}`}
                onClick={() => setCurrentView(item.key)}
              >
                <Icon name={item.icon} filled={currentView === item.key} />
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>

        {isAdmin && (
          <div className="sidebar-footer">
            <button
              className={`nav-item${currentView === 'settings' ? ' active' : ''}`}
              onClick={() => setCurrentView('settings')}
            >
              <Icon name="settings" filled={currentView === 'settings'} />
              <span>Pengaturan</span>
            </button>
          </div>
        )}
      </nav>

      {/* ─── Main ─── */}
      <div className="main-area">
        {/* Top Bar */}
        <header className="topbar">
          {currentView === 'dashboard' ? (
            <div className="topbar-spacer" />
          ) : (
            <div className="topbar-search">
              <Icon name="search" />
              <input
                type="text"
                placeholder={SEARCH_PLACEHOLDERS[currentView] || 'Cari...'}
                value={globalSearch}
                onChange={e => setGlobalSearch(e.target.value)}
              />
            </div>
          )}
          <div className="topbar-center">StockKasir</div>
          <div className="topbar-actions">
            <button className="topbar-btn topbar-menu-trigger" onClick={() => { setNotificationsOpen(v => !v); setAccountOpen(false); }}>
              <Icon name="notifications" />
              {notifications.length > 0 && <span className="notification-dot">{notifications.length}</span>}
            </button>
            {notificationsOpen && (
              <div className="topbar-dropdown notifications-menu">
                <div className="dropdown-title">Notifikasi</div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-muted">Tidak ada notifikasi.</p>
                ) : notifications.map(n => (
                  <button
                    type="button"
                    key={n.id}
                    className="dropdown-row dropdown-row-clickable"
                    onClick={() => handleNotificationClick(n)}
                    style={{ cursor: 'pointer', border: 0, font: 'inherit', textAlign: 'left' }}
                  >
                    <Icon name={n.icon} size={18} />
                    <div style={{ flex: 1 }}>
                      <div className="dropdown-row-title">{n.title}</div>
                      <div className="text-sm text-muted">{n.body}</div>
                    </div>
                    <Icon name="chevron_right" size={18} style={{ color: 'var(--on-surface-variant)' }} />
                  </button>
                ))}
              </div>
            )}
            <button className="topbar-btn" onClick={() => { setAccountOpen(v => !v); setNotificationsOpen(false); }}>
              <Icon name="account_circle" />
            </button>
            {accountOpen && (
              <div className="topbar-dropdown account-menu">
                <div className="dropdown-title">{currentUser.name}</div>
                <button className="dropdown-action" onClick={() => { setProfileOpen(true); setAccountOpen(false); }}><Icon name="person" size={18} /> Profil Saya</button>
                {isAdmin && <button className="dropdown-action" onClick={() => { setCurrentView('settings'); setAccountOpen(false); }}><Icon name="settings" size={18} /> Pengaturan</button>}
                <button className="dropdown-action" onClick={handleLogout}><Icon name="logout" size={18} /> Keluar</button>
              </div>
            )}
          </div>
        </header>

        {/* Content */}
        {renderView()}
      </div>

      {profileOpen && (
        <div className="modal-overlay" onClick={() => setProfileOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Profil Pengguna</h3>
              <button className="topbar-btn" onClick={() => setProfileOpen(false)}><Icon name="close" /></button>
            </div>
            <div>
              <div className="modal-body">
                <div className="profile-avatar-large">
                  <Icon name="account_circle" filled size={54} />
                </div>
                <label className="input-label">Nama</label>
                <input className="input-field mb-4" value={currentUser.name} readOnly />
                <label className="input-label">Username</label>
                <input className="input-field mb-4" value={currentUser.username || '-'} readOnly />
                <label className="input-label">Email</label>
                <input className="input-field mb-4" type="email" value={currentUser.email} readOnly />
                <label className="input-label">Peran</label>
                <input className="input-field mb-4" value={currentUser.role === 'admin' ? 'Admin' : 'User Kasir'} readOnly />
                <label className="input-label">Nama Toko</label>
                <input className="input-field" value={currentUser.store || '-'} readOnly />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-primary" onClick={() => setProfileOpen(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
