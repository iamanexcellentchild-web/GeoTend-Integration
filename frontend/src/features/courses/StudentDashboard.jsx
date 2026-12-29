import { BookOpen, QrCode, Radio } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../app/AuthProvider';
import { Card, PageHead, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { enrol, listCourses, listSessions } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

export default function StudentDashboard() {
  const { user } = useAuth();
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const sessions = useLoad(['sessions'], listSessions, { interval: 30_000 });
  const [code, setCode] = useState('');

  const join = useAction(async (event) => {
    event.preventDefault();
    const course = await enrol(code);
    setCode('');
    toast.success(`You are enrolled in ${course.code}`);
    ['courses', 'sessions', 'announcements', 'history'].forEach((key) => refresh(key));
  });

  return (
    <>
      <PageHead title={`Hello, ${user.first_name || user.display_name}`} text="Check in with the code your lecturer shows in class.">
        <Link className="btn primary" to="/student/join"><QrCode size={18} aria-hidden="true" />Check in</Link>
      </PageHead>
      <div className="columns">
        <Card title="Open now" icon={Radio}>
          <Loaded result={sessions} empty="No open sessions right now.">
            <div className="list">
              {sessions.data?.map((session) => (
                <Row key={session.id} to="/student/join" title={session.course_code} detail={session.course_title}>
                  <span className="badge present">Open</span>
                </Row>
              ))}
            </div>
          </Loaded>
        </Card>
        <Card title="Your courses" icon={BookOpen}>
          <Loaded result={courses} empty="Add your first course with the enrolment code from your lecturer.">
            <div className="list">
              {courses.data?.map((course) => (
                <Row key={course.id} to={`/student/course/${course.id}`} title={course.code} detail={[course.title, course.lecturer_name].filter(Boolean).join(' · ')} />
              ))}
            </div>
          </Loaded>
          <form className="inline-form" onSubmit={join.run}>
            <input
              aria-label="Enrolment code" placeholder="Enrolment code" required maxLength={12}
              autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" kind="secondary" busy={join.busy}>Enrol</Button>
          </form>
          <ErrorText>{join.error}</ErrorText>
        </Card>
      </div>
    </>
  );
}
