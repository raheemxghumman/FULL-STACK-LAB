import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import RequestTicket from '../components/RequestTicket';
import { Empty, Field, Loading, LoadError, Pagination } from '../components/ui';
import { fetchCategories } from '../store/categoriesSlice';
import { fetchRequests } from '../store/requestsSlice';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/workflow';

const TITLES = { REQUESTER: 'My requests', TECHNICIAN: 'My jobs', DISPATCHER: 'All requests' };
const FILTERS = ['q', 'status', 'priority', 'categoryId'];

/** The filters and the page live in the URL, so the list can be bookmarked and Back works. */
export default function RequestsPage() {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();
  const role = useSelector((s) => s.auth.user.role);
  const categories = useSelector((s) => s.categories.items);
  const { items, page, total, totalPages, status, error } = useSelector((s) => s.requests.list);

  const query = params.toString();
  const load = () => dispatch(fetchRequests(Object.fromEntries(new URLSearchParams(query))));
  useEffect(() => {
    dispatch(fetchRequests(Object.fromEntries(new URLSearchParams(query))));
  }, [dispatch, query]);
  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const change = (name, value) =>
    setParams((current) => {
      if (value) current.set(name, value);
      else current.delete(name);
      if (name !== 'page') current.delete('page'); // a new filter starts again at page 1
      return current;
    }, { replace: name === 'q' });

  const filtered = FILTERS.some((name) => params.get(name));
  const select = (name, label, options) => (
    <Field as="select" label={label} value={params.get(name) ?? ''} onChange={(e) => change(name, e.target.value)}>
      <option value="">All</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </Field>
  );

  return (
    <>
      <header className="page-head">
        <h1>{TITLES[role]}</h1>
        {role === 'REQUESTER' && <Link className="btn btn-primary" to="/requests/new">Report a fault</Link>}
      </header>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <SearchBox value={params.get('q') ?? ''} onSearch={(q) => change('q', q)} />
        {select('status', 'Status', Object.entries(STATUS_LABELS))}
        {select('priority', 'Priority', Object.entries(PRIORITY_LABELS))}
        {select('categoryId', 'Category', categories.map((c) => [c.id, c.name]))}
      </form>

      {status === 'failed' && <LoadError error={error} onRetry={load} />}
      {status === 'loading' && items.length === 0 && <Loading />}
      {status !== 'failed' && items.length > 0 && (
        <div className={status === 'loading' ? 'refreshing' : undefined}>
          <p className="muted">{total} {total === 1 ? 'request' : 'requests'}</p>
          <ul className="tickets">{items.map((r) => <RequestTicket key={r.id} request={r} />)}</ul>
          <Pagination page={page} totalPages={totalPages} onChange={(p) => change('page', p > 1 ? String(p) : '')} />
        </div>
      )}
      {status === 'ready' && items.length === 0 && (
        <Empty title={filtered ? 'No requests match these filters' : 'Nothing here yet'}>
          {(filtered || total > 0) && <button className="btn" onClick={() => setParams({})}>Clear filters</button>}
        </Empty>
      )}
    </>
  );
}

/** Waits until the user stops typing before it searches. */
function SearchBox({ value, onSearch }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return undefined;
    const timer = setTimeout(() => onSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Field label="Search titles" type="search" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />;
}
