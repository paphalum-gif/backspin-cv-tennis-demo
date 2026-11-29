/** Renders a label; a trailing "*" (required field) is shown in red. */
export default function RequiredLabel({ text }: { text: string }) {
  const t = text.trimEnd();
  if (!t.endsWith("*")) return <>{t}</>;
  return (
    <>
      {t.slice(0, -1).trimEnd()} <span className="req" aria-hidden="true">*</span>
    </>
  );
}
