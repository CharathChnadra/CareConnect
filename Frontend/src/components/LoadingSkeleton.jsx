
import "../styles/Feedback.css";

export default function LoadingSkeleton({ count = 3 }) {
  return (
    <div className="feedback-grid" role="status" aria-label="Loading donations">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton-card" key={i} aria-hidden="true">
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-short" />
          <div className="skeleton-line skeleton-button" />
        </div>
      ))}
      <span className="sr-only">Loading donations...</span>
    </div>
  );
}
