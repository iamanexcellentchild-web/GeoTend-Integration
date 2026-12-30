# GeoTend

University attendance that is hard to fake. The lecturer shows a class code
that changes every 30 minutes. Students scan or type it, and the server checks
that their phone is inside the class area.

Built by The Game Changers.

## How a class works

Before the first class, an admin approves the lecturer's account. The lecturer
adds a course and shares its enrolment code, and students enrol with it.

1. The lecturer starts a session and sets where the class is: live location,
   a Google Maps link or address, or a pin on the map. It is saved for next time.
2. The class code is shown as a QR code and as text, for rooms with no projector.
3. Students scan or type it. The server checks the code and their location.
4. They are marked present at once. Locations that look fake and a second
   student on the same phone are rejected. The lecturer can correct any record,
   with a reason.
5. When the session ends, everyone who did not check in is marked absent.

Lecturers also get a report for the whole course that shows who is below the
attendance the school requires, CSV exports, announcements and file sharing.
Students can see their own attendance history.

## Run it locally

You need Python 3.14 and Node 24, the versions this is tested with. Use two
terminals.

```bash
# Terminal 1: API on port 8000
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS or Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createcachetable
python manage.py createsuperuser
python manage.py runserver

# Terminal 2: app on http://localhost:3000
cd frontend
npm install
npm run dev
```

To look at the pages without the backend, run `npm run demo` in `frontend`. It
uses made-up data.

Verification codes are printed in terminal 1. Approve lecturers at
<http://localhost:3000/admin/>. [docs/SETUP.md](docs/SETUP.md) covers phones,
email, tests and deployment.

## Where things are

| Folder | What it holds |
|---|---|
| `backend/core` | Shared security: permissions, rate limits, audit log, headers |
| `backend/accounts` | Sign up, email codes, login, lecturer approval |
| `backend/courses` | Courses and enrolment |
| `backend/attendance` | Sessions and check-in. The rules are in `services/` |
| `backend/communications` | Announcements and uploaded files |
| `frontend/src/app` | Routes and login state |
| `frontend/src/features` | Pages, grouped by feature |
| `frontend/src/components` | Shared pieces: cards, rows, form fields, menus, icons and badges |
| `frontend/src/lib` | API client, data loading, location, offline storage |
| `render.yaml` | Deployment to Render |
| `docs` | [Setup](docs/SETUP.md), [API](docs/API.md), [security](docs/SECURITY.md), [frontend, installing and offline use](docs/FRONTEND.md), [PRD](docs/PRD.md) |
