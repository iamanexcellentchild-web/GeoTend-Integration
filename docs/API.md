# API

All paths start with `/api`. Send `Authorization: Bearer <access token>` unless
the path is marked public. Errors look like `{"detail": "..."}` or
`{"field": ["..."]}`.

## Accounts: `/auth`

| Method and path | Who | Purpose |
|---|---|---|
| POST `/register/` | Public | Create an account and email a code |
| POST `/verify-email/` | Public | `email`, `password`, `code`; signs in |
| POST `/resend-verification/` | Public | Send another code |
| POST `/login/` | Public | Returns `access` and `user`; sets the refresh cookie |
| POST `/refresh/` | Cookie | New access token. Needs header `X-GeoTend-App: 1` |
| POST `/logout/` | Cookie | Ends the login. Needs the same header |
| POST `/password-reset/`, `/password-reset/confirm/` | Public | Reset with an emailed code |
| GET, PATCH `/me/` | Signed in | Own profile |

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
metres, `device_id` and `tampered`.

| Method and path | Who | Purpose |
|---|---|---|
| GET `/sessions/` | Both | Lecturer: own sessions. Student: open ones |
| POST `/sessions/` | Lecturer | `course_id`, location, `radius_m`, `duration_minutes`, `save_place` |
| POST `/map-link/` | Lecturer | `url` of a short Google Maps link; returns the full one |
| POST `/sessions/join/` | Student | `code` and location; marks the student present |
| POST `/sessions/<id>/mark/` | Lecturer | `student_id`, `reason` |
| POST `/records/<id>/review/` | Lecturer | `decision` (`present` or `rejected`), `reason` |
| POST `/sessions/<id>/end/` | Lecturer | Close the session |
| GET `/sessions/<id>/` | Lecturer | `session`, `summary` totals and `students` |
| GET `/sessions/<id>/export/` | Lecturer | CSV file |
| GET `/history/` | Student | Own attendance, including absences |

The class code changes every 30 minutes, at `code_changes_at`. The QR code is a
link to `/student/join?code=<code>`.

## Announcements and files

| Method and path | Who | Purpose |
|---|---|---|
| GET `/announcements/`, `/materials/` | Both | Own courses; filter with `?course=<id>` |
| POST `/announcements/` | Lecturer | `course_id`, `title`, `body` |
| POST `/materials/` | Lecturer | Form upload: `course_id`, `title`, `file` |
| GET `/materials/<id>/download/` | Both | Download the file |
| DELETE `/announcements/<id>/`, `/materials/<id>/` | Lecturer | Delete |
