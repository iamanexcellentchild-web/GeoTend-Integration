/** Small shared pieces for loading, error, empty and attendance states. */

export function ErrorText({ children }) {
  return children ? <p className="error-text" role="alert">{children}</p> : null;
}

export function Notice({ children }) {
  return children ? <p className="notice" role="status">{children}</p> : null;
}

/** Shows the right placeholder for a useLoad result, or its children. */
export function Loaded({ result, empty, children }) {
  if (result.loading) return <p className="muted"><span className="spinner" /> Loading…</p>;
  if (result.error && !result.data) return <ErrorText>{result.error}</ErrorText>;
  return (
    <>
      {result.stale && <p className="muted">Saved copy. It will update when you are back online.</p>}
      {Array.isArray(result.data) && result.data.length === 0 ? <div className="empty">{empty}</div> : children}
    </>
  );
}

const LABELS = {
  present: 'Present',
  flagged: 'Needs review',
  rejected: 'Rejected',
  pending: 'Not yet scanned',
  absent: 'Absent',
};

export const statusLabel = (status) => LABELS[status] ?? status;

export function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{statusLabel(status)}</span>;
}

const FLAGS = {
  low_gps_accuracy: 'Weak GPS signal',
  shared_device: 'Phone also used by another student',
  impossible_travel: 'Was too far away too recently',
};

export const flagText = (flags) => flags.map((flag) => FLAGS[flag] ?? flag).join(', ');
