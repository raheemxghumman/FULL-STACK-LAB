import { Link } from 'react-router-dom';
import { formatDate } from '../utils/workflow';
import { PriorityTag, StatusTag } from './ui';

/** One request in a list, drawn like a job ticket: number stub on the left, details on the right. */
export default function RequestTicket({ request: r }) {
  return (
    <li>
      <Link className={`ticket edge-${r.status}`} to={`/requests/${r.id}`}>
        <span className="stub"><small>No.</small>{r.id}</span>
        <span className="ticket-main">
          <strong>{r.title}</strong>
          <span className="muted">{r.building}, {r.room} · {r.categoryName}</span>
          <span className="muted small">
            {r.requesterName}, {formatDate(r.createdAt)}
            {r.technicianName && ` · Technician: ${r.technicianName}`}
          </span>
        </span>
        <span className="ticket-side">
          <StatusTag status={r.status} />
          <PriorityTag priority={r.priority} />
        </span>
      </Link>
    </li>
  );
}
