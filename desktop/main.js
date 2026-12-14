// Expense Ledger for Windows: the same app as the website, in its own window.
// Your data stays where it always is (the app's database); this window just
// opens it, keeps you signed in, and saves images and Reels straight to
// Pictures\Review studio instead of the phone's share sheet.
const { app, BrowserWindow, Menu, shell, dialog, session, Notification, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

const DEFAULT_URL = "https://expense-tracker-zeta-lyart-89.vercel.app";
const CONFIG = () => path.join(app.getPath("userData"), "config.json");
const readConfig = () => { try { return JSON.parse(fs.readFileSync(CONFIG(), "utf8")); } catch { return {}; } };
const writeConfig = (c) => fs.writeFileSync(CONFIG(), JSON.stringify({ ...readConfig(), ...c }, null, 2));
const argUrl = process.argv.find((a) => a.startsWith("--url="))?.slice(6);
const appUrl = () => (argUrl || readConfig().url || DEFAULT_URL).replace(/\/+$/, "");
const saveDir = () => path.join(app.getPath("pictures"), "Review studio");

let win = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function sameSite(url) {
  try { return new URL(url).origin === new URL(appUrl()).origin; } catch { return false; }
}

function createWindow() {
  const b = readConfig().bounds || { width: 1320, height: 900 };
  win = new BrowserWindow({
    ...b, minWidth: 420, minHeight: 600, show: false, backgroundColor: "#14161F", title: "Expense Ledger",
    icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: false,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, spellcheck: true },
  });
  if (readConfig().maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  const remember = () => { if (!win.isMaximized() && !win.isMinimized()) writeConfig({ bounds: win.getBounds() }); writeConfig({ maximized: win.isMaximized() }); };
  win.on("resize", remember); win.on("move", remember);

  // Links to other sites (Instagram, YouTube, TMDB…) open in your browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (sameSite(url)) return { action: "allow" };
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => { if (!sameSite(url) && !url.startsWith("file:")) { e.preventDefault(); shell.openExternal(url); } });

  // No internet (or the site is down): a page with a Retry button.
  win.webContents.on("did-fail-load", (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, "offline.html"), { query: { url: appUrl(), reason: desc } });
  });

  win.loadURL(`${appUrl()}/review-studio`);
}

// Card images and Reels: saved to Pictures\Review studio, then shown.
function handleDownloads() {
  session.defaultSession.on("will-download", (_e, item) => {
    fs.mkdirSync(saveDir(), { recursive: true });
    const ext = path.extname(item.getFilename());
    const base = path.basename(item.getFilename(), ext);
    let target = path.join(saveDir(), item.getFilename());
    for (let i = 2; fs.existsSync(target); i++) target = path.join(saveDir(), `${base}-${i}${ext}`);
    item.setSavePath(target);
    item.once("done", (_ev, state) => {
      if (state !== "completed") return;
      if (Notification.isSupported()) {
        const n = new Notification({ title: "Saved", body: `${path.basename(target)} is in Pictures\\Review studio` });
        n.on("click", () => shell.showItemInFolder(target));
        n.show();
      }
    });
  });
  // The app may use the clipboard (copy caption) and notifications.
  session.defaultSession.setPermissionRequestHandler((wc, permission, done) => {
    done(sameSite(wc.getURL()) && ["clipboard-read", "clipboard-sanitized-write", "notifications", "media", "fullscreen"].includes(permission));
  });
}

async function changeAddress() {
  const r = await dialog.showMessageBox(win, {
    type: "question", title: "App address", buttons: ["Use the default", "Keep current", "Cancel"], defaultId: 1, cancelId: 2,
    message: `This window opens:\n${appUrl()}`, detail: "To use a different address (your own domain), start the app with --url=https://your.domain once; it is remembered.",
  });
  if (r.response === 0) { writeConfig({ url: DEFAULT_URL }); win.loadURL(DEFAULT_URL); }
}

function buildMenu() {
  const go = (p) => () => win?.loadURL(`${appUrl()}${p}`);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "File", submenu: [
      { label: "Open saved images folder", click: () => { fs.mkdirSync(saveDir(), { recursive: true }); shell.openPath(saveDir()); } },
      { label: "App address…", click: changeAddress },
      { type: "separator" }, { role: "quit" },
    ] },
    { label: "Go", submenu: [
      { label: "Home", accelerator: "CmdOrCtrl+1", click: go("/") },
      { label: "Review studio", accelerator: "CmdOrCtrl+2", click: go("/review-studio") },
      { label: "Studio plan", accelerator: "CmdOrCtrl+3", click: go("/review-studio?tab=plan") },
      { label: "Studio stats", accelerator: "CmdOrCtrl+4", click: go("/review-studio?tab=stats") },
      { label: "Movies", accelerator: "CmdOrCtrl+5", click: go("/movies") },
      { label: "Transactions", accelerator: "CmdOrCtrl+6", click: go("/transactions") },
      { type: "separator" },
      { label: "Back", accelerator: "Alt+Left", click: () => win?.webContents.navigationHistory?.canGoBack() && win.webContents.navigationHistory.goBack() },
      { label: "Forward", accelerator: "Alt+Right", click: () => win?.webContents.navigationHistory?.canGoForward() && win.webContents.navigationHistory.goForward() },
    ] },
    { label: "Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    { label: "View", submenu: [{ role: "reload" }, { role: "forceReload" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }, { role: "toggleDevTools" }] },
    { label: "Help", submenu: [{ label: `Expense Ledger ${app.getVersion()}`, enabled: false }, { label: "Open in browser", click: () => shell.openExternal(win?.webContents.getURL() || appUrl()) }] },
  ]));
}

ipcMain.handle("ledger:retry", () => win?.loadURL(`${appUrl()}/review-studio`));
ipcMain.handle("ledger:open-saved", () => { fs.mkdirSync(saveDir(), { recursive: true }); return shell.openPath(saveDir()); });

app.whenReady().then(() => {
  app.setAppUserModelId("com.saiteja.ledger");
  if (argUrl && /^https:\/\//.test(argUrl)) writeConfig({ url: argUrl.replace(/\/+$/, "") });
  handleDownloads();
  buildMenu();
  createWindow();
});
app.on("window-all-closed", () => app.quit());
