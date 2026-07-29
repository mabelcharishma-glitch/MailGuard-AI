/**
 * Renders raw email text with LIME word attributions highlighted inline.
 *
 * Words with positive weight = pushed prediction toward SPAM (red).
 * Words with negative weight = pushed prediction toward HAM (green).
 */
export default function LimeHighlight({ text, explanations }) {
  if (!text) return null;
  const weights = new Map();
  (explanations || []).forEach((e) => {
    weights.set(e.word.toLowerCase(), e.weight);
  });

  const tokens = text.split(/(\s+)/); // preserve whitespace

  return (
    <div
      data-testid="lime-highlight-container"
      className="font-mono text-sm leading-7 whitespace-pre-wrap break-words"
    >
      {tokens.map((tok, i) => {
        if (/^\s+$/.test(tok)) return <span key={i}>{tok}</span>;
        const bare = tok.replace(/[^a-zA-Z]/g, "").toLowerCase();
        const w = weights.get(bare);
        if (w == null) return <span key={i}>{tok}</span>;
        const cls = w > 0 ? "lime-spam" : "lime-ham";
        const title = `weight: ${w.toFixed(3)}`;
        return (
          <span key={i} className={cls} title={title} data-testid={`lime-word-${bare}`}>
            {tok}
          </span>
        );
      })}
    </div>
  );
}
