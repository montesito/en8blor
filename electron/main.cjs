const { app, BrowserWindow, ipcMain, screen } = require('electron')
const path = require('path')
const isDev = !app.isPackaged

let win

function createWindow() {
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize
    const width = Math.floor(screenWidth * 0.9)
    const height = Math.floor(screenHeight * 0.9)

    win = new BrowserWindow({
        width,
        height,
        minWidth: 1000,
        minHeight: 700,
        icon: path.join(__dirname, '../src/assets/branding/en8blor-logo-vivid.png'),
        frame: false,
        titleBarStyle: 'hiddenInset',
        backgroundColor: '#1E1E1E',
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    })

    win.once('ready-to-show', () => {
        console.log('Window ready to show')
        win.show()
    })

    // Fallback show
    setTimeout(() => {
        if (win && !win.isDestroyed() && !win.isVisible()) win.show();
    }, 5000);

    if (isDev) {
        const loadURL = () => {
            if (win && !win.isDestroyed()) {
                win.loadURL('http://localhost:3000')
                    .then(() => console.log('Successfully loaded Dev URL'))
                    .catch(() => {
                        console.log('Failed to load Dev URL, retrying...')
                        setTimeout(loadURL, 1000)
                    })
            }
        }
        loadURL()
        // win.webContents.openDevTools({ mode: 'detach' })
    } else {
        win.loadFile(path.join(__dirname, '../dist/index.html'))
    }

    if (process.platform === 'darwin') {
        win.setVibrancy('under-window')
    }
}

// Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
    console.log('Another instance is already running. Exiting.')
    app.exit() // Immediate termination for the second instance
} else {
    app.on('second-instance', (event, commandLine, workingDirectory) => {
        console.log('Second instance attempt detected. Focusing primary window.')
        // Someone tried to run a second instance, we should focus our window.
        if (win) {
            if (win.isMinimized()) win.restore()
            win.focus()

            // Highlight window for the user
            win.flashFrame(true)
            setTimeout(() => win.flashFrame(false), 3000)
        }
    })

    app.whenReady().then(() => {
        console.log('App ready. Creating window.')
        createWindow()

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) createWindow()
        })
    })
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})
