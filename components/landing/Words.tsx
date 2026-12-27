import type { CSSProperties } from "react";

/** Text that arrives word by word with its beat. It is read aloud as one sentence. */
export function Words({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <h2 className="words" style={{ "--n": words.length } as CSSProperties}>
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <i key={i} style={{ "--i": i } as CSSProperties}>
            {w}{" "}
          </i>
        ))}
      </span>
    </h2>
  );
}
