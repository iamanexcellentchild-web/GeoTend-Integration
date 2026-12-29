# Offline support

GeoTend can be installed like an app and opens without a connection.

| Works offline | Needs a connection |
|---|---|
| Pages you already opened: courses, history, announcements, analytics | Signing in |
| Writing an announcement, which is sent when you reconnect | Joining, checking in and scanning |
| | Downloading and uploading files |

Attendance is never queued. It only counts while the student is in the room, so
a check-in sent later would prove nothing.

## How it works

- `frontend/public/service-worker.js` stores the app's own files. It ignores
  `/api/`, so private data never reaches the shared browser cache.
- `frontend/src/lib/offlineStore.js` keeps the last copy of each page under the
  signed-in user's id, and holds unsent announcements. Logging out clears both.
- `useLoad(loader, deps, { cacheKey })` loads a page and falls back to the saved
  copy when there is no connection.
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

To change the app icon, replace `frontend/public/logo.svg`.
