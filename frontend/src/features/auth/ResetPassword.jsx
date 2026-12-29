import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorText, Notice } from '../../components/Status';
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
    <div className="page">
      <section className="card narrow">
        <h2>Reset your password</h2>
        <Notice>{notice}</Notice>
        {step !== 'done' && (
          <form className="form" onSubmit={submit.run}>
            {step === 'email' ? (
              <label>
                University email
                <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
            ) : (
              <>
                <label>
                  6-digit code
                  <input
                    className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}"
                    maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.trim())}
                  />
                </label>
                <label>
                  New password
                  <input
                    type="password" autoComplete="new-password" minLength={8} required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
              </>
            )}
            <ErrorText>{submit.error}</ErrorText>
            <button className="btn primary" type="submit" disabled={submit.busy}>
              {submit.busy ? 'Please wait…' : step === 'email' ? 'Email me a code' : 'Change password'}
            </button>
          </form>
        )}
        <p className="links"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  );
}
