
import { PackageOpen } from "lucide-react";
import "../styles/Feedback.css";

export default function EmptyState({
  title = "No donations found",
  message = "There are no donations to display right now.",
  action,
  onAction
}) {
  return (
    <div className="feedback-empty">
      <PackageOpen size={42} />
      <h3>{title}</h3>
      <p>{message}</p>
      {action && onAction && (
        <button onClick={onAction}>{action}</button>
      )}
    </div>
  );
}
