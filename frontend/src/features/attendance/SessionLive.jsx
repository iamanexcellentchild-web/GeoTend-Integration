import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorText, Loaded } from '../../components/Status';
import { endSession, getRoster, getSession } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import Roster from './Roster';

// Students never need the scanner, so it is downloaded only when opened.
const QrScanner = lazy(() => import('./QrScanner'));

export default function SessionLive() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const session = useLoad(() => getSession(id), [id], { interval: 30_000 });
  const roster = useLoad(() => getRoster(id), [id], { interval: 5_000 });
  const data = session.data;
  const checkedIn = roster.data?.filter((row) => ['present', 'flagged'].includes(row.status)).length ?? 0;

  const end = useAction(async () => {
    if (!window.confirm('End this session? Students will no longer be able to check in.')) return;
    await endSession(id);
    navigate(`/teacher/session/${id}/analytics`);
  });

  return (
    <div className="page">
      <Loaded result={session}>
        {data && (
          <section className="card">
            <div className="split">
              <div>
                <h2>{data.course_code}</h2>
                <p className="muted">
                  {data.is_open
                    ? `Open until ${new Date(data.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'This session has ended.'}
                  {' '}· {checkedIn} of {roster.data?.length ?? 0} checked in
                </p>
              </div>
              {data.is_open && <div className="code-box"><span className="muted">Join code</span><strong>{data.code}</strong></div>}
            </div>
            {scanning && data.is_open && (
              <Suspense fallback={<p className="muted">Opening camera…</p>}>
                <QrScanner sessionId={id} onScanned={roster.reload} />
              </Suspense>
            )}
            <ErrorText>{end.error}</ErrorText>
            <div className="btn-row">
              {data.is_open && (
                <>
                  <button className="btn primary" type="button" onClick={() => setScanning(!scanning)}>
                    {scanning ? 'Close scanner' : 'Scan student codes'}
                  </button>
                  <button className="btn secondary" type="button" onClick={end.run} disabled={end.busy}>End session</button>
                </>
              )}
              <Link className="btn secondary" to={`/teacher/session/${id}/analytics`}>Analytics</Link>
              <Link className="btn secondary" to="/teacher/dashboard">Dashboard</Link>
            </div>
          </section>
        )}
      </Loaded>
      <section className="card spaced">
        <h3>Students</h3>
        <Loaded result={roster} empty="No students are enrolled in this course.">
          <Roster sessionId={id} rows={roster.data ?? []} onChange={roster.reload} />
        </Loaded>
      </section>
    </div>
  );
}
