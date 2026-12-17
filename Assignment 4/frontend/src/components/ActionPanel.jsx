import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchTechnicians } from '../store/reportsSlice';
import { runAction } from '../store/requestsSlice';
import { notify } from '../store/toastsSlice';
import { useForm } from '../utils/useForm';
import { feedbackRules, reopenRules, resolveRules } from '../utils/validation';
import { availableActions } from '../utils/workflow';
import { Field, FormErrors, Loading, LoadError, Modal, Rating, SubmitButton, WorkloadMeter } from './ui';

const BUTTONS = {
  assign: 'Assign a technician',
  start: 'Start work',
  resolve: 'Mark as resolved',
  close: 'Confirm it is fixed',
  reopen: 'Reopen',
  cancel: 'Cancel request',
  feedback: 'Give feedback',
};

/** The next steps for the logged-in user. Steps that need more input open a dialog. */
export default function ActionPanel({ details }) {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const { request } = details;
  const actions = availableActions(user, details);
  const close = () => setDialog(null);

  const runNow = async (action) => {
    setBusy(true);
    const result = await dispatch(runAction({ id: request.id, action }));
    setBusy(false);
    close();
    if (result.error) dispatch(notify(result.payload.messages.join(' '), 'error'));
  };

  const choose = (action) => (action === 'start' || action === 'close' ? runNow(action) : setDialog(action));

  return (
    <>
      {actions.length > 0 && (
        <div className="actions">
          {actions.map((action, i) =>
            action === 'edit' ? (
              <Link key={action} className="btn btn-primary" to={`/requests/${request.id}/edit`}>Edit</Link>
            ) : (
              <button key={action} className={i === 0 ? 'btn btn-primary' : 'btn'} disabled={busy} onClick={() => choose(action)}>
                {BUTTONS[action]}
              </button>
            ),
          )}
        </div>
      )}
      {dialog === 'assign' && <AssignDialog request={request} onClose={close} />}
      {dialog === 'resolve' && (
        <NoteDialog id={request.id} action="resolve" field="resolutionNote" rules={resolveRules} onClose={close}
          title="Mark as resolved" label="What did you do to fix it?" hint="20-1000 characters. The requester will read this." />
      )}
      {dialog === 'reopen' && (
        <NoteDialog id={request.id} action="reopen" field="reason" rules={reopenRules} onClose={close}
          title="Reopen this request" label="What is still wrong?" hint="10-500 characters. The request goes back to the dispatcher." />
      )}
      {dialog === 'feedback' && <FeedbackDialog id={request.id} onClose={close} />}
      {dialog === 'cancel' && (
        <Modal title="Cancel this request?" onClose={close}>
          <p>A cancelled request cannot be opened again. You can always report the fault as a new request.</p>
          <div className="actions">
            <button className="btn btn-danger" disabled={busy} onClick={() => runNow('cancel')}>Cancel request</button>
            <button className="btn" onClick={close}>Keep it</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function NoteDialog({ id, action, field, rules, title, label, hint, onClose }) {
  const dispatch = useDispatch();
  const form = useForm({
    initial: { [field]: '' }, rules, onSuccess: onClose,
    onSubmit: (body) => dispatch(runAction({ id, action, body })),
  });
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormErrors messages={form.serverErrors} />
        <Field as="textarea" rows={5} label={label} hint={hint} {...form.bind(field)} />
        <div className="actions"><SubmitButton sending={form.sending}>{title}</SubmitButton></div>
      </form>
    </Modal>
  );
}

function FeedbackDialog({ id, onClose }) {
  const dispatch = useDispatch();
  const form = useForm({
    initial: { rating: 0, comment: '' }, rules: feedbackRules, onSuccess: onClose,
    onSubmit: ({ rating, comment }) =>
      dispatch(runAction({ id, action: 'feedback', body: { rating, ...(comment.trim() && { comment }) } })),
  });
  return (
    <Modal title="How did it go?" onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormErrors messages={form.serverErrors} />
        <fieldset className="stars">
          <legend>Rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={n <= form.values.rating ? 'on' : ''}>
              <input type="radio" name="rating" value={n} checked={form.values.rating === n} onChange={() => form.set('rating', n)}
                aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} />★
            </label>
          ))}
        </fieldset>
        {form.errors.rating && <p className="field-error">{form.errors.rating}</p>}
        <Field as="textarea" rows={3} label="Comment (optional)" {...form.bind('comment')} />
        <div className="actions"><SubmitButton sending={form.sending}>Send feedback</SubmitButton></div>
      </form>
    </Modal>
  );
}

/** Technicians who support the category, least busy first. Full ones are shown but cannot be chosen. */
function AssignDialog({ request, onClose }) {
  const dispatch = useDispatch();
  const { data, status, error } = useSelector((s) => s.reports.technicians);
  useEffect(() => {
    dispatch(fetchTechnicians());
  }, [dispatch]);

  const suitable = (data ?? [])
    .filter((t) => t.supportedCategoryIds.includes(request.categoryId))
    .sort((a, b) => a.activeJobs - b.activeJobs);
  const form = useForm({
    initial: { technicianId: '' }, onSuccess: onClose,
    rules: { technicianId: (v) => (v ? undefined : 'Choose a technician.') },
    onSubmit: (body) => dispatch(runAction({ id: request.id, action: 'assign', body })),
  });

  return (
    <Modal title="Assign a technician" onClose={onClose}>
      {status === 'failed' && <LoadError error={error} onRetry={() => dispatch(fetchTechnicians())} />}
      {!data && status !== 'failed' && <Loading />}
      {data && suitable.length === 0 && <p>No technician supports this category.</p>}
      {suitable.length > 0 && (
        <form onSubmit={form.submit} noValidate>
          <FormErrors messages={form.serverErrors} />
          <fieldset className="choices">
            <legend>Technicians who handle this category</legend>
            {suitable.map((t) => (
              <label key={t.technicianId} className={t.available === 0 ? 'choice disabled' : 'choice'}>
                <input type="radio" name="technicianId" disabled={t.available === 0}
                  checked={form.values.technicianId === t.technicianId} onChange={() => form.set('technicianId', t.technicianId)} />
                <span><strong>{t.fullName}</strong><Rating value={t.averageRating} count={t.feedbackCount} /></span>
                <WorkloadMeter active={t.activeJobs} capacity={t.capacity} />
              </label>
            ))}
          </fieldset>
          {form.errors.technicianId && <p className="field-error">{form.errors.technicianId}</p>}
          <div className="actions"><SubmitButton sending={form.sending}>Assign</SubmitButton></div>
        </form>
      )}
    </Modal>
  );
}
