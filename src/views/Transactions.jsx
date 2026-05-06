import React, { useCallback, useEffect, useState } from 'react';
import { api, formatRupiah } from '../api';
import { useConfirm, useToast } from '../components/ToastProvider';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>
      {name}
    </span>
  );
}

function paymentLabel(method) {
  if (method === 'cash') return 'Tunai';
  if (method === 'qris') return 'QRIS';
  if (method === 'debit') return 'Debit';
  return 'Transfer';
}

export default function Transactions({ searchTerm = '' }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ date_from: '', date_to: '', status: '' });
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.transactions({ ...filters, limit: 100 });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      toast.error(err.message);
    }
    setLoading(false);
  }, [filters, toast]);

  useEffect(() => { load(); }, [load]);

  const visibleRows = rows.filter(row => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return row.invoice_no?.toLowerCase().includes(q) || row.cashier_name?.toLowerCase().includes(q);
  });

  const openDetail = async (id) => {
    try {
      setDetail(await api.transaction(id));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const voidTransaction = async (row) => {
    const ok = await confirm({
      title: 'Batalkan transaksi?',
      message: `Transaksi ${row.invoice_no} akan dibatalkan dan stok dikembalikan.`,
      okLabel: 'Batalkan',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.voidTransaction(row.id);
      toast.success('Transaksi berhasil dibatalkan');
      setDetail(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="workspace">
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h2 className="page-title">Riwayat Transaksi</h2>
            <p className="page-subtitle">Lacak penjualan, cek detail item, dan void transaksi bila diperlukan.</p>
          </div>
          <span className="chip" style={{ cursor: 'default' }}>{total} transaksi</span>
        </div>
      </div>

      <div className="card mb-6">
        <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(180px, 1fr))', gap: 16 }}>
          <div>
            <label className="input-label">Dari</label>
            <input className="input-field" type="date" value={filters.date_from} onChange={e => setFilters({ ...filters, date_from: e.target.value })} />
          </div>
          <div>
            <label className="input-label">Sampai</label>
            <input className="input-field" type="date" value={filters.date_to} onChange={e => setFilters({ ...filters, date_to: e.target.value })} />
          </div>
          <div>
            <label className="input-label">Status</label>
            <select className="select-field" value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
              <option value="">Semua Status</option>
              <option value="completed">Selesai</option>
              <option value="voided">Dibatalkan</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>No. Faktur</th>
                <th>Tanggal</th>
                <th>Kasir</th>
                <th>Pembayaran</th>
                <th>Status</th>
                <th>Total</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40 }}><p className="text-muted">{loading ? 'Memuat...' : 'Tidak ada transaksi.'}</p></td></tr>
              ) : visibleRows.map(row => (
                <tr key={row.id}>
                  <td style={{ fontWeight: 700 }}>{row.invoice_no}</td>
                  <td>{new Date(row.created_at).toLocaleString('id-ID')}</td>
                  <td>{row.cashier_name || 'Admin'}</td>
                  <td>{paymentLabel(row.payment_method)}</td>
                  <td>
                    <span className={`badge ${row.status === 'completed' ? 'badge-active' : 'badge-expired'}`}>
                      <span className="badge-dot"></span>{row.status === 'completed' ? 'selesai' : 'dibatalkan'}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700 }}>{formatRupiah(row.final_amount)}</td>
                  <td>
                    <button className="btn-ghost" onClick={() => openDetail(row.id)} title="Detail"><Icon name="visibility" size={20} /></button>
                    {row.status === 'completed' && <button className="btn-ghost danger" onClick={() => voidTransaction(row)} title="Batalkan"><Icon name="block" size={20} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal-panel" style={{ maxWidth: 720 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{detail.invoice_no}</h3>
              <button className="topbar-btn" onClick={() => setDetail(null)}><Icon name="close" /></button>
            </div>
            <div className="modal-body">
              <div className="grid-3 mb-6">
                <div><p className="text-sm text-muted">Total</p><strong>{formatRupiah(detail.final_amount)}</strong></div>
                <div><p className="text-sm text-muted">Pembayaran</p><strong>{paymentLabel(detail.payment_method)}</strong></div>
                <div><p className="text-sm text-muted">Status</p><strong>{detail.status === 'completed' ? 'selesai' : 'dibatalkan'}</strong></div>
              </div>
              <table className="data-table">
                <thead>
                  <tr><th>Produk</th><th>Jumlah</th><th>Satuan</th><th>Diskon</th><th>Subtotal</th></tr>
                </thead>
                <tbody>
                  {(detail.items || []).map(item => (
                    <tr key={item.id}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity}</td>
                      <td>{formatRupiah(item.unit_price)}</td>
                      <td>{formatRupiah(item.discount_price)}</td>
                      <td>{formatRupiah(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              {detail.status === 'completed' && <button className="btn-outline" onClick={() => voidTransaction(detail)}>Batalkan Transaksi</button>}
              <button className="btn-primary" onClick={() => setDetail(null)}>Selesai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
