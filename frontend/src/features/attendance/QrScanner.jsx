import Scanner from 'qr-scanner';
import { useEffect, useRef, useState } from 'react';
import { ErrorText } from '../../components/Status';

const MAX_SCAN_PX = 800;

/** Read the whole picture. The library's default ignores its outer third. */
function wholeFrame({ videoWidth: width, videoHeight: height }) {
  const scale = Math.min(1, MAX_SCAN_PX / Math.max(width, height));
  return {
    x: 0, y: 0, width, height,
    downScaledWidth: Math.round(width * scale), downScaledHeight: Math.round(height * scale),
  };
}

/** Get the class code out of a scanned QR code, or null if it is another kind. */
function classCode(text) {
  try {
    const url = new URL(text);
    return url.pathname === '/student/join' ? url.searchParams.get('code') : null;
  } catch {
    return null;
  }
}

/** Camera view that reads the class code once. */
export default function QrScanner({ onCode }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  const report = useRef(onCode);
  report.current = onCode;

  useEffect(() => {
    let found = false;
    const scanner = new Scanner(video.current, ({ data }) => {
      const code = classCode(data);
      if (!code) setError('That is not a GeoTend class code.');
      if (!code || found) return;
      found = true;
      navigator.vibrate?.(80);
      report.current(code);
    }, { preferredCamera: 'environment', calculateScanRegion: wholeFrame, maxScansPerSecond: 8, returnDetailedScanResult: true });
    scanner.start().catch(() => setError('The camera could not start. Allow camera access, or type the code instead.'));
    return () => scanner.destroy();
  }, []);

  return (
    <div className="scanner">
      <video ref={video} muted playsInline />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
