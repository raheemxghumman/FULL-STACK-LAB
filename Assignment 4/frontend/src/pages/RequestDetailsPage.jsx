import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import ActionPanel from '../components/ActionPanel';
import { Loading, LoadError, PriorityTag, StatusTag } from '../components/ui';
import { fetchRequest } from '../store/requestsSlice';
import { formatDate, ROUTE, STATUS_LABELS } from '../utils/workflow';

export default function RequestDetailsPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { data, status, error, id: loadedId } = useSelector((s) => s.requests.details);

  useEffect(() => {
    dispatch(fetchRequest(id));
  }, [dispatch, id]);

  if (status === 'failed') {
    return (
      <>
        <LoadError error={error} onRetry={error?.status === 0 ? () => dispatch(fetchRequest(id)) : undefined} />
        <Link to="/requests">Back to the list</Link>
      </>
    );
  }
  if (!data || String(loadedId) !== id) return <Loading />;

  const { request, category, requester, assignedTechnician, history, feedback } = data;
  return (
    <>
      <Link to="/requests" className="back">← Requests</Link>
      <article className={`sheet edge-${request.status}`}>
        <header className="sheet-head">
          <span className="stub"><small>No.</small>{request.id}</span>
          <div>
            <h1>{request.title}</h1>
            <p className="inline"><StatusTag status={request.status} /> <PriorityTag priority={request.priority} /></p>
          </div>
        </header>
        <ProgressStrip status={request.status} />
        <ActionPanel details={data} />

        <div className="columns">
          <section>
            <h2>The fault</h2>
            <p className="prose">{request.description}</p>
            {request.resolutionNote && (
              <>
                <h2>{request.status === 'RESOLVED' || request.status === 'CLOSED' ? 'What was done' : 'What was done last time'}</h2>
                <p className="prose">{request.resolutionNote}</p>
              </>
            )}
            {feedback && (
              <>
                <h2>Feedback</h2>
                <p className="rating" aria-label={`${feedback.rating} out of 5`}><b>{'★'.repeat(feedback.rating)}{'☆'.repeat(5 - feedback.rating)}</b></p>
                {feedback.comment && <p className="prose">{feedback.comment}</p>}
              </>
            )}
            <h2>Details</h2>
            <dl className="facts">
              <dt>Place</dt><dd>{request.building}, {request.room}</dd>
              <dt>Category</dt><dd>{category.name}{!category.active && ' (inactive)'}</dd>
              <dt>Reported by</dt><dd>{requester.fullName}</dd>
              <dt>Technician</dt><dd>{assignedTechnician?.fullName ?? 'Not assigned'}</dd>
              <dt>Last change</dt><dd>{formatDate(request.updatedAt)}</dd>
            </dl>
          </section>
          <section>
            <h2>History</h2>
            <ol className="timeline">
              {history.map((h) => (
                <li key={h.id} className={`edge-${h.toStatus}`}>
                  <StatusTag status={h.toStatus} />
                  <span className="muted small">{h.actorName}, {formatDate(h.at)}</span>
                  {h.note && <p>{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </article>
    </>
  );
}

/** Open > Assigned > In progress > Resolved > Closed, with the current step marked. */
function ProgressStrip({ status }) {
  if (status === 'CANCELLED') return null;
  const now = ROUTE.indexOf(status);
  return (
    <ol className="progress" aria-label="Progress">
      {ROUTE.map((step, i) => (
        <li key={step} className={i < now ? 'done' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}>
          {STATUS_LABELS[step]}
        </li>
      ))}
    </ol>
  );
}
