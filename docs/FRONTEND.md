# Frontend, installing and offline use

- [Install it on a phone or computer](#install-it-on-a-phone-or-computer)
- [What works offline](#what-works-offline)
- [Change the frontend](#change-the-frontend)
- [How offline use is built](#how-offline-use-is-built)

## Install it on a phone or computer

GeoTend is a website that installs like an app, with no app store.

| Device | Steps |
|---|---|
| Android | Open the site in Chrome, tap the menu, then "Install app" or "Add to Home screen" |
| iPhone or iPad | Open the site in Safari, tap Share, then "Add to Home Screen" and "Add" |
| Computer | Open the site in Chrome or Edge, then click the install icon in the address bar |

On devices that support app shortcuts, holding the icon offers "Join session".

## What works offline

| Works offline | Needs a connection |
|---|---|
| Pages you already opened: courses, sessions list, history, announcements, file lists | Signing in |
| Writing an announcement, which is sent when you reconnect | Starting a session, showing its code and checking in |
| | Downloading and uploading files |

Attendance is never queued. It only counts while the student is in the room, so
a check-in sent later would prove nothing.

## Change the frontend

Run these in the `frontend` folder:

| Command | What it does |
|---|---|
| `npm install` | Installs the packages |
| `npm run dev` | Starts the app on port 3000. It needs the backend running |
| `npm run demo` | Shows the pages with made-up data and no backend |
| `npm test` | Runs the tests |
| `npm run build` | Builds the version Django serves, in `dist` |

### Where to look

| To change | Open |
|---|---|
| Routes | `src/app/App.jsx` |
| Header and menus | `src/app/Layout.jsx` |
| Sign in and sign up | `src/features/auth/AuthPage.jsx` |
| Lecturer home page | `src/features/courses/TeacherDashboard.jsx` |
| Student home page | `src/features/courses/StudentDashboard.jsx` |
| Course page | `src/features/courses/CoursePage.jsx` |
| Starting a session and the map | `SessionCreate.jsx` and `ClassMap.jsx` in `src/features/attendance` |
| Class code and live student list | `SessionPage.jsx`, `ClassCode.jsx` and `Roster.jsx` in the same folder |
| Attendance report for a course | `CourseReport.jsx` in the same folder |
| Student check-in and history | `StudentJoin.jsx` and `StudentHistory.jsx` in the same folder |
| Privacy page | `src/features/privacy/PrivacyPage.jsx` |
| Announcements and files | `src/features/communications` |
| Colours, spacing and cards | `src/index.css` |
| Calls to the API | `src/lib/api.js` |

### Add a page

1. Create a component in the matching `src/features` folder.
2. Import it with `lazy()` in `src/app/App.jsx`, like the others.
3. Add its route under `/teacher` or `/student`, which also limits it to that role.

### Shared helpers

All are in `src/lib`.

| Helper | Use |
|---|---|
| `useLoad(key, loader)` | Load data for a page. `{ saved: true }` keeps a copy for offline |
| `refresh(key)` | Load that data again after a change |
| `useAction(action)` | Run a button or form with busy and error states |
| `useOnline()` | Whether the device has a connection |
| `offlineStore.js` | Saved pages and announcements waiting to be sent |

### Logo and icons

`logo.svg`, `icon-192.png` and `icon-512.png` are in `public`. The logo is the
browser and loading icon; the other two are home screen icons made from it. If
you change the logo, make both icons again so they match.

## How offline use is built

- `vite-plugin-pwa`, set up in `vite.config.js`, builds the manifest and a
  service worker that stores the app's own files. API responses must never be
  added to it: they are private, and phones get shared.
- `src/lib/offlineStore.js` keeps the last copy of each page under the signed-in
  user's id, and holds unsent announcements. Logging out clears both.
- `useLoad` with `saved` shows the saved copy at once, then updates it. Without a
  connection the saved copy stays, with a label.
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
