/**
 * Renders plain-text rules (admin-editable) in the same style as Qualifications:
 * lines starting with "•", "-" or "*" become list items, the first other line is the
 * heading, and remaining lines are paragraphs.
 */
export default function RulesText({ text }: { text: string }) {
  type Block = { kind: "h3" | "p"; text: string } | { kind: "ul"; items: string[] };
  const blocks: Block[] = [];
  let sawHeading = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = line.match(/^[•\-*]\s*(.+)$/);
    if (bullet) {
      const last = blocks[blocks.length - 1];
      if (last?.kind === "ul") last.items.push(bullet[1]);
      else blocks.push({ kind: "ul", items: [bullet[1]] });
    } else if (!sawHeading && blocks.length === 0) {
      blocks.push({ kind: "h3", text: line });
      sawHeading = true;
    } else {
      blocks.push({ kind: "p", text: line });
    }
  }

  return (
    <div className="legal legal-rich">
      {blocks.map((b, i) =>
        b.kind === "ul" ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : b.kind === "h3" ? (
          <h3 key={i}>{b.text}</h3>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}
