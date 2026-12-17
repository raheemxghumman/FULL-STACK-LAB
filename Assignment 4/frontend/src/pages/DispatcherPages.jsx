import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Field, FormErrors, Loading, LoadError, Modal, Rating, SubmitButton, WorkloadMeter } from '../components/ui';
import { createCategory, fetchCategories, updateCategory } from '../store/categoriesSlice';
import { fetchTechnicians } from '../store/reportsSlice';
import { notify } from '../store/toastsSlice';
import { useForm } from '../utils/useForm';
import { categoryRules } from '../utils/validation';

export function CategoriesPage() {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((s) => s.categories);
  const [editing, setEditing] = useState(null); // null | 'new' | a category
  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const toggle = async (category) => {
    const result = await dispatch(updateCategory({ id: category.id, body: { active: !category.active } }));
    dispatch(result.error
      ? notify(result.payload.messages.join(' '), 'error')
      : notify(`${category.name} ${category.active ? 'deactivated' : 'activated'}.`));
  };

  if (status === 'failed') return <LoadError error={error} onRetry={() => dispatch(fetchCategories())} />;
  return (
    <>
      <header className="page-head">
        <h1>Categories</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>Add a category</button>
      </header>
      <p>An inactive category cannot be chosen for new requests. Its old requests stay in the system.</p>
      {items.length === 0 ? <Loading /> : (
        <ul className="rows panel">
          {items.map((c) => (
            <li key={c.id} className={c.active ? undefined : 'inactive'}>
              <span className="grow"><strong>{c.name}</strong>{!c.active && <span className="muted"> (inactive)</span>}<br /><span className="muted">{c.description}</span></span>
              <button className="btn" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>Edit</button>
              <button className="btn" aria-label={`${c.active ? 'Deactivate' : 'Activate'} ${c.name}`} onClick={() => toggle(c)}>
                {c.active ? 'Deactivate' : 'Activate'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && <CategoryDialog category={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CategoryDialog({ category, onClose }) {
  const dispatch = useDispatch();
  const form = useForm({
    initial: { name: category?.name ?? '', description: category?.description ?? '' },
    rules: categoryRules,
    onSubmit: (body) => dispatch(category ? updateCategory({ id: category.id, body }) : createCategory(body)),
    onSuccess: (saved) => {
      dispatch(notify(`${saved.name} saved.`));
      onClose();
    },
  });
  return (
    <Modal title={category ? `Edit ${category.name}` : 'Add a category'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormErrors messages={form.serverErrors} />
        <Field label="Name" {...form.bind('name')} />
        <Field as="textarea" rows={3} label="Description" {...form.bind('description')} />
        <div className="actions"><SubmitButton sending={form.sending}>Save category</SubmitButton></div>
      </form>
    </Modal>
  );
}

export function TechniciansPage() {
  const dispatch = useDispatch();
  const { data, status, error } = useSelector((s) => s.reports.technicians);
  const categories = useSelector((s) => s.categories.items);
  useEffect(() => {
    dispatch(fetchTechnicians());
    dispatch(fetchCategories());
  }, [dispatch]);

  if (status === 'failed') return <LoadError error={error} onRetry={() => dispatch(fetchTechnicians())} />;
  if (!data) return <Loading />;
  const nameOf = (id) => categories.find((c) => c.id === id)?.name;
  return (
    <>
      <h1>Technicians</h1>
      <div className="panel table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Categories</th><th>Workload</th><th className="num">Resolved jobs</th><th>Rating</th></tr></thead>
          <tbody>
            {data.map((t) => (
              <tr key={t.technicianId}>
                <td><strong>{t.fullName}</strong></td>
                <td>{t.supportedCategoryIds.map(nameOf).filter(Boolean).join(', ')}</td>
                <td><WorkloadMeter active={t.activeJobs} capacity={t.capacity} /></td>
                <td className="num">{t.resolvedJobs}</td>
                <td><Rating value={t.averageRating} count={t.feedbackCount} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
