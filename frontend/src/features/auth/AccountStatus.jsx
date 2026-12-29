import { useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { ErrorText } from '../../components/Status';
import { getMe } from '../../lib/api';
import { useAction } from '../../lib/useAction';

const MESSAGES = {
  pending: ['Waiting for approval', 'An admin needs to confirm that you are a lecturer before you can create courses. Check back soon.'],
  rejected: ['Lecturer access not approved', 'An admin did not approve this account. Contact your department if this is a mistake.'],
  admin: ['Admin account', 'Admin accounts are managed from the admin site, not from here.'],
};

/** Shown to signed-in people who do not have access to the app's pages yet. */
export default function AccountStatus({ user }) {
  const { setUser } = useAuth();
  const [checked, setChecked] = useState(false);
  const check = useAction(async () => {
    setUser(await getMe());
    setChecked(true);
  });
  const [title, text] = MESSAGES[user.role === 'admin' ? 'admin' : user.teacher_status] ?? MESSAGES.pending;

  return (
    <div className="page">
      <section className="card narrow">
        <h2>{title}</h2>
        <p className="muted">{text}</p>
        <ErrorText>{check.error}</ErrorText>
        <div className="btn-row">
          {user.role === 'admin' ? <a className="btn primary" href="/admin/">Open admin site</a> : (
            <button className="btn primary" type="button" onClick={check.run} disabled={check.busy}>
              {check.busy ? 'Checking…' : checked ? 'Check again' : 'Check status'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
