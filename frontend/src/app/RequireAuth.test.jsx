import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
  ['pending lecturer', '/teacher/dashboard', { role: 'teacher', teacher_status: 'pending' }, 'Waiting for approval'],
  ['admin', '/teacher/dashboard', { role: 'admin', teacher_status: 'none' }, 'Admin account'],
])('%s', (_, path, as, expected) => {
  open(path, as);
  expect(screen.getByText(expected)).toBeTruthy();
});
