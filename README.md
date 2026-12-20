# ThreadIQ v2.2 – Track. Inspect. Manage.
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

## New in v2.0
- **New design** (Home, header, bottom bar Home / Fleet / Scan / Reports / Settings). The centre button opens Search & Scan; older pages are under Home > Quick Actions > View All (More)
- **Layered structure:** App -> Business Logic (`js/logic.js`) -> Data Access Layer (`js/dal.js`: checks + transactions) -> Local Database (IndexedDB). Rotation, replacement, fit/remove, inspection completion and vehicle delete are single transactions: saved fully or not at all. Two tyres can never hold one wheel position
- **Cloud sync (js/cloud.js + js/sync.js): email/password login via Supabase Auth, offline outbox pushed to the server and changes from other phones pulled. Server setup: supabase/schema.sql
- **Vehicle number + code** is shown everywhere (lists, history, alerts, job cards, reports get a Vehicle Code column)
- **Search everywhere:** vehicle / tyre pickers (fit, rotation, replacement, inspection, maintenance, analytics, reports) search by vehicle number, code or tyre number, with camera scan. Typing a tyre number also finds the vehicle it is fitted on
- **Fleet > Archived:** Restore or Delete. Delete frees the number to register again; tyres go back to store, history is kept (or remove the vehicle's own records too)
- **Automatic map signals:** green / yellow / red from tread, pressure, damage, valve, rim, nut and the inspector's choice (the worse one wins); white = not inspected; dotted = empty wheel. Limits come from your Settings
- **Login stays** until you sign out. Auto-lock is optional (Users & Login), off by default
- **Tyre Library:** save brand, model, size, pattern, price once; pick it when adding tyres. "Save & Add Next Tyre" for many tyres of one model. Tap an empty wheel to fit a tyre already in store

## Build the APK (GitHub Actions)
1. Upload all files to the repo root (keep folders: `css`, `js`, `assets`, `.github/workflows`).
2. Push to `main`. Actions builds `ThreadIQ-APK` (app-debug.apk). Download it from the finished run.
3. `debug.keystore` in the repo root must stay: it keeps the signing key fixed so a new APK installs over the old one. Every build also gets a higher versionCode.

## Rules worth knowing
- Tyre code = serial number (letters, digits, `- . _`, max 32). Spaces and other characters become `-`.
- Limits (PSI, minimum tread, inspection days) are company values you enter in Settings. Nothing is preset.
- Take a JSON backup (Settings) before uninstalling the app.

## v2.1
- Design system from the reference image (dark glass cards, cyan accents, segmented Fleet Health ring, curved bottom bar with camera button)
- Back button returns to the page you came from (More > any option > Back = More). Search popups close on Back
- Header is solid (no content showing through)
- One spelling per brand / model / size / pattern (mrf = MRF = Mrf); old data is cleaned once at start
- Tyre details: header card + Tyre History timeline (Fitment / Removal / Rotation / Inspection)
- Login: session kept in two places; old auto-lock value reset; camera / photo / scan / share no longer count as leaving the app

## v2.2
- Tyre code = serial number everywhere. Old AUTO / TQ / given codes are replaced by the real serial at start and after a restore; adding a serial in Edit renames the tyre (history moves with it)
- Theme: Settings > Appearance (Dark / Light / Same as phone)
- Inspection photos: Take Photo (camera) or Choose from Gallery
- Settings cards are closed; tap a title to open
- New logo (tyre tread ring + tread-pattern T); new hero image (assets/images/truck.jpg, 800x800)
