import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { ErrorText, Loaded } from '../../components/Status';
import { listCourses, listStudents, removeStudent } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import Announcements from '../communications/Announcements';
import Materials from '../communications/Materials';

export default function CoursePage() {
  const courseId = Number(useParams().id);
  const isTeacher = useAuth().user.role === 'teacher';
  const courses = useLoad(listCourses, [], { cacheKey: 'courses' });
  const course = courses.data?.find((item) => item.id === courseId);

  return (
    <div className="page">
      <Loaded result={courses} empty="You have no courses yet.">
        {course ? (
          <>
            <div className="hero">
              <div>
                <h2>{course.code}</h2>
                <p>{course.title}{!isTeacher && ` · ${course.lecturer_name}`}</p>
              </div>
              {isTeacher && (
                <div className="code-box">
                  <span className="muted">Enrolment code for students</span>
                  <strong>{course.enrol_code}</strong>
                </div>
              )}
            </div>
            <div className="grid grid-2">
              <Announcements courseId={courseId} canEdit={isTeacher} />
              <Materials courseId={courseId} canEdit={isTeacher} />
              {isTeacher && <Students courseId={courseId} />}
            </div>
          </>
        ) : <section className="card"><h2>Course not found</h2></section>}
      </Loaded>
      <div className="btn-row"><Link className="btn secondary" to="/">Back to dashboard</Link></div>
    </div>
  );
}

function Students({ courseId }) {
  const students = useLoad(() => listStudents(courseId), [courseId]);
  const remove = useAction(async (person) => {
    if (!window.confirm(`Remove ${person.name} from this course?`)) return;
    await removeStudent(courseId, person.id);
    students.reload();
  });

  return (
    <section className="card">
      <h3>Students</h3>
      <ErrorText>{remove.error}</ErrorText>
      <Loaded result={students} empty="Nobody has enrolled yet. Share the enrolment code.">
        <div className="list">
          {students.data?.map((person) => (
            <div className="list-item" key={person.id}>
              <span><strong>{person.name}</strong><br /><span className="muted">{person.matric_or_staff_id}</span></span>
              <button className="btn small secondary" type="button" onClick={() => remove.run(person)}>Remove</button>
            </div>
          ))}
        </div>
      </Loaded>
    </section>
  );
}
