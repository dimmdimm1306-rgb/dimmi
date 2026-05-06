import React, { useEffect, useState } from 'react';
import { api, formatRupiah } from '../api';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>
      {name}
    </span>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [bestsellers, setBestsellers] = useState([]);
  const [period, setPeriod] = useState('30d');

  useEffect(() => {
    api.dashboard().then(setData).catch(e => setError(e.message));
  }, []);

  useEffect(() => {
    api.bestsellers({ period, limit: 5 }).then(setBestsellers).catch(() => setBestsellers([]));
  }, [period]);

  if (error) return <div className="workspace"><p className="text-error">Gagal memuat: {error}</p></div>;
  if (!data) return <div className="workspace"><p className="text-muted">Memuat ringkasan...</p></div>;

  const weekly = data.weekly_sales || [];
  const maxSale = Math.max(1, ...weekly.map(w => w.total));
  const dayNames = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
  const todayIdx = new Date().getDay();

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Selamat pagi';
    if (hour < 17) return 'Selamat siang';
    return 'Selamat malam';
  })();

  return (
    <div className="workspace">
      <div className="page-header">
        <h2 className="page-title">{greeting}, Manajer.</h2>
        <p className="page-subtitle">Berikut ringkasan performa butik hari ini.</p>
      </div>

      <div className="grid-3 mb-6">
        <div className="card stat-card" style={{ position: 'relative' }}>
          <div style={{ flex: 1 }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon name="trending_up" size={18} style={{ color: 'var(--primary)' }} />
              <span className="stat-label" style={{ marginBottom: 0 }}>Penjualan Hari Ini</span>
            </div>
            <div style={{ fontSize: 36, fontWeight: 400, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
              {formatRupiah(data.sales_today.total)}
            </div>
            <p className="text-sm text-muted mt-4">
              {data.sales_today.count > 0 ? `+${data.sales_today.count} transaksi` : 'Belum ada transaksi'}
            </p>
          </div>
        </div>

        <div className="card stat-card" style={{ borderLeft: '3px solid var(--error)' }}>
          <div style={{ flex: 1 }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon name="priority_high" filled size={18} style={{ color: 'var(--error)' }} />
              <span className="stat-label" style={{ marginBottom: 0, color: 'var(--error)' }}>Stok Rendah</span>
            </div>
            <div style={{ fontSize: 48, fontWeight: 400, lineHeight: 1.1, color: 'var(--error)' }}>
              {data.low_stock_count + data.out_of_stock_count}
            </div>
            <p className="text-sm" style={{ color: 'var(--error)', marginTop: 8 }}>Perlu diperiksa</p>
          </div>
        </div>

        <div className="card stat-card">
          <div style={{ flex: 1 }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon name="sell" size={18} style={{ color: 'var(--on-surface-variant)' }} />
              <span className="stat-label" style={{ marginBottom: 0 }}>Diskon Aktif</span>
            </div>
            <div style={{ fontSize: 48, fontWeight: 400, lineHeight: 1.1 }}>
              {data.active_discounts}
            </div>
            <p className="text-sm text-muted mt-4">Kampanye berjalan</p>
          </div>
        </div>
      </div>

      {/* Bestsellers */}
      <div className="card mb-6">
        <div className="card-body">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.4 }}>Barang Terlaris</h3>
              <p className="text-sm text-muted">Urut berdasarkan kuantitas terjual</p>
            </div>
            <div className="flex gap-2">
              {[
                { key: '7d', label: '7 Hari' },
                { key: '30d', label: '30 Hari' },
                { key: 'all', label: 'Semua' },
              ].map(opt => (
                <button key={opt.key} className={`chip${period === opt.key ? ' active' : ''}`} onClick={() => setPeriod(opt.key)}>{opt.label}</button>
              ))}
            </div>
          </div>
          {bestsellers.length === 0 ? (
            <p className="text-muted">Belum ada data penjualan untuk periode ini.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
              {bestsellers.map((p, idx) => (
                <div key={p.id} className="flex items-center gap-3" style={{ padding: 12, border: '1px solid var(--surface-variant)', borderRadius: 12, background: 'var(--surface-container-lowest)' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--primary-container)', color: 'var(--on-primary-container)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
                    #{idx + 1}
                  </div>
                  <div style={{ width: 48, height: 48, borderRadius: 10, background: 'var(--surface-container-low)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {p.image ? <img src={p.image} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="spa" size={20} style={{ color: 'var(--outline-variant)' }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                    <div className="text-sm text-muted">{p.sold_qty} terjual · {formatRupiah(p.revenue)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card">
          <div className="card-body">
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.4 }}>Tren Penjualan</h3>
              <span className="text-sm text-muted">Minggu Ini</span>
            </div>

            {weekly.length === 0 ? (
              <p className="text-muted">Belum ada data penjualan minggu ini.</p>
            ) : (
              <>
                <div style={{ height: 220, display: 'flex', alignItems: 'flex-end', gap: 12, paddingBottom: 8 }}>
                  {weekly.map((week, index) => {
                    const date = new Date(week.date);
                    const isToday = date.getDay() === todayIdx;
                    const pct = (week.total / maxSale) * 100;
                    return (
                      <div key={index} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', position: 'relative' }}>
                        {isToday && (
                          <div style={{ position: 'absolute', top: -4, background: 'var(--on-surface)', color: 'white', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                            {formatRupiah(week.total)}
                          </div>
                        )}
                        <div style={{
                          width: '80%',
                          height: `${Math.max(4, pct)}%`,
                          background: isToday ? 'var(--primary)' : 'var(--surface-container-high)',
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.5s ease',
                        }} />
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', marginTop: 8 }}>
                  {weekly.map((week, index) => {
                    const date = new Date(week.date);
                    const isToday = date.getDay() === todayIdx;
                    return (
                      <span key={index} style={{
                        flex: 1,
                        textAlign: 'center',
                        fontSize: 12,
                        fontWeight: isToday ? 700 : 500,
                        letterSpacing: '0.08em',
                        color: isToday ? 'var(--primary)' : 'var(--on-surface-variant)',
                      }}>
                        {dayNames[date.getDay()]}
                      </span>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex justify-between items-center mb-4">
              <h3 style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.4 }}>Terbaru</h3>
              <span className="text-sm text-primary" style={{ cursor: 'pointer', textTransform: 'uppercase' }}>Lihat Semua</span>
            </div>

            {data.recent_transactions.length === 0 ? (
              <p className="text-muted">Belum ada transaksi.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {data.recent_transactions.map(transaction => (
                  <div key={transaction.id} className="flex items-center gap-3">
                    <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--surface-container-low)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="shopping_bag" size={20} style={{ color: 'var(--on-surface-variant)' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, letterSpacing: '0.05em' }}>{transaction.invoice_no}</div>
                      <div className="text-sm text-muted">
                        {new Date(transaction.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{formatRupiah(transaction.final_amount)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
