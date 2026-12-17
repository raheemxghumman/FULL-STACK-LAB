import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import RequestTicket from '../components/RequestTicket';
import { Empty, Loading, LoadError, Rating, WorkloadMeter } from '../components/ui';
import { fetchDashboard } from '../store/reportsSlice';
import { fetchRequests } from '../store/requestsSlice';
import { STATUS_LABELS } from '../utils/workflow';

/** Counts per status; each one opens the list with that filter. */
const StatusCounts = ({ counts }) => (
  <ul className="counts">
    {Object.entries(counts).map(([status, n]) => (
      <li key={status}>
        <Link to={`/requests?status=${status}`} className={`count edge-${status}`}><b>{n}</b>{STATUS_LABELS[status]}</Link>
      </li>
    ))}
  </ul>
);

const LATEST = {
  REQUESTER: { title: 'Your latest requests', query: { limit: 5 }, empty: 'You have not reported anything yet.' },
  TECHNICIAN: { title: 'Your latest jobs', query: { limit: 5 }, empty: 'No jobs are assigned to you.' },
  DISPATCHER: { title: 'Waiting for a technician', query: { status: 'OPEN', limit: 5 }, empty: 'Every request has a technician.' },
};

export default function DashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const { data, status, error } = useSelector((s) => s.reports.dashboard);
  const list = useSelector((s) => s.requests.list);
  const latest = LATEST[user.role];

  useEffect(() => {
    dispatch(fetchDashboard());
    dispatch(fetchRequests(latest.query));
  }, [dispatch, latest]);

  if (status === 'failed') return <LoadError error={error} onRetry={() => dispatch(fetchDashboard())} />;
  if (!data) return <Loading />;

  return (
    <>
      <header className="page-head">
        <h1>Hello, {user.fullName.split(' ')[0]}</h1>
        {user.role === 'REQUESTER' && data.canCreateMore && <Link className="btn btn-primary" to="/requests/new">Report a fault</Link>}
      </header>

      {user.role === 'REQUESTER' && (
        <p>You have {data.activeRequests} of {data.activeLimit} active requests.{!data.canCreateMore && ' Close or cancel one before you report another fault.'}</p>
      )}
      {user.role === 'TECHNICIAN' && (
        <p className="inline">Current workload <WorkloadMeter active={data.workload.activeJobs} capacity={data.workload.capacity} /> <Rating value={data.averageRating} count={data.feedbackCount} /></p>
      )}

      <StatusCounts counts={data.byStatus} />

      <section>
        <h2>{latest.title}</h2>
        {list.status === 'failed' && <LoadError error={list.error} onRetry={() => dispatch(fetchRequests(latest.query))} />}
        {list.status === 'loading' && <Loading />}
        {list.status === 'ready' && (list.items.length
          ? <ul className="tickets">{list.items.map((r) => <RequestTicket key={r.id} request={r} />)}</ul>
          : <Empty title={latest.empty} />)}
      </section>

      {user.role === 'DISPATCHER' && (
        <div className="columns">
          <section>
            <h2>Requests by category</h2>
            <CategoryBars rows={data.byCategory} />
          </section>
          <section>
            <h2>Technician workload</h2>
            <ul className="rows">
              {data.technicianWorkload.map((t) => (
                <li key={t.technicianId}>
                  <strong>{t.fullName}</strong>
                  <Rating value={t.averageRating} count={t.feedbackCount} />
                  <WorkloadMeter active={t.activeJobs} capacity={t.capacity} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

function CategoryBars({ rows }) {
  const most = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.categoryId}>
          <span>{r.name}{!r.active && <span className="muted"> (inactive)</span>}</span>
          <span className="bar"><i style={{ width: `${(r.total / most) * 100}%` }} /></span>
          <b>{r.total}</b>
        </li>
      ))}
    </ul>
  );
}
