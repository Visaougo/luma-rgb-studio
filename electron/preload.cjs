const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("luma", {
  getSystemStatus: () => ipcRenderer.invoke("system:get-status"),
  scanDevices: () => ipcRenderer.invoke("system:scan"),
  chooseOpenRgb: () => ipcRenderer.invoke("system:choose-openrgb"),
  clearOpenRgbPath: () => ipcRenderer.invoke("system:clear-openrgb"),
  openDownload: () => ipcRenderer.invoke("system:open-download"),
  testSonix: () => ipcRenderer.invoke("system:test-sonix"),
  closeSonix: () => ipcRenderer.invoke("system:close-sonix"),
  applyLighting: (payload) => ipcRenderer.invoke("rgb:apply", payload),
  getStartup: () => ipcRenderer.invoke("app:get-startup"),
  setStartup: (enabled) => ipcRenderer.invoke("app:set-startup", enabled),
  minimize: () => ipcRenderer.send("window:minimize"),
  maximize: () => ipcRenderer.send("window:maximize"),
  close: () => ipcRenderer.send("window:close"),
});
