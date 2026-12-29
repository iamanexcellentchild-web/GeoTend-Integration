import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { createSession, listCourses } from '../../lib/api';
import { getCurrentPosition } from '../../lib/geolocation';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

export default function SessionCreate() {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const [courseId, setCourseId] = useState(query.get('course') ?? '');
  const [radius, setRadius] = useState(50);
  const [minutes, setMinutes] = useState(60);

  const start = useAction(async (event) => {
    event.preventDefault();
    const session = await createSession({
      course_id: Number(courseId || courses.data[0].id),
      radius_m: Number(radius),
      duration_minutes: Number(minutes),
      ...(await getCurrentPosition()),
    });
    refresh('sessions');
    navigate(`/teacher/session/${session.id}`, { replace: true });
  });

  return (
    <div className="narrow">
      <PageHead title="Start a session" text="Do this inside the classroom. Your location becomes the centre of the class area." back="/teacher/dashboard" />
      <section className="card">
        <Loaded result={courses} empty="Add a course from the home page first.">
          <form className="form" onSubmit={start.run}>
            <label>
              Course
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {courses.data?.map((course) => <option key={course.id} value={course.id}>{course.code} {course.title}</option>)}
              </select>
            </label>
            <Field label={`Class area: ${radius} m around you`} type="range" min="20" max="300" step="10" value={radius} onChange={(e) => setRadius(e.target.value)} />
            <Field label="Closes automatically after (minutes)" type="number" min="5" max="240" required value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            <ErrorText>{start.error}</ErrorText>
            <Button type="submit" icon={MapPin} busy={start.busy}>{start.busy ? 'Getting your location…' : 'Start session'}</Button>
          </form>
        </Loaded>
      </section>
    </div>
  );
}
