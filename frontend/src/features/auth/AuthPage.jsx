import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { homeFor } from '../../app/RequireAuth';
import { ErrorText, Notice } from '../../components/Status';
import { login, register, resendVerification, verifyEmail } from '../../lib/api';
import { useAction } from '../../lib/useAction';

const EMPTY = {
  first_name: '', last_name: '', email: '', matric_or_staff_id: '', role: 'student', password: '',
};

export default function AuthPage({ type }) {
  const isRegister = type === 'register';
  const { user, signIn } = useAuth();
  const from = useLocation().state?.from;
  const [form, setForm] = useState(EMPTY);
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState('');
  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    required: true,
  });

  const submit = useAction(async (event) => {
    event.preventDefault();
    if (isRegister) {
      const result = await register(form);
      setNotice(result.detail);
      setVerifying(true);
      return;
    }
    try {
      signIn(await login({ email: form.email, password: form.password }));
    } catch (error) {
      if (error.data?.code !== 'email_not_verified') throw error;
      setNotice('Your email is not verified yet. Enter the code we sent, or request a new one.');
      setVerifying(true);
    }
  });

  if (user) {
    const ownPage = from?.startsWith(`/${user.role}/`) ? from : homeFor(user);
    return <Navigate to={ownPage} replace />;
  }
  if (verifying) {
    return (
      <VerifyEmail
        email={form.email} password={form.password} firstNotice={notice}
        onBack={() => setVerifying(false)}
      />
    );
  }

  return (
    <div className="page">
      <section className="card narrow">
        <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
        <form className="form" onSubmit={submit.run}>
          {isRegister && (
            <>
              <label>First name<input autoComplete="given-name" {...field('first_name')} /></label>
              <label>Last name<input autoComplete="family-name" {...field('last_name')} /></label>
              <label>
                I am a
                <select {...field('role')}>
                  <option value="student">Student</option>
                  <option value="teacher">Lecturer</option>
                </select>
              </label>
              <label>
                {form.role === 'teacher' ? 'Staff number' : 'Matric number'}
                <input autoCapitalize="characters" autoComplete="off" {...field('matric_or_staff_id')} />
              </label>
            </>
          )}
          <label>
            University email
            <input type="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" {...field('email')} />
          </label>
          <label>
            Password
            <input
              type="password" minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'} {...field('password')}
            />
          </label>
          {isRegister && form.role === 'teacher' && (
            <p className="muted">An admin approves lecturer accounts before they can be used.</p>
          )}
          <ErrorText>{submit.error}</ErrorText>
          <button className="btn primary" type="submit" disabled={submit.busy}>
            {submit.busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="links">
          {isRegister
            ? <Link to="/login">Already have an account? Sign in</Link>
            : <><Link to="/register">Create an account</Link><Link to="/reset-password">Forgot password?</Link></>}
        </p>
      </section>
    </div>
  );
}

function VerifyEmail({ email, password, firstNotice, onBack }) {
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState(firstNotice);

  const verify = useAction(async (event) => {
    event.preventDefault();
    signIn(await verifyEmail({ email, password, code }));
  });
  const resend = useAction(async () => setNotice((await resendVerification(email)).detail));

  return (
    <div className="page">
      <section className="card narrow">
        <h2>Verify your email</h2>
        <Notice>{notice}</Notice>
        <form className="form" onSubmit={verify.run}>
          <label>
            6-digit code
            <input
              className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6}
              required autoFocus value={code} onChange={(event) => setCode(event.target.value.trim())}
            />
          </label>
          <ErrorText>{verify.error || resend.error}</ErrorText>
          <button className="btn primary" type="submit" disabled={verify.busy}>
            {verify.busy ? 'Checking…' : 'Verify and sign in'}
          </button>
          <button className="btn secondary" type="button" onClick={resend.run} disabled={resend.busy}>
            Send a new code
          </button>
          <button className="btn secondary" type="button" onClick={onBack}>Back</button>
        </form>
      </section>
    </div>
  );
}
