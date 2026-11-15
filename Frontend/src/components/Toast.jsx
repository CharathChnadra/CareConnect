import { useEffect, useRef } from "react";
import { CheckCircle, AlertCircle, X } from "lucide-react";
import "../styles/Feedback.css";

export default function Toast({ message, type = "success", onClose }) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => closeRef.current?.(), 4000);
    return () => clearTimeout(timer);
  }, [message, type]);
  if (!message) return null;
  const Icon = type === "success" ? CheckCircle : AlertCircle;
  return (
    <div className={`feedback-toast ${type}`} role={type === "error" ? "alert" : "status"}>
      <Icon size={20} />
      <span>{message}</span>
      <button type="button" onClick={() => closeRef.current?.()} aria-label="Close notification"><X size={18} /></button>
    </div>
  );
}
