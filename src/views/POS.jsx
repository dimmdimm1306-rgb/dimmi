import React, { useCallback, useEffect, useState } from 'react';
import { api, formatRupiah } from '../api';
import { useToast } from '../components/ToastProvider';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>
      {name}
    </span>
  );
}

const HOLD_KEY = 'stockkasir_held_carts';

function paymentLabel(method) {
  if (method === 'cash') return 'Tunai';
  if (method === 'qris') return 'QRIS';
  if (method === 'debit') return 'Debit';
  return 'Transfer';
}

export default function POS({ searchTerm = '', currentUser }) {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [showPayment, setShowPayment] = useState(false);
  const [payMethod, setPayMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [showReceipt, setShowReceipt] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [manualDiscount, setManualDiscount] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [heldCarts, setHeldCarts] = useState(() => {
    try { return JSON.parse(localStorage.getItem(HOLD_KEY) || '[]'); } catch { return []; }
  });

  useEffect(() => { api.categories().then(setCategories); }, []);
  useEffect(() => { setSearch(searchTerm); }, [searchTerm]);

  const loadProducts = useCallback(() => {
    const params = { limit: 60, sort };
    if (activeCategory) params.category_id = activeCategory;
    if (search) params.search = search;
    api.products(params).then(r => setProducts(r.data || []));
  }, [activeCategory, search, sort]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const addToCart = (product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      const price = product.discount ? product.discount.discounted_price : product.sell_price;
      return [...prev, {
        product_id: product.id,
        name: product.name,
        image: product.image || '',
        final_price: price,
        discount: product.discount,
        sell_price: product.sell_price,
        quantity: 1,
        max_stock: product.stock,
      }];
    });
  };

  const updateQty = (productId, delta) => {
    setCart(prev => prev.map(item => {
      if (item.product_id !== productId) return item;
      const nextQty = item.quantity + delta;
      if (nextQty <= 0) return null;
      if (nextQty > item.max_stock) return item;
      return { ...item, quantity: nextQty };
    }).filter(Boolean));
  };

  const removeItem = (productId) => setCart(prev => prev.filter(i => i.product_id !== productId));

  const subtotal = cart.reduce((sum, item) => sum + item.final_price * item.quantity, 0);
  const productDiscount = cart.reduce((sum, item) => sum + (item.sell_price - item.final_price) * item.quantity, 0);
  const transactionDiscount = Math.min(subtotal, Math.max(0, Number(manualDiscount) || 0));
  const grandTotal = Math.max(0, subtotal - transactionDiscount);
  const change = payMethod === 'cash' ? Math.max(0, (Number(cashReceived) || 0) - grandTotal) : 0;

  const persistHeld = (next) => {
    setHeldCarts(next);
    localStorage.setItem(HOLD_KEY, JSON.stringify(next));
  };

  const holdCart = () => {
    if (!cart.length) return;
    const held = {
      id: Date.now(),
      label: `Pesanan ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`,
      cart,
      manualDiscount,
      created_at: new Date().toISOString(),
    };
    persistHeld([held, ...heldCarts].slice(0, 10));
    setCart([]);
    setManualDiscount('');
    toast.success('Pesanan disimpan sementara');
  };

  const resumeCart = (held) => {
    setCart(held.cart || []);
    setManualDiscount(held.manualDiscount || '');
    persistHeld(heldCarts.filter(h => h.id !== held.id));
    toast.info('Pesanan dimuat kembali');
  };

  const handleCheckout = async () => {
    if (!cart.length || processing) return;
    if (payMethod === 'cash' && (Number(cashReceived) || 0) < grandTotal) {
      toast.warning('Uang yang diterima kurang');
      return;
    }
    setProcessing(true);
    try {
      const items = cart.map(i => ({ product_id: i.product_id, quantity: i.quantity }));
      const result = await api.checkout({
        items,
        payment_method: payMethod,
        cash_received: payMethod === 'cash' ? Number(cashReceived) : grandTotal,
        discount_amount: transactionDiscount,
        cashier_name: currentUser?.name || 'Admin',
      });
      setShowReceipt({
        ...result,
        items: cart,
        total_amount: subtotal,
        discount_amount: transactionDiscount,
        payment_method: payMethod,
        cash_received: payMethod === 'cash' ? Number(cashReceived) : grandTotal,
        change_amount: result.change_amount,
        cashier_name: currentUser?.name || 'Admin',
        store: currentUser?.store || 'StockKasir',
        created_at: new Date().toISOString(),
      });
      setCart([]);
      setShowPayment(false);
      setCashReceived('');
      setManualDiscount('');
      loadProducts();
      toast.success('Transaksi berhasil');
    } catch (err) {
      toast.error(err.message);
    }
    setProcessing(false);
  };

  return (
    <div className="pos-layout">
      <div className="pos-products">
        <div className="pos-search-wrap">
          <Icon name="search" size={20} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--on-surface-variant)' }} />
          <input placeholder="Cari produk, merek, atau SKU..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {heldCarts.length > 0 && (
          <div className="resume-tray">
            <div className="text-sm font-bold mb-2">Pesanan Ditahan</div>
            <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
              {heldCarts.map(held => (
                <button key={held.id} className="chip" onClick={() => resumeCart(held)}>
                  <Icon name="restore" size={16} />
                  {held.label} ({held.cart?.length || 0})
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pos-toolbar">
          <div className="chip-row">
            <button className={`chip${!activeCategory ? ' active' : ''}`} onClick={() => setActiveCategory(null)}>Semua</button>
            {categories.map(category => (
              <button key={category.id} className={`chip${activeCategory === category.id ? ' active' : ''}`} onClick={() => setActiveCategory(category.id)}>{category.name}</button>
            ))}
          </div>
          <select className="pos-sort" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="name_asc">A-Z</option>
            <option value="bestseller">Terlaris</option>
            <option value="price_asc">Harga ↑</option>
            <option value="price_desc">Harga ↓</option>
            <option value="stock_desc">Stok ↓</option>
            <option value="date_desc">Terbaru</option>
          </select>
        </div>

        <div className="pos-product-grid">
          {products.map((product, idx) => (
            <div key={product.id} className="product-tile" onClick={() => addToCart(product)} style={{ opacity: product.stock === 0 ? 0.45 : 1, cursor: product.stock === 0 ? 'not-allowed' : 'pointer' }}>
              {sort === 'bestseller' && idx < 3 && <div className="bestseller-ribbon"><Icon name="local_fire_department" filled size={12} /> #{idx + 1}</div>}
              {product.discount && <div className="discount-ribbon">-{product.discount.type === 'percentage' ? `${product.discount.value}%` : formatRupiah(product.discount.value)}</div>}
              <div className="product-tile-img">
                {product.image ? (
                  <img src={product.image} alt={product.name} />
                ) : (
                  <Icon name="spa" size={44} style={{ color: 'var(--primary)', opacity: 0.25 }} />
                )}
                {product.stock === 0 && (
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--error)', letterSpacing: '0.08em', background: 'white', padding: '4px 10px', borderRadius: 6 }}>HABIS</span>
                  </div>
                )}
              </div>
              <div className="product-tile-body">
                <div className="product-tile-name">{product.name}</div>
                <div className="product-tile-meta">{product.category_name || '-'} · {product.unit}</div>
                <div className="product-tile-price">
                  <div>
                    <span className="product-tile-price-main">{formatRupiah(product.discount ? product.discount.discounted_price : product.sell_price)}</span>
                    {product.discount && <div className="strikethrough">{formatRupiah(product.sell_price)}</div>}
                  </div>
                  <span className="product-stock">{product.stock}</span>
                </div>
              </div>
            </div>
          ))}
          {products.length === 0 && <p className="text-muted" style={{ gridColumn: '1/-1', textAlign: 'center', padding: 40 }}>Tidak ada produk ditemukan.</p>}
        </div>
      </div>

      <div className="pos-cart">
        <div className="pos-cart-header">
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 600 }}>Pesanan Saat Ini</h3>
            <p className="text-sm text-muted">{cart.length} item - Pelanggan langsung</p>
          </div>
          {cart.length > 0 && <button className="btn-ghost danger" onClick={() => setCart([])} title="Kosongkan keranjang"><Icon name="delete_sweep" size={20} /></button>}
        </div>

        <div className="pos-cart-items">
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Icon name="shopping_cart" size={48} style={{ color: 'var(--outline-variant)' }} />
              <p className="text-muted mt-4">Keranjang kosong</p>
              <p className="text-sm text-muted">Klik produk untuk menambahkan</p>
            </div>
          ) : cart.map(item => (
            <div key={item.product_id} className="pos-cart-line">
              <div className="pos-cart-thumb">
                {item.image ? <img src={item.image} alt={item.name} /> : <Icon name="spa" size={20} style={{ color: 'var(--outline-variant)' }} />}
              </div>
              <div className="pos-cart-info">
                <div className="pos-cart-info-name">{item.name}</div>
                <div className="pos-cart-info-meta">
                  {formatRupiah(item.final_price)}
                  {item.discount && <span style={{ color: 'var(--error)', marginLeft: 6 }}>· -{item.discount.type === 'percentage' ? `${item.discount.value}%` : formatRupiah(item.discount.value)}</span>}
                </div>
                <div className="pos-cart-info-stepper">
                  <button onClick={() => updateQty(item.product_id, -1)} className="qty-btn">-</button>
                  <span style={{ width: 28, textAlign: 'center', fontWeight: 600, fontSize: 13 }}>{item.quantity}</span>
                  <button onClick={() => updateQty(item.product_id, 1)} className="qty-btn">+</button>
                </div>
              </div>
              <div className="pos-cart-line-right">
                <span className="pos-cart-line-price">{formatRupiah(item.final_price * item.quantity)}</span>
                <button className="pos-cart-line-remove" onClick={() => removeItem(item.product_id)} title="Hapus"><Icon name="close" size={16} /></button>
              </div>
            </div>
          ))}
        </div>

        <div className="pos-cart-footer">
          <div className="flex justify-between mb-2"><span className="text-sm text-muted">Subtotal</span><span style={{ fontSize: 14 }}>{formatRupiah(subtotal)}</span></div>
          {productDiscount > 0 && <div className="flex justify-between mb-2"><span className="text-sm text-error">Diskon Produk</span><span className="text-error" style={{ fontSize: 14 }}>-{formatRupiah(productDiscount)}</span></div>}
          <div className="mb-4">
            <label className="input-label" style={{ fontSize: 12 }}>Diskon Manual</label>
            <input className="input-field" type="number" min="0" placeholder="0" value={manualDiscount} onChange={e => setManualDiscount(e.target.value)} />
          </div>
          {transactionDiscount > 0 && <div className="flex justify-between mb-2"><span className="text-sm text-error">Diskon Transaksi</span><span className="text-error" style={{ fontSize: 14 }}>-{formatRupiah(transactionDiscount)}</span></div>}
          <div style={{ borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: 12, marginTop: 8 }}>
            <div className="flex justify-between items-center mb-4">
              <span style={{ fontSize: 16, fontWeight: 600 }}>Total</span>
              <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--primary)' }}>{formatRupiah(grandTotal)}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <button className="btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={holdCart} disabled={!cart.length}>Tahan</button>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowPayment(true)} disabled={!cart.length}>
              Proses Bayar <Icon name="arrow_forward" size={16} />
            </button>
          </div>
        </div>
      </div>

      {showPayment && (
        <div className="modal-overlay" onClick={() => setShowPayment(false)}>
          <div className="modal-panel" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Pembayaran</h3>
              <button className="topbar-btn" onClick={() => setShowPayment(false)}><Icon name="close" /></button>
            </div>
            <div className="modal-body">
              <div className="flex justify-between items-center mb-6" style={{ padding: 16, background: 'var(--surface-container-low)', borderRadius: 12 }}>
                <span style={{ fontSize: 16, fontWeight: 500 }}>Total Tagihan</span>
                <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--primary)' }}>{formatRupiah(grandTotal)}</span>
              </div>

              <label className="input-label">Metode Pembayaran</label>
              <div className="flex gap-3 mb-6">
                {['cash', 'qris', 'debit', 'transfer'].map(method => (
                  <button key={method} className={`chip${payMethod === method ? ' active' : ''}`} style={{ flex: 1, justifyContent: 'center', padding: '10px 8px' }} onClick={() => setPayMethod(method)}>
                    <Icon name={method === 'cash' ? 'payments' : method === 'qris' ? 'qr_code_2' : method === 'debit' ? 'credit_card' : 'account_balance'} size={18} />
                    {paymentLabel(method)}
                  </button>
                ))}
              </div>

              {payMethod === 'cash' && (
                <>
                  <label className="input-label">Uang Diterima</label>
                  <input className="input-field mb-4" type="number" placeholder="0" value={cashReceived} onChange={e => setCashReceived(e.target.value)} autoFocus style={{ fontSize: 20, fontWeight: 600, textAlign: 'right' }} />

                  <div className="flex gap-2 mb-4" style={{ flexWrap: 'wrap' }}>
                    {[grandTotal, Math.ceil(grandTotal / 10000) * 10000, Math.ceil(grandTotal / 50000) * 50000, Math.ceil(grandTotal / 100000) * 100000].filter((v, i, a) => a.indexOf(v) === i).map(amount => (
                      <button key={amount} className="chip" style={{ flex: 1 }} onClick={() => setCashReceived(String(amount))}>{formatRupiah(amount)}</button>
                    ))}
                  </div>

                  <div className="flex justify-between items-center" style={{ padding: 12, background: change > 0 ? 'var(--success-container)' : 'var(--surface-container-low)', borderRadius: 8 }}>
                    <span style={{ fontWeight: 500 }}>Kembalian</span>
                    <span style={{ fontSize: 20, fontWeight: 700, color: change > 0 ? 'var(--success)' : 'var(--on-surface)' }}>{formatRupiah(change)}</span>
                  </div>
                </>
              )}

              {payMethod !== 'cash' && (
                <div style={{ textAlign: 'center', padding: 24, background: 'var(--surface-container-low)', borderRadius: 12 }}>
                  <Icon name={payMethod === 'qris' ? 'qr_code_2' : 'credit_card'} size={64} style={{ color: 'var(--primary)', marginBottom: 12 }} />
                  <p className="text-muted">Siap memproses pembayaran {paymentLabel(payMethod)}</p>
                  <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--primary)', marginTop: 8 }}>{formatRupiah(grandTotal)}</p>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn-outline" onClick={() => setShowPayment(false)}>Batal</button>
              <button className="btn-primary" onClick={handleCheckout} disabled={processing || (payMethod === 'cash' && (Number(cashReceived) || 0) < grandTotal)}>
                {processing ? 'Memproses...' : 'Konfirmasi Pembayaran'}
                <Icon name="check" size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {showReceipt && (
        <div className="modal-overlay" onClick={() => setShowReceipt(null)}>
          <div className="modal-panel receipt-modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="receipt-content">
              <div className="receipt-success-icon">
                <Icon name="check_circle" filled size={36} style={{ color: 'var(--success)' }} />
              </div>
              <h3>Pembayaran Berhasil</h3>
              <p className="receipt-store">{showReceipt.store}</p>
              <p className="receipt-invoice">{showReceipt.invoice_no}</p>

              <div className="receipt-meta">
                <div><span>Tanggal</span><strong>{new Date(showReceipt.created_at).toLocaleString('id-ID')}</strong></div>
                <div><span>Kasir</span><strong>{showReceipt.cashier_name}</strong></div>
              </div>

              <div className="receipt-items">
                {showReceipt.items.map(item => (
                  <div className="receipt-item" key={item.product_id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>{item.quantity} x {formatRupiah(item.final_price)}</span>
                    </div>
                    <b>{formatRupiah(item.final_price * item.quantity)}</b>
                  </div>
                ))}
              </div>

              <div className="receipt-summary">
                <div><span>Subtotal</span><span>{formatRupiah(showReceipt.total_amount)}</span></div>
                {showReceipt.discount_amount > 0 && <div><span>Diskon</span><span>-{formatRupiah(showReceipt.discount_amount)}</span></div>}
                <div className="receipt-total"><span>Total</span><span>{formatRupiah(showReceipt.final_amount)}</span></div>
                <div><span>Metode</span><span>{paymentLabel(showReceipt.payment_method)}</span></div>
                {showReceipt.payment_method === 'cash' && (
                  <>
                    <div><span>Diterima</span><span>{formatRupiah(showReceipt.cash_received)}</span></div>
                    <div><span>Kembalian</span><span>{formatRupiah(showReceipt.change_amount)}</span></div>
                  </>
                )}
              </div>

              <p className="receipt-thanks">Terima kasih atas kunjungan Anda.</p>

              <div className="flex gap-2 receipt-actions">
                <button className="btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => window.print()}>
                  <Icon name="print" size={18} /> Cetak
                </button>
                <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowReceipt(null)}>
                  <Icon name="receipt_long" size={18} /> Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
