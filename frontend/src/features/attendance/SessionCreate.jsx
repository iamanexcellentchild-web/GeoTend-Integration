import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorText, Loaded } from '../../components/Status';
import { createSession, listCourses } from '../../lib/api';
import { getCurrentPosition } from '../../lib/geolocation';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

export default function SessionCreate() {
  const navigate = useNavigate();
  const courses = useLoad(listCourses, []);
  const [courseId, setCourseId] = useState('');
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
    navigate(`/teacher/session/${session.id}/live`);
  });

  return (
    <div className="page">
      <section className="card narrow">
        <h2>Start a session</h2>
        <p className="muted">Do this inside the classroom. Your current location becomes the centre of the class area.</p>
        <Loaded result={courses} empty={<>Add a course first. <Link to="/teacher/dashboard">Go to dashboard</Link></>}>
          <form className="form" onSubmit={start.run}>
            <label>
              Course
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {courses.data?.map((course) => (
                  <option key={course.id} value={course.id}>{course.code} {course.title}</option>
                ))}
              </select>
            </label>
            <label>
              Class area radius: {radius} m
              <input type="range" min="20" max="300" step="10" value={radius} onChange={(e) => setRadius(e.target.value)} />
            </label>
            <label>
              Closes automatically after (minutes)
              <input type="number" min="5" max="240" required value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </label>
            <ErrorText>{start.error}</ErrorText>
            <div className="btn-row">
              <button className="btn primary" type="submit" disabled={start.busy}>
                {start.busy ? 'Getting your location…' : 'Start session'}
              </button>
              <Link className="btn secondary" to="/teacher/dashboard">Back</Link>
            </div>
          </form>
        </Loaded>
      </section>
    </div>
  );
}
