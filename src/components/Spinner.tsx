/** Small inline spinner for buttons and loading states. */
export default function Spinner({ label }: { label?: string }) {
  return (
    <span className="spinner" role="status" aria-label={label ?? "Loading"} />
  );
}
