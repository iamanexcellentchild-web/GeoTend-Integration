# GeoTend PRD

## Product Summary

GeoTend is a university attendance platform designed to replace manual sign-in and proxy attendance with a secure, location-checked system built around a class code.

The product helps lecturers run class sessions more reliably and gives students a simple way to confirm attendance using their own phone, its location and the class code.

This document says what the product is for and what it must do. It matches what is built. For the details, see the [API](API.md), [security](SECURITY.md), [frontend](FRONTEND.md) and [setup](SETUP.md) pages.

---

## 1. Problem Statement

Traditional attendance methods in universities are often slow, unreliable, and easy to manipulate. Students may sign for absent friends, attendance records may be incomplete, and lecturers may not have a clean system for tracking participation.

GeoTend solves this by combining:
- GPS-based location validation
- a class code, shown as a QR code and as text, that changes every 30 minutes
- secure login for students and lecturers
- attendance totals and reports for lecturers

---

## 2. Product Vision

To create a trusted university attendance system that makes participation more transparent, secure, and easier to manage for both lecturers and students.

---

## 3. Goals

### Primary Goals
- Make attendance harder to fake
- Ensure students are physically present before attendance is marked
- Give lecturers a reliable tool for managing sessions
- Help lecturers communicate with students through announcements and class materials
- Give students a simple and clear way to join class and review attendance history

### Success Metrics
- Attendance is accepted only with the current class code and a location inside the class area
- Lecturers can start sessions and view attendance records quickly
- Students can check in with one scan or one short code
- Lecturers can export attendance records in CSV format
- Students can view their attendance history clearly

---

## 4. Users

### Lecturer / Teacher
A lecturer creates courses, starts sessions, sets the class area, follows who has checked in, and shares announcements and files.

### Student
A student enrols in a course, scans or types the class code in each session, and is marked present if their location is inside the class area.

### Admin
An admin approves lecturer accounts and corrects account details in the admin site.

---

## 5. Core Features

### Teacher Features
- Register with a university email, then wait for admin approval
- Create courses and share an enrolment code
- Start a session and set the class area by live location, a Google Maps link or address, or a pin on the map
- Save the class location for each course, so it is set only once
- Show the class code as a QR code and as text
- See students check in live
- Mark a student present by hand, or change a result, with a reason
- See attendance totals for each session and export them as CSV
- See each student's attendance over a whole course or semester, who is below the required percentage, and export it as CSV
- Post announcements, including tests and notices
- Upload PDF and PowerPoint (.pptx) files

### Student Features
- Register with a university email, name, matric number and department
- Enrol in a course with its enrolment code
- Scan or type the class code the lecturer shows, and share their location
- Be marked present at once when both are accepted, or told why not
- See announcements and download class files
- View past attendance, including absences
- Install the app and read pages they already opened without a connection

---

## 6. User Flow

### Teacher Flow
1. Lecturer registers, confirms their email and is approved by an admin
2. Lecturer creates a course and shares its enrolment code
3. Lecturer starts a session and sets the class area, or uses the saved one
4. Lecturer shows the class code as a QR code or as text
5. Lecturer watches students check in and corrects records if needed
6. Lecturer ends the session, or it closes at the set time
7. Lecturer views the totals and exports the CSV

### Student Flow
1. Student registers, confirms their email and enrols in the course
2. Student scans or types the class code
3. Student allows location access
4. The server checks the code, the enrolment, the location and the phone
5. If all are right, the student is marked present
6. Student can review their attendance history later

---

## 7. Front-End Requirements (React)

### Pages
- Sign in, registration with email code, and password reset
- Profile
- Teacher and student dashboards
- Course page, with announcements and files; lecturers also see the students
- Teacher session creation page
- Teacher session page: the class code and live list while open, the report once closed
- Teacher course attendance report
- Privacy page, open to everyone
- Student check-in page
- Student history page

### Front-End Expectations
- Simple and modern UI
- Responsive design for mobile and desktop
- Clear role-based navigation for teachers and students
- Smooth user experience for login, joining class, and attendance marking
- Clear feedback for success, loading, and error states

---

## 8. Back-End Requirements (Django)

### Authentication
- Secure registration and login
- University email addresses only, confirmed with an emailed code
- Role-based access control for teachers and students
- Admin approval before a teacher account can be used

### Attendance Logic
- Validate student location on the server
- Reject attendance if the student is outside the permitted geofence, allowing for the phone's own GPS error up to 50 m
- Generate a class code, shown as a QR code and as text, that changes every 30 minutes
- Mark each student once per session
- Reject locations that look fake
- Allow one student per phone in each session
- Record attendance as present, rejected or absent
- Keep an audit log of every attendance change a lecturer makes

### Communication Features
- Allow lecturers to post announcements
- Allow lecturers to upload PDF and PowerPoint files
- Allow students to view shared materials

### Reporting
- Show attendance totals and the attendance rate for each session
- Show each student's attendance percentage for a course, between any two dates
- Export attendance data as CSV

---

## 9. Database Design

The main fields are listed here. The models in each backend app hold the rest.

| Table | Fields |
|---|---|
| Users | email, password hash, first and last name, role, teacher status, matric or staff number, department, email verified |
| Email codes | user, purpose, code hash, attempts, sent at |
| Courses | code, title, lecturer, enrolment code, saved class location and radius |
| Enrollments | course, student, enrolled at |
| Sessions | course, latitude, longitude, radius, class code, code changed at, start time, closing time, end time, status |
| Attendance records | session, student, status, method (class code or marked by the lecturer), marked at, decided by, reasons for a refusal, last trusted location, accuracy, distance, device id |
| Announcements | course, title, body, author, created at |
| Materials | course, title, type, file, original name, size, uploaded by, created at |
| Audit events | who, action, target, details, created at |

---

## 10. Security Requirements

- Only institutional university emails should be allowed
- Passwords must be securely hashed
- GPS location must be validated on the server, not trusted from the client alone
- Class codes should be unique, change every 30 minutes and stop working when the session ends
- Allow only one check-in per student and one student per phone in each session
- Reject fake locations where they can be detected. VPN use is not detected, because it does not change a phone's GPS
- Erase students' exact locations and phone ids after 30 days, and tell students what is stored
- Restrict teacher-only actions to approved lecturers, on their own courses

---

## 11. Technical Direction

### Front-End
- React
- React Router
- Vite
- Installable, with offline reading
- Responsive UI components
- Role-based views

### Back-End
- Django
- Django REST Framework
- Authentication and authorization
- API endpoints for sessions, attendance, announcements, and materials

### Database
- PostgreSQL in production, SQLite for local development

### Hosting
- Render, with Django serving the API and the built frontend

---

## 12. Development Phases

All four phases are built.

### Phase 1
- Authentication
- Teacher and student dashboards
- Session creation

### Phase 2
- GPS validation
- Class code shown by the lecturer
- Student check-in flow

### Phase 3
- Attendance totals and CSV export
- Announcements and materials

### Phase 4
- Security hardening and performance improvements

---

## 13. Final Note

GeoTend is a modern attendance solution built for universities that need a more trustworthy, efficient, and secure way to manage class participation.

It combines a location check with a simple class code, while also giving lecturers tools for communication and reporting.
