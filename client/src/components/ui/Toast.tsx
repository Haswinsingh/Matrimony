import { CheckCircle2, X, XCircle } from 'lucide-react';
import { useEffect } from 'react';

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl backdrop-blur-xl shadow-xl border text-sm font-medium ${
        isSuccess
          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
          : 'bg-red-50/90 border-red-200 text-red-900'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <XCircle className="w-4 h-4 text-red-600 shrink-0" />
      )}
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close notification"
        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
