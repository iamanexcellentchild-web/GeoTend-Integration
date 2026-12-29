import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import RequireAuth from './RequireAuth';

let user;
vi.mock('./AuthProvider', () => ({ useAuth: () => ({ user }) }));
afterEach(cleanup);

function open(path, as) {
  user = as;
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element="login page" />
        <Route path="/profile/edit" element="profile page" />
        <Route path="/student/dashboard" element={<RequireAuth role="student">student page</RequireAuth>} />
        <Route path="/teacher/dashboard" element={<RequireAuth role="teacher">teacher page</RequireAuth>} />
      </Routes>
    </MemoryRouter>,
  );
}

test.each([
  ['signed out', '/teacher/dashboard', null, 'login page'],
  ['student on a lecturer page', '/teacher/dashboard', { role: 'student' }, 'student page'],
  ['approved lecturer', '/teacher/dashboard', { role: 'teacher', teacher_status: 'approved' }, 'teacher page'],
  ['lecturer on a student page', '/student/dashboard', { role: 'teacher', teacher_status: 'approved' }, 'teacher page'],
  ['student without a matric number', '/student/dashboard', { role: 'student', profile_complete: false }, 'profile page'],
  ['pending lecturer', '/teacher/dashboard', { role: 'teacher', teacher_status: 'pending' }, 'Waiting for approval'],
  ['admin', '/teacher/dashboard', { role: 'admin', teacher_status: 'none' }, 'Admin account'],
])('%s', (_, path, as, expected) => {
  open(path, as);
  expect(screen.getByText(expected)).toBeTruthy();
});

test('a scanned class code survives signing in', () => {
  user = null;
  const Login = () => useLocation().state.from;
  render(
    <MemoryRouter initialEntries={['/student/join?code=K8MCTD']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/student/join" element={<RequireAuth role="student">join page</RequireAuth>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('/student/join?code=K8MCTD')).toBeTruthy();
});
