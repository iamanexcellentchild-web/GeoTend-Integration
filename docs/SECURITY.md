# Security

The server makes every decision. Checks in the frontend only keep the pages
tidy, with one exception: the browser reports whether its own GPS was replaced,
because the server cannot see that.

## What protects what

| Risk | Protection | Code |
|---|---|---|
| Outsiders signing up | University email domains only, confirmed with an emailed code | `accounts/serializers.py` |
| Guessing an email code | Stored as a keyed hash, 15-minute life, 5 tries | `accounts/models.py` |
| Signing up with someone else's email | Verifying needs the code and the sign-up password | `accounts/views.py` |
| Pretending to be a lecturer | No powers until an admin approves the account | `core/permissions.py` |
| Stolen login tokens | Access token only in memory; refresh token in an HttpOnly cookie, used once (it can be retried for 60 s if the reply was lost) | `accounts/tokens.py` |
| Requests forged by other sites | SameSite cookie, required custom header, no CORS | `accounts/tokens.py` |
| Password guessing | 10 tries a minute per email | `core/throttles.py` |
| A stolen password | Resetting it ends every login on every device | `accounts/services.py` |
| Reading other people's data | Lists are filtered to the user's own courses; anything else is a 404 | `courses/access.py` |
| Checking in from elsewhere | Location required and checked on the server for every check-in | `attendance/services/checkin.py` |
| Passing the class code to a friend | It changes every 30 minutes, the old one stops working, and location is still checked | `attendance/services/checkin.py` |
| Guessing the class code | 20 tries a minute per student | `core/throttles.py` |
| One phone for several students | The second student is rejected; the database allows one check-in per phone in each session | `attendance/services/location.py` |
| Fake GPS | Rejected when the browser's GPS was replaced, the location claims to be exact to under 1 m, or getting there would have needed over 150 km/h. The student cannot retry; the lecturer decides | `attendance/services/location.py` |
| Vague locations | Anything less exact than 100 m is refused, and the student can try again | `attendance/services/location.py` |
| Rejecting students in the room because of weak GPS | The phone's own margin of error counts in the student's favour, up to 50 m, so someone just outside can sometimes get in | `attendance/services/location.py` |
| Map links reaching other servers | Only Google's own link addresses are ever contacted | `attendance/services/maps.py` |
| Quietly changing attendance or access | Changing attendance needs a reason. That, lecturer approvals and role changes go in the audit log | `core/audit.py` |
| Dangerous uploads | Real PDF or PPTX only, 20 MB, random names, always downloaded | `communications/validators.py` |
| Formulas hidden in CSV files | Risky cells are turned into plain text | `attendance/services/reports.py` |
| Injected scripts and framing | Content Security Policy and related headers | `config/settings/base.py` |
| Data left on shared devices | API responses never cached; saved pages cleared on logout | `frontend/vite.config.js`, `frontend/src/lib/offlineStore.js` |

## What it cannot stop

A website cannot see an app that fakes GPS for the whole phone. We reject the
signs it leaves, but someone who gets the code from a friend and fakes a
careful location from the start could still be marked present. The lecturer can
reject anyone on the list who is not in the room.

The map on the start-session page loads its pictures from OpenStreetMap, and
typed addresses are looked up there too, so it can see what a lecturer views.
Nothing about students is sent there.

Device ids live in browser storage, so a private window or cleared browser looks
like a new phone. VPN use is not detected, and does not change a phone's GPS.

Students who share exactly the same location are not treated as suspicious,
because a class can be small.

## What is stored about students

Name, email, matric number and department. For each session: the result, the
last trusted location with its accuracy and distance from the class, and the
phone's random id. Lecturers see the result and the distance, not the
coordinates.

After 30 days (`LOCATION_KEEP_DAYS`) the coordinates, their accuracy and the
phone's id are erased. The result, the time and the distance stay. The health
check, which Render calls all the time, does this once a day while the site is
running. On a host that never calls `/api/health/`, call it once a day yourself.

The app tells people this at `/privacy`. If you change what is stored, for how
long, or which companies are used, change
`frontend/src/features/privacy/PrivacyPage.jsx` too.

## Still to do from the old version

The old secret key and a database with 13 accounts are in the git history.

- The new version uses a new key, so the old one is useless once it is deployed.
- Owners of those accounts should change that password anywhere else they use it.
- Removing the files from history means rewriting it and everyone cloning again.
  Agree on that as a team first.

## Rules for new code

- Endpoints are private by default. Make one public only by using `PublicView`.
- Fetch objects through `visible_courses` or `owned_course`, never by id alone.
- Add a test that the wrong user gets a 403 or 404.
