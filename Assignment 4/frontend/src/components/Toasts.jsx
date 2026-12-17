import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dismiss } from '../store/toastsSlice';

function Toast({ toast }) {
  const dispatch = useDispatch();
  useEffect(() => {
    const timer = setTimeout(() => dispatch(dismiss(toast.id)), 4500);
    return () => clearTimeout(timer);
  }, [dispatch, toast.id]);
  return (
    <div className={`toast toast-${toast.kind}`}>
      {toast.text}
      <button className="icon-btn" aria-label="Dismiss" onClick={() => dispatch(dismiss(toast.id))}>×</button>
    </div>
  );
}

export default function Toasts() {
  const toasts = useSelector((s) => s.toasts);
  return <div className="toasts" role="status">{toasts.map((t) => <Toast key={t.id} toast={t} />)}</div>;
}
