export function LoadingState({ label = "Pulling the site book…" }: { label?: string }) {
  return (
    <div className="banner" role="status" aria-live="polite">
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="banner error" role="alert">
      <div>{message}</div>
      {onRetry ? (
        <button className="btn ghost" type="button" onClick={onRetry} style={{ marginTop: 10 }}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="banner">
      <strong>{title}</strong>
      <p className="muted" style={{ margin: "6px 0 0" }}>
        {body}
      </p>
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}
