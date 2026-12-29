import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorText } from '../../components/Status';
import { joinSession } from '../../lib/api';
import { getDeviceId } from '../../lib/deviceId';
import { getCurrentPosition } from '../../lib/geolocation';
import { useAction } from '../../lib/useAction';

export default function StudentJoin() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  const join = useAction(async (event) => {
    event.preventDefault();
    const position = await getCurrentPosition();
    const checkIn = await joinSession({ code, device_id: getDeviceId(), ...position });
    navigate(`/student/session/${checkIn.session.id}/checkin`, { state: { checkIn, receivedAt: Date.now() } });
  });

  return (
    <div className="page">
      <section className="card narrow">
        <h2>Join session</h2>
        <p className="muted">Enter the code your lecturer is showing. We check your location to confirm you are in class.</p>
        <form className="form" onSubmit={join.run}>
          <label>
            Join code
            <input
              className="code-input" required maxLength={10} autoCapitalize="characters" autoComplete="off"
              value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
          <ErrorText>{join.error}</ErrorText>
          <div className="btn-row">
            <button className="btn primary" type="submit" disabled={join.busy}>
              {join.busy ? 'Checking your location…' : 'Continue'}
            </button>
            <Link className="btn secondary" to="/student/dashboard">Back</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
