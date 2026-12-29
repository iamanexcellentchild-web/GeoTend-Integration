import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ErrorText, StatusBadge } from '../../components/Status';
import { getMyCheckIn, renewQr } from '../../lib/api';
import { getDeviceId } from '../../lib/deviceId';
import { getCurrentPosition } from '../../lib/geolocation';

const RENEW_BEFORE_MS = 10_000; // time to get a new GPS fix before the old code dies
const RETRY_MS = 15_000;
const POLL_MS = 3_000;
const FINAL = ['present', 'flagged'];

/** Shows a QR code that is replaced, with a new location check, before it expires. */
export default function StudentCheckin() {
  const { id } = useParams();
  const { state } = useLocation();
  const [qr, setQr] = useState(null); // { token, expiresAt }
  const [status, setStatus] = useState('pending');
  const [course, setCourse] = useState(state?.checkIn.session.course_code ?? '');
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const [attempts, setAttempts] = useState(0); // restarts the timer even if the error is the same
  const [now, setNow] = useState(Date.now);
  const renewing = useRef(false);
  const done = closed || FINAL.includes(status);

  const accept = useCallback((checkIn, receivedAt) => {
    setStatus(checkIn.status);
    setCourse(checkIn.session.course_code);
    setQr(checkIn.qr_token && { token: checkIn.qr_token, expiresAt: receivedAt + checkIn.expires_in * 1000 });
    setError('');
  }, []);

  const renew = useCallback(async () => {
    if (renewing.current) return;
    renewing.current = true;
    try {
      const position = await getCurrentPosition();
      const sentAt = Date.now(); // count from before the request, so we never show a dead code
      accept(await renewQr(id, { device_id: getDeviceId(), ...position }), sentAt);
    } catch (problem) {
      setError(problem.message);
      if (problem.status === 403) setQr(null);
      if (problem.status === 404 || problem.status === 409) setClosed(true);
    } finally {
      renewing.current = false;
      setAttempts((count) => count + 1);
    }
  }, [id, accept]);

  // Use the code from the join page if it is still good, otherwise get one.
  useEffect(() => {
    const age = Date.now() - (state?.receivedAt ?? 0);
    if (state && age < RENEW_BEFORE_MS) accept(state.checkIn, state.receivedAt);
    else renew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (done) return undefined;
    const wait = qr ? Math.max(0, qr.expiresAt - RENEW_BEFORE_MS - Date.now()) : RETRY_MS;
    const timer = setTimeout(renew, error ? RETRY_MS : wait);
    return () => clearTimeout(timer);
  }, [qr, error, attempts, done, renew]);

  useEffect(() => {
    if (done) return undefined;
    const clock = setInterval(() => setNow(Date.now()), 500);
    const poll = setInterval(async () => {
      try {
        const mine = await getMyCheckIn(id);
        if (FINAL.includes(mine.status)) setStatus(mine.status);
        else if (!mine.is_open) setClosed(true);
      } catch {
        // A missed poll is harmless; the next one is seconds away.
      }
    }, POLL_MS);
    return () => { clearInterval(clock); clearInterval(poll); };
  }, [id, done]);

  const secondsLeft = qr ? Math.max(0, Math.ceil((qr.expiresAt - now) / 1000)) : 0;

  return (
    <div className="page">
      <section className="card narrow center">
        <h2>{course || 'Attendance'} check-in</h2>
        {FINAL.includes(status) ? (
          <div className="scan-result present" role="status">
            <strong>You are checked in</strong>
            <span>{status === 'flagged' ? 'Your lecturer will review this check-in.' : 'Your attendance has been recorded.'}</span>
          </div>
        ) : closed ? (
          <ErrorText>{error || 'This session has ended.'}</ErrorText>
        ) : (
          <>
            <p className="muted">Show this code to your lecturer. It changes automatically, so screenshots stop working.</p>
            {qr && secondsLeft > 0 ? (
              <>
                <div className="qr-box" data-testid="qr">
                  <QRCodeSVG value={qr.token} size={260} level="M" marginSize={3} title="Your check-in code" />
                </div>
                <p className="muted">New code in about {Math.max(1, secondsLeft - RENEW_BEFORE_MS / 1000)} s</p>
              </>
            ) : <p className="muted"><span className="spinner" /> Checking your location…</p>}
            <ErrorText>{error}</ErrorText>
            {error && <button className="btn secondary" type="button" onClick={renew}>Try again now</button>}
          </>
        )}
        <div className="btn-row centered">
          {done && FINAL.includes(status) && <StatusBadge status={status} />}
          <Link className="btn secondary" to="/student/history">View history</Link>
          <Link className="btn secondary" to="/student/dashboard">Dashboard</Link>
        </div>
      </section>
    </div>
  );
}
