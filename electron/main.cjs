const { app, BrowserWindow, screen, shell } = require('electron')
const path = require('path')

const isDev = !app.isPackaged
const DEV_URL = 'http://localhost:3000'
const APP_BACKGROUND = '#080A10' // ink-950, matches the app so there is no flash on launch

let win

const isSafeExternalUrl = (url) => /^(https?:|mailto:)/i.test(url)

function createWindow() {
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize

    win = new BrowserWindow({
        width: Math.floor(screenWidth * 0.9),
        height: Math.floor(screenHeight * 0.9),
        minWidth: 1000,
        minHeight: 700,
        frame: false,
        titleBarStyle: 'hiddenInset',
        backgroundColor: APP_BACKGROUND,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            webSecurity: true,
            spellcheck: false,
        },
    })

    win.once('ready-to-show', () => win.show())

    // Fallback: never leave the user with an invisible window
    setTimeout(() => {
        if (win && !win.isDestroyed() && !win.isVisible()) win.show()
    }, 5000)

    // Links open in the user's browser, never inside the app
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (isSafeExternalUrl(url)) shell.openExternal(url)
        return { action: 'deny' }
    })
    win.webContents.on('will-navigate', (event, url) => {
        const isAppUrl = isDev ? url.startsWith(DEV_URL) : url.startsWith('file://')
        if (!isAppUrl) {
            event.preventDefault()
            if (isSafeExternalUrl(url)) shell.openExternal(url)
        }
    })

    if (isDev) {
        const loadURL = () => {
            if (win && !win.isDestroyed()) {
                win.loadURL(DEV_URL).catch(() => setTimeout(loadURL, 1000))
            }
        }
        loadURL()
    } else {
        win.loadFile(path.join(__dirname, '../dist/index.html'))
    }

    if (process.platform === 'darwin') {
        win.setVibrancy('under-window')
    }

    win.on('closed', () => { win = null })
}

// Single instance: a second launch focuses the existing window
if (!app.requestSingleInstanceLock()) {
    app.exit()
} else {
    app.on('second-instance', () => {
        if (win) {
            if (win.isMinimized()) win.restore()
            win.focus()
        }
    })

    app.whenReady().then(() => {
        createWindow()
        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) createWindow()
        })
    })
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})
