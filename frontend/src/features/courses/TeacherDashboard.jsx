import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorText, Loaded } from '../../components/Status';
import { createCourse, listCourses, listSessions } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const courses = useLoad(listCourses, [], { cacheKey: 'courses' });
  const sessions = useLoad(listSessions, [], { cacheKey: 'sessions' });
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');

  const create = useAction(async (event) => {
    event.preventDefault();
    const course = await createCourse({ code, title });
    navigate(`/teacher/course/${course.id}`);
  });

  return (
    <div className="page">
      <div className="hero">
        <div>
          <h2>Lecturer dashboard</h2>
          <p>Start a session, then scan each student&apos;s QR code as they arrive.</p>
          <div className="btn-row">
            <Link className="btn primary" to="/teacher/session/new">Start session</Link>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h3>Your courses</h3>
          <Loaded result={courses} empty="No courses yet. Add your first one below.">
            <div className="list">
              {courses.data?.map((course) => (
                <Link className="list-item" key={course.id} to={`/teacher/course/${course.id}`}>
                  <span><strong>{course.code}</strong><br /><span className="muted">{course.title}</span></span>
                  <span className="badge primary">{course.student_count} students</span>
                </Link>
              ))}
            </div>
          </Loaded>
          <form className="form spaced" onSubmit={create.run}>
            <h4>Add a course</h4>
            <label>Course code<input required maxLength={20} placeholder="CPE 102" value={code} onChange={(e) => setCode(e.target.value)} /></label>
            <label>Course title<input maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <ErrorText>{create.error}</ErrorText>
            <button className="btn secondary" type="submit" disabled={create.busy}>Add course</button>
          </form>
        </section>

        <section className="card">
          <h3>Sessions</h3>
          <Loaded result={sessions} empty="No sessions yet.">
            <div className="list">
              {sessions.data?.slice(0, 20).map((session) => (
                <Link
                  className="list-item" key={session.id}
                  to={`/teacher/session/${session.id}/${session.is_open ? 'live' : 'analytics'}`}
                >
                  <span>
                    <strong>{session.course_code}</strong><br />
                    <span className="muted">{new Date(session.start_time).toLocaleString()}</span>
                  </span>
                  <span className={`badge ${session.is_open ? '' : 'primary'}`}>{session.is_open ? 'Open now' : 'Ended'}</span>
                </Link>
              ))}
            </div>
          </Loaded>
        </section>
      </div>
    </div>
  );
}
