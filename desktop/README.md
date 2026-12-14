# Expense Ledger for Windows

The same app as the website, in its own window (Electron). It opens the live
app, so your data, sign-in and updates are the same as on your phone.

What's different from the browser:
- Opens straight into the **Review studio**; on a wide window the editor shows
  the form on the left and the card preview on the right.
- **Share image / Share video** saves straight to `Pictures\Review studio`
  (a notification opens the folder). File → *Open saved images folder*.
- Shortcuts: Ctrl+1 Home, Ctrl+2 Studio, Ctrl+3 Plan, Ctrl+4 Stats,
  Ctrl+5 Movies, Ctrl+6 Transactions, Alt+←/→ back/forward, Ctrl +/− zoom.
- Links to Instagram, YouTube etc. open in your normal browser.
- Remembers its size and position; shows a Retry page when offline.
- Push notifications from the app still come to your phone (Windows apps
  built this way can't receive web push).

## Build
```
cd desktop
npm install
npm run dist
```
`dist/` then has `Expense Ledger Setup 1.0.0.exe` (installer with a desktop
shortcut) and `ExpenseLedger-portable-1.0.0.exe` (runs without installing).
Windows SmartScreen may warn because the app isn't code-signed: *More info →
Run anyway*.

`npm start` runs it without building. To point it at another address (your
own domain), start it once with `--url=https://your.domain`; it's remembered.
