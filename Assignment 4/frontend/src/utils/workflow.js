// Labels and rules of the request workflow, shared by the components.
// The API enforces every rule itself; the rules here only decide which buttons to show.

export const STATUS_LABELS = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};
export const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };
export const ROLE_LABELS = { REQUESTER: 'Requester', TECHNICIAN: 'Technician', DISPATCHER: 'Dispatcher' };

/** The normal route of a request, shown as the progress strip. */
export const ROUTE = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

/** What this user can do next with this request. details = the data of GET /requests/:id */
export function availableActions(user, { request, feedback }) {
  const { status } = request;
  if (user.role === 'DISPATCHER') return status === 'OPEN' ? ['assign'] : [];
  if (user.role === 'TECHNICIAN') {
    if (request.assignedTechnicianId !== user.id) return [];
    return { ASSIGNED: ['start'], IN_PROGRESS: ['resolve'] }[status] ?? [];
  }
  if (request.requesterId !== user.id) return [];
  if (status === 'CLOSED') return feedback ? [] : ['feedback'];
  return { OPEN: ['edit', 'cancel'], RESOLVED: ['close', 'reopen'] }[status] ?? [];
}

const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const formatDate = (iso) => dateTime.format(new Date(iso));
