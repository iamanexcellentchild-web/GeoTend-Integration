import { useState } from 'react';
import { ErrorText, flagText, StatusBadge } from '../../components/Status';
import { markManually, reviewRecord } from '../../lib/api';
import { useAction } from '../../lib/useAction';

const attended = (row) => ['present', 'flagged'].includes(row.status);

/** Everyone expected in a session, with approve, reject and manual marking. */
export default function Roster({ sessionId, rows, onChange }) {
  const [editing, setEditing] = useState(null);
  const [reason, setReason] = useState('');
  const start = (row, decision) => { setEditing({ row, decision }); setReason(''); };

  const save = useAction(async (event) => {
    event.preventDefault();
    const { row, decision } = editing;
    if (row.record_id) await reviewRecord(row.record_id, { decision, reason });
    else await markManually(sessionId, { student_id: row.student_id, reason });
    setEditing(null);
    onChange();
  });

  return (
    <div className="list">
      {rows.map((row) => (
        <div className="list-item wrap" key={row.student_id}>
          <div>
            <strong>{row.name}</strong>
            <div className="muted">
              {row.matric_or_staff_id || 'No matric number'}
              {row.marked_at && ` · ${new Date(row.marked_at).toLocaleTimeString()}`}
              {row.method === 'manual' && ' · decided by lecturer'}
            </div>
            {row.flags.length > 0 && <div className="flag-text">{flagText(row.flags)}</div>}
          </div>
          <span className="btn-group">
            <StatusBadge status={row.status} />
            {row.status !== 'present' && (
              <button className="btn small secondary" type="button" onClick={() => start(row, 'present')}>
                {row.status === 'flagged' ? 'Approve' : 'Mark present'}
              </button>
            )}
            {attended(row) && (
              <button className="btn small secondary" type="button" onClick={() => start(row, 'rejected')}>Reject</button>
            )}
          </span>
          {editing?.row.student_id === row.student_id && (
            <form className="form full-width" onSubmit={save.run}>
              <label>
                Why are you {editing.decision === 'present' ? 'marking this student present' : 'rejecting this student'}?
                <input required minLength={3} maxLength={300} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
              <ErrorText>{save.error}</ErrorText>
              <div className="btn-group">
                <button className="btn small primary" type="submit" disabled={save.busy}>Save</button>
                <button className="btn small secondary" type="button" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
