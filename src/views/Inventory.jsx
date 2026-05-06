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

const emptyForm = { sku: '', name: '', category_id: '', buy_price: '', sell_price: '', stock: '', min_stock: 5, unit: 'pcs', image: '' };

function readImageFile(file, onLoad, onError) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    onError?.('File harus berupa gambar');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onLoad(reader.result);
  reader.onerror = () => onError?.('Gambar gagal dibaca');
  reader.readAsDataURL(file);
}

export default function Inventory({ searchTerm = '' }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [adjusting, setAdjusting] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [stockForm, setStockForm] = useState({ type: 'in', quantity: '', reason: '', supplier: '' });
  const limit = 10;

  const load = useCallback(() => {
    const params = { page, limit, search: search || undefined, stock_status: stockFilter || undefined, sort };
    api.products(params).then(res => { setProducts(res.data || []); setTotal(res.total || 0); });
  }, [page, search, stockFilter, sort]);

  useEffect(() => { api.categories().then(setCategories); }, []);
  useEffect(() => { setSearch(searchTerm); setPage(1); }, [searchTerm]);
  useEffect(() => {
    try {
      const flagged = sessionStorage.getItem('inventory_stock_filter');
      if (flagged) {
        setStockFilter(flagged);
        sessionStorage.removeItem('inventory_stock_filter');
        setPage(1);
      }
    } catch {}
  }, [searchTerm]);
  useEffect(() => { load(); }, [load]);

  const totalPages = Math.ceil(total / limit);

  const getStockColor = (p) => {
    if (p.stock === 0) return 'var(--error)';
    if (p.stock <= p.min_stock) return 'var(--warning)';
    return 'var(--success)';
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.createProduct({ ...form, buy_price: Number(form.buy_price), sell_price: Number(form.sell_price), stock: Number(form.stock), min_stock: Number(form.min_stock), category_id: form.category_id ? Number(form.category_id) : null });
      setShowAdd(false);
      setForm(emptyForm);
      load();
      toast.success('Produk ditambahkan');
    } catch (err) { toast.error(err.message); }
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      sku: product.sku || '',
      name: product.name || '',
      category_id: product.category_id || '',
      buy_price: product.buy_price || '',
      sell_price: product.sell_price || '',
      stock: product.stock || '',
      min_stock: product.min_stock || 5,
      unit: product.unit || 'pcs',
      image: product.image || '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    try {
      await api.updateProduct(editing.id, {
        name: form.name,
        category_id: form.category_id ? Number(form.category_id) : null,
        buy_price: Number(form.buy_price) || 0,
        sell_price: Number(form.sell_price),
        min_stock: Number(form.min_stock) || 0,
        unit: form.unit,
        image: form.image,
      });
      setEditing(null);
      setForm(emptyForm);
      load();
      toast.success('Produk diperbarui');
    } catch (err) { toast.error(err.message); }
  };

  const openAdjust = (product) => {
    setAdjusting(product);
    setStockForm({ type: 'in', quantity: '', reason: '', supplier: '' });
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.adjustStock(adjusting.id, { ...stockForm, quantity: Number(stockForm.quantity) });
      setAdjusting(null);
      load();
      toast.success('Stok diperbarui');
    } catch (err) { toast.error(err.message); }
  };

  const handleDelete = async (id) => {
    if (!await confirm({ title: 'Hapus produk?', message: 'Produk akan dihapus dari daftar inventory.', danger: true, okLabel: 'Hapus' })) return;
    await api.deleteProduct(id);
    load();
    toast.success('Produk dihapus');
  };

  return (
    <div className="workspace">
      <div className="page-header">
        <div className="card" style={{ padding: 24 }}>
          <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 28, fontWeight: 500, lineHeight: 1.3 }}>Manajemen Inventori</h2>
              <p className="text-muted" style={{ fontSize: 14 }}>Kelola katalog produk dan level stok butik.</p>
            </div>
            <div className="flex gap-3" style={{ flexWrap: 'wrap' }}>
              <select className="select-field" style={{ width: 'auto', minWidth: 160 }} value={stockFilter} onChange={e => { setStockFilter(e.target.value); setPage(1); }}>
                <option value="">Status Stok</option>
                <option value="available">Tersedia</option>
                <option value="low">Stok Rendah</option>
                <option value="empty">Stok Habis</option>
              </select>
              <select className="select-field" style={{ width: 'auto', minWidth: 180 }} value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
                <option value="name_asc">Nama A-Z</option>
                <option value="name_desc">Nama Z-A</option>
                <option value="stock_asc">Stok Terendah</option>
                <option value="stock_desc">Stok Tertinggi</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="date_desc">Terbaru</option>
              </select>
              <button className="btn-primary" onClick={() => setShowAdd(true)}>
                <Icon name="add" size={20} />
                Tambah Produk
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4">
        <input className="input-field" style={{ maxWidth: 400 }} placeholder="Cari nama produk atau SKU..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      </div>

      {/* Table */}
      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Produk</th>
                <th>SKU</th>
                <th>Kategori</th>
                <th>Level Stok</th>
                <th>Harga</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}><p className="text-muted">Tidak ada produk ditemukan.</p></td></tr>
              ) : products.map(p => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="inventory-thumb">
                        {p.image ? (
                          <img src={p.image} alt={p.name} />
                        ) : (
                          <Icon name="inventory_2" size={24} style={{ color: 'var(--on-surface-variant)' }} />
                        )}
                      </div>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</span>
                    </div>
                  </td>
                  <td><span className="text-muted">{p.sku}</span></td>
                  <td>
                    {p.category_name && <span className="chip" style={{ cursor: 'default' }}>{p.category_name}</span>}
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: getStockColor(p) }}></span>
                      <span style={{ color: getStockColor(p), fontWeight: 500 }}>{p.stock} stok</span>
                    </div>
                  </td>
                  <td><span style={{ fontWeight: 700, fontSize: 16 }}>{formatRupiah(p.sell_price)}</span></td>
                  <td>
                    <button className="btn-ghost" onClick={() => openEdit(p)} title="Ubah">
                      <Icon name="edit" size={20} />
                    </button>
                    <button className="btn-ghost" onClick={() => openAdjust(p)} title="Ubah Stok">
                      <Icon name="inventory" size={20} />
                    </button>
                    <button className="btn-ghost danger" onClick={() => handleDelete(p.id)} title="Hapus">
                      <Icon name="delete" size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="card-footer">
            <span className="text-sm text-muted">Menampilkan {(page - 1) * limit + 1} sampai {Math.min(page * limit, total)} dari {total} data</span>
            <div className="pagination">
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>Sebelumnya</button>
              {Array.from({ length: Math.min(3, totalPages) }, (_, i) => i + 1).map(n => (
                <button key={n} className={page === n ? 'active' : ''} onClick={() => setPage(n)}>{n}</button>
              ))}
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>Berikutnya</button>
            </div>
          </div>
        )}
      </div>

      {/* Add Product Modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Tambah Produk Baru</h3>
              <button className="topbar-btn" onClick={() => setShowAdd(false)}><Icon name="close" /></button>
            </div>
            <form onSubmit={handleAdd}>
              <div className="modal-body">
                <ProductImagePicker form={form} setForm={setForm} toast={toast} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                  <div>
                    <label className="input-label">SKU</label>
                    <input className="input-field" placeholder="SKU-XXX" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} required />
                  </div>
                  <div>
                    <label className="input-label">Nama Produk</label>
                    <input className="input-field" placeholder="Nama produk" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div>
                    <label className="input-label">Kategori</label>
                    <select className="select-field" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                      <option value="">-- Pilih --</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="input-label">Satuan</label>
                    <input className="input-field" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
                  </div>
                  <div>
                    <label className="input-label">Harga Beli</label>
                    <input className="input-field" type="number" value={form.buy_price} onChange={e => setForm({ ...form, buy_price: e.target.value })} />
                  </div>
                  <div>
                    <label className="input-label">Harga Jual</label>
                    <input className="input-field" type="number" value={form.sell_price} onChange={e => setForm({ ...form, sell_price: e.target.value })} required />
                  </div>
                  <div>
                    <label className="input-label">Stok Awal</label>
                    <input className="input-field" type="number" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
                  </div>
                  <div>
                    <label className="input-label">Minimal Stok</label>
                    <input className="input-field" type="number" value={form.min_stock} onChange={e => setForm({ ...form, min_stock: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setShowAdd(false)}>Batal</button>
                <button type="submit" className="btn-primary">Simpan Produk</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editing && (
        <ProductFormModal
          title="Edit Produk"
          form={form}
          setForm={setForm}
          categories={categories}
          onClose={() => setEditing(null)}
          onSubmit={handleEdit}
          submitLabel="Simpan Perubahan"
          disableSku
        />
      )}

      {/* Stock Adjust Modal */}
      {adjusting && (
        <div className="modal-overlay" onClick={() => setAdjusting(null)}>
          <div className="modal-panel" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ubah Stok</h3>
              <button className="topbar-btn" onClick={() => setAdjusting(null)}><Icon name="close" /></button>
            </div>
            <form onSubmit={handleAdjust}>
              <div className="modal-body">
                <p className="mb-4"><strong>{adjusting.name}</strong> - stok saat ini: {adjusting.stock}</p>
                <label className="input-label">Jenis</label>
                <select className="select-field mb-4" value={stockForm.type} onChange={e => setStockForm({ ...stockForm, type: e.target.value })}>
                  <option value="in">Stok Masuk</option>
                  <option value="out">Stok Keluar</option>
                  <option value="opname">Stok Opname</option>
                </select>
                <label className="input-label">Jumlah</label>
                <input className="input-field mb-4" type="number" min="1" value={stockForm.quantity} onChange={e => setStockForm({ ...stockForm, quantity: e.target.value })} required />
                <label className="input-label">Alasan</label>
                <input className="input-field mb-4" value={stockForm.reason} onChange={e => setStockForm({ ...stockForm, reason: e.target.value })} />
                <label className="input-label">Pemasok</label>
                <input className="input-field" value={stockForm.supplier} onChange={e => setStockForm({ ...stockForm, supplier: e.target.value })} />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-outline" onClick={() => setAdjusting(null)}>Batal</button>
                <button type="submit" className="btn-primary">Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductFormModal({ title, form, setForm, categories, onClose, onSubmit, submitLabel, disableSku = false }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="topbar-btn" onClick={onClose}><Icon name="close" /></button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="modal-body">
            <ProductImagePicker form={form} setForm={setForm} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div>
                <label className="input-label">SKU</label>
                <input className="input-field" placeholder="SKU-XXX" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} required disabled={disableSku} />
              </div>
              <div>
                <label className="input-label">Nama Produk</label>
                <input className="input-field" placeholder="Nama produk" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="input-label">Kategori</label>
                <select className="select-field" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">-- Pilih --</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="input-label">Satuan</label>
                <input className="input-field" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div>
                <label className="input-label">Harga Beli</label>
                <input className="input-field" type="number" value={form.buy_price} onChange={e => setForm({ ...form, buy_price: e.target.value })} />
              </div>
              <div>
                <label className="input-label">Harga Jual</label>
                <input className="input-field" type="number" value={form.sell_price} onChange={e => setForm({ ...form, sell_price: e.target.value })} required />
              </div>
              {!disableSku && (
                <div>
                  <label className="input-label">Stok Awal</label>
                  <input className="input-field" type="number" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
                </div>
              )}
              <div>
                <label className="input-label">Minimal Stok</label>
                <input className="input-field" type="number" value={form.min_stock} onChange={e => setForm({ ...form, min_stock: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn-outline" onClick={onClose}>Batal</button>
            <button type="submit" className="btn-primary">{submitLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProductImagePicker({ form, setForm, toast }) {
  const handleFile = (e) => {
    readImageFile(
      e.target.files?.[0],
      image => setForm({ ...form, image }),
      message => toast?.error ? toast.error(message) : null
    );
    e.target.value = '';
  };

  return (
    <div className="product-image-picker mb-4">
      <div className="product-image-preview">
        {form.image ? (
          <img src={form.image} alt="Preview produk" />
        ) : (
          <Icon name="add_photo_alternate" size={32} style={{ color: 'var(--outline)' }} />
        )}
      </div>
      <div>
        <label className="input-label">Gambar Produk</label>
        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
          <label className="btn-outline image-upload-button">
            <Icon name="upload" size={18} />
            Pilih Gambar
            <input type="file" accept="image/*" onChange={handleFile} />
          </label>
          {form.image && (
            <button type="button" className="btn-ghost danger" onClick={() => setForm({ ...form, image: '' })}>
              <Icon name="delete" size={18} /> Hapus
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
