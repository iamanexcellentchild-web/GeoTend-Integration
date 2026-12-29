import { CircleStop, Download, MapPin, ScanLine, Users, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useConfirm } from '../../components/Confirm';
import { Card, CodeBox, PageHead } from '../../components/Layouts';
import { Button, ErrorText, Loaded, Spinner, statusLabel } from '../../components/Status';
import { endSession, exportSession, getSession } from '../../lib/api';
import { formatDateTime, formatTime } from '../../lib/format';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';
import Roster from './Roster';

// The camera reader is large, so it is downloaded only when opened.
const QrScanner = lazy(() => import('./QrScanner'));

/** One page for a session: live while it is open, a report once it has ended. */
export default function SessionPage() {
  const { id } = useParams();
  const confirm = useConfirm();
  const [scanning, setScanning] = useState(false);
  const page = useLoad(['session', id], () => getSession(id), {
    interval: (query) => (query.state.data?.session.is_open === false ? false : 5_000),
  });
  const reload = () => refresh('session', id);

  const end = useAction(async () => {
    if (!(await confirm({ title: 'End this session?', text: 'Students will no longer be able to check in.', action: 'End session' }))) return;
    await endSession(id);
    setScanning(false);
    refresh('sessions');
    await reload();
  });
  const save = useAction(({ course_code: code, start_time: start }) => exportSession(id, `${code}-${start.slice(0, 10)}.csv`));

  if (!page.data) return <Loaded result={page} />;
  const { session, summary, students } = page.data;
  const isOpen = session.is_open;

  return (
    <>
      <PageHead title={session.course_code} text={formatDateTime(session.start_time)} back="/teacher/dashboard">
        {isOpen ? (
          <>
            <Button icon={scanning ? X : ScanLine} onClick={() => setScanning(!scanning)}>{scanning ? 'Close scanner' : 'Scan students'}</Button>
            <Button kind="secondary" icon={CircleStop} busy={end.busy} onClick={end.run}>End session</Button>
          </>
        ) : <Button icon={Download} busy={save.busy} onClick={() => save.run(session)}>Export CSV</Button>}
      </PageHead>
      <ErrorText>{end.error || save.error}</ErrorText>

      <Card className="session-top">
        <div className="progress">
          <p><strong className="big">{summary.checked_in}</strong> of {summary.expected} checked in</p>
          <progress max={summary.expected || 1} value={summary.checked_in} aria-label="Students checked in" />
          <p className="muted with-icon">
            <MapPin size={16} aria-hidden="true" />
            {isOpen ? `Within ${session.radius_m} m · closes at ${formatTime(session.expires_at)}` : 'This session has ended'}
          </p>
        </div>
        {isOpen ? <CodeBox label="Join code" code={session.code} /> : (
          <dl className="totals">
            {['present', 'flagged', 'rejected', 'absent'].map((status) => (
              <div key={status}><dt>{statusLabel(status)}</dt><dd>{summary[status]}</dd></div>
            ))}
            <div><dt>Attendance rate</dt><dd>{summary.attendance_rate}%</dd></div>
          </dl>
        )}
      </Card>

      {scanning && isOpen && (
        <Card>
          <Suspense fallback={<p className="center muted"><Spinner /> Opening camera…</p>}>
            <QrScanner sessionId={id} onScanned={reload} />
          </Suspense>
        </Card>
      )}

      <Card title="Students" icon={Users}>
        <Loaded result={{ ...page, data: students }} empty="No students are enrolled in this course.">
          <Roster sessionId={id} rows={students} onChange={reload} />
        </Loaded>
      </Card>
    </>
  );
}
