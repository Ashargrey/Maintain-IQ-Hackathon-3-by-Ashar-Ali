# MaintainQR — Smart Maintenance & Reporting System

A full frontend (HTML/CSS/vanilla JS) maintenance management system. No backend — all data lives in your browser's LocalStorage.

## Running it

Because the app uses `fetch`-free vanilla JS and relative script paths, just open `index.html` in a browser, or serve the folder with any static server:

```bash
cd maintainqr
python3 -m http.server 8080
# then open http://localhost:8080
```

(Opening `index.html` directly via `file://` also works — LocalStorage and the QR library both function without a server.)

## Demo accounts

The app seeds one account per role on first load:

| Role | Email | Password |
|---|---|---|
| Admin | admin@maintainqr.test | Admin@123 |
| Technician | tech@maintainqr.test | Tech@123 |
| User | user@maintainqr.test | User@123 |

Two sample assets and one sample report are seeded too, so the dashboards aren't empty on first run.

## Core workflow

1. **Admin** registers an asset → a QR tag is generated automatically, printable from the Assets tab.
2. Scanning the tag (or opening its `user.html?product=...` link) shows the asset's details and a report form.
3. **User** submits an issue → it appears as "Pending" for every technician.
4. **Technician** picks it up (status → In Progress), adds notes, and marks it Completed.
5. **Admin** sees the full analytics dashboard (counts + chart) and a searchable/filterable report table the whole time.
6. Each transition (`new_report`, `status_update`, `completed`) triggers a notification — see below.

## Notifications

Every workflow event (`new_report`, `status_update`, `completed`) is recorded in the Activity Log on the Admin dashboard and surfaced as an on-screen toast to whoever is using the app at the time — no external email service required.

## File structure

```
maintainqr/
├── index.html          landing page
├── login.html           shared login (role switch: admin/technician/user)
├── signup.html          shared signup (role switch)
├── admin.html            Admin dashboard (assets, QR, reports, analytics, email settings)
├── technician.html       Technician dashboard (incoming + assigned requests)
├── user.html             dual-purpose: scanned product detail + report form, or logged-in report tracker
├── css/
│   ├── theme.css         design tokens, dark/light themes, base components
│   └── style.css         page-level layout
└── js/
    ├── storage.js        LocalStorage data layer (users, products, reports, logs, settings)
    ├── utils.js           theme toggle, sound feedback, toasts, notification logging, nav chip
    ├── auth.js             login/signup logic + validation
    ├── admin.js            admin dashboard logic + QR rendering/printing + chart
    ├── technician.js       technician dashboard logic
    └── user.js             user dashboard + scanned product view logic
```

## Notes

- QR codes are generated client-side with `qrcode.js` (via CDN) from each asset's unique `user.html?product=<id>` URL.
- "Print / Save as PDF" on a QR tag opens a print-ready popup — use your browser's Print dialog to save it as a PDF.
- Dark/light mode, click sounds, and toasts are all built with no external dependencies beyond the QR code CDN script.
- To reset all data, clear this site's LocalStorage from your browser's dev tools (Application → Local Storage).
