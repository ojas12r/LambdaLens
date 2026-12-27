import dynamic from "next/dynamic";
import type { RefObject } from "react";
import type { Change } from "@/lib/bill/bill";
import { FINDINGS, SLOW_RUN } from "@/lib/bill/findings";
import { LOGS } from "@/lib/bill/logs";
import type { AnomalyRecord } from "@/lib/types";

// Only connected accounts need these.
const Ask = dynamic(() => import("./Ask").then((m) => m.Ask));
const Markdown = dynamic(() => import("./Markdown").then((m) => m.Markdown));

const dollars = (n: number) => `$${n.toFixed(2)}`;
const time = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/** One function, looked at closely: its logs, the likely cause and the fix. */
export function Closer({
  change,
  span,
  now,
  demo,
  report,
  heading,
  onBack,
}: {
  change: Change & { spike: boolean };
  span: number;
  now: string;
  demo: boolean;
  report?: AnomalyRecord;
  heading: RefObject<HTMLHeadingElement>;
  onBack: () => void;
}) {
  const { name, before, after, percent, spike } = change;
  const finding = demo && spike ? FINDINGS[name] : undefined;
  const lines = demo ? [...new Set(LOGS[name])] : [];
  const errors = lines.filter((l) => l.startsWith("ERROR")).length;
  const extra = (after - before) / span;
  const total = SLOW_RUN[SLOW_RUN.length - 1].start + SLOW_RUN[SLOW_RUN.length - 1].length;
  const last = span === 1 ? "hour" : `${span} hours`;

  return (
    <article className="closer">
      <button className="link back" onClick={onBack}>
        All functions
      </button>
      <h1 ref={heading} tabIndex={-1}>
        <span className="keep">{name}</span>
      </h1>
      <p>
        {spike ? (
          <>
            Up <em>{percent}%</em> at {now}: {dollars(after)} in the last {last}, {dollars(before)} in the {last} before.
          </>
        ) : (
          `Steady at ${now}: ${dollars(after)} in the last ${last}, ${dollars(before)} in the ${last} before.`
        )}
      </p>

      {finding && (
        <>
          <section>
            <h2>Likely cause</h2>
            <p>{finding.cause}</p>
            <p>{finding.evidence}</p>
          </section>
          <section>
            <h2>Fix</h2>
            <ol>
              {finding.fix.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ol>
          </section>
          <dl className="facts">
            <div>
              <dt>Cost of leaving it</dt>
              <dd>{dollars(extra)} more every hour, at this rate.</dd>
            </div>
            <div>
              <dt>How sure</dt>
              <dd>{finding.sure}</dd>
            </div>
          </dl>
        </>
      )}
      {!demo && (
        <section className="report">
          <h2>{report ? "Its last report" : "No report yet"}</h2>
          {report?.agent_explanation ? (
            <Markdown text={report.agent_explanation} />
          ) : (
            <p>{report ? "It is still being looked into." : "Ask below, and the model will read its bill and its logs."}</p>
          )}
        </section>
      )}

      {demo && name === "image-processor-prod" && spike && (
        <section>
          <h2>One slow run, {time(total)}</h2>
          <ol className="run-steps">
            {SLOW_RUN.map((s) => (
              <li key={s.name} className={s.late ? "late-step" : ""}>
                <span>{s.name}</span>
                <span className="track" aria-hidden="true">
                  <i style={{ left: `${(s.start / total) * 100}%`, width: `${(s.length / total) * 100}%` }} />
                </span>
                <span>
                  {time(s.length)}
                  {s.late && ", timed out"}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {demo && (
        <section>
          <h2>{errors ? "In its logs" : "No errors in its logs"}</h2>
          <ul className="lines">
            {lines.map((l) => (
              <li key={l} className={l.startsWith("ERROR") ? "error" : ""}>
                {l}
              </li>
            ))}
          </ul>
        </section>
      )}

      {demo ? (
        <p className="note">
          The bill and logs are samples{finding ? ". The cause and the fix were written in advance from those logs, not worked out live" : ""}. With your
          account connected, the model does this work.
        </p>
      ) : (
        <Ask name={name} />
      )}
    </article>
  );
}
