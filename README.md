# 🦁 ZooBackup

**Automatic Database Backup Tool for RedM Servers**

Built with Electron | Glass Morphism UI | By ZooScripts

---

![ZooBackup](https://img.shields.io/badge/Version-1.0.0-orange?style=for-the-badge)
![Platform](https://img.shields.io/badge/Platform-Windows-blue?style=for-the-badge)
![Electron](https://img.shields.io/badge/Electron-33-green?style=for-the-badge)

## 📋 Features

- **🔍 Auto-Detect HeidiSQL** - One-click detection of saved HeidiSQL sessions (Host, Port, User, Password, Database)
- **⏱️ Countdown Timer** - Visual countdown showing time until next automatic backup
- **📦 Backup Modes:**
  - **Keep All** - Keep every backup file with timestamp
  - **Keep Last N** - Auto-delete old backups, keep only the last N files
  - **Overwrite** - Single file backup, overwrites each time
- **⏰ Auto-Backup Intervals** - 5 min, 15 min, 30 min, or 1 hour
- **🔧 System Tray** - Minimize to tray, background operation
- **💾 Portable mysqldump** - Bundled MariaDB mysqldump, no MySQL installation needed
- **🎨 Glass Morphism UI** - Modern transparent design with blur effects
- **⚙️ Settings Persistence** - Auto-save/load connection settings

## 📥 Download

> **[⬇️ Download ZooBackup Setup 1.0.0.exe](https://github.com/ZooScripts/ZooBackup/releases/latest)**

## 🚀 Quick Start

1. Download and install **ZooBackup Setup 1.0.0.exe**
2. Open ZooBackup
3. Click **"Auto-Detect HeidiSQL"** to fill connection details automatically
4. Or manually enter your database connection info
5. Select backup folder and click **"Save Settings"**
6. Click **"Backup Now"** for manual backup or set up auto-backup schedule

## 🛠️ Tech Stack

- **Electron** - Cross-platform desktop framework
- **MariaDB 10.11 LTS** - Bundled mysqldump binary
- **Node.js** - Backend logic
- **Glass Morphism CSS** - Modern UI design

## 📁 Project Structure

```
ZooBackup/
├── main.js          # Electron main process (IPC handlers, tray, backup logic)
├── preload.js       # Secure IPC bridge (window.zoo API)
├── index.html       # UI with inline CSS & JS (Glass Morphism)
├── package.json     # Electron + electron-builder config
├── icon.ico         # App icon
├── detect_heidi.ps1 # HeidiSQL session detection script
└── bin/
    ├── mysqldump.exe    # MariaDB portable dump tool
    └── libmariadb.dll   # Required DLL
```

## 🔧 Build from Source

```bash
# Install dependencies
npm install

# Run in development
npm start

# Build installer
npm run build
```

## 📄 License

MIT License - Free to use and modify.

---

**Made with ❤️ by [ZooScripts](https://github.com/ZooScripts)**
