import { ExternalLink, Hourglass, RefreshCw } from 'lucide-react';
import { useAuth } from '../../app/AuthProvider';
import { Button, ErrorText } from '../../components/Status';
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
  const check = useAction(async () => setUser(await getMe()));
  const isAdmin = user.role === 'admin';
  const [title, text] = MESSAGES[isAdmin ? 'admin' : user.teacher_status] ?? MESSAGES.pending;

  return (
    <section className="card narrow center">
      <span className="big-icon"><Hourglass size={28} aria-hidden="true" /></span>
      <h1>{title}</h1>
      <p className="muted">{text}</p>
      <ErrorText>{check.error}</ErrorText>
      {isAdmin
        ? <a className="btn primary" href="/admin/"><ExternalLink size={18} aria-hidden="true" />Open admin site</a>
        : <Button icon={RefreshCw} busy={check.busy} onClick={check.run}>Check status</Button>}
    </section>
  );
}
