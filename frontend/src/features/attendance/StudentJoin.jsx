import { CircleCheck, MapPin, ScanLine, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText, Spinner } from '../../components/Status';
import { joinSession } from '../../lib/api';
import { getCurrentPosition, getDeviceId, isLocationReplaced } from '../../lib/device';
import { useAction } from '../../lib/useAction';
import { refresh } from '../../lib/useLoad';

// The camera reader is large, so it is downloaded only when opened.
const QrScanner = lazy(() => import('./QrScanner'));

/** Check in with the class code, scanned or typed, and the phone's location. */
export default function StudentJoin() {
  const [query] = useSearchParams(); // the class QR code is a link to this page
  const [code, setCode] = useState((query.get('code') ?? '').toUpperCase());
  const [scanning, setScanning] = useState(false);
  const [session, setSession] = useState(null); // set once checked in

  const join = useAction(async (value) => {
    const position = await getCurrentPosition();
    const result = await joinSession({ code: value, device_id: getDeviceId(), tampered: isLocationReplaced(), ...position });
    setSession(result.session);
    ['history', 'sessions'].forEach((key) => refresh(key));
  });
  const onScan = (value) => {
    setCode(value);
    setScanning(false);
    join.run(value);
  };

  if (session) {
    return (
      <section className="card narrow center" role="status">
        <span className="big-icon"><CircleCheck size={32} aria-hidden="true" /></span>
        <h1>You are checked in</h1>
        <p className="muted">
          {session.course_code} · Your attendance has been recorded.
        </p>
        <Link className="btn primary" to="/student/history">View history</Link>
      </section>
    );
  }
  return (
    <div className="narrow">
      <PageHead title="Check in" text="Scan or type the code your lecturer is showing. Use your own phone: each one can check in one student." />
      <section className="card form">
        {scanning && <Suspense fallback={<p className="center muted"><Spinner /> Opening camera…</p>}><QrScanner onCode={onScan} /></Suspense>}
        <Button kind="secondary" icon={scanning ? X : ScanLine} disabled={join.busy} onClick={() => setScanning(!scanning)}>
          {scanning ? 'Close scanner' : 'Scan QR code'}
        </Button>
        <form className="form" onSubmit={(event) => { event.preventDefault(); join.run(code); }}>
          <Field
            label="Class code" className="code-input" required maxLength={10} autoCapitalize="characters" autoComplete="off"
            value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <ErrorText>{join.error}</ErrorText>
          <Button type="submit" icon={MapPin} busy={join.busy}>{join.busy ? 'Checking your location…' : 'Check in'}</Button>
          <small>We use your location to check that you are in class, and erase it after 30 days. <Link className="text-link" to="/privacy">Your privacy</Link></small>
        </form>
      </section>
    </div>
  );
}
