import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { Field, FormErrors, SubmitButton } from '../components/ui';
import { login, register } from '../store/authSlice';
import { useForm } from '../utils/useForm';
import { loginRules, registerRules } from '../utils/validation';

const DEMO = [
  ['Requester', 'ali@fixflow.test', 'Requester2026'],
  ['Technician', 'bilal@fixflow.test', 'Technician2026'],
  ['Dispatcher', 'dispatcher@fixflow.test', 'Dispatch2026'],
];

const AuthCard = ({ title, children }) => (
  <div className="auth">
    <section className="auth-intro">
      <span className="brand">FixFlow</span>
      <p>Report a campus fault, follow who is fixing it, and confirm when it works again.</p>
    </section>
    <section className="auth-form">
      <h1>{title}</h1>
      {children}
    </section>
  </div>
);

// After a successful login GuestOnly redirects, to the page the user first asked for.
export function LoginPage() {
  const dispatch = useDispatch();
  const location = useLocation();
  const message = useSelector((s) => s.auth.message);
  const form = useForm({ initial: { email: '', password: '' }, rules: loginRules, onSubmit: (v) => dispatch(login(v)) });
  return (
    <AuthCard title="Log in">
      {message && <div className="notice" role="status"><p>{message}</p></div>}
      <form onSubmit={form.submit} noValidate>
        <FormErrors messages={form.serverErrors} />
        <Field label="Email" type="email" autoComplete="email" {...form.bind('email')} />
        <Field label="Password" type="password" autoComplete="current-password" {...form.bind('password')} />
        <SubmitButton sending={form.sending}>Log in</SubmitButton>
      </form>
      <p>New here? <Link to="/register" state={location.state}>Create an account</Link></p>
      <div className="demo">
        <h2>Demo accounts</h2>
        {DEMO.map(([role, email, password]) => (
          <button key={role} type="button" className="btn" disabled={form.sending} onClick={() => dispatch(login({ email, password }))}>
            {role}
          </button>
        ))}
      </div>
    </AuthCard>
  );
}

export function RegisterPage() {
  const dispatch = useDispatch();
  const location = useLocation();
  const form = useForm({
    initial: { fullName: '', email: '', password: '' }, rules: registerRules, onSubmit: (v) => dispatch(register(v)),
  });
  return (
    <AuthCard title="Create an account">
      <form onSubmit={form.submit} noValidate>
        <FormErrors messages={form.serverErrors} />
        <Field label="Full name" autoComplete="name" {...form.bind('fullName')} />
        <Field label="Email" type="email" autoComplete="email" {...form.bind('email')} />
        <Field label="Password" type="password" autoComplete="new-password" hint="8 or more characters, with a letter and a number." {...form.bind('password')} />
        <SubmitButton sending={form.sending}>Create account</SubmitButton>
      </form>
      <p>Already registered? <Link to="/login" state={location.state}>Log in</Link></p>
    </AuthCard>
  );
}
