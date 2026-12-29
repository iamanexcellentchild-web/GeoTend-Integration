import { BookOpen, CalendarClock, CirclePlus, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { Field } from '../../components/Fields';
import { Card, PageHead, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { createCourse, listCourses, listSessions } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const sessions = useLoad(['sessions'], listSessions, { saved: true });
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHead title={`Hello, ${user.first_name || user.display_name}`} text="Start a session and show the code. Students check themselves in.">
        <Link className="btn primary" to="/teacher/session/new"><CirclePlus size={18} aria-hidden="true" />Start session</Link>
      </PageHead>
      <div className="columns">
        <Card
          title="Your courses" icon={BookOpen}
          action={<Button kind="quiet" small icon={adding ? X : Plus} onClick={() => setAdding(!adding)}>{adding ? 'Close' : 'New course'}</Button>}
        >
          {adding && <CourseForm />}
          <Loaded result={courses} empty="No courses yet. Choose New course to add one.">
            <div className="list">
              {courses.data?.map((course) => (
                <Row key={course.id} to={`/teacher/course/${course.id}`} title={course.code} detail={course.title}>
                  <small>{course.student_count} student{course.student_count === 1 ? '' : 's'}</small>
                </Row>
              ))}
            </div>
          </Loaded>
        </Card>
        <Card title="Sessions" icon={CalendarClock}>
          <Loaded result={sessions} empty="No sessions yet.">
            <div className="list">
              {sessions.data?.slice(0, 20).map((session) => (
                <Row key={session.id} to={`/teacher/session/${session.id}`} title={session.course_code} detail={formatDateTime(session.start_time)}>
                  <span className={`badge ${session.is_open ? 'present' : ''}`}>{session.is_open ? 'Open' : 'Ended'}</span>
                </Row>
              ))}
            </div>
          </Loaded>
        </Card>
      </div>
    </>
  );
}

function CourseForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const create = useAction(async (event) => {
    event.preventDefault();
    const course = await createCourse({ code, title });
    await refresh('courses'); // the course page reads from this list
    navigate(`/teacher/course/${course.id}`);
  });

  return (
    <form className="form inset" onSubmit={create.run}>
      <Field label="Course code" required autoFocus maxLength={20} placeholder="CPE 102" value={code} onChange={(e) => setCode(e.target.value)} />
      <Field label="Course title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
      <ErrorText>{create.error}</ErrorText>
      <Button type="submit" busy={create.busy}>Add course</Button>
    </form>
  );
}
