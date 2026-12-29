import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmailCodeField, Field, PasswordField } from '../../components/Fields';
import { Button, ErrorText, Notice } from '../../components/Status';
import { confirmPasswordReset, requestPasswordReset } from '../../lib/api';
import { useAction } from '../../lib/useAction';

export default function ResetPassword() {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');

  const submit = useAction(async (event) => {
    event.preventDefault();
    if (step === 'email') {
      setNotice((await requestPasswordReset(email)).detail);
      setStep('code');
    } else {
      setNotice((await confirmPasswordReset({ email, code, password })).detail);
      setStep('done');
    }
  });

  return (
    <section className="card narrow">
      <h1>Reset your password</h1>
      <Notice>{notice}</Notice>
      {step !== 'done' && (
        <form className="form" onSubmit={submit.run}>
          {step === 'email' ? (
            <Field label="University email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          ) : (
            <>
              <EmailCodeField value={code} onChange={setCode} />
              <PasswordField label="New password" isNew value={password} onChange={(e) => setPassword(e.target.value)} />
            </>
          )}
          <ErrorText>{submit.error}</ErrorText>
          <Button type="submit" busy={submit.busy}>{step === 'email' ? 'Email me a code' : 'Change password'}</Button>
        </form>
      )}
      <p className="links"><Link to="/login">Back to sign in</Link></p>
    </section>
  );
}
