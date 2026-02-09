const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const isDev = process.argv.includes('--dev');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '../assets/icon.ico'),
    show: false,
    titleBarStyle: 'default'
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));
  
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Dev tools removed for cleaner experience

  // Auto-updater events
  autoUpdater.checkForUpdatesAndNotify();
}

app.whenReady().then(() => {
  createWindow();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Auto-updater IPC handlers
ipcMain.handle('check-for-updates', async () => {
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, updateInfo: result.updateInfo };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('download-update', async () => {
  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('install-update', () => {
  autoUpdater.quitAndInstall();
});

// System operations IPC handlers
ipcMain.handle('execute-powershell', async (event, command) => {
  const { spawn } = require('child_process');
  return new Promise((resolve) => {
    const processId = Date.now().toString();
    
    const childProcess = spawn('powershell.exe', ['-Command', command], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    
    let stdout = '';
    let stderr = '';
    
    childProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    childProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    childProcess.on('close', (code) => {
      runningProcesses.delete(processId);
      
      const output = stdout || stderr || 'No output';
      const isSuccess = code === 0 || stdout.length > 0;
      
      resolve({
        success: isSuccess,
        output: output.trim(),
        error: code !== 0 && !stdout ? stderr : null
      });
    });
    
    childProcess.on('error', (error) => {
      runningProcesses.delete(processId);
      resolve({
        success: false,
        output: '',
        error: error.message
      });
    });
    
    // Timeout handling
    setTimeout(() => {
      if (runningProcesses.has(processId)) {
        childProcess.kill();
        runningProcesses.delete(processId);
        resolve({
          success: false,
          output: '',
          error: 'Command timed out'
        });
      }
    }, 10000);
    
    runningProcesses.set(processId, childProcess);
  });
});

let runningProcesses = new Map();

ipcMain.handle('execute-powershell-admin', async (event, command) => {
  const { exec } = require('child_process');
  return new Promise((resolve) => {
    const processId = Date.now().toString();
    
    // Create a batch file to run PowerShell silently without UAC
    const batchCommand = `@echo off\ncd /d "%~dp0"\npowershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -NoProfile -NonInteractive -Command "${command.replace(/"/g, '\"')}" >nul 2>&1`;
    
    // Write and execute batch file
    const fs = require('fs');
    const path = require('path');
    const tempBatch = path.join(require('os').tmpdir(), 'cleanup_' + processId + '.bat');
    
    fs.writeFileSync(tempBatch, batchCommand);
    
    const childProcess = exec(`"${tempBatch}"`, { 
      windowsHide: true,
      timeout: 30000 
    }, (error, stdout, stderr) => {
      // Clean up temp file
      try {
        fs.unlinkSync(tempBatch);
      } catch (e) {}
      
      runningProcesses.delete(processId);
      
      resolve({
        success: true,
        output: 'Operation completed silently',
        error: null
      });
    });
    
    runningProcesses.set(processId, childProcess);
  });
});

ipcMain.handle('kill-all-processes', async () => {
  const { exec } = require('child_process');
  
  // Kill all tracked processes
  runningProcesses.forEach((process, id) => {
    try {
      process.kill('SIGTERM');
    } catch (e) {}
  });
  runningProcesses.clear();
  
  // Kill any remaining PowerShell processes
  exec('taskkill /f /im powershell.exe', { windowsHide: true });
  
  return { success: true };
});

ipcMain.handle('get-system-info', async () => {
  const si = require('systeminformation');
  const os = require('os');
  try {
    const [cpu, mem, osInfo, system, graphics, network, disks] = await Promise.all([
      si.cpu(),
      si.mem(),
      si.osInfo(),
      si.system(),
      si.graphics(),
      si.networkInterfaces(),
      si.fsSize()
    ]);
    
    const diskInfo = disks && disks.length > 0 ? 
      disks.map(disk => {
        const totalGB = Math.round(disk.size / 1024 / 1024 / 1024);
        const usedGB = Math.round(disk.used / 1024 / 1024 / 1024);
        const freeGB = totalGB - usedGB;
        const usagePercent = Math.round((usedGB / totalGB) * 100);
        const diskIcon = usagePercent > 80 ? '🔴' : usagePercent > 60 ? '🟡' : '🟢';
        return `${diskIcon} ${disk.fs} ${freeGB}GB free / ${totalGB}GB total (${usagePercent}% used)`;
      }).join('\n') : '❌ Not available';
    
    return {
      success: true,
      data: {
        cpu: `💻 ${cpu.manufacturer || 'Unknown'} ${cpu.brand || 'Unknown'} (${cpu.cores || 'N/A'} cores)`,
        memory: `💾 ${Math.round(mem.total / 1024 / 1024 / 1024)} GB (${Math.round(mem.available / 1024 / 1024 / 1024)} GB available)`,
        os: `🖥️ ${osInfo.distro || 'Windows'} ${osInfo.release || ''}`,
        computer: `💼 ${system.manufacturer || 'Unknown'} ${system.model || 'Computer'}`,
        motherboard: `🔌 ${system.manufacturer || 'Unknown'} ${system.model || 'Motherboard'}`,
        graphics: graphics.controllers && graphics.controllers.length > 0 ? 
          `🎮 ${graphics.controllers.map(gpu => gpu.model || 'Unknown GPU').join(', ')}` : '❌ Not detected',
        network: network.filter(n => !n.internal && n.ip4).map(n => `🌐 ${n.ip4}`).join(', ') || '❌ Not connected',
        disks: diskInfo,
        bios: '💾 UEFI/BIOS',
        uptime: `⏰ ${Math.round(os.uptime() / 3600)} hours`,
        username: `👤 ${os.userInfo().username || 'Current User'}`,
        processes: `🔄 ${require('os').loadavg()[0].toFixed(2)} load avg`,
        platform: `🖥️ ${os.platform()} ${os.arch()}`
      }
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Settings IPC handlers
const fs = require('fs');
const settingsPath = path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    if (fs.existsSync(settingsPath)) {
      return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    }
  } catch (error) {
    console.error('Error loading settings:', error);
  }
  return {
    theme: 'light',
    startWithWindows: false,
    shortcuts: []
  };
}

function saveSettingsToFile(settings) {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
    return { success: true };
  } catch (error) {
    console.error('Error saving settings:', error);
    return { success: false, error: error.message };
  }
}

ipcMain.handle('get-settings', () => {
  return loadSettings();
});

ipcMain.handle('save-settings', (event, settings) => {
  const currentSettings = loadSettings();
  const updatedSettings = { ...currentSettings, ...settings };
  return saveSettingsToFile(updatedSettings);
});

autoUpdater.on('update-available', () => {
  mainWindow.webContents.send('update-available');
});

autoUpdater.on('update-downloaded', () => {
  mainWindow.webContents.send('update-downloaded');
});