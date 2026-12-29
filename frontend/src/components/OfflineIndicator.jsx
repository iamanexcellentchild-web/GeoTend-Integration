import { useOnline } from '../lib/OfflineProvider';

export default function OfflineIndicator() {
  if (useOnline()) return null;
  return (
    <div className="offline-bar" role="status">
      You are offline. Saved pages still open, but attendance needs a connection.
    </div>
  );
}
