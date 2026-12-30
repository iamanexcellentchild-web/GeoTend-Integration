import { api, download } from './apiClient';

const post = (path, body) => api(path, { method: 'POST', body });
const remove = (path) => api(path, { method: 'DELETE' });

// Accounts
export const register = (data) => post('/auth/register/', data);
export const login = (data) => post('/auth/login/', data);
export const logout = () => post('/auth/logout/');
export const verifyEmail = (data) => post('/auth/verify-email/', data);
export const resendVerification = (email) => post('/auth/resend-verification/', { email });
export const requestPasswordReset = (email) => post('/auth/password-reset/', { email });
export const confirmPasswordReset = (data) => post('/auth/password-reset/confirm/', data);
export const getMe = () => api('/auth/me/');
export const updateMe = (body) => api('/auth/me/', { method: 'PATCH', body });

// Courses
export const listCourses = () => api('/courses/');
export const createCourse = (data) => post('/courses/', data);
export const enrol = (enrolCode) => post('/courses/enrol/', { enrol_code: enrolCode });
export const listStudents = (courseId) => api(`/courses/${courseId}/students/`);
export const removeStudent = (courseId, studentId) => remove(`/courses/${courseId}/students/${studentId}/`);

// Attendance
export const listSessions = () => api('/attendance/sessions/');
export const getSession = (id) => api(`/attendance/sessions/${id}/`);
export const createSession = (data) => post('/attendance/sessions/', data);
export const expandMapLink = (url) => post('/attendance/map-link/', { url });
export const endSession = (id) => post(`/attendance/sessions/${id}/end/`);
export const exportSession = (id, name) => download(`/attendance/sessions/${id}/export/`, name);
export const markManually = (id, data) => post(`/attendance/sessions/${id}/mark/`, data);
export const reviewRecord = (recordId, data) => post(`/attendance/records/${recordId}/review/`, data);
const reportQuery = (options) => new URLSearchParams(Object.entries(options).filter(([, value]) => value !== ''));
export const getCourseReport = (courseId, options) => api(`/attendance/courses/${courseId}/report/?${reportQuery(options)}`);
export const exportCourseReport = (courseId, options, name) => download(`/attendance/courses/${courseId}/report/export/?${reportQuery(options)}`, name);
export const joinSession = (data) => post('/attendance/sessions/join/', data);
export const getHistory = () => api('/attendance/history/');

// Announcements and files
const forCourse = (courseId) => (courseId ? `?course=${courseId}` : '');
export const listAnnouncements = (courseId) => api(`/announcements/${forCourse(courseId)}`);
export const createAnnouncement = (data) => post('/announcements/', data);
export const deleteAnnouncement = (id) => remove(`/announcements/${id}/`);
export const listMaterials = (courseId) => api(`/materials/${forCourse(courseId)}`);
export const deleteMaterial = (id) => remove(`/materials/${id}/`);
export const downloadMaterial = (item) => download(`/materials/${item.id}/download/`, item.original_name);
export function uploadMaterial({ courseId, title, file }) {
  const body = new FormData();
  body.append('course_id', courseId);
  body.append('title', title);
  body.append('file', file);
  return api('/materials/', { method: 'POST', body });
}
