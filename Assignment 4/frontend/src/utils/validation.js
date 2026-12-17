// The same limits as the DTOs in the backend, so mistakes show up before the form is sent.
// Each rule returns an error message, or undefined when the value is fine.

const text = (label, min, max) => (value = '') => {
  const length = value.trim().length;
  if (length >= min && length <= max) return undefined;
  return length === 0 && min > 0 ? `Enter ${label}.` : `Use ${min}-${max} characters (now ${length}).`;
};
const email = (value = '') => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : 'Enter a valid email address.');

export const loginRules = {
  email,
  password: (value) => (value ? undefined : 'Enter your password.'),
};

export const registerRules = {
  fullName: text('your full name', 3, 80),
  email,
  password: (value = '') => {
    if (value.length < 8 || value.length > 72) return 'Use 8-72 characters.';
    return /[A-Za-z]/.test(value) && /\d/.test(value) ? undefined : 'Use at least one letter and one number.';
  },
};

export const requestRules = {
  title: text('a title', 5, 100),
  description: text('a description', 20, 1000),
  categoryId: (value) => (value ? undefined : 'Choose a category.'),
  building: text('the building', 2, 80),
  room: text('the room', 1, 30),
};

export const categoryRules = {
  name: text('a name', 3, 50),
  description: text('a description', 10, 300),
};

export const resolveRules = { resolutionNote: text('what you did', 20, 1000) };
export const reopenRules = { reason: text('a reason', 10, 500) };
export const feedbackRules = {
  rating: (value) => (value ? undefined : 'Choose a rating.'),
  comment: text('a comment', 0, 500),
};

/** Runs every rule: { title: 'Enter a title.' }. An empty object means the form is valid. */
export function validate(rules, values) {
  const errors = {};
  for (const [field, rule] of Object.entries(rules)) {
    const message = rule(values[field]);
    if (message) errors[field] = message;
  }
  return errors;
}
