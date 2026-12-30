import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { exportCourseReport, getCourseReport } from '../../lib/api';
import { queryClient } from '../../lib/useLoad';
import CourseReport from './CourseReport';

vi.mock('../../lib/api');

const student = (student_id, name, attended, held, percentage) => ({ student_id, name, attended, held, percentage, matric_or_staff_id: `M${student_id}`, department: 'Physics' });

beforeEach(() => {
  vi.mocked(getCourseReport).mockResolvedValue({
    course_code: 'CPE102', classes: 4,
    students: [student(1, 'Ada', 3, 4, 75), student(2, 'Bola', 2, 4, 50), student(3, 'Chidi', 1, 1, 100)],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/teacher/course/7/report']}>
        <Routes><Route path="/teacher/course/:id/report" element={<CourseReport />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
});
afterEach(() => { cleanup(); queryClient.clear(); vi.resetAllMocks(); });

test('shows who is below the needed attendance', async () => {
  await screen.findByText('Ada');
  screen.getByText(/enrolled after 3 classes/);
  fireEvent.click(screen.getByRole('button', { name: 'Below 75% 1' }));
  screen.getByText('Bola');
  expect(screen.queryByText('Ada')).toBeNull();
  fireEvent.change(screen.getByLabelText('Attendance needed (%)'), { target: { value: '80' } });
  screen.getByText('Ada');
});

test('dates and the needed percentage are used for the download', async () => {
  await screen.findByText('Ada');
  fireEvent.change(screen.getByLabelText('From (optional)'), { target: { value: '2026-09-01' } });
  await waitFor(() => expect(getCourseReport).toHaveBeenLastCalledWith('7', { start: '2026-09-01', end: '' }));
  await screen.findByText('Ada');
  fireEvent.click(screen.getByRole('button', { name: 'Download for Excel' }));
  await waitFor(() => expect(exportCourseReport).toHaveBeenCalledWith('7', { start: '2026-09-01', end: '', required: 75 }, 'CPE102-attendance.csv'));
});
