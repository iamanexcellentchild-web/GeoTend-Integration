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

Run both before pushing to `main`, because every push goes live.

Three backend tests need PostgreSQL and are skipped on SQLite. To run them, set `DATABASE_URL` to a PostgreSQL database.

If Vitest says it "failed to find the runner" on Windows, the terminal opened
with a lowercase drive letter. Run `cd C:\path\to\frontend` with a capital `C`.

## Deploy on Render

Render reads `render.yaml` from GitHub and sets everything up, so you never
upload files. After the first time, each push to `main` goes live by itself. It all fits in free plans.

### First time

1. **Database.** Create a free project on [Neon](https://neon.com) in the
   Frankfurt region. Turn connection pooling off and copy the connection string.
2. **Email.** Create a free [Brevo](https://www.brevo.com) account, add your
   address as a sender and confirm it. Then open SMTP settings and create an
   SMTP key.
3. **Render.** Push `main` to GitHub. In Render choose New > Blueprint and pick
   this repository. The repository's owner may have to give Render access.
4. Render asks for four values:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | The Neon connection string |
   | `EMAIL_HOST_USER` | The login on Brevo's SMTP page |
   | `EMAIL_HOST_PASSWORD` | The SMTP key, not your Brevo password |
   | `DEFAULT_FROM_EMAIL` | `GeoTend <the sender you confirmed>` |

5. **Admin account.** Once the site is live, create the admin from your own
   computer, because the free plan has no shell. In PowerShell:

   ```powershell
   cd backend
   .venv\Scripts\activate
   $env:DATABASE_URL = "the Neon connection string"
   python manage.py createsuperuser
   Remove-Item Env:DATABASE_URL
   ```

   The last line matters: without it, later commands in that window would
   change the live database.
6. Open `/admin/` on the live site to approve lecturers. Then sign up with a
   real university email to check that the code arrives.

Do not reuse an old Render service made for the previous version. Its commands
point to folders that no longer exist. Delete it once the new one works.

### Limits of the free plans

- **The site sleeps** after 15 minutes without visitors, and the next visit
  takes about a minute. Open it shortly before class.
- **Uploaded slides disappear** whenever the site sleeps or redeploys. The
  attendance data is safe in Neon. To keep files, set the `S3_` variables from
  `backend/.env.example` to any S3-compatible storage.
- **Brevo sends up to 300 emails a day.** From a Gmail address, it changes the
  sender to one ending in `@brevosend.com`, so tell students to check spam.

A paid Render web service does not sleep and includes a shell.

### If a deploy fails

- **A push does not go live:** open the service's Events page in Render and read
  the build log. The last working version stays up meanwhile.
- **"Set the ... environment variable":** add that value under Environment in
  Render.
- **No emails arrive:** search the Render logs for "Could not send".
