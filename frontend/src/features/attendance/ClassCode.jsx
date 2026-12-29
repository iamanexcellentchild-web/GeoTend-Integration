import { Maximize } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useRef } from 'react';
import { Button } from '../../components/Status';
import { formatTime } from '../../lib/format';

/** What the class sees: the same code to scan or to type. */
export default function ClassCode({ session }) {
  const screen = useRef(null);
  const link = `${window.location.origin}/student/join?code=${session.code}`;
  const closesFirst = session.code_changes_at >= session.expires_at;
  return (
    <section className="card class-code" ref={screen}>
      <div className="qr-box" data-testid="qr">
        <QRCodeSVG value={link} size={320} level="M" marginSize={2} title="Class QR code" />
      </div>
      <div className="class-code-text">
        <p>Scan the QR code, or open <strong>{window.location.host}</strong> and enter</p>
        <strong className="class-code-letters">{session.code}</strong>
        <p className="muted">
          {closesFirst ? `Check-in closes at ${formatTime(session.expires_at)}` : `A new code replaces this one at ${formatTime(session.code_changes_at)}`}
        </p>
        {document.fullscreenEnabled && (
          <Button kind="secondary" icon={Maximize} className="no-fullscreen" onClick={() => screen.current.requestFullscreen()}>Full screen</Button>
        )}
      </div>
    </section>
  );
}
