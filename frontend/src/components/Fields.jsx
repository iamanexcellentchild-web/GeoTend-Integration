import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

export function Field({ label, hint, ...input }) {
  return <label>{label}<input {...input} />{hint && <small>{hint}</small>}</label>;
}

export function PasswordField({ label = 'Password', isNew, ...input }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="with-button">
        <input
          id={id} type={shown ? 'text' : 'password'} required
          minLength={isNew ? 8 : undefined} autoComplete={isNew ? 'new-password' : 'current-password'} {...input}
        />
        <button type="button" className="icon-btn" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** The 6-digit code sent by email. */
export function EmailCodeField({ onChange, ...input }) {
  return (
    <Field
      label="6-digit code" className="code-input" inputMode="numeric" autoComplete="one-time-code"
      pattern="\d{6}" maxLength={6} required onChange={(event) => onChange(event.target.value.trim())} {...input}
    />
  );
}
