import { Card, PageHead, Row } from '../../components/Layouts';
import { Loaded, StatusBadge } from '../../components/Status';
import { getHistory } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { useLoad } from '../../lib/useLoad';

export default function StudentHistory() {
  const history = useLoad(['history'], getHistory, { saved: true });
  // Sessions still open are not counted until they are decided.
  const decided = history.data?.filter((row) => row.status !== 'pending') ?? [];
  const attended = decided.filter((row) => ['present', 'flagged'].includes(row.status)).length;

  return (
    <>
      <PageHead title="Attendance history" text={decided.length > 0 && `You attended ${attended} of ${decided.length} sessions (${Math.round((attended / decided.length) * 100)}%).`} />
      <Card>
        <Loaded result={history} empty="No sessions yet.">
          <div className="list">
            {history.data?.map((row) => (
              <Row key={row.session_id} title={`${row.course_code} ${row.course_title}`} detail={formatDateTime(row.start_time)}>
                <StatusBadge status={row.status} />
              </Row>
            ))}
          </div>
        </Loaded>
      </Card>
    </>
  );
}
