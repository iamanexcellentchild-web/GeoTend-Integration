import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText } from '../../components/Status';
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
    <div className="narrow">
      <PageHead title="Check in" text="Enter the code your lecturer is showing. We check that you are in class." />
      <form className="card form" onSubmit={join.run}>
        <Field
          label="Join code" className="code-input" required maxLength={10} autoCapitalize="characters" autoComplete="off"
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <ErrorText>{join.error}</ErrorText>
        <Button type="submit" icon={MapPin} busy={join.busy}>{join.busy ? 'Checking your location…' : 'Continue'}</Button>
      </form>
    </div>
  );
}
