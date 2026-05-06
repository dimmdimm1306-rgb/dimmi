// ============================================================
// electron/main.cjs — Entry point Electron untuk StockKasir
// Membungkus FE (Vite build) + BE (Express + PostgreSQL).
// Backend dijalankan sebagai proses anak. Frontend dimuat dari
// http://localhost:3001 (server backend juga melayani /assets).
// ============================================================
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const http = require('http');

const isDev = !app.isPackaged;
const BACKEND_PORT = process.env.PORT || 3001;
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;

let backendProcess = null;
let mainWindow = null;

function getBackendDir() {
  if (isDev) return path.join(__dirname, '..', 'backend');
  // Setelah pack, backend di-extract sebagai unpacked resource
  return path.join(process.resourcesPath, 'backend');
}

function startBackend() {
  const backendDir = getBackendDir();
  const serverEntry = path.join(backendDir, 'server.js');

  if (!fs.existsSync(serverEntry)) {
    dialog.showErrorBox('Backend tidak ditemukan', `Tidak menemukan server.js di:\n${serverEntry}`);
    app.quit();
    return;
  }

  // Jalankan menggunakan node yang dibundel oleh Electron
  // Catatan: di production, gunakan electron sebagai node runner via fork
  const nodeBin = process.execPath;
  backendProcess = spawn(nodeBin, [serverEntry], {
    cwd: backendDir,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', PORT: String(BACKEND_PORT) },
    stdio: 'inherit',
  });

  backendProcess.on('error', (err) => {
    console.error('Backend gagal dijalankan:', err);
    dialog.showErrorBox('Backend gagal dijalankan', err.message);
  });

  backendProcess.on('exit', (code) => {
    console.log(`Backend exited with code ${code}`);
  });
}

function stopBackend() {
  if (backendProcess && !backendProcess.killed) {
    try { backendProcess.kill(); } catch {}
  }
}

function waitForBackend(retries = 40) {
  return new Promise((resolve, reject) => {
    const tryOnce = (n) => {
      const req = http.get(`${BACKEND_URL}/api/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        next(n);
      });
      req.on('error', () => next(n));
      req.setTimeout(1500, () => { req.destroy(); next(n); });
    };
    const next = (n) => {
      if (n <= 0) return reject(new Error('Backend tidak merespon dalam batas waktu'));
      setTimeout(() => tryOnce(n - 1), 500);
    };
    tryOnce(retries);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#fbf9f4',
    title: 'StockKasir',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(BACKEND_URL).catch((err) => {
    dialog.showErrorBox('Gagal memuat aplikasi', err.message);
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  startBackend();
  try {
    await waitForBackend();
  } catch (err) {
    dialog.showErrorBox('Backend tidak siap', `${err.message}\n\nPastikan PostgreSQL sudah berjalan di localhost:5432 dengan database "stockkasir".`);
    app.quit();
    return;
  }
  createWindow();
});

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', stopBackend);

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
