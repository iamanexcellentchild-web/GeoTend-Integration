/**
 * Look around the app without the backend: `npm run demo`.
 * Answers every API call with made-up data. It is never part of a real build.
 */
const ROLE = 'geotend-demo-role';
const role = sessionStorage.getItem(ROLE) ?? 'student';
const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

const people = {
  student: { id: 1, first_name: 'Ada', last_name: 'Okafor', display_name: 'Ada Okafor', email: 'ada@live.unilag.edu.ng', role: 'student', teacher_status: 'none', matric_or_staff_id: '230408001', department: 'Computer Engineering', profile_complete: true },
  teacher: { id: 2, first_name: 'Bola', last_name: 'Adeyemi', display_name: 'Bola Adeyemi', email: 'bola@unilag.edu.ng', role: 'teacher', teacher_status: 'approved', matric_or_staff_id: 'STAFF-77', department: '', profile_complete: true },
};

const course = (id, code, title) => ({ id, code, title, lecturer_name: 'Bola Adeyemi', enrol_code: `ENROL${id}23`, student_count: 6, place: id === 1 ? { latitude: 6.5175, longitude: 3.3985, radius_m: 60 } : null });
const courses = [course(1, 'CPE 102', 'Computer Lab'), course(2, 'MTH 201', 'Mathematical Methods')];

const session = (id, { code, title, id: courseId }, minutes, isOpen) => ({
  id, course_id: courseId, course_code: code, course_title: title, is_open: isOpen, start_time: ago(minutes),
  expires_at: ago(minutes - 60), end_time: isOpen ? null : ago(minutes - 60), code: 'K8MCTD', code_changes_at: ago(minutes - 30), radius_m: 50,
});
const sessions = [session(1, courses[0], 10, true), session(2, courses[1], 1500, false), session(3, courses[0], 10_000, false)];

const students = [
  ['Ada Okafor', 'present'], ['Tunde Bello', 'present'], ['Ngozi Eze', 'rejected'],
  ['Musa Ibrahim', 'pending'], ['Kemi Alabi', 'rejected'], ['Chidi Obi', 'pending'],
].map(([name, status], index) => ({
  student_id: index + 1, id: index + 1, record_id: index + 1, name, matric_or_staff_id: `23040800${index + 1}`, department: ['Computer Engineering', 'Mathematics', 'Physics'][index % 3], status,
  method: 'qr', marked_at: status === 'present' ? ago(9 - index) : null,
  flags: status === 'rejected' ? [index % 2 ? 'low_gps_accuracy' : 'shared_device'] : [],
}));

function sessionPage(id) {
  const current = sessions.find((item) => item.id === id) ?? sessions[0];
  const rows = students.map((row) => (current.is_open || row.status !== 'pending' ? row : { ...row, status: 'absent' }));
  const count = (...statuses) => rows.filter((row) => statuses.includes(row.status)).length;
  const summary = Object.fromEntries(['present', 'pending', 'rejected', 'absent'].map((name) => [name, count(name)]));
  return {
    session: current, students: rows,
    summary: { ...summary, expected: rows.length, attendance_rate: Math.round((count('present') / rows.length) * 100) },
  };
}

const report = {
  course_code: 'CPE 102', classes: 12,
  students: students.map((row, index) => {
    const [attended, held] = [[12, 12], [9, 12], [7, 12], [10, 12], [4, 5], [8, 12]][index];
    return { ...row, attended, held, percentage: Math.round((attended / held) * 1000) / 10 };
  }),
};

const announcements = [
  { id: 1, course_id: 1, course_code: 'CPE 102', title: 'Test on Friday', body: 'Bring your ID card. It covers weeks 1 to 4.', author_name: 'Bola Adeyemi', created_at: ago(90) },
  { id: 2, course_id: 2, course_code: 'MTH 201', title: 'Class moved to LT 2', body: '', author_name: 'Bola Adeyemi', created_at: ago(2000) },
];
const materials = [
  { id: 1, course_id: 1, title: 'Week 1 slides', kind: 'pdf', size: 1_840_000, original_name: 'week1.pdf' },
  { id: 2, course_id: 1, title: 'Lab guide', kind: 'pptx', size: 620_000, original_name: 'lab.pptx' },
];
const history = [['CPE 102', 'Computer Lab', 'present', 1400], ['MTH 201', 'Mathematical Methods', 'absent', 3000], ['CPE 102', 'Computer Lab', 'present', 11_000]]
  .map(([course_code, course_title, status, minutes], index) => ({ session_id: index + 1, course_code, course_title, status, start_time: ago(minutes) }));

const CODE_SENT = { detail: 'Demo: any 6 digits work as the code.' };
const signedIn = { access: 'demo', user: people[role] ?? people.student };

function answer(path, method, query) {
  if (path === '/auth/refresh/') return role === 'out' ? null : { access: 'demo' };
  if (path === '/auth/me/') return people[role];
  if (path === '/auth/login/' || path === '/auth/verify-email/') return signedIn;
  if (path.startsWith('/auth/')) return CODE_SENT;
  if (path === '/courses/' || path === '/courses/enrol/') return method === 'GET' ? courses : courses[0];
  if (/^\/courses\/\d+\/students\/$/.test(path)) return students;
  if (path === '/attendance/sessions/') return method === 'GET' ? sessions.filter((item) => role === 'teacher' || item.is_open) : sessions[0];
  if (path === '/attendance/sessions/join/') return { session: sessions[0], status: 'present' };
  if (path === '/attendance/history/') return history;
  if (/^\/attendance\/courses\/\d+\/report\/$/.test(path)) return report;
  const page = path.match(/^\/attendance\/sessions\/(\d+)\/$/);
  if (page) return sessionPage(Number(page[1]));
  const ofCourse = (item) => !query.get('course') || item.course_id === Number(query.get('course'));
  if (path === '/announcements/') return announcements.filter(ofCourse);
  if (path === '/materials/') return materials.filter(ofCourse);
  return {};
}

const realFetch = window.fetch;
window.fetch = async (input, options = {}) => {
  const url = new URL(input.url ?? input, window.location.origin);
  if (!url.pathname.startsWith('/api/')) return realFetch(input, options);
  const data = answer(url.pathname.slice(4), options.method ?? 'GET', url.searchParams);
  return new Response(JSON.stringify(data ?? { detail: 'Signed out.' }), { status: data ? 200 : 401 });
};
Object.defineProperty(navigator, 'geolocation', {
  value: { getCurrentPosition: (done) => done({ coords: { latitude: 6.517, longitude: 3.397, accuracy: 10 } }) },
});

const bar = document.createElement('div');
bar.className = 'demo-bar';
bar.append('Demo data. View as:');
[['student', 'Student'], ['teacher', 'Lecturer'], ['out', 'Signed out']].forEach(([value, label]) => {
  const button = document.createElement('button');
  button.textContent = label;
  button.ariaPressed = String(value === role);
  button.onclick = () => {
    sessionStorage.setItem(ROLE, value);
    window.location.href = '/';
  };
  bar.append(button);
});
const style = document.createElement('style');
style.textContent = `.demo-bar{display:flex;justify-content:center;align-items:center;gap:8px;padding:6px;font-size:.82rem;color:#fff;background:#10263f}
.demo-bar button{padding:4px 12px;border:1px solid #6d86a3;border-radius:99px;color:#fff;background:none;cursor:pointer}
.demo-bar button[aria-pressed=true]{color:#10263f;background:#fff}`;
document.head.append(style);
document.body.prepend(bar);
