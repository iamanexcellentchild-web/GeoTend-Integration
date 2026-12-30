import { CirclePlus, ClipboardList, UserMinus, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { useConfirm } from '../../components/Confirm';
import { Card, CodeBox, PageHead, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { listCourses, listStudents, removeStudent } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';
import Announcements from '../communications/Announcements';
import Materials from '../communications/Materials';

export default function CoursePage() {
  const courseId = Number(useParams().id);
  const isTeacher = useAuth().user.role === 'teacher';
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const course = courses.data?.find((item) => item.id === courseId);

  if (!course) {
    return (
      <Loaded result={courses} empty="You have no courses yet.">
        <PageHead title="Course not found" back="/" />
      </Loaded>
    );
  }
  return (
    <>
      <PageHead title={course.code} text={isTeacher ? course.title : `${course.title} · ${course.lecturer_name}`} back="/">
        {isTeacher && (
          <>
            <CodeBox label="Enrolment code" code={course.enrol_code} />
            <Link className="btn secondary" to={`/teacher/course/${courseId}/report`}>
              <ClipboardList size={18} aria-hidden="true" />Attendance report
            </Link>
            <Link className="btn primary" to={`/teacher/session/new?course=${courseId}`}>
              <CirclePlus size={18} aria-hidden="true" />Start session
            </Link>
          </>
        )}
      </PageHead>
      <div className="columns">
        <Announcements key={`a${courseId}`} courseId={courseId} canEdit={isTeacher} />
        <Materials key={`m${courseId}`} courseId={courseId} canEdit={isTeacher} />
        {isTeacher && <Students courseId={courseId} />}
      </div>
    </>
  );
}

function Students({ courseId }) {
  const confirm = useConfirm();
  const students = useLoad(['students', courseId], () => listStudents(courseId));
  const remove = useAction(async (person) => {
    if (!(await confirm({
      title: `Remove ${person.name}?`, text: 'They will need the enrolment code to join this course again.', action: 'Remove',
    }))) return;
    await removeStudent(courseId, person.id);
    refresh('students', courseId);
    refresh('courses');
  });

  return (
    <Card title="Students" icon={Users} action={<span className="muted">{students.data?.length}</span>}>
      <ErrorText>{remove.error}</ErrorText>
      <Loaded result={students} empty="Nobody has enrolled yet. Share the enrolment code.">
        <div className="list">
          {students.data?.map((person) => (
            <Row key={person.id} title={person.name} detail={[person.matric_or_staff_id, person.department].filter(Boolean).join(' · ')}>
              <Button kind="quiet" small icon={UserMinus} aria-label={`Remove ${person.name}`} onClick={() => remove.run(person)} />
            </Row>
          ))}
        </div>
      </Loaded>
    </Card>
  );
}
