import { Link, useParams } from 'react-router-dom';
import { ErrorText, Loaded } from '../../components/Status';
import { exportSession, getAnalytics, getRoster } from '../../lib/api';
import { useOnline } from '../../lib/OfflineProvider';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import Roster from '../attendance/Roster';

export default function SessionAnalytics() {
  const { id } = useParams();
  const online = useOnline();
  const analytics = useLoad(() => getAnalytics(id), [id], { cacheKey: `analytics:${id}` });
  const roster = useLoad(() => getRoster(id), [id], { cacheKey: `roster:${id}` });
  const data = analytics.data;
  const exporter = useAction(() => exportSession(
    id, `${data.course_code}-${data.start_time.slice(0, 10)}.csv`.replaceAll(/[^\w.-]+/g, '-'),
  ));
  const reload = () => { analytics.reload(); roster.reload(); };

  return (
    <div className="page">
      <section className="card">
        <h2>Attendance analytics</h2>
        <Loaded result={analytics}>
          {data && (
            <>
              <p className="muted">
                {data.course_code} {data.course_title} · {new Date(data.start_time).toLocaleString()}
                {data.is_open && ' · still open'}
              </p>
              <div className="stats">
                <Stat label="Present" value={data.present} />
                <Stat label="Needs review" value={data.flagged} />
                <Stat label="Absent" value={data.absent} />
                <Stat label="Rejected" value={data.rejected} />
                <Stat label="Expected" value={data.expected} />
                <Stat label="Attendance rate" value={`${data.attendance_rate}%`} />
              </div>
            </>
          )}
        </Loaded>
        <ErrorText>{exporter.error}</ErrorText>
        <div className="btn-row">
          <button className="btn primary" type="button" onClick={exporter.run} disabled={!online || !data || exporter.busy}>
            Export CSV
          </button>
          {data?.is_open && <Link className="btn secondary" to={`/teacher/session/${id}/live`}>Open live page</Link>}
          <Link className="btn secondary" to="/teacher/dashboard">Back</Link>
        </div>
      </section>
      <section className="card spaced">
        <h3>Students</h3>
        <Loaded result={roster} empty="No students are enrolled in this course.">
          <Roster sessionId={id} rows={roster.data ?? []} onChange={reload} />
        </Loaded>
      </section>
    </div>
  );
}

function Stat({ label, value }) {
  return <div className="stat"><strong>{value}</strong><span className="muted">{label}</span></div>;
}
