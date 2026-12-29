import { useEffect, useRef, useState } from 'react';
import Scanner from 'qr-scanner';
import { ErrorText, flagText } from '../../components/Status';
import { scanStudent } from '../../lib/api';

const MAX_SCAN_PX = 800;

/** Read the whole picture. The library's default ignores its outer third,
 * so a phone held close to the camera would never be read. */
function wholeFrame({ videoWidth: width, videoHeight: height }) {
  const scale = Math.min(1, MAX_SCAN_PX / Math.max(width, height));
  return {
    x: 0, y: 0, width, height,
    downScaledWidth: Math.round(width * scale), downScaledHeight: Math.round(height * scale),
  };
}

/** Camera view that checks in one student per QR code it reads. */
export default function QrScanner({ sessionId, onScanned }) {
  const video = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const notify = useRef(onScanned);
  notify.current = onScanned;

  useEffect(() => {
    let busy = false;
    let lastToken = '';

    async function handle({ data: token }) {
      if (busy || token === lastToken) return;
      busy = true;
      lastToken = token;
      try {
        const student = await scanStudent(sessionId, token);
        setResult({ ok: true, ...student });
        navigator.vibrate?.(80);
        notify.current();
      } catch (error) {
        setResult({ ok: false, message: error.message });
        navigator.vibrate?.([60, 60, 60]);
        // Allow the same code again if the request never arrived.
        if (error.isNetwork) setTimeout(() => { lastToken = ''; }, 2000);
      } finally {
        busy = false;
      }
    }

    const scanner = new Scanner(video.current, handle, {
      preferredCamera: 'environment',
      calculateScanRegion: wholeFrame,
      maxScansPerSecond: 8,
      returnDetailedScanResult: true,
    });
    scanner.start().catch(() => {
      setCameraError('The camera could not start. Allow camera access for this site, then open the scanner again.');
    });
    return () => scanner.destroy();
  }, [sessionId]);

  return (
    <div className="scanner">
      <ErrorText>{cameraError}</ErrorText>
      <video ref={video} muted playsInline hidden={Boolean(cameraError)} />
      <div aria-live="assertive">
        {result && (result.ok ? (
          <div className={`scan-result ${result.status}`}>
            <strong>{result.name}</strong>
            <span>{result.matric_or_staff_id}</span>
            <span>
              {result.status === 'flagged' ? `Check this one: ${flagText(result.flags)}` : 'Checked in. Is this the right person?'}
            </span>
          </div>
        ) : <div className="scan-result rejected"><strong>Not checked in</strong><span>{result.message}</span></div>)}
      </div>
    </div>
  );
}
