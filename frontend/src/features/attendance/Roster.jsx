import { Search } from 'lucide-react';
import { useState } from 'react';
import { Field } from '../../components/Fields';
import { Button, ErrorText, flagText, StatusBadge } from '../../components/Status';
import { markManually, reviewRecord } from '../../lib/api';
import { formatTime } from '../../lib/format';
import { useAction } from '../../lib/useAction';

const attended = (row) => ['present', 'flagged'].includes(row.status);

const FILTERS = {
  All: () => true,
  'Checked in': attended,
  'Needs review': (row) => row.status === 'flagged',
  'Not checked in': (row) => !attended(row),
};

/** Everyone expected in a session, with approve, reject and manual marking. */
export default function Roster({ sessionId, rows, onChange }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const wanted = search.trim().toLowerCase();
  const shown = rows.filter((row) => FILTERS[filter](row)
    && `${row.name} ${row.matric_or_staff_id} ${row.department}`.toLowerCase().includes(wanted));

  return (
    <>
      <div className="filters">
        <div className="search">
          <Search size={18} aria-hidden="true" />
          <input type="search" aria-label="Search students" placeholder="Name, matric number or department" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="chips">
          {Object.entries(FILTERS).map(([name, matches]) => (
            <button key={name} type="button" className="chip" aria-pressed={filter === name} onClick={() => setFilter(name)}>
              {name} <span>{rows.filter(matches).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="list">
        {shown.length === 0 && <p className="muted center pad">No students match.</p>}
        {shown.map((row) => (
          <div className="row wrap" key={row.student_id}>
            <div className="row-text">
              <strong>{row.name}</strong>
              <small>
                {[row.matric_or_staff_id || 'No matric number', row.department].filter(Boolean).join(' · ')}
                {row.marked_at && ` · ${formatTime(row.marked_at)}`}
                {row.method === 'manual' && ' · decided by lecturer'}
              </small>
              {row.flags.length > 0 && <small className="flag-text">{flagText(row.flags)}</small>}
            </div>
            <div className="row-end">
              <StatusBadge status={row.status} />
              {row.status !== 'present' && (
                <Button kind="secondary" small onClick={() => setEditing({ row, decision: 'present' })}>
                  {row.status === 'flagged' ? 'Approve' : 'Mark present'}
                </Button>
              )}
              {attended(row) && <Button kind="secondary" small onClick={() => setEditing({ row, decision: 'rejected' })}>Reject</Button>}
            </div>
            {editing?.row.student_id === row.student_id && (
              <DecisionForm key={editing.decision} sessionId={sessionId} {...editing} onClose={() => setEditing(null)} onSaved={onChange} />
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function DecisionForm({ sessionId, row, decision, onClose, onSaved }) {
  const [reason, setReason] = useState('');
  const save = useAction(async (event) => {
    event.preventDefault();
    if (row.record_id) await reviewRecord(row.record_id, { decision, reason });
    else await markManually(sessionId, { student_id: row.student_id, reason });
    onSaved();
    onClose();
  });

  return (
    <form className="form inset" onSubmit={save.run}>
      <Field
        label={`Why are you ${decision === 'present' ? 'marking this student present' : 'rejecting this student'}?`}
        required minLength={3} maxLength={300} autoFocus value={reason} onChange={(e) => setReason(e.target.value)}
      />
      <ErrorText>{save.error}</ErrorText>
      <div className="actions">
        <Button type="submit" small busy={save.busy}>Save</Button>
        <Button kind="secondary" small onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
