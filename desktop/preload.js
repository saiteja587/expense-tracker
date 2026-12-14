// Tells the web app it is running in the Windows app, and gives the offline
// page its Retry button. Nothing else from the computer is exposed.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ledgerDesktop", {
  isDesktop: true,
  retry: () => ipcRenderer.invoke("ledger:retry"),
  openSaved: () => ipcRenderer.invoke("ledger:open-saved"),
});
