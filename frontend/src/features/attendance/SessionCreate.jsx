import { LocateFixed, Play, Search } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { createSession, listCourses } from '../../lib/api';
import { getCurrentPosition } from '../../lib/device';
import { findPlace } from '../../lib/places';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

const ClassMap = lazy(() => import('./ClassMap'));

export default function SessionCreate() {
  const courses = useLoad(['courses'], listCourses, { saved: true });
  const [query] = useSearchParams();
  const [chosen, setChosen] = useState(Number(query.get('course')));
  const course = courses.data?.find((item) => item.id === chosen) ?? courses.data?.[0];

  return (
    <div className="narrow">
      <PageHead title="Start a session" text="Students can check in only from inside the class area." back="/teacher/dashboard" />
      <section className="card">
        <Loaded result={courses} empty="Add a course from the home page first.">
          {course && (
            <div className="form">
              <label>
                Course
                <select value={course.id} onChange={(e) => setChosen(Number(e.target.value))}>
                  {courses.data.map((item) => <option key={item.id} value={item.id}>{item.code} {item.title}</option>)}
                </select>
              </label>
              <SessionForm key={course.id} course={course} />
            </div>
          )}
        </Loaded>
      </section>
    </div>
  );
}

function SessionForm({ course }) {
  const navigate = useNavigate();
  const saved = course.place;
  const [place, setPlace] = useState(saved); // where the class is
  const [hint, setHint] = useState(saved ? `This is the saved place for ${course.code}.` : '');
  const [address, setAddress] = useState('');
  const [radius, setRadius] = useState(saved?.radius_m ?? 50);
  const [minutes, setMinutes] = useState(60);
  const [remember, setRemember] = useState(true);
  const latest = useRef(0); // a slow GPS answer must not undo a newer choice

  const put = ({ latitude, longitude }, text) => {
    latest.current += 1;
    setPlace({ latitude, longitude });
    setHint(text);
  };
  const locate = useAction(async () => {
    const asked = latest.current;
    const position = await getCurrentPosition();
    if (asked !== latest.current) return;
    put(position, position.accuracy > 50
      ? `Your location is only accurate to ${Math.round(position.accuracy)} m. Drag the pin to the right building.`
      : 'Using your location.');
  });
  const find = useAction(async () => put(await findPlace(address), 'Found it. Check that the pin is on the right building.'));
  useEffect(() => {
    if (!saved) locate.run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useAction(async (event) => {
    event.preventDefault();
    if (!place) throw new Error('Show where the class is first: use your location, a Google Maps link or the map.');
    const session = await createSession({
      course_id: course.id,
      radius_m: Number(radius),
      duration_minutes: Number(minutes),
      latitude: place.latitude,
      longitude: place.longitude,
      save_place: remember,
    });
    refresh('sessions');
    refresh('courses');
    navigate(`/teacher/session/${session.id}`, { replace: true });
  });

  return (
    <form className="form" onSubmit={start.run}>
      <div className="field">
        <strong>Where is the class?</strong>
        <Button kind="secondary" icon={LocateFixed} busy={locate.busy} onClick={() => { find.setError(''); locate.run(); }}>Use my live location</Button>
        <div className="inline-form">
          <input
            aria-label="Google Maps link or address" placeholder="Google Maps link or address" value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (address.trim()) find.run(); } }}
          />
          <Button kind="secondary" icon={Search} busy={find.busy} disabled={find.busy || !address.trim()} onClick={() => { locate.setError(''); find.run(); }}>Find</Button>
        </div>
        <ErrorText>{find.error || locate.error}</ErrorText>
        <Suspense fallback={<div className="map" />}>
          <ClassMap place={place} radius={Number(radius)} onChange={(point) => { locate.setError(''); find.setError(''); put(point, 'You placed the pin.'); }} />
        </Suspense>
        <small role="status">{hint} You can tap the map or drag the pin to move it.</small>
      </div>
      <Field label={`Class area: ${radius} m around the pin`} type="range" min="20" max="300" step="10" value={radius} onChange={(e) => setRadius(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Save this place for {course.code}, so I don&apos;t have to set it next time
      </label>
      <Field label="Closes automatically after (minutes)" type="number" min="5" max="240" required value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      <ErrorText>{start.error}</ErrorText>
      <Button type="submit" icon={Play} busy={start.busy}>Start session</Button>
    </form>
  );
}
