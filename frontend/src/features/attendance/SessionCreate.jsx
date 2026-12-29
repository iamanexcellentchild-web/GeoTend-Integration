import { LocateFixed, Play } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { createSession, listCourses } from '../../lib/api';
import { getCurrentPosition } from '../../lib/device';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

const ClassMap = lazy(() => import('./ClassMap'));

export default function SessionCreate() {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const [courseId, setCourseId] = useState(query.get('course') ?? '');
  const [place, setPlace] = useState(null); // where the class is
  const [accuracy, setAccuracy] = useState(null); // only known for a GPS location
  const [radius, setRadius] = useState(50);
  const [minutes, setMinutes] = useState(60);

  const locate = useAction(async () => {
    const { accuracy: metres, ...position } = await getCurrentPosition();
    setPlace(position);
    setAccuracy(metres);
  });
  const pick = (position) => {
    setPlace(position);
    setAccuracy(null);
    locate.setError('');
  };
  useEffect(() => {
    locate.run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useAction(async (event) => {
    event.preventDefault();
    if (!place) throw new Error('Show where the class is first: tap the map or use your location.');
    const session = await createSession({
      course_id: Number(courseId || courses.data[0].id),
      radius_m: Number(radius),
      duration_minutes: Number(minutes),
      ...place,
    });
    refresh('sessions');
    navigate(`/teacher/session/${session.id}`, { replace: true });
  });

  return (
    <div className="narrow">
      <PageHead title="Start a session" text="Students can check in only from inside the class area." back="/teacher/dashboard" />
      <section className="card">
        <Loaded result={courses} empty="Add a course from the home page first.">
          <form className="form" onSubmit={start.run}>
            <label>
              Course
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {courses.data?.map((course) => <option key={course.id} value={course.id}>{course.code} {course.title}</option>)}
              </select>
            </label>
            <div className="field">
              <div className="card-head">
                <strong>Where is the class?</strong>
                <Button kind="quiet" small icon={LocateFixed} busy={locate.busy} onClick={locate.run}>Use my location</Button>
              </div>
              <Suspense fallback={<div className="map" />}><ClassMap place={place} radius={Number(radius)} onChange={pick} /></Suspense>
              <small>
                {accuracy > 50
                  ? `Your location is only accurate to ${Math.round(accuracy)} m. Drag the pin to the right building.`
                  : 'Tap the map or drag the pin to move it.'}
              </small>
              <ErrorText>{locate.error}</ErrorText>
            </div>
            <Field label={`Class area: ${radius} m around the pin`} type="range" min="20" max="300" step="10" value={radius} onChange={(e) => setRadius(e.target.value)} />
            <Field label="Closes automatically after (minutes)" type="number" min="5" max="240" required value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            <ErrorText>{start.error}</ErrorText>
            <Button type="submit" icon={Play} busy={start.busy}>Start session</Button>
          </form>
        </Loaded>
      </section>
    </div>
  );
}
