import React, { useEffect, useMemo, useState } from 'react';
import { api, formatRupiah } from '../api';
import { useConfirm, useToast } from '../components/ToastProvider';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>
      {name}
    </span>
  );
}

const emptyForm = { name: '', type: 'percentage', value: '', scope: 'category', target_ids: [], start_date: '', end_date: '' };

export default function Discounts({ searchTerm = '' }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [discounts, setDiscounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [productSearch, setProductSearch] = useState('');
  const [showProductPicker, setShowProductPicker] = useState(false);

  const load = () => api.discounts().then(setDiscounts).catch(e => toast.error(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories([]));
    api.products({ limit: 200 }).then(r => setProducts(r.data || [])).catch(() => setProducts([]));
  }, []);

  const visibleDiscounts = discounts.filter(d => !searchTerm || d.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const stats = {
    active: discounts.filter(d => d.status === 'active').length,
    scheduled: discounts.filter(d => d.status === 'scheduled').length,
    expired: discounts.filter(d => d.status === 'expired').length,
  };

  const productMap = useMemo(() => {
    const m = new Map();
    products.forEach(p => m.set(p.id, p));
    return m;
  }, [products]);

  const categoryMap = useMemo(() => {
    const m = new Map();
    categories.forEach(c => m.set(c.id, c));
    return m;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 20);
    return products
      .filter(p => p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
      .slice(0, 30);
  }, [products, productSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.target_ids?.length) {
      toast.warning('Pilih minimal satu target diskon');
      return;
    }
    try {
      const payload = {
        ...form,
        value: Number(form.value),
        target_ids: form.target_ids.map(Number),
      };
      if (editing) await api.updateDiscount(editing.id, payload);
      else await api.createDiscount(payload);
      setShowModal(false);
      setEditing(null);
      setForm(emptyForm);
      load();
      toast.success(editing ? 'Diskon diperbarui' : 'Diskon dibuat');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setProductSearch('');
    setShowModal(true);
  };

  const openEdit = (discount) => {
    setEditing(discount);
    setForm({
      name: discount.name || '',
      type: discount.type || 'percentage',
      value: discount.value || '',
      scope: discount.scope || 'category',
      target_ids: Array.isArray(discount.target_ids) ? discount.target_ids.map(Number) : [],
      start_date: String(discount.start_date || '').slice(0, 16),
      end_date: String(discount.end_date || '').slice(0, 16),
    });
    setProductSearch('');
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!await confirm({ title: 'Hapus diskon?', message: 'Diskon akan dihapus permanen.', danger: true, okLabel: 'Hapus' })) return;
    await api.deleteDiscount(id);
    load();
    toast.success('Diskon dihapus');
  };

  const toggleStatus = async (discount) => {
    const nextStatus = discount.status === 'active' ? 'expired' : 'active';
    try {
      await api.updateDiscountStatus(discount.id, nextStatus);
      load();
      toast.success(nextStatus === 'active' ? 'Diskon diaktifkan' : 'Diskon dinonaktifkan');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleTarget = (id) => {
    const numId = Number(id);
    setForm(f => {
      const exists = f.target_ids.includes(numId);
      return { ...f, target_ids: exists ? f.target_ids.filter(x => x !== numId) : [...f.target_ids, numId] };
    });
  };

  const setSingleTarget = (id) => setForm(f => ({ ...f, target_ids: [Number(id)] }));

  const renderTargetLabel = (d) => {
    const ids = Array.isArray(d.target_ids) ? d.target_ids : [];
    if (!ids.length) return d.scope === 'category' ? 'Per kategori' : 'Produk tertentu';
    if (d.scope === 'category') {
      const names = ids.map(id => categoryMap.get(Number(id))?.name).filter(Boolean);
      return names.length ? `Kategori: ${names.join(', ')}` : 'Per kategori';
    }
    const names = ids.map(id => productMap.get(Number(id))?.name).filter(Boolean);
    if (!names.length) return 'Produk tertentu';
    if (names.length <= 2) return names.join(', ');
    return `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
  };

  return (
    <div className="workspace">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h2 className="page-title">Manajemen Diskon</h2>
            <p className="page-subtitle">Kelola promosi, atur jadwal, dan pantau efektivitas kampanye diskon butik Anda.</p>
          </div>
          <button className="btn-primary" onClick={openCreate}>
            <Icon name="add" size={20} />
            Tambah Diskon
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-3 mb-6">
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-container)' }}>
            <Icon name="check_circle" filled size={24} style={{ color: 'var(--success)' }} />
          </div>
          <div>
            <p className="stat-label">Aktif</p>
            <p className="stat-value">{stats.active}</p>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--secondary-container)' }}>
            <Icon name="schedule" filled size={24} style={{ color: 'var(--on-secondary-container)' }} />
          </div>
          <div>
            <p className="stat-label">Terjadwal</p>
            <p className="stat-value">{stats.scheduled}</p>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--error-container)' }}>
            <Icon name="timer_off" filled size={24} style={{ color: 'var(--on-error-container)' }} />
          </div>
          <div>
            <p className="stat-label">Kadaluarsa</p>
            <p className="stat-value">{stats.expired}</p>
          </div>
        </div>
      </div>

      {/* Discount Cards */}
      <div className="grid-3">
        {visibleDiscounts.map(d => (
          <div key={d.id} className={`card discount-card${d.status === 'expired' ? ' expired' : ''}`}>
            <div className="card-body">
              <div className="flex justify-between items-center mb-4">
                <span className={`badge badge-${d.status === 'active' ? 'active' : d.status === 'scheduled' ? 'scheduled' : 'expired'}`}>
                  <span className="badge-dot"></span>
                  {d.status === 'active' ? 'Aktif' : d.status === 'scheduled' ? 'Terjadwal' : 'Kadaluarsa'}
                </span>
                <div className="flex gap-1">
                  {d.status !== 'expired' && (
                    <button className="btn-ghost" title="Ubah" onClick={() => openEdit(d)}>
                      <Icon name="edit" size={20} />
                    </button>
                  )}
                  <button className="btn-ghost danger" title="Hapus" onClick={() => handleDelete(d.id)}>
                    <Icon name="delete" size={20} />
                  </button>
                </div>
              </div>
              <h3 style={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 4 }}>{d.name}</h3>
              <p className="text-sm text-muted mb-4" title={renderTargetLabel(d)}>{renderTargetLabel(d)}</p>
              <div className="flex items-center gap-2 mb-6">
                <span className="discount-value">
                  {d.type === 'percentage' ? `${d.value}%` : formatRupiah(d.value)}
                </span>
                <span className="text-sm text-muted">{d.type === 'percentage' ? 'potongan' : 'nominal'}</span>
              </div>
            </div>
            <div className="card-footer">
              <div className="flex items-center gap-2 text-muted">
                <Icon name={d.status === 'active' ? 'timer' : d.status === 'scheduled' ? 'event_upcoming' : 'history'} size={18} />
                <span className="text-sm">
                  {d.status === 'active' ? (d.remaining_label || 'Aktif') :
                   d.status === 'scheduled' ? 'Segera mulai' :
                   `Berakhir ${new Date(d.end_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                </span>
              </div>
              {d.status === 'active' && (
                <button className="text-sm font-bold" onClick={() => toggleStatus(d)} style={{ background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--on-surface)' }}>
                  Nonaktifkan
                </button>
              )}
              {d.status !== 'active' && (
                <button className="text-sm font-bold" onClick={() => toggleStatus(d)} style={{ background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--primary)' }}>
                  Aktifkan
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Diskon' : 'Buat Diskon Baru'}</h3>
              <button className="topbar-btn" onClick={() => { setShowModal(false); setEditing(null); }}>
                <Icon name="close" />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="input-label">Nama Diskon</label>
                    <input className="input-field" placeholder="Contoh: Promo Akhir Pekan" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div>
                    <label className="input-label">Jenis Diskon</label>
                    <select className="select-field" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                      <option value="percentage">Persentase (%)</option>
                      <option value="nominal">Nominal Tetap (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="input-label">Nilai</label>
                    <input className="input-field" type="number" min="0" placeholder="0" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} required />
                  </div>

                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="input-label">Cakupan Diskon</label>
                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                      {[
                        { key: 'category', label: 'Kategori', icon: 'folder' },
                        { key: 'product', label: 'Produk Tertentu', icon: 'inventory_2' },
                      ].map(opt => (
                        <button
                          type="button"
                          key={opt.key}
                          className={`chip${form.scope === opt.key ? ' active' : ''}`}
                          onClick={() => setForm({ ...form, scope: opt.key, target_ids: [] })}
                        >
                          <Icon name={opt.icon} size={16} />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {form.scope === 'category' && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <label className="input-label">Pilih Kategori (semua produk di kategori akan dapat diskon)</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 }}>
                        {categories.map(c => {
                          const active = form.target_ids.includes(c.id);
                          return (
                            <button
                              type="button"
                              key={c.id}
                              onClick={() => toggleTarget(c.id)}
                              style={{
                                padding: '12px 14px',
                                borderRadius: 10,
                                border: `1px solid ${active ? 'var(--primary)' : 'var(--outline-variant)'}`,
                                background: active ? 'var(--primary-container)' : 'var(--surface-container-lowest)',
                                color: active ? 'var(--on-primary-container)' : 'var(--on-surface)',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: 13,
                                fontWeight: 600,
                                textAlign: 'left',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                              }}
                            >
                              <Icon name={active ? 'check_circle' : 'radio_button_unchecked'} filled={active} size={18} />
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                      {!categories.length && <p className="text-muted text-sm">Belum ada kategori. Tambahkan dari Pengaturan.</p>}
                    </div>
                  )}

                  {form.scope === 'product' && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <label className="input-label">Pilih Produk</label>
                      <button
                        type="button"
                        className="input-field"
                        onClick={() => setShowProductPicker(true)}
                        style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                      >
                        <span style={{ color: form.target_ids.length ? 'var(--on-surface)' : 'rgba(82,67,67,0.5)' }}>
                          {form.target_ids.length ? `${form.target_ids.length} produk dipilih` : 'Cari nama produk...'}
                        </span>
                        <Icon name="search" size={20} />
                      </button>
                      {form.target_ids.length > 0 && (
                        <div className="flex gap-2 mt-4" style={{ flexWrap: 'wrap' }}>
                          {form.target_ids.map(id => {
                            const p = productMap.get(id);
                            if (!p) return null;
                            return (
                              <span key={id} className="chip active" style={{ paddingRight: 6 }}>
                                {p.name}
                                <button type="button" onClick={() => toggleTarget(id)} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                                  <Icon name="close" size={14} />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ gridColumn: 'span 2', paddingTop: 16, borderTop: '1px solid rgba(227,226,226,0.3)' }}>
                    <h4 style={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 16 }}>Jadwal</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <div>
                        <label className="input-label" style={{ fontSize: 12 }}>Mulai</label>
                        <input className="input-field" type="datetime-local" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} required />
                      </div>
                      <div>
                        <label className="input-label" style={{ fontSize: 12 }}>Selesai</label>
                        <input className="input-field" type="datetime-local" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} required />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => { setShowModal(false); setEditing(null); }}>Batal</button>
                <button type="submit" className="btn-primary">{editing ? 'Simpan Perubahan' : 'Simpan Diskon'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Picker Popup */}
      {showProductPicker && (
        <div className="modal-overlay" onClick={() => setShowProductPicker(false)}>
          <div className="modal-panel" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Pilih Produk untuk Diskon</h3>
              <button className="topbar-btn" onClick={() => setShowProductPicker(false)}><Icon name="close" /></button>
            </div>
            <div className="modal-body" style={{ padding: 24 }}>
              <input
                className="input-field mb-4"
                placeholder="Cari nama atau SKU..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                autoFocus
              />
              <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredProducts.length === 0 ? (
                  <p className="text-muted">Tidak ada produk yang cocok.</p>
                ) : filteredProducts.map(p => {
                  const active = form.target_ids.includes(p.id);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => toggleTarget(p.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: 10, borderRadius: 10,
                        border: `1px solid ${active ? 'var(--primary)' : 'var(--outline-variant)'}`,
                        background: active ? 'var(--primary-container)' : 'var(--surface-container-lowest)',
                        color: active ? 'var(--on-primary-container)' : 'var(--on-surface)',
                        cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                      }}
                    >
                      <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--surface-container-low)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {p.image ? <img src={p.image} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="spa" size={20} style={{ color: 'var(--outline-variant)' }} />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                        <div className="text-sm text-muted">{p.sku} · {formatRupiah(p.sell_price)} · {p.category_name || 'Tanpa kategori'}</div>
                      </div>
                      <Icon name={active ? 'check_circle' : 'add_circle'} filled={active} size={22} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <span className="text-sm text-muted" style={{ flex: 1 }}>{form.target_ids.length} produk dipilih</span>
              <button type="button" className="btn-primary" onClick={() => setShowProductPicker(false)}>Selesai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
