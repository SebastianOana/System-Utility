# System Utility App

A professional system utility application built with Electron that provides system cleanup, information, and management tools.

## Features

### 🧹 System Cleanup
- **Full Cleanup**: One-click comprehensive system cleaning
- **Selective Cleanup**: Choose specific items to clean:
  - Temporary files
  - User temp files (%temp%)
  - DNS cache
  - Prefetch files
  - Recycle bin

### 💻 System Information
- Real-time system information display
- Hardware details (CPU, RAM, GPU, Motherboard)
- Operating system information
- Network configuration

### ⚡ Custom Shortcuts
- Create custom PowerShell command shortcuts
- Quick execution of frequently used commands
- Easy management (add/delete shortcuts)

### ⚙️ Application Options
- **Auto-updater**: Automatic update checking and installation
- **Theme Support**: Light/Dark theme toggle
- **Startup Options**: Start with Windows
- **Settings Persistence**: All settings are saved automatically

## Installation

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Development Mode**:
   ```bash
   npm run dev
   ```

3. **Build Executable**:
   ```bash
   npm run build-win
   ```

## Project Structure

```
src/
├── main.js          # Main Electron process
├── preload.js       # Secure API bridge
├── renderer/
│   ├── index.html   # Main UI
│   ├── styles.css   # Styling
│   └── app.js       # Frontend logic
└── utils/           # Utility functions

assets/
└── icon.ico         # Application icon
```

## Technologies Used

- **Electron**: Cross-platform desktop app framework
- **Node.js**: Backend runtime
- **HTML/CSS/JavaScript**: Frontend
- **PowerShell**: System operations
- **electron-updater**: Auto-update functionality
- **systeminformation**: Hardware information

## Auto-Updates

The app includes built-in auto-update functionality:
- Checks for updates on startup
- Manual update check via navbar button
- Automatic download and installation
- GitHub releases integration

## Security Features

- Context isolation enabled
- Node integration disabled in renderer
- Secure IPC communication
- PowerShell command validation

## Customization

### Adding New Cleanup Operations
Edit the `performCleanup` method in `app.js` to add new cleanup commands.

### Modifying System Information
Update the `getSystemInfo` handler in `main.js` to include additional system details.

### Styling
Modify `styles.css` to customize the appearance. The app supports CSS custom properties for easy theming.

## Building for Distribution

1. **Configure package.json**: Update app details and publisher information
2. **Add Code Signing**: Configure certificates for Windows
3. **Setup Auto-Updates**: Configure GitHub releases or custom update server
4. **Build**: Run `npm run build-win`

## Requirements

- Windows 10/11
- Node.js 16+
- PowerShell (included with Windows)

## License

MIT License - Feel free to modify and distribute.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

For issues and feature requests, please create an issue in the repository.