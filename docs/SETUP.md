# Setup

The README has the quick start. This page covers everything after that.

## Settings

Local development needs no settings. To change any, copy
`backend/.env.example` to `backend/.env`; each value is explained there.
`manage.py` uses `config.settings.dev`. The deployed site uses
`config.settings.prod`, which refuses to start if a secret is missing.

## Coming from the old version

Run `python manage.py migrate` on the existing database. It keeps all data, and:

- every account must verify its email again, because the old check sent no email
- lecturer accounts go back to "waiting for approval"
- accounts with a blank or repeated email get a placeholder address, which an
  admin can correct in the admin site; until then they are switched off
- students without a name, matric number or department are asked for them before
  they can enrol or check in
- old sessions are closed and linked to real courses

## Test on real phones

Phones allow the camera and location only over HTTPS. With both servers
running, open a temporary tunnel:

```bash
cloudflared tunnel --url http://localhost:3000
```

Put the hostname it prints in `ALLOWED_HOSTS` in `backend/.env` and in
`server.allowedHosts` in `frontend/vite.config.js`, then restart both servers.
Anyone with the link can reach your computer's copy, so close the tunnel when
you finish.

## Tests

```bash
cd backend && python manage.py test
cd frontend && npm test
```

One backend test needs PostgreSQL and is skipped on SQLite. CI runs it on every
push. To run it yourself, set `DATABASE_URL` to a PostgreSQL database.

If Vitest says it "failed to find the runner" on Windows, the terminal opened
with a lowercase drive letter. Run `cd C:\path\to\frontend` with a capital `C`.

## Deploy on Render

`render.yaml` describes one web service and one PostgreSQL database. Django
serves the built frontend, so there is no separate frontend site.

For a **new** service, choose New > Blueprint and select this repository.

For the **existing** service, before pushing this version:

1. Clear the root directory, since the build needs both folders.
2. Copy the build and start commands from `render.yaml`.
3. Set `DJANGO_SETTINGS_MODULE`, `PYTHON_VERSION`, `SECRET_KEY`,
   and `DATABASE_URL`.
4. Set `EMAIL_HOST_USER` and `EMAIL_HOST_PASSWORD`. For Gmail, use an app
   password. Without these, codes only appear in the server log.
5. After the first deploy, run `python manage.py createsuperuser` in the shell.

Check two things about your Render plan: whether it allows outgoing SMTP, which
verification emails need, and whether it includes a shell.

Files saved on the server's disk disappear on each deploy. Set the `S3_`
variables to keep uploads in S3-compatible storage.

## Offline support

GeoTend can be installed like an app and opens without a connection.

| Works offline | Needs a connection |
|---|---|
| Pages you already opened: courses, history, announcements, file lists | Signing in |
| Writing an announcement, which is sent when you reconnect | Joining, checking in and scanning |
| | Downloading and uploading files |

Attendance is never queued. It only counts while the student is in the room, so
a check-in sent later would prove nothing.

### How it works

- `vite-plugin-pwa`, set up in `frontend/vite.config.js`, builds a service worker
  that stores the app's own files. API responses must never be added to it:
  they are private, and phones get shared.
- `frontend/src/lib/offlineStore.js` keeps the last copy of each page under the
  signed-in user's id, and holds unsent announcements. Logging out clears both.
- `useLoad(key, loader, { saved: true })` shows the saved copy at once, then
  updates it. Without a connection the saved copy stays, with a label.
- An announcement the server refuses stays in the queue with the reason, so it
  can be read and discarded.

### Try it

The service worker runs only in the built app, not in `npm run dev`:

```bash
cd frontend && npm run build
cd ../backend && python manage.py runserver
```

Open <http://localhost:8000>, sign in, visit a page, then choose Offline in the
Network tab of the browser's developer tools and reload.

To change the app icon, replace `logo.svg`, `icon-192.png` and `icon-512.png` in
`frontend/public`.
