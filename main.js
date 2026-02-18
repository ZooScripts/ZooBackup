const { app, BrowserWindow, ipcMain, Tray, Menu, dialog, shell } = require('electron');
const { execFile, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// ===== AES-256 ENCRYPTION =====
const ENC_ALGO = 'aes-256-gcm';
function getEncKey() {
  const id = (process.env.COMPUTERNAME || 'Zoo') + '-' + (process.env.USERNAME || 'u') + '-ZooBackup-2025';
  return crypto.createHash('sha256').update(id).digest();
}
function encryptText(text) {
  if (!text) return '';
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ENC_ALGO, getEncKey(), iv);
  let enc = cipher.update(text, 'utf8', 'hex');
  enc += cipher.final('hex');
  return iv.toString('hex') + ':' + cipher.getAuthTag().toString('hex') + ':' + enc;
}
function decryptText(data) {
  if (!data) return '';
  try {
    if (!data.includes(':')) { try { return Buffer.from(data, 'base64').toString('utf8'); } catch(e) { return ''; } }
    const p = data.split(':');
    if (p.length !== 3) return '';
    const decipher = crypto.createDecipheriv(ENC_ALGO, getEncKey(), Buffer.from(p[0], 'hex'));
    decipher.setAuthTag(Buffer.from(p[1], 'hex'));
    let dec = decipher.update(p[2], 'hex', 'utf8');
    dec += decipher.final('utf8');
    return dec;
  } catch(e) { return ''; }
}

// ===== SINGLE INSTANCE =====
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

let mainWindow;
let tray = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 680,
    height: 860,
    resizable: false,
    maximizable: false,
    frame: false,
    transparent: false,
    backgroundColor: '#0a0a16',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(__dirname, 'icon.ico')
  });

  mainWindow.loadFile('index.html');
  mainWindow.setMenu(null);

  // ===== TRAY ICON =====
  tray = new Tray(path.join(__dirname, 'icon.ico'));
  const trayMenu = Menu.buildFromTemplate([
    { label: 'Open ZooBackup', click: () => { mainWindow.show(); mainWindow.focus(); } },
    { label: 'Backup Now', click: () => { mainWindow.webContents.send('tray-backup-now'); } },
    { type: 'separator' },
    { label: 'Exit', click: () => { app.isQuitting = true; app.quit(); } }
  ]);
  tray.setToolTip('ZooBackup v1.0.1');
  tray.setContextMenu(trayMenu);

  tray.on('click', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { /* stay alive */ });

// ===== WINDOW CONTROLS =====
ipcMain.on('win-minimize', () => mainWindow.minimize());
ipcMain.on('win-close', () => mainWindow.hide());

// ===== SETTINGS =====
function getSettingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

ipcMain.handle('load-settings', async () => {
  try {
    const data = fs.readFileSync(getSettingsPath(), 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
});

ipcMain.handle('save-settings', async (e, settings) => {
  const dir = path.dirname(getSettingsPath());
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), { encoding: 'utf8', mode: 0o600 });
  return true;
});

// ===== MYSQLDUMP PATH =====
function getMysqldumpPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bin', 'mysqldump.exe');
  }
  return path.join(__dirname, 'bin', 'mysqldump.exe');
}

// ===== BACKUP =====
ipcMain.handle('run-backup', async (e, config) => {
  return new Promise((resolve) => {
    const dumpPath = getMysqldumpPath();
    let filename;
    if (config.mode === 'overwrite') {
      filename = `${config.database}_backup.sql`;
    } else {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
      filename = `${config.database}_${timestamp}.sql`;
    }
    const outputFile = path.join(config.outputPath, filename);

    if (!fs.existsSync(config.outputPath)) {
      fs.mkdirSync(config.outputPath, { recursive: true });
    }

    // Write temp config file with secure random name and restricted permissions
    const tmpCnf = path.join(app.getPath('temp'), 'zoo_' + crypto.randomBytes(16).toString('hex') + '.cnf');
    fs.writeFileSync(tmpCnf, `[client]\nuser=${config.user}\npassword=${config.password}\nhost=${config.host}\nport=${config.port}\n`, { encoding: 'utf8', mode: 0o600 });

    const args = [
      '--defaults-extra-file=' + tmpCnf,
      '--databases', config.database,
      '--single-transaction',
      '--routines',
      '--triggers',
      '--events',
      '--result-file=' + outputFile
    ];

    execFile(dumpPath, args, {
      windowsHide: true,
      timeout: 300000,
      env: { ...process.env, PATH: path.dirname(dumpPath) + ';' + (process.env.PATH || '') }
    }, (err, stdout, stderr) => {
      try { fs.unlinkSync(tmpCnf); } catch (ex) {}
      if (err) {
        resolve({ success: false, error: stderr || err.message, filename });
      } else {
        let size = 0;
        try { size = fs.statSync(outputFile).size; } catch (ex) {}
        resolve({ success: true, filename, path: outputFile, size, warning: stderr || null });
      }
    });
  });
});

// ===== TEST CONNECTION =====
ipcMain.handle('test-connection', async (e, config) => {
  return new Promise((resolve) => {
    const dumpPath = getMysqldumpPath();
    const tmpCnf = path.join(app.getPath('temp'), 'zoo_' + crypto.randomBytes(16).toString('hex') + '.cnf');
    fs.writeFileSync(tmpCnf, `[client]\nuser=${config.user}\npassword=${config.password}\nhost=${config.host}\nport=${config.port}\n`, { encoding: 'utf8', mode: 0o600 });

    const args = [
      '--defaults-extra-file=' + tmpCnf,
      '--no-data',
      '--no-create-info',
      config.database
    ];

    execFile(dumpPath, args, {
      windowsHide: true,
      timeout: 15000,
      env: { ...process.env, PATH: path.dirname(dumpPath) + ';' + (process.env.PATH || '') }
    }, (err, stdout, stderr) => {
      try { fs.unlinkSync(tmpCnf); } catch (ex) {}
      if (err) {
        resolve({ success: false, error: stderr || err.message });
      } else {
        resolve({ success: true });
      }
    });
  });
});

// ===== LIST BACKUPS =====
ipcMain.handle('list-backups', async (e, folderPath) => {
  try {
    if (!folderPath || !fs.existsSync(folderPath)) return [];
    const files = fs.readdirSync(folderPath)
      .filter(f => f.endsWith('.sql'))
      .map(f => {
        const stat = fs.statSync(path.join(folderPath, f));
        return { name: f, size: stat.size, date: stat.mtime.toISOString(), path: path.join(folderPath, f) };
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    return files;
  } catch (e) {
    return [];
  }
});

// ===== DELETE BACKUP =====
ipcMain.handle('delete-backup', async (e, filePath) => {
  try { fs.unlinkSync(filePath); return true; } catch (e) { return false; }
});

// ===== CLEANUP OLD BACKUPS =====
ipcMain.handle('cleanup-backups', async (e, config) => {
  // config = { folderPath, database, keepCount }
  try {
    if (!config.folderPath || !fs.existsSync(config.folderPath)) return { deleted: 0 };
    const prefix = config.database + '_';
    const files = fs.readdirSync(config.folderPath)
      .filter(f => f.startsWith(prefix) && f.endsWith('.sql') && f !== `${config.database}_backup.sql`)
      .map(f => {
        const stat = fs.statSync(path.join(config.folderPath, f));
        return { name: f, path: path.join(config.folderPath, f), mtime: stat.mtime.getTime() };
      })
      .sort((a, b) => b.mtime - a.mtime); // newest first

    let deleted = 0;
    if (files.length > config.keepCount) {
      const toDelete = files.slice(config.keepCount);
      for (const file of toDelete) {
        try { fs.unlinkSync(file.path); deleted++; } catch (ex) {}
      }
    }
    return { deleted };
  } catch (e) {
    return { deleted: 0 };
  }
});

// ===== SELECT FOLDER =====
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Backup Folder'
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

// ===== OPEN FOLDER =====
ipcMain.handle('open-folder', async (e, folderPath) => {
  if (folderPath && fs.existsSync(folderPath)) {
    shell.openPath(folderPath);
  }
});

// ===== DETECT HEIDISQL =====
ipcMain.handle('detect-heidi', async () => {
  try {
    const scriptPath = app.isPackaged
      ? path.join(process.resourcesPath, 'detect_heidi.ps1')
      : path.join(__dirname, 'detect_heidi.ps1');

    const result = execSync(
      `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { windowsHide: true, timeout: 10000, encoding: 'utf8' }
    ).trim();

    if (!result || result === '[]') return [];
    const parsed = JSON.parse(result);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch (err) {
    return [];
  }
});

// ===== ENCRYPTION API =====
ipcMain.handle('encrypt-password', async (e, text) => encryptText(text));
ipcMain.handle('decrypt-password', async (e, data) => decryptText(data));

// ===== APP VERSION =====
ipcMain.handle('get-version', async () => {
  return app.getVersion();
});
