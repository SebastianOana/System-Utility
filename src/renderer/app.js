class SystemUtilityApp {
  constructor() {
    this.currentTab = 'cleanup';
    this.settings = {};
    this.shortcuts = [];
    this.runningProcesses = new Set();
    this.currentPath = 'C:\\';
    this.commandHistory = [];
    this.historyIndex = -1;
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.setupEventListeners();
    this.setupAutoUpdater();
    this.loadSystemInfo();
    this.loadShortcuts();
    this.loadNotes();
    this.applyTheme();
    this.updateStatusBar();
    this.startClock();
  }

  async loadSettings() {
    try {
      this.settings = await window.electronAPI.getSettings();
      document.getElementById('startWithWindows').checked = this.settings.startWithWindows;
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  async saveSettings() {
    try {
      await window.electronAPI.saveSettings(this.settings);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  }

  setupEventListeners() {
    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.switchTab(e.target.dataset.tab);
      });
    });

    // Stop All button
    document.getElementById('stopAllBtn').addEventListener('click', () => {
      this.stopAllProcesses();
    });

    // Update button
    document.getElementById('updateBtn').addEventListener('click', () => {
      this.checkForUpdates();
    });

    // Theme toggles
    document.getElementById('themeToggle').addEventListener('click', () => {
      this.toggleTheme();
    });
    document.getElementById('themeToggleMain').addEventListener('click', () => {
      this.toggleTheme();
    });

    // Cleanup actions
    document.getElementById('fullCleanup').addEventListener('click', () => {
      this.performCleanup(true, true);
    });
    document.getElementById('customCleanup').addEventListener('click', () => {
      this.performCleanup(false);
    });
    document.getElementById('adminCleanup').addEventListener('click', () => {
      this.performCleanup(false, true);
    });
    document.getElementById('quickCleanup').addEventListener('click', () => {
      this.performQuickCleanup();
    });

    // System info
    document.getElementById('refreshSystemInfo').addEventListener('click', () => {
      this.loadSystemInfo();
    });

    // Shortcuts
    document.getElementById('addShortcut').addEventListener('click', () => {
      this.showShortcutModal();
    });
    document.getElementById('cancelShortcut').addEventListener('click', () => {
      this.hideShortcutModal();
    });
    document.getElementById('shortcutForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.addShortcut();
    });

    // Notes
    document.getElementById('addNote').addEventListener('click', () => {
      this.addNote();
    });
    document.getElementById('deleteNote').addEventListener('click', () => {
      this.deleteNote();
    });
    document.getElementById('saveNote').addEventListener('click', () => {
      this.saveNote();
    });

    // Terminal
    document.getElementById('newTerminal').addEventListener('click', () => {
      this.newTerminal();
    });
    document.getElementById('clearTerminal').addEventListener('click', () => {
      this.clearTerminal();
    });
    document.getElementById('terminalInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.executeTerminalCommand();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.navigateHistory('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.navigateHistory('down');
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.handleTabCompletion();
      }
    });
    
    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 't') {
        e.preventDefault();
        this.switchTab('terminal');
        document.getElementById('terminalInput').focus();
      } else if (e.ctrlKey && e.key === 'l' && this.currentTab === 'terminal') {
        e.preventDefault();
        this.clearTerminal();
      }
    });
    document.getElementById('terminalType').addEventListener('change', () => {
      this.updateTerminalPrompt();
    });
    document.getElementById('cmdCommands').addEventListener('click', () => {
      this.showCommandsModal('cmd');
    });
    document.getElementById('psCommands').addEventListener('click', () => {
      this.showCommandsModal('powershell');
    });
    document.getElementById('closeCommands').addEventListener('click', () => {
      this.hideCommandsModal();
    });
    
    // Terminal right-click context menu
    document.getElementById('terminalOutput').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showTerminalContextMenu(e.clientX, e.clientY);
    });
    
    document.getElementById('terminalInput').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showInputContextMenu(e.clientX, e.clientY);
    });

    // Options
    document.getElementById('startWithWindows').addEventListener('change', (e) => {
      this.settings.startWithWindows = e.target.checked;
      this.saveSettings();
    });
    document.getElementById('restartApp').addEventListener('click', () => {
      location.reload();
    });
  }

  setupAutoUpdater() {
    window.electronAPI.onUpdateAvailable(() => {
      this.showNotification('Update available! Click to download.', 'info');
    });

    window.electronAPI.onUpdateDownloaded(() => {
      this.showNotification('Update downloaded! Restart to apply.', 'success');
    });
  }

  switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');

    this.currentTab = tabName;
    
    // Show/hide status bar based on tab
    const statusBar = document.querySelector('.status-bar');
    if (statusBar) {
      statusBar.style.display = tabName === 'terminal' ? 'flex' : 'none';
    }
  }

  async checkForUpdates() {
    const updateBtn = document.getElementById('updateBtn');
    const originalText = updateBtn.innerHTML;
    updateBtn.innerHTML = '<span class="loading"></span> Checking...';
    updateBtn.disabled = true;

    try {
      const result = await window.electronAPI.checkForUpdates();
      if (result.success) {
        if (result.updateInfo) {
          this.showNotification('Update found! Downloading...', 'info');
          await window.electronAPI.downloadUpdate();
        } else {
          this.showNotification('You are using the latest version!', 'success');
        }
      } else {
        this.showNotification('Failed to check for updates: ' + result.error, 'error');
      }
    } catch (error) {
      this.showNotification('Update check failed: ' + error.message, 'error');
    } finally {
      updateBtn.innerHTML = originalText;
      updateBtn.disabled = false;
    }
  }

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    this.settings.theme = newTheme;
    this.saveSettings();

    const icons = document.querySelectorAll('#themeToggle .icon, #themeToggleMain .icon');
    icons.forEach(icon => {
      icon.textContent = newTheme === 'dark' ? '☀️' : '🌙';
    });
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.settings.theme || 'light');
    const icons = document.querySelectorAll('#themeToggle .icon, #themeToggleMain .icon');
    icons.forEach(icon => {
      icon.textContent = this.settings.theme === 'dark' ? '☀️' : '🌙';
    });
  }

  async performCleanup(fullCleanup, useAdmin = false) {
    const resultsArea = document.getElementById('cleanupResults');
    resultsArea.innerHTML = '<div class="result-item result-info">Starting cleanup...</div>';

    const commands = [];
    
    if (fullCleanup || document.getElementById('tempFiles').checked) {
      commands.push({
        name: 'Temporary Files',
        command: 'Get-ChildItem -Path $env:TEMP -Recurse -ErrorAction SilentlyContinue | Where-Object {!$_.PSIsContainer -or $_.GetAccessControl().Access.Count -gt 0} | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue'
      });
    }
    
    if (fullCleanup || document.getElementById('userTemp').checked) {
      commands.push({
        name: 'User Temp Files',
        command: 'Get-ChildItem -Path "C:\\Windows\\Temp" -Recurse -ErrorAction SilentlyContinue | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue'
      });
    }
    
    if (fullCleanup || document.getElementById('dnsCache').checked) {
      commands.push({
        name: 'DNS Cache',
        command: 'ipconfig /flushdns'
      });
    }
    
    if (fullCleanup || document.getElementById('prefetch').checked) {
      commands.push({
        name: 'Prefetch Files',
        command: 'Get-ChildItem -Path "C:\\Windows\\Prefetch" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue'
      });
    }
    
    if (document.getElementById('recycleBin').checked) {
      commands.push({
        name: 'Recycle Bin',
        command: 'Clear-RecycleBin -Force -ErrorAction SilentlyContinue'
      });
    }
    
    if (fullCleanup || document.getElementById('browserCache').checked) {
      commands.push({
        name: 'Browser Cache',
        command: 'Remove-Item -Path "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Cache\\*" -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Cache\\*" -Recurse -Force -ErrorAction SilentlyContinue'
      });
    }
    
    if (document.getElementById('windowsLogs').checked) {
      commands.push({
        name: 'Windows Logs',
        command: 'Get-ChildItem -Path "C:\\Windows\\Logs" -Recurse -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue'
      });
    }
    
    if (document.getElementById('thumbnails').checked) {
      commands.push({
        name: 'Thumbnail Cache',
        command: 'Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\Windows\\Explorer\\thumbcache_*.db" -Force -ErrorAction SilentlyContinue'
      });
    }

    if (useAdmin || fullCleanup) {
      resultsArea.innerHTML += '<div class="result-item result-info">🛡️ Running with administrator privileges (silent mode)...</div>';
    }

    for (const cmd of commands) {
      try {
        const result = useAdmin ? 
          await window.electronAPI.executePowerShellAdmin(cmd.command) :
          await window.electronAPI.executePowerShell(cmd.command);
        
        const resultClass = result.success ? 'result-success' : 'result-error';
        const message = result.success ? `✓ ${cmd.name} cleaned` : `✗ ${cmd.name} failed: ${result.error || 'Permission denied'}`;
        
        resultsArea.innerHTML += `<div class="result-item ${resultClass}">${message}</div>`;
      } catch (error) {
        resultsArea.innerHTML += `<div class="result-item result-error">✗ ${cmd.name} failed: ${error.message}</div>`;
      }
    }

    resultsArea.innerHTML += '<div class="result-item result-info">Cleanup completed!</div>';
    resultsArea.scrollTop = resultsArea.scrollHeight;
  }

  async loadSystemInfo() {
    const content = document.getElementById('systemInfoContent');
    content.innerHTML = '<div class="info-card"><h3>Loading system information...</h3></div>';

    try {
      const result = await window.electronAPI.getSystemInfo();
      if (result.success) {
        const info = result.data;
        content.innerHTML = `
          <div class="info-card">
            <h3>Hardware Information</h3>
            <div class="info-item">
              <span class="info-label">CPU:</span>
              <span class="info-value">${info.cpu}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Memory:</span>
              <span class="info-value">${info.memory}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Graphics:</span>
              <span class="info-value">${info.graphics}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Motherboard:</span>
              <span class="info-value">${info.motherboard}</span>
            </div>
            <div class="info-item">
              <span class="info-label">BIOS:</span>
              <span class="info-value">${info.bios}</span>
            </div>
          </div>
          <div class="info-card">
            <h3>System Information</h3>
            <div class="info-item">
              <span class="info-label">Operating System:</span>
              <span class="info-value">${info.os}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Computer:</span>
              <span class="info-value">${info.computer}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Username:</span>
              <span class="info-value">${info.username}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Uptime:</span>
              <span class="info-value">${info.uptime}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Network IP:</span>
              <span class="info-value">${info.network}</span>
            </div>
          </div>
          <div class="info-card">
            <h3>💾 Storage Information</h3>
            <div class="info-item disk-info">
              <span class="info-label">Disks:</span>
              <div class="disk-list">${info.disks.split('\n').map(disk => `<div class="disk-item">${disk}</div>`).join('')}</div>
            </div>
          </div>
          <div class="info-card">
            <h3>🔍 System Details</h3>
            <div class="info-item">
              <span class="info-label">Platform:</span>
              <span class="info-value">${info.platform}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Load Average:</span>
              <span class="info-value">${info.processes}</span>
            </div>
          </div>
        `;
      } else {
        content.innerHTML = `<div class="info-card"><h3>Error loading system info: ${result.error}</h3></div>`;
      }
    } catch (error) {
      content.innerHTML = `<div class="info-card"><h3>Error: ${error.message}</h3></div>`;
    }
  }

  loadShortcuts() {
    this.shortcuts = this.settings.shortcuts || [];
    this.renderShortcuts();
  }

  renderShortcuts() {
    const container = document.getElementById('shortcutsList');
    
    if (this.shortcuts.length === 0) {
      container.innerHTML = '<div class="info-card"><h3>No shortcuts added yet. Click "Add Shortcut" to create one.</h3></div>';
      return;
    }

    container.innerHTML = this.shortcuts.map((shortcut, index) => `
      <div class="shortcut-item">
        <div class="shortcut-info">
          <h4>${shortcut.name}</h4>
          <p>${shortcut.command.substring(0, 50)}${shortcut.command.length > 50 ? '...' : ''}</p>
        </div>
        <div class="shortcut-actions">
          <button class="shortcut-btn run" onclick="app.runShortcut(${index})">Run</button>
          <button class="shortcut-btn delete" onclick="app.deleteShortcut(${index})">Delete</button>
        </div>
      </div>
    `).join('');
  }

  showShortcutModal() {
    document.getElementById('shortcutModal').classList.add('active');
  }

  hideShortcutModal() {
    document.getElementById('shortcutModal').classList.remove('active');
    document.getElementById('shortcutForm').reset();
  }

  addShortcut() {
    const name = document.getElementById('shortcutName').value;
    const command = document.getElementById('shortcutCommand').value;

    this.shortcuts.push({ name, command });
    this.settings.shortcuts = this.shortcuts;
    this.saveSettings();
    this.renderShortcuts();
    this.hideShortcutModal();
    this.showNotification('Shortcut added successfully!', 'success');
  }

  async runShortcut(index) {
    const shortcut = this.shortcuts[index];
    try {
      const result = await window.electronAPI.executePowerShell(shortcut.command);
      const message = result.success ? 
        `Shortcut "${shortcut.name}" executed successfully` : 
        `Shortcut "${shortcut.name}" failed: ${result.error}`;
      
      this.showNotification(message, result.success ? 'success' : 'error');
    } catch (error) {
      this.showNotification(`Shortcut execution failed: ${error.message}`, 'error');
    }
  }

  deleteShortcut(index) {
    if (confirm('Are you sure you want to delete this shortcut?')) {
      this.shortcuts.splice(index, 1);
      this.settings.shortcuts = this.shortcuts;
      this.saveSettings();
      this.renderShortcuts();
      this.showNotification('Shortcut deleted successfully!', 'success');
    }
  }

  async performQuickCleanup() {
    const resultsArea = document.getElementById('cleanupResults');
    resultsArea.innerHTML = '<div class="result-item result-info">⚡ Starting quick cleanup...</div>';

    const quickCommands = [
      {
        name: 'Temp Files',
        command: 'Remove-Item -Path "$env:TEMP\\*" -Recurse -Force -ErrorAction SilentlyContinue'
      },
      {
        name: 'DNS Cache',
        command: 'ipconfig /flushdns'
      },
      {
        name: 'Browser Cache',
        command: 'Remove-Item -Path "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Cache\\*" -Recurse -Force -ErrorAction SilentlyContinue'
      }
    ];

    for (const cmd of quickCommands) {
      try {
        const result = await window.electronAPI.executePowerShell(cmd.command);
        const resultClass = result.success ? 'result-success' : 'result-error';
        const message = result.success ? `✓ ${cmd.name} cleaned` : `✗ ${cmd.name} failed`;
        resultsArea.innerHTML += `<div class="result-item ${resultClass}">${message}</div>`;
      } catch (error) {
        resultsArea.innerHTML += `<div class="result-item result-error">✗ ${cmd.name} failed</div>`;
      }
    }

    resultsArea.innerHTML += '<div class="result-item result-info">⚡ Quick cleanup completed!</div>';
    resultsArea.scrollTop = resultsArea.scrollHeight;
  }

  async stopAllProcesses() {
    this.runningProcesses.clear();
    
    const resultAreas = ['cleanupResults'];
    resultAreas.forEach(areaId => {
      const area = document.getElementById(areaId);
      if (area && area.innerHTML.includes('result-info')) {
        area.innerHTML += '<div class="result-item result-error">⏹️ Operation stopped by user</div>';
      }
    });
    
    try {
      await window.electronAPI.killAllProcesses();
    } catch (error) {
      console.error('Error stopping processes:', error);
    }
    
    this.showNotification('⏹️ All processes stopped', 'info');
  }

  // Notes functionality
  loadNotes() {
    this.notes = this.settings.notes || [];
    this.selectedNoteIndex = -1;
    this.renderNotesList();
  }

  renderNotesList() {
    const container = document.getElementById('notesList');
    if (this.notes.length === 0) {
      container.innerHTML = '<div style="text-align: center; opacity: 0.5; padding: 20px;">No notes yet</div>';
      return;
    }
    
    container.innerHTML = this.notes.map((note, index) => `
      <div class="note-item ${index === this.selectedNoteIndex ? 'selected' : ''}" onclick="app.selectNote(${index})">
        <div class="note-item-title">${note.title || 'Untitled'}</div>
        <div class="note-item-preview">${note.content.substring(0, 50)}...</div>
      </div>
    `).join('');
  }

  selectNote(index) {
    this.selectedNoteIndex = index;
    const note = this.notes[index];
    document.getElementById('noteTitle').value = note.title;
    document.getElementById('noteContent').value = note.content;
    this.renderNotesList();
  }

  addNote() {
    const newNote = {
      title: '',
      content: '',
      created: new Date().toISOString()
    };
    this.notes.push(newNote);
    this.selectedNoteIndex = this.notes.length - 1;
    document.getElementById('noteTitle').value = '';
    document.getElementById('noteContent').value = '';
    this.renderNotesList();
    document.getElementById('noteTitle').focus();
  }

  saveNote() {
    if (this.selectedNoteIndex === -1) {
      this.addNote();
      return;
    }
    
    const title = document.getElementById('noteTitle').value.trim() || 'Untitled';
    const content = document.getElementById('noteContent').value;
    
    this.notes[this.selectedNoteIndex] = {
      ...this.notes[this.selectedNoteIndex],
      title,
      content,
      modified: new Date().toISOString()
    };
    
    this.settings.notes = this.notes;
    this.saveSettings();
    this.renderNotesList();
    this.showNotification('Note saved', 'success');
  }

  deleteNote() {
    if (this.selectedNoteIndex === -1) {
      this.showNotification('No note selected', 'error');
      return;
    }
    
    const note = this.notes[this.selectedNoteIndex];
    const noteTitle = note.title || 'Untitled Note';
    
    if (confirm(`🗑️ Delete Note\n\nAre you sure you want to permanently delete:\n"${noteTitle}"\n\nThis action cannot be undone.`)) {
      this.notes.splice(this.selectedNoteIndex, 1);
      this.selectedNoteIndex = -1;
      document.getElementById('noteTitle').value = '';
      document.getElementById('noteContent').value = '';
      this.settings.notes = this.notes;
      this.saveSettings();
      this.renderNotesList();
      this.showNotification('Note deleted successfully', 'info');
    }
  }

  // Terminal functionality

  newTerminal() {
    this.clearTerminal();
    this.currentPath = 'C:\\';
    this.updateTerminalPrompt();
    this.showNotification('New terminal session started', 'info');
  }

  clearTerminal() {
    document.getElementById('terminalOutput').innerHTML = '';
    document.getElementById('terminalInput').value = '';
  }

  updateTerminalPrompt() {
    const terminalType = document.getElementById('terminalType').value;
    const prompt = document.querySelector('.terminal-prompt');
    prompt.textContent = terminalType === 'powershell' ? `PS ${this.currentPath}>` : `${this.currentPath}>`;
  }

  async executeTerminalCommand() {
    const input = document.getElementById('terminalInput');
    const output = document.getElementById('terminalOutput');
    const terminalType = document.getElementById('terminalType').value;
    const command = input.value.trim();
    
    if (!command) return;
    
    // Add command to output
    const prompt = terminalType === 'powershell' ? `PS ${this.currentPath}>` : `${this.currentPath}>`;
    output.innerHTML += `<div class="terminal-line"><span class="terminal-prompt-output">${prompt}</span> ${command}</div>`;
    
    // Add to command history
    if (command && !this.commandHistory.includes(command)) {
      this.commandHistory.push(command);
      if (this.commandHistory.length > 50) {
        this.commandHistory.shift();
      }
    }
    this.historyIndex = -1;
    
    input.value = '';
    
    try {
      // Handle drive changes specially to go to root
      let fullCommand;
      if (terminalType === 'powershell') {
        if (command.match(/^cd\s+[A-Za-z]:$/)) {
          // Force drive change to root (e.g., cd E: -> E:\)
          const drive = command.split(' ')[1];
          fullCommand = `Set-Location '${drive}\\'; Get-Location | Select-Object -ExpandProperty Path`;
        } else if (command.toLowerCase().startsWith('cd ')) {
          // Regular cd command - set location first then get new location
          fullCommand = `Set-Location '${this.currentPath}'; ${command}; Get-Location | Select-Object -ExpandProperty Path`;
        } else {
          // Other commands - run in current directory context
          fullCommand = `Set-Location '${this.currentPath}'; ${command}`;
        }
      } else {
        fullCommand = `cd /d "${this.currentPath}" && ${command} && cd`;
      }
        
      const result = terminalType === 'powershell' ? 
        await window.electronAPI.executePowerShell(fullCommand) :
        await window.electronAPI.executePowerShell(`cmd /c "${fullCommand}"`);
      
      if (result.success && result.output) {
        const lines = result.output.split('\n').filter(line => line.trim());
        const lastLine = lines[lines.length - 1]?.trim();
        
        // Check if last line is a path (for cd commands)
        if (command.toLowerCase().startsWith('cd ') && lastLine && lastLine.match(/^[A-Za-z]:[\\\/.]/)) {
          this.currentPath = lastLine.endsWith('\\') ? lastLine : lastLine + '\\';
          this.updateTerminalPrompt();
          this.updateStatusBar();
          
          // Don't show the path in output for cd commands
        } else {
          // Regular command output - show all output
          output.innerHTML += `<div class="terminal-output-text">${result.output.replace(/\n/g, '<br>')}</div>`;
        }
      } else if (result.error) {
        output.innerHTML += `<div class="terminal-error">${result.error.replace(/\n/g, '<br>')}</div>`;
      }
    } catch (error) {
      output.innerHTML += `<div class="terminal-error">Error: ${error.message}</div>`;
    }
    
    output.scrollTop = output.scrollHeight;
  }

  showCommandsModal(type) {
    const modal = document.getElementById('commandsModal');
    const title = document.getElementById('commandsModalTitle');
    const list = document.getElementById('commandsList');
    
    const commands = type === 'cmd' ? this.getCmdCommands() : this.getPowerShellCommands();
    
    title.textContent = type === 'cmd' ? 'CMD Commands' : 'PowerShell Commands';
    
    list.innerHTML = commands.map(cmd => `
      <div class="command-item" onclick="app.insertCommand('${cmd.command}')">
        <div class="command-name">${cmd.command}</div>
        <div class="command-desc">${cmd.description}</div>
      </div>
    `).join('');
    
    modal.classList.add('active');
  }

  hideCommandsModal() {
    document.getElementById('commandsModal').classList.remove('active');
  }

  insertCommand(command) {
    document.getElementById('terminalInput').value = command;
    document.getElementById('terminalInput').focus();
    this.hideCommandsModal();
  }

  getCmdCommands() {
    return [
      { command: 'dir', description: 'List directory contents' },
      { command: 'cd', description: 'Change directory' },
      { command: 'copy', description: 'Copy files' },
      { command: 'move', description: 'Move files' },
      { command: 'del', description: 'Delete files' },
      { command: 'mkdir', description: 'Create directory' },
      { command: 'rmdir', description: 'Remove directory' },
      { command: 'type', description: 'Display file contents' },
      { command: 'find', description: 'Search for text in files' },
      { command: 'attrib', description: 'Display/change file attributes' },
      { command: 'xcopy', description: 'Extended copy command' },
      { command: 'tasklist', description: 'Display running processes' },
      { command: 'taskkill', description: 'Terminate processes' },
      { command: 'ipconfig', description: 'Display network configuration' },
      { command: 'ping', description: 'Test network connectivity' },
      { command: 'netstat', description: 'Display network connections' },
      { command: 'systeminfo', description: 'Display system information' },
      { command: 'sfc /scannow', description: 'System file checker' }
    ];
  }

  getPowerShellCommands() {
    return [
      { command: 'Get-ChildItem', description: 'List directory contents (ls/dir)' },
      { command: 'Set-Location', description: 'Change directory (cd)' },
      { command: 'Copy-Item', description: 'Copy files and folders' },
      { command: 'Move-Item', description: 'Move files and folders' },
      { command: 'Remove-Item', description: 'Delete files and folders' },
      { command: 'New-Item', description: 'Create new files/folders' },
      { command: 'Get-Content', description: 'Read file contents' },
      { command: 'Set-Content', description: 'Write to file' },
      { command: 'Get-Process', description: 'List running processes' },
      { command: 'Stop-Process', description: 'Stop processes' },
      { command: 'Get-Service', description: 'List Windows services' },
      { command: 'Start-Service', description: 'Start a service' },
      { command: 'Stop-Service', description: 'Stop a service' },
      { command: 'Get-WmiObject', description: 'Get system information' },
      { command: 'Test-NetConnection', description: 'Test network connectivity' },
      { command: 'Get-NetAdapter', description: 'Display network adapters' },
      { command: 'Get-EventLog', description: 'Read Windows event logs' },
      { command: 'Clear-Host', description: 'Clear the screen' }
    ];
  }

  // Command history navigation
  navigateHistory(direction) {
    if (this.commandHistory.length === 0) return;
    
    if (direction === 'up') {
      if (this.historyIndex === -1) {
        this.historyIndex = this.commandHistory.length - 1;
      } else if (this.historyIndex > 0) {
        this.historyIndex--;
      }
    } else if (direction === 'down') {
      if (this.historyIndex < this.commandHistory.length - 1) {
        this.historyIndex++;
      } else {
        this.historyIndex = -1;
        document.getElementById('terminalInput').value = '';
        return;
      }
    }
    
    if (this.historyIndex >= 0) {
      document.getElementById('terminalInput').value = this.commandHistory[this.historyIndex];
    }
  }

  // Tab completion for files/folders
  async handleTabCompletion() {
    const input = document.getElementById('terminalInput');
    const command = input.value;
    const words = command.split(' ');
    const lastWord = words[words.length - 1];
    
    if (lastWord.length === 0) return;
    
    try {
      const result = await window.electronAPI.executePowerShell(
        `Get-ChildItem -Path '${this.currentPath}' -Name | Where-Object { $_ -like '${lastWord}*' } | Select-Object -First 10`
      );
      
      if (result.success && result.output) {
        const matches = result.output.split('\n').filter(line => line.trim());
        if (matches.length === 1) {
          words[words.length - 1] = matches[0];
          input.value = words.join(' ');
        } else if (matches.length > 1) {
          const output = document.getElementById('terminalOutput');
          output.innerHTML += `<div class="terminal-completion">${matches.join('  ')}</div>`;
          output.scrollTop = output.scrollHeight;
        }
      }
    } catch (error) {
      console.error('Tab completion error:', error);
    }
  }

  // Terminal context menus
  showTerminalContextMenu(x, y) {
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.cssText = `position: fixed; left: ${x}px; top: ${y}px; z-index: 1000;`;
    menu.innerHTML = `
      <div class="context-item" onclick="app.copyTerminalOutput()">Copy</div>
      <div class="context-item" onclick="app.clearTerminal()">Clear Terminal</div>
    `;
    
    document.body.appendChild(menu);
    
    const closeMenu = () => {
      document.body.removeChild(menu);
      document.removeEventListener('click', closeMenu);
    };
    
    setTimeout(() => document.addEventListener('click', closeMenu), 100);
  }

  showInputContextMenu(x, y) {
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.cssText = `position: fixed; left: ${x}px; top: ${y}px; z-index: 1000;`;
    menu.innerHTML = `
      <div class="context-item" onclick="app.pasteToInput()">Paste</div>
      <div class="context-item" onclick="app.clearInput()">Clear</div>
    `;
    
    document.body.appendChild(menu);
    
    const closeMenu = () => {
      document.body.removeChild(menu);
      document.removeEventListener('click', closeMenu);
    };
    
    setTimeout(() => document.addEventListener('click', closeMenu), 100);
  }

  copyTerminalOutput() {
    const output = document.getElementById('terminalOutput').innerText;
    navigator.clipboard.writeText(output).then(() => {
      this.showNotification('Terminal output copied to clipboard', 'success');
    });
  }

  async pasteToInput() {
    try {
      const text = await navigator.clipboard.readText();
      const input = document.getElementById('terminalInput');
      input.value += text;
      input.focus();
    } catch (error) {
      this.showNotification('Could not paste from clipboard', 'error');
    }
  }

  clearInput() {
    document.getElementById('terminalInput').value = '';
    document.getElementById('terminalInput').focus();
  }

  // Status bar updates
  updateStatusBar() {
    const currentDir = document.getElementById('currentDirectory');
    const systemStatus = document.getElementById('systemStatus');
    
    if (currentDir) {
      // Shorten long paths for better display
      const path = this.currentPath;
      const shortPath = path.length > 40 ? '...' + path.slice(-37) : path;
      currentDir.textContent = shortPath;
    }
    if (systemStatus) systemStatus.textContent = 'Ready';
  }

  startClock() {
    const updateTime = () => {
      const timeElement = document.getElementById('currentTime');
      if (timeElement) {
        timeElement.textContent = new Date().toLocaleTimeString();
      }
    };
    
    updateTime();
    setInterval(updateTime, 1000);
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 15px 20px;
      background: var(--${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'primary-color'});
      color: white;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      z-index: 1001;
      max-width: 300px;
      word-wrap: break-word;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 5000);

    notification.addEventListener('click', () => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new SystemUtilityApp();
});