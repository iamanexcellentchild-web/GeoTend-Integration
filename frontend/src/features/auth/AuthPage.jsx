import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { homeFor } from '../../app/RequireAuth';
import { EmailCodeField, Field, PasswordField } from '../../components/Fields';
import { Button, ErrorText, Notice } from '../../components/Status';
import { login, register, resendVerification, verifyEmail } from '../../lib/api';
import { useAction } from '../../lib/useAction';

const EMPTY = {
  first_name: '', last_name: '', email: '', matric_or_staff_id: '', department: '', role: 'student', password: '',
};

export default function AuthPage({ type }) {
  const isRegister = type === 'register';
  const { user, signIn } = useAuth();
  const from = useLocation().state?.from;
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState(''); // set once a code has to be entered
  const isTeacher = form.role === 'teacher';
  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    required: true,
  });

  const submit = useAction(async (event) => {
    event.preventDefault();
    if (isRegister) {
      setNotice((await register(isTeacher ? { ...form, department: undefined } : form)).detail);
      return;
    }
    try {
      signIn(await login({ email: form.email, password: form.password }));
    } catch (error) {
      if (error.data?.code !== 'email_not_verified') throw error;
      setNotice('Your email is not verified yet. Enter the code we sent, or request a new one.');
    }
  });

  if (user) {
    const ownPage = from?.startsWith(`/${user.role}/`) ? from : homeFor(user);
    return <Navigate to={ownPage} replace />;
  }
  if (notice) return <VerifyEmail form={form} notice={notice} onBack={() => setNotice('')} />;

  return (
    <section className="card narrow">
      <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
      <p className="muted">{isRegister ? 'Use your university email.' : 'Sign in to GeoTend.'}</p>
      <form className="form" onSubmit={submit.run}>
        {isRegister && (
          <>
            <div className="pair">
              <Field label="First name" autoComplete="given-name" {...field('first_name')} />
              <Field label="Last name" autoComplete="family-name" {...field('last_name')} />
            </div>
            <label>
              I am a
              <select {...field('role')}>
                <option value="student">Student</option>
                <option value="teacher">Lecturer</option>
              </select>
            </label>
            <Field
              label={isTeacher ? 'Staff number' : 'Matric number'}
              hint={isTeacher && 'An admin approves lecturer accounts before they can be used.'}
              autoCapitalize="characters" autoComplete="off" {...field('matric_or_staff_id')}
            />
            {!isTeacher && <Field label="Department" maxLength={100} placeholder="Computer Engineering" {...field('department')} />}
          </>
        )}
        <Field label="University email" type="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" {...field('email')} />
        <PasswordField isNew={isRegister} {...field('password')} />
        {isRegister && <small>We keep these details and use your location when you check in. <Link className="text-link" to="/privacy">See how we protect them</Link></small>}
        <ErrorText>{submit.error}</ErrorText>
        <Button type="submit" busy={submit.busy}>{isRegister ? 'Create account' : 'Sign in'}</Button>
      </form>
      <p className="links">
        {isRegister
          ? <Link to="/login">Already have an account? Sign in</Link>
          : <><Link to="/register">Create an account</Link><Link to="/reset-password">Forgot password?</Link></>}
      </p>
    </section>
  );
}

function VerifyEmail({ form: { email, password }, notice: firstNotice, onBack }) {
  const [notice, setNotice] = useState(firstNotice);
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const verify = useAction(async (event) => {
    event.preventDefault();
    signIn(await verifyEmail({ email, password, code }));
  });
  const resend = useAction(async () => setNotice((await resendVerification(email)).detail));

  return (
    <section className="card narrow">
      <h1>Verify your email</h1>
      <Notice>{notice}</Notice>
      <form className="form" onSubmit={verify.run}>
        <EmailCodeField autoFocus value={code} onChange={setCode} />
        <ErrorText>{verify.error || resend.error}</ErrorText>
        <Button type="submit" busy={verify.busy}>Verify and sign in</Button>
        <div className="actions">
          <Button kind="secondary" busy={resend.busy} onClick={resend.run}>Send a new code</Button>
          <Button kind="secondary" onClick={onBack}>Back</Button>
        </div>
      </form>
    </section>
  );
}
