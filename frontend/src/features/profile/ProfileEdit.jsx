import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../app/AuthProvider';
import { Field } from '../../components/Fields';
import { PageHead } from '../../components/Layouts';
import { Button, ErrorText, Notice } from '../../components/Status';
import { updateMe } from '../../lib/api';
import { useAction } from '../../lib/useAction';

export default function ProfileEdit() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [idNumber, setIdNumber] = useState(user.matric_or_staff_id ?? '');
  const [department, setDepartment] = useState(user.department);
  const idIsSet = Boolean(user.matric_or_staff_id);
  const isStudent = user.role === 'student';
  const unfinished = isStudent && !user.profile_complete;

  const save = useAction(async (event) => {
    event.preventDefault();
    const changes = { first_name: firstName, last_name: lastName, department };
    if (!idIsSet && idNumber) changes.matric_or_staff_id = idNumber;
    const updated = await updateMe(changes);
    setUser(updated);
    toast.success('Profile updated');
    if (unfinished && updated.profile_complete) navigate('/');
  });

  return (
    <div className="narrow">
      <PageHead title={unfinished ? 'Finish your profile' : 'Edit profile'} back={unfinished ? undefined : '/'} />
      {unfinished && <Notice>Your lecturer needs your name, matric number and department to mark you present.</Notice>}
      <form className="card form" onSubmit={save.run}>
        <div className="pair">
          <Field label="First name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Field label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Field label="Email" value={user.email} disabled />
        <Field
          label={isStudent ? 'Matric number' : 'Staff number'} required={isStudent} minLength={4} value={idNumber} disabled={idIsSet}
          hint={idIsSet && 'Ask an admin if this needs to change.'} onChange={(e) => setIdNumber(e.target.value)}
        />
        {isStudent && <Field label="Department" required maxLength={100} placeholder="Computer Engineering" value={department} onChange={(e) => setDepartment(e.target.value)} />}
        <ErrorText>{save.error}</ErrorText>
        <Button type="submit" busy={save.busy}>Save changes</Button>
      </form>
    </div>
  );
}
