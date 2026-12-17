import { useEffect, useId, useRef } from 'react';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/workflow';

// Small building blocks used on every page. They only receive props; none of them reads the store.

export const StatusTag = ({ status }) => <span className={`tag status-${status}`}>{STATUS_LABELS[status]}</span>;

export const PriorityTag = ({ priority }) => (
  <span className={`priority priority-${priority}`}>{PRIORITY_LABELS[priority]} priority</span>
);

/** Label + input/select/textarea + hint + error, connected for screen readers. */
export function Field({ label, error, hint, as: Control = 'input', children, ...props }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control id={id} aria-invalid={Boolean(error)} aria-describedby={note ? `${id}-note` : undefined} {...props}>
        {children}
      </Control>
      {note && <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{note}</p>}
    </div>
  );
}

export function FormErrors({ messages }) {
  if (!messages.length) return null;
  return (
    <div className="notice notice-error" role="alert">
      {messages.map((m) => <p key={m}>{m}</p>)}
    </div>
  );
}

export const SubmitButton = ({ sending, children, className = 'btn btn-primary' }) => (
  <button className={className} disabled={sending}>{sending ? 'Please wait…' : children}</button>
);

export const Loading = ({ label = 'Loading…' }) => <p className="loading" role="status">{label}</p>;

export function LoadError({ error, onRetry }) {
  return (
    <div className="notice notice-error" role="alert">
      <p>{error?.messages?.join(' ') ?? 'This could not be loaded.'}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export const Empty = ({ title, children }) => (
  <div className="empty">
    <h3>{title}</h3>
    {children}
  </div>
);

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', ''); // the test browser has no showModal
  }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="modal-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <button className="btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {totalPages}</span>
      <button className="btn" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}

/** Three slots, one per job a technician may hold. */
export const WorkloadMeter = ({ active, capacity }) => (
  <span className="meter" role="img" aria-label={`${active} of ${capacity} jobs`}>
    {Array.from({ length: capacity }, (_, i) => <i key={i} className={i < active ? 'on' : ''} />)}
    <span>{active}/{capacity}</span>
  </span>
);

export const Rating = ({ value, count }) =>
  value === null ? <span className="muted">No ratings yet</span> : (
    <span className="rating"><b>★ {value}</b> <span className="muted">({count})</span></span>
  );
