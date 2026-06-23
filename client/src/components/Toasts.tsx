import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastsProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div className="toast-viewport" aria-live="polite" aria-relevant="additions text">
      {toasts.map(toast => (
        <article key={toast.id} className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">{toast.kind === 'success' ? <CheckCircle2 size={19} /> : toast.kind === 'error' ? <AlertTriangle size={19} /> : <Info size={19} />}</span>
          <div><strong>{toast.title}</strong>{toast.detail && <span>{toast.detail}</span>}</div>
          <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification"><X size={15} /></button>
        </article>
      ))}
    </div>
  );
}
