/** Small shared pieces for loading, error, empty and attendance states. */
import {
  CircleAlert, CircleCheck, CircleDashed, CircleX, CloudOff, Inbox, LoaderCircle, TriangleAlert,
} from 'lucide-react';

export const Spinner = ({ size = 18 }) => <LoaderCircle className="spin" size={size} aria-hidden="true" />;

export function LoadingScreen() {
  return <div className="boot"><img src="/logo.svg" alt="Loading GeoTend" /></div>;
}

export function ErrorText({ children }) {
  return children ? <p className="message error" role="alert"><CircleAlert size={18} />{children}</p> : null;
}

export function Notice({ children }) {
  return children ? <p className="message info" role="status"><CircleCheck size={18} />{children}</p> : null;
}

/** A button that shows a spinner and cannot be pressed twice while busy. */
export function Button({ busy, icon: Icon, kind = 'primary', small, children, className = '', ...props }) {
  const size = small ? 16 : 18;
  return (
    <button type="button" className={`btn ${kind} ${small ? 'small' : ''} ${className}`} disabled={busy} {...props}>
      {busy ? <Spinner size={size} /> : Icon && <Icon size={size} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Shows the right placeholder for a useLoad result, or its children. */
export function Loaded({ result, empty, children }) {
  if (result.loading) {
    return <div className="skeletons" role="status" aria-label="Loading"><span /><span /><span /></div>;
  }
  if (result.data === undefined) return <ErrorText>{result.error}</ErrorText>;
  return (
    <>
      <ErrorText>{result.error}</ErrorText>
      {result.stale && <p className="saved-copy"><CloudOff size={16} /> Saved copy from your last visit</p>}
      {Array.isArray(result.data) && result.data.length === 0
        ? <div className="empty"><Inbox size={28} aria-hidden="true" /><p>{empty}</p></div>
        : children}
    </>
  );
}

const STATUS = {
  present: ['Present', CircleCheck],
  flagged: ['Needs review', TriangleAlert],
  rejected: ['Rejected', CircleX],
  pending: ['Not checked in', CircleDashed],
  absent: ['Absent', CircleX],
};

export const statusLabel = (status) => STATUS[status][0];

export function StatusBadge({ status }) {
  const [label, Icon] = STATUS[status];
  return <span className={`badge ${status}`}><Icon size={14} aria-hidden="true" />{label}</span>;
}

const FLAGS = {
  low_gps_accuracy: 'Location was not exact enough',
  shared_device: 'Phone already used by another student',
  impossible_travel: 'Fake location: was too far away moments ago',
  fake_location: 'Fake location: GPS was replaced',
  copied_location: 'Exactly the same location as another student',
};

export const flagText = (flags) => flags.map((flag) => FLAGS[flag] ?? flag).join(', ');
