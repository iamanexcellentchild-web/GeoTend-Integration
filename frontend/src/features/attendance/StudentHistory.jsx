import { Link } from 'react-router-dom';
import { Loaded, StatusBadge } from '../../components/Status';
import { getHistory } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';

export default function StudentHistory() {
  const history = useLoad(getHistory, [], { cacheKey: 'history' });

  return (
    <div className="page">
      <section className="card">
        <h2>Attendance history</h2>
        <Loaded result={history} empty="No sessions yet.">
          <div className="list">
            {history.data?.map((row) => (
              <div className="list-item" key={row.session_id}>
                <span>
                  <strong>{row.course_code}</strong> {row.course_title}<br />
                  <span className="muted">{new Date(row.start_time).toLocaleString()}</span>
                </span>
                <StatusBadge status={row.status} />
              </div>
            ))}
          </div>
        </Loaded>
        <div className="btn-row"><Link className="btn primary" to="/student/dashboard">Back to dashboard</Link></div>
      </section>
    </div>
  );
}
