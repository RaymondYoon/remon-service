import React, { useEffect, useState } from "react";
import { CircleCheck, CircleAlert, Info, X } from "lucide-react";
import "./Toast.css";

const ICONS = { success: CircleCheck, error: CircleAlert, info: Info };

const Toast = ({ toasts, removeToast }) => (
  <div className="toast-container" aria-live="polite">
    {toasts.map((t) => (
      <ToastItem key={t.id} toast={t} onRemove={() => removeToast(t.id)} />
    ))}
  </div>
);

const ToastItem = ({ toast, onRemove }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const hide = setTimeout(() => setExiting(true), 2700);
    const remove = setTimeout(() => onRemove(), 3000);
    return () => { clearTimeout(hide); clearTimeout(remove); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const Icon = ICONS[toast.type] || Info;

  return (
    <div role={toast.type === "error" ? "alert" : "status"} className={`toast toast--${toast.type}${exiting ? " toast--exit" : ""}`}>
      <span className="toast-icon"><Icon size={18} /></span>
      <span className="toast-msg">{toast.message}</span>
      <button type="button" className="toast-close" aria-label="닫기" onClick={() => { setExiting(true); setTimeout(onRemove, 300); }}><X size={14} /></button>
    </div>
  );
};

export default Toast;
