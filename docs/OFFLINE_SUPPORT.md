# Offline support

GeoTend can be installed like an app and opens without a connection.

| Works offline | Needs a connection |
|---|---|
| Pages you already opened: courses, history, announcements, file lists | Signing in |
| Writing an announcement, which is sent when you reconnect | Joining, checking in and scanning |
| | Downloading and uploading files |

Attendance is never queued. It only counts while the student is in the room, so
a check-in sent later would prove nothing.

## How it works

- `vite-plugin-pwa`, set up in `frontend/vite.config.js`, builds a service worker
  that stores the app's own files. API responses must never be added to it:
  they are private, and phones get shared.
- `frontend/src/lib/offlineStore.js` keeps the last copy of each page under the
  signed-in user's id, and holds unsent announcements. Logging out clears both.
- `useLoad(key, loader, { saved: true })` shows the saved copy at once, then
  updates it. Without a connection the saved copy stays, with a label.
- An announcement the server refuses stays in the queue with the reason, so it
  can be read and discarded.

## Try it

The service worker runs only in the built app, not in `npm run dev`:

```bash
cd frontend && npm run build
cd ../backend && python manage.py runserver
```

Open <http://localhost:8000>, sign in, visit a page, then choose Offline in the
Network tab of the browser's developer tools and reload.

To change the app icon, replace `logo.svg`, `icon-192.png` and `icon-512.png` in
`frontend/public`.
