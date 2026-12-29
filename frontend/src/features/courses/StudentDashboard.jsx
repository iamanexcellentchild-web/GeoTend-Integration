import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorText, Loaded, Notice, StatusBadge } from '../../components/Status';
import { enrol, getHistory, listCourses, listSessions } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

export default function StudentDashboard() {
  const courses = useLoad(listCourses, [], { cacheKey: 'courses' });
  const sessions = useLoad(listSessions, [], { interval: 30_000 });
  const history = useLoad(getHistory, [], { cacheKey: 'history' });
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');

  const join = useAction(async (event) => {
    event.preventDefault();
    setNotice('');
    const course = await enrol(code);
    setCode('');
    setNotice(`You are enrolled in ${course.code}.`);
    courses.reload();
    sessions.reload();
  });

  return (
    <div className="page">
      <div className="hero">
        <div>
          <h2>Student dashboard</h2>
          <p>Join an open session with the code your lecturer shares in class.</p>
          <div className="btn-row">
            <Link className="btn primary" to="/student/join">Join session</Link>
            <Link className="btn secondary" to="/student/history">Attendance history</Link>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h3>Open sessions</h3>
          <Loaded result={sessions} empty="No open sessions right now.">
            <div className="list">
              {sessions.data?.map((session) => (
                <Link className="list-item" key={session.id} to="/student/join">
                  <span><strong>{session.course_code}</strong><br /><span className="muted">{session.course_title}</span></span>
                  <span className="badge">Open now</span>
                </Link>
              ))}
            </div>
          </Loaded>
          <h3 className="spaced">Recent attendance</h3>
          <Loaded result={history} empty="No attendance recorded yet.">
            <div className="list">
              {history.data?.slice(0, 3).map((row) => (
                <div className="list-item" key={row.session_id}>
                  <span>{row.course_code} · {new Date(row.start_time).toLocaleDateString()}</span>
                  <StatusBadge status={row.status} />
                </div>
              ))}
            </div>
          </Loaded>
        </section>

        <section className="card">
          <h3>Your courses</h3>
          <Loaded result={courses} empty="Ask your lecturer for the enrolment code, then add the course below.">
            <div className="list">
              {courses.data?.map((course) => (
                <Link className="list-item" key={course.id} to={`/student/course/${course.id}`}>
                  <span><strong>{course.code}</strong><br /><span className="muted">{course.title}</span></span>
                  <span className="muted">{course.lecturer_name}</span>
                </Link>
              ))}
            </div>
          </Loaded>
          <form className="form spaced" onSubmit={join.run}>
            <label>
              Enrolment code
              <input
                required maxLength={12} autoCapitalize="characters" autoComplete="off"
                value={code} onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <ErrorText>{join.error}</ErrorText>
            <Notice>{notice}</Notice>
            <button className="btn secondary" type="submit" disabled={join.busy}>Enrol</button>
          </form>
        </section>
      </div>
    </div>
  );
}
