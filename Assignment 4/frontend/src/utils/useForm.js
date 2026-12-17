import { useState } from 'react';
import { validate } from './validation';

/**
 * Local state of one form: values, field errors, server errors and the "sending" flag.
 * onSubmit(values) must return the dispatched thunk; a rejected call shows the API's messages.
 *
 *   const form = useForm({ initial: { email: '' }, rules: loginRules, onSubmit: (v) => dispatch(login(v)) });
 *   <form onSubmit={form.submit}> <input {...form.bind('email')} /> </form>
 */
export function useForm({ initial, rules, onSubmit, onSuccess }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverErrors, setServerErrors] = useState([]);
  const [sending, setSending] = useState(false);

  const set = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    // once a field has an error, re-check it while the user types
    if (errors[name]) setErrors({ ...errors, [name]: rules[name]?.(value) });
  };

  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => set(name, e.target.value),
    error: errors[name],
  });

  const submit = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const found = validate(rules, values);
    setErrors(found);
    setServerErrors([]);
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      formElement.elements.namedItem(firstWrong)?.focus?.();
      return;
    }
    setSending(true);
    const result = await onSubmit(values);
    setSending(false);
    if (result.error) setServerErrors(result.payload?.messages ?? ['Something went wrong.']);
    else onSuccess?.(result.payload);
  };

  return { values, errors, serverErrors, sending, set, bind, submit };
}
