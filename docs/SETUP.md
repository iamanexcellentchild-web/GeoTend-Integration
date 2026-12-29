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
