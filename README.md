# GeoTend

University attendance that is hard to fake. A student proves they are in the
room with their phone's location, then shows a QR code that changes every few
seconds. The lecturer scans it and sees who it belongs to.

Built by The Game Changers.

## How a class works

1. The lecturer starts a session in the classroom and shares the join code.
2. Each enrolled student enters the code. The server checks their location.
3. The student's phone shows a QR code that is valid for 30 seconds.
4. The lecturer scans it and checks that the name matches the person.
5. When the session ends, everyone who was not scanned is marked absent.

Lecturers also get analytics, CSV export, announcements and file sharing.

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
| `docs` | [Setup](docs/SETUP.md), [API](docs/API.md), [security](docs/SECURITY.md), [offline](docs/OFFLINE_SUPPORT.md), [PRD](docs/PRD.md) |
