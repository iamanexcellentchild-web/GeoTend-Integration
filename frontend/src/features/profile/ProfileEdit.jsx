import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../app/AuthProvider';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText } from '../../components/Status';
import { updateMe } from '../../lib/api';
import { useAction } from '../../lib/useAction';

export default function ProfileEdit() {
  const { user, setUser } = useAuth();
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [idNumber, setIdNumber] = useState(user.matric_or_staff_id ?? '');
  const idIsSet = Boolean(user.matric_or_staff_id);

  const save = useAction(async (event) => {
    event.preventDefault();
    const changes = { first_name: firstName, last_name: lastName };
    if (!idIsSet && idNumber) changes.matric_or_staff_id = idNumber;
    setUser(await updateMe(changes));
    toast.success('Profile updated');
  });

  return (
    <div className="narrow">
      <PageHead title="Edit profile" back="/" />
      <form className="card form" onSubmit={save.run}>
        <div className="pair">
          <Field label="First name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Field label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Field label="Email" value={user.email} disabled />
        <Field
          label={user.role === 'student' ? 'Matric number' : 'Staff number'} value={idNumber} disabled={idIsSet}
          hint={idIsSet && 'Ask an admin if this needs to change.'} onChange={(e) => setIdNumber(e.target.value)}
        />
        <ErrorText>{save.error}</ErrorText>
        <Button type="submit" busy={save.busy}>Save changes</Button>
      </form>
    </div>
  );
}
