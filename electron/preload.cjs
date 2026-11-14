const { contextBridge } = require('electron')

// Minimal, read-only bridge. The renderer gets no raw IPC access:
// add explicit, named methods here if the app ever needs native features.
contextBridge.exposeInMainWorld('electron', {
    platform: process.platform,
    isDesktop: true,
})
