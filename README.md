# ThreadIQ v1.3 – Track. Inspect. Manage.
Tyre inspection and lifecycle management app (HTML + CSS + vanilla JS, IndexedDB, Capacitor Android APK built by GitHub Actions). Works offline; all data stays on the phone.

## Main features
- Vehicles (4/6/10/12/14/18 wheels or custom axles), vehicle code, search, real inspection status
- Tyre = serial number. The serial number is the tyre code. No serial -> saved as NOT FOUND with a random `AUTO-XXXXXX` code (not a real serial); add the real serial later and the code changes everywhere
- Camera scan of barcode / QR serial labels (native scanner in the APK)
- Full tyre lifecycle: every fitment with date, KM, hours and days; per-vehicle totals; total life until scrap (profile + Lifecycle report)
- Inspections (tread, damage, pressure, photos), job cards from findings, replacement, rotation, maintenance
- Company standards per tyre size (PSI, minimum tread), alerts and a bell badge with the alert count
- Analytics, 10 reports (CSV + PDF), JSON backup / restore through the Share menu

## New in v1.1 (Phase 7, Part 1)
- **Data safety:** last backup and changes since it are shown; a Home banner reminds you (default every 7 days, changeable in Settings); before a restore or import the app keeps a safety copy you can undo from Settings
- **Cost and life (rupees):** purchase price per tyre, repair cost on job cards, scrap value; cost per KM and per hour, tread wear per 1,000 KM, estimated life and KM left (needs the minimum tread of the size from Settings); brand and size comparison in Analytics; two new reports
- **Bulk import (CSV):** Settings > Bulk Import. Templates for vehicles and tyres (with fitment history from old registers). Everything is checked first, bad rows are listed and can be downloaded, and nothing is saved until you confirm

## New in v1.2 (Phase 7, Part 2)
- **Fast inspection:** after you pick the vehicle, the tyres open one after another in position order (Save & Next). Progress bar, Skip, Copy last inspection, Copy previous tyre, Enter moves to the next box, and the draft is saved after every tyre
- **Login and roles:** optional. Settings > Users & Login. Admin / Technician / Viewer with a PIN each, auto-lock, a recovery code for the Admin, and an Activity Log of who did what. The signed-in name is used as the inspector on everything
- **Tyre map:** every wheel shows its tread (mm, top) and pressure (PSI, bottom). The values come from the newest inspection, or from the tyre details you entered (initial tread, pressure now). Dark red = outside your size standard
- Login protects against mistakes and casual use. It is not a replacement for a server: someone with the phone can still uninstall the app or open a backup file

## New in v1.3 (Phase 7, Part 3)
- Inspection has one **Tread Depth (mm)** reading (no inner / centre / outer). Older inspections keep their old readings and still open
- Purchase date removed from tyre forms, tyre page, reports and the CSV import (old values stay hidden in the data, nothing is deleted)
- Physical Condition no longer lists the wear options (Shoulder, Irregular, Uneven Wear)
- Home: Tyre Health Overview and the quick tiles stay inside the screen on small phones and with large text

## Build the APK (GitHub Actions)
1. Upload all files to the repo root (keep folders: `css`, `js`, `assets`, `.github/workflows`).
2. Push to `main`. Actions builds `ThreadIQ-APK` (app-debug.apk). Download it from the finished run.
3. `debug.keystore` in the repo root must stay: it keeps the signing key fixed so a new APK installs over the old one. Every build also gets a higher versionCode.

## Rules worth knowing
- Tyre code = serial number (letters, digits, `- . _`, max 32). Spaces and other characters become `-`.
- Limits (PSI, minimum tread, inspection days) are company values you enter in Settings. Nothing is preset.
- Take a JSON backup (Settings) before uninstalling the app.
