// ============================================================
// src/api.js — Helper fetch ringan untuk REST backend StockKasir
// Semua request diteruskan via Vite proxy ke http://localhost:3001
// ============================================================

const BASE = '/api';

async function request(method, path, body, params) {
  const qs = params
    ? '?' + new URLSearchParams(
        Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
        )
      ).toString()
    : '';
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}${qs}`, opts);
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const msg = (data && data.error) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  // Auth
  login: (data) => request('POST', '/auth/login', data),

  // Dashboard
  dashboard: () => request('GET', '/dashboard'),
  reports: (from, to, group_by = 'day') => request('GET', '/dashboard/reports', undefined, { from, to, group_by }),

  // Categories
  categories: () => request('GET', '/categories'),
  createCategory: (data) => request('POST', '/categories', data),
  updateCategory: (id, data) => request('PUT', `/categories/${id}`, data),
  deleteCategory: (id) => request('DELETE', `/categories/${id}`),

  // Products
  products: (params) => request('GET', '/products', undefined, params),
  bestsellers: (params) => request('GET', '/products/bestsellers', undefined, params),
  product: (id) => request('GET', `/products/${id}`),
  createProduct: (data) => request('POST', '/products', data),
  updateProduct: (id, data) => request('PUT', `/products/${id}`, data),
  deleteProduct: (id) => request('DELETE', `/products/${id}`),
  adjustStock: (id, data) => request('POST', `/products/${id}/stock`, data),

  // Discounts
  discounts: (status) => request('GET', '/discounts', undefined, status ? { status } : undefined),
  discount: (id) => request('GET', `/discounts/${id}`),
  createDiscount: (data) => request('POST', '/discounts', data),
  updateDiscount: (id, data) => request('PUT', `/discounts/${id}`, data),
  updateDiscountStatus: (id, status) => request('PATCH', `/discounts/${id}/status`, { status }),
  deleteDiscount: (id) => request('DELETE', `/discounts/${id}`),

  // Transactions
  transactions: (params) => request('GET', '/transactions', undefined, params),
  transaction: (id) => request('GET', `/transactions/${id}`),
  checkout: (data) => request('POST', '/transactions', data),
  voidTransaction: (id) => request('POST', `/transactions/${id}/void`),

  // Settings
  settings: () => request('GET', '/settings'),
  updateSettings: (data) => request('PUT', '/settings', data),

  // Backup
  backupLogs: () => request('GET', '/backup/logs'),
  backup: (target_path) => request('POST', '/backup', target_path ? { target_path } : {}),
  restore: (filepath) => request('POST', '/backup/restore', { filepath }),
};

export const formatRupiah = (n) =>
  'Rp ' + (Number(n) || 0).toLocaleString('id-ID');

export default api;
