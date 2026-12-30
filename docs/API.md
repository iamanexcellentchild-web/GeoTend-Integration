# API

All paths start with `/api`. Send `Authorization: Bearer <access token>` unless
the path is marked public or uses the cookie. Errors look like `{"detail": "..."}` or
`{"field": ["..."]}`. `GET /health/` is public and shows that the site is up.

## Accounts: `/auth`

| Method and path | Who | Purpose |
|---|---|---|
| POST `/register/` | Public | `email`, `password`, `first_name`, `last_name`, `matric_or_staff_id`, `role` (`student` or `teacher`) and `department` (required for students); emails a code |
| POST `/verify-email/` | Public | `email`, `password`, `code`; signs in |
| POST `/resend-verification/` | Public | `email`; sends another code |
| POST `/login/` | Public | `email`, `password`; returns `access` and `user`; sets the refresh cookie |
| POST `/refresh/` | Cookie | New access token. Needs header `X-GeoTend-App: 1` |
| POST `/logout/` | Cookie | Ends the login. Needs the same header |
| POST `/password-reset/`, `/password-reset/confirm/` | Public | `email`, then `email`, `code` and the new `password` |
| GET, PATCH `/me/` | Signed in | Own profile. An ID number can be set once; after that only an admin can change it |

## Courses: `/courses`

| Method and path | Who | Purpose |
|---|---|---|
| GET `/` | Both | Own courses. Lecturers also see `enrol_code` and the saved `place` |
| POST `/` | Lecturer | `code`, `title` |
| POST `/enrol/` | Student | `enrol_code` |
| GET `/<id>/students/` | Lecturer | Enrolled students |
| DELETE `/<id>/students/<student>/` | Lecturer | Remove a student |

## Attendance: `/attendance`

A location is `latitude` and `longitude`. Students also send `accuracy` in
metres, `device_id` (16 to 64 letters, digits or dashes) and `tampered`, which is
true when the browser's GPS was replaced. They need a complete profile to enrol
or check in.

| Method and path | Who | Purpose |
|---|---|---|
| GET `/sessions/` | Both | Lecturer: own sessions. Student: open ones |
| POST `/sessions/` | Lecturer | `course_id`, location, `radius_m` (20 to 300), `duration_minutes` (5 to 240), `save_place` |
| POST `/map-link/` | Lecturer | `url` of a short Google Maps link; returns the full one |
| POST `/sessions/join/` | Student | `code` and location; marks the student present |
| POST `/sessions/<id>/mark/` | Lecturer | `student_id`, `reason` |
| POST `/records/<id>/review/` | Lecturer | `decision` (`present` or `rejected`), `reason` |
| POST `/sessions/<id>/end/` | Lecturer | Close the session |
| GET `/sessions/<id>/` | Lecturer | `session`, `summary` totals and `students` |
| GET `/sessions/<id>/export/` | Lecturer | CSV file |
| GET `/courses/<id>/report/` | Lecturer | Each student's `attended`, `held` and `percentage`. Optional `start` and `end` dates |
| GET `/courses/<id>/report/export/` | Lecturer | The same as CSV, with one column per class. `required` is the percentage needed, 75 by default |
| GET `/history/` | Student | Own attendance, including absences |

A student's status is `pending` until they check in, then `present` or
`rejected`. `pending` becomes `absent` when the session closes.

The course report leaves out open sessions, sessions where nobody was present, and
classes held before a student enrolled.

The class code changes every 30 minutes, at `code_changes_at`. The QR code is a
link to `/student/join?code=<code>`.

## Announcements and files

| Method and path | Who | Purpose |
|---|---|---|
| GET `/announcements/`, `/materials/` | Both | Own courses; filter with `?course=<id>` |
| POST `/announcements/` | Lecturer | `course_id`, `title`, `body` |
| POST `/materials/` | Lecturer | Form upload: `course_id`, `title`, `file` (PDF or PPTX, up to 20 MB) |
| GET `/materials/<id>/download/` | Both | Download the file |
| DELETE `/announcements/<id>/`, `/materials/<id>/` | Lecturer | Delete |
