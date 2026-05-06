import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/ToastProvider';

function Icon({ name, filled, size, style }) {
  return (
    <span className={`material-symbols-outlined${filled ? ' filled' : ''}`} style={{ fontSize: size || 22, ...style }}>{name}</span>
  );
}

export default function Settings() {
  const toast = useToast();
  const [settings, setSettings] = useState({});
  const [backupLogs, setBackupLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.settings().then(setSettings).catch(() => {});
    api.backupLogs().then(setBackupLogs).catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.updateSettings(settings);
      toast.success('Pengaturan disimpan');
    } catch (e) { toast.error(e.message); }
    setSaving(false);
  };

  const handleBackup = async () => {
    try {
      const r = await api.backup();
      if (r.error) toast.error(r.error);
      else toast.success(r.message || 'Permintaan cadangan dikirim');
      api.backupLogs().then(setBackupLogs);
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="workspace">
      <div className="page-header">
        <p className="text-sm text-primary" style={{ textTransform: 'uppercase' }}>Pengaturan & Cadangan</p>
        <h2 className="page-title" style={{ color: 'var(--primary)' }}>Data & Preferensi</h2>
        <p className="page-subtitle">Kelola konfigurasi toko dan amankan data inventory.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, marginBottom: 24 }}>
        {/* Profil Toko */}
        <div className="card" style={{ gridRow: 'span 2' }}>
          <div className="card-body">
            <div className="flex items-center gap-3 mb-6">
              <Icon name="storefront" size={24} style={{ color: 'var(--on-surface-variant)' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600 }}>Profil Toko</h3>
            </div>
            <div className="mb-4">
              <label className="input-label">Nama Toko</label>
              <input className="input-field" value={settings.store_name || ''} onChange={e => setSettings({ ...settings, store_name: e.target.value })} />
            </div>
            <div className="mb-4">
              <label className="input-label">Mata Uang</label>
              <select className="select-field" value={settings.currency || 'IDR'} onChange={e => setSettings({ ...settings, currency: e.target.value })}>
                <option value="IDR">IDR (Rupiah Indonesia)</option>
                <option value="USD">USD (Dolar Amerika)</option>
              </select>
            </div>
            <div className="mb-6">
              <label className="input-label">Zona Waktu</label>
              <select className="select-field" value={settings.timezone || 'Asia/Jakarta'} onChange={e => setSettings({ ...settings, timezone: e.target.value })}>
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>
            <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ width: '100%', justifyContent: 'center' }}>
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {/* Cadangan Otomatis */}
        <div className="card">
          <div className="card-body">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-3">
                <Icon name="cloud_sync" size={24} style={{ color: 'var(--on-surface-variant)' }} />
                <h3 style={{ fontSize: 16, fontWeight: 600 }}>Cadangan Otomatis</h3>
              </div>
              <div style={{ width: 44, height: 24, borderRadius: 12, background: settings.auto_backup_enabled === 'true' ? 'var(--primary)' : 'var(--surface-container-high)', cursor: 'pointer', position: 'relative', transition: 'background 0.2s' }}
                onClick={() => setSettings({ ...settings, auto_backup_enabled: settings.auto_backup_enabled === 'true' ? 'false' : 'true' })}>
                <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'white', position: 'absolute', top: 2, left: settings.auto_backup_enabled === 'true' ? 22 : 2, transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </div>
            </div>
            <p className="text-muted mb-4" style={{ fontSize: 14 }}>Amankan data secara otomatis sesuai jadwal yang dipilih.</p>
            <div className="flex gap-2">
              {['Harian', 'Mingguan'].map(f => (
                <button key={f} className={`btn-outline${settings.backup_frequency === f.toLowerCase() ? '' : ''}`}
                  style={{ flex: 1, justifyContent: 'center', background: settings.backup_frequency === (f === 'Harian' ? 'daily' : 'weekly') ? 'var(--secondary-container)' : 'none' }}
                  onClick={() => setSettings({ ...settings, backup_frequency: f === 'Harian' ? 'daily' : 'weekly' })}>
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Cadangan Manual */}
        <div className="card">
          <div className="card-body">
            <div className="flex items-center gap-3 mb-4">
              <Icon name="save" size={24} style={{ color: 'var(--on-surface-variant)' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600 }}>Cadangan Manual</h3>
            </div>
            <p className="text-muted mb-4" style={{ fontSize: 14 }}>
              Cadangan terakhir: {backupLogs.length > 0 ? new Date(backupLogs[0].created_at).toLocaleString('id-ID') : 'Belum pernah'}
            </p>
            <button className="btn-primary" onClick={handleBackup} style={{ width: '100%', justifyContent: 'center' }}>
              <Icon name="download" size={18} />
              Cadangkan Sekarang
            </button>
          </div>
        </div>
      </div>

      {/* Riwayat Cadangan + Status Sistem */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Riwayat Cadangan */}
        <div className="card" style={{ gridColumn: 'span 2' }}>
          <div className="card-body">
            <div className="flex items-center gap-3 mb-4">
              <Icon name="history" size={24} style={{ color: 'var(--on-surface-variant)' }} />
              <h3 style={{ fontSize: 16, fontWeight: 600 }}>Riwayat Cadangan</h3>
            </div>
            {backupLogs.length === 0 ? (
              <p className="text-muted">Belum ada riwayat backup.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal & Jam</th>
                    <th>Ukuran</th>
                    <th>Jenis</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {backupLogs.slice(0, 5).map(log => (
                    <tr key={log.id}>
                      <td>{new Date(log.created_at).toLocaleString('id-ID')}</td>
                      <td>{(log.size_bytes / 1024 / 1024).toFixed(1)} MB</td>
                      <td><span className="chip" style={{ cursor: 'default' }}>{log.type === 'auto' ? 'Otomatis' : 'Manual'}</span></td>
                      <td><button className="text-primary text-sm font-bold" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>Pulihkan</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Status Sistem */}
      <div className="card mt-6" style={{ maxWidth: 400 }}>
        <div className="card-body flex items-center justify-between">
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 600 }}>Status Sistem</h3>
            <p className="text-muted" style={{ fontSize: 14 }}>Semua layanan berjalan</p>
          </div>
          <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--success)' }}></div>
        </div>
      </div>
    </div>
  );
}
