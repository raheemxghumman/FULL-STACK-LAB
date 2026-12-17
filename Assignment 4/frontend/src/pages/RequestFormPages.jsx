import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Field, FormErrors, Loading, LoadError, SubmitButton } from '../components/ui';
import { fetchCategories } from '../store/categoriesSlice';
import { createRequest, fetchRequest, updateRequest } from '../store/requestsSlice';
import { notify } from '../store/toastsSlice';
import { useForm } from '../utils/useForm';
import { requestRules } from '../utils/validation';
import { PRIORITY_LABELS } from '../utils/workflow';

const EMPTY = { title: '', description: '', categoryId: '', building: '', room: '', priority: 'MEDIUM' };

/** The same form creates and edits a request; only the first values and the submit action differ. */
function RequestForm({ initial, currentCategory, submitLabel, cancelTo, send, doneText }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const categories = useSelector((s) => s.categories);
  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  // a request may already have a category that has been deactivated since
  const options = [...categories.items];
  if (currentCategory && !options.some((c) => c.id === currentCategory.id)) options.push(currentCategory);

  const form = useForm({
    initial, rules: requestRules,
    onSubmit: (v) => dispatch(send({ ...v, categoryId: Number(v.categoryId) })),
    onSuccess: (request) => {
      dispatch(notify(doneText));
      navigate(`/requests/${request.id}`, { replace: true });
    },
  });

  return (
    <form className="panel form" onSubmit={form.submit} noValidate>
      <FormErrors messages={form.serverErrors} />
      {categories.status === 'failed' && <LoadError error={categories.error} onRetry={() => dispatch(fetchCategories())} />}
      <Field label="Title" hint="For example: Projector not turning on" {...form.bind('title')} />
      <Field as="textarea" rows={5} label="What is wrong?" hint="20-1000 characters. Say what happens and since when." {...form.bind('description')} />
      <div className="field-row">
        <Field as="select" label="Category" {...form.bind('categoryId')}>
          <option value="">Choose…</option>
          {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Field>
        <Field as="select" label="Priority" {...form.bind('priority')}>
          {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Field>
      </div>
      <div className="field-row">
        <Field label="Building" {...form.bind('building')} />
        <Field label="Room" {...form.bind('room')} />
      </div>
      <div className="actions">
        <SubmitButton sending={form.sending}>{submitLabel}</SubmitButton>
        <Link className="btn" to={cancelTo}>Discard</Link>
      </div>
    </form>
  );
}

export const NewRequestPage = () => (
  <>
    <h1>Report a fault</h1>
    <RequestForm initial={EMPTY} submitLabel="Send request" cancelTo="/requests" send={createRequest} doneText="Request sent." />
  </>
);

export function EditRequestPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { data, status, error, id: loadedId } = useSelector((s) => s.requests.details);
  useEffect(() => {
    dispatch(fetchRequest(id));
  }, [dispatch, id]);

  if (status === 'failed') return <LoadError error={error} />;
  if (status !== 'ready' || String(loadedId) !== id) return <Loading />;
  const { request } = data;
  if (request.status !== 'OPEN') {
    return (
      <div className="notice">
        <p>Request {id} can no longer be edited, because work on it has already been arranged.</p>
        <Link to={`/requests/${id}`}>Back to the request</Link>
      </div>
    );
  }
  const initial = Object.fromEntries(Object.keys(EMPTY).map((key) => [key, request[key]]));
  return (
    <>
      <h1>Edit request {id}</h1>
      <RequestForm initial={initial} currentCategory={data.category} submitLabel="Save changes" cancelTo={`/requests/${id}`} doneText="Changes saved."
        send={(body) => updateRequest({ id, body })} />
    </>
  );
}
