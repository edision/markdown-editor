const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('api', {
  isElectron: true,
  platform: process.platform,

  openMarkdown: () => ipcRenderer.invoke('dialog:open-markdown'),
  saveMarkdown: (payload) => ipcRenderer.invoke('dialog:save-markdown', payload),
  exportHtml: (payload) => ipcRenderer.invoke('dialog:export-html', payload),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),

  // 拖放文件时，将渲染进程的 File 对象解析为磁盘路径
  getPathForFile: (file) => webUtils.getPathForFile(file),

  setUnsaved: (hasUnsaved) => ipcRenderer.send('app:unsaved', hasUnsaved),
  setMode: (mode) => ipcRenderer.send('app:mode', mode),

  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action)
    ipcRenderer.on('menu:action', listener)
    return () => ipcRenderer.removeListener('menu:action', listener)
  }
})
