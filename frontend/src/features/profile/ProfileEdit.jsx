import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { ErrorText, Notice } from '../../components/Status';
import { updateMe } from '../../lib/api';
import { useAction } from '../../lib/useAction';

export default function ProfileEdit() {
  const { user, setUser } = useAuth();
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [idNumber, setIdNumber] = useState(user.matric_or_staff_id ?? '');
  const [saved, setSaved] = useState(false);
  const idIsSet = Boolean(user.matric_or_staff_id);

  const save = useAction(async (event) => {
    event.preventDefault();
    setSaved(false);
    const changes = { first_name: firstName, last_name: lastName };
    if (!idIsSet && idNumber) changes.matric_or_staff_id = idNumber;
    setUser(await updateMe(changes));
    setSaved(true);
  });

  return (
    <div className="page">
      <section className="card narrow">
        <h2>Edit profile</h2>
        <form className="form" onSubmit={save.run}>
          <label>First name<input required value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label>
          <label>Last name<input value={lastName} onChange={(e) => setLastName(e.target.value)} /></label>
          <label>Email<input value={user.email} disabled /></label>
          <label>
            {user.role === 'student' ? 'Matric number' : 'Staff number'}
            <input value={idNumber} disabled={idIsSet} onChange={(e) => setIdNumber(e.target.value)} />
          </label>
          <ErrorText>{save.error}</ErrorText>
          {saved && <Notice>Profile updated.</Notice>}
          <div className="btn-row">
            <button className="btn primary" type="submit" disabled={save.busy}>
              {save.busy ? 'Saving…' : 'Save changes'}
            </button>
            <Link className="btn secondary" to="/">Back</Link>
          </div>
        </form>
      </section>
    </div>
  );
}
