"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Bill } from "@/lib/bill/bill";
import { FIELD } from "@/lib/bill/logs";
import { Copy } from "./Copy";
import { Words } from "./Words";

const CODE = "https://github.com/ojas12r/LambdaLens";
const DEMO = "/dashboard";
const RUN = "docker compose up --build";
const dollars = (n: number) => `$${n.toFixed(2)}`;

const LOOKS = [
  [
    "The bill",
    "Athena, over the AWS cost report",
    "Each function’s last hours against the same number before them. It has to grow by 50% and cost more than $1.",
  ],
  ["The logs", "CloudWatch", "Up to 50 recent errors, timeouts and run reports from that function."],
  ["The past", "Upstash Vector", "The three earlier spikes that read most like this one."],
];

/** Words that belong to a stretch of the scroll. Times are in chapters, as in path.ts. */
function Beat({
  from,
  to,
  className = "",
  children,
}: {
  from: number;
  to: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`beat ${className}`} data-from={from} data-to={to}>
      {children}
    </div>
  );
}

function Chapter({ tall, still, children }: { tall: number; still: string; children: ReactNode }) {
  return (
    <section data-chapter className="chapter" style={{ "--tall": tall } as CSSProperties}>
      <div className="stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/stills/${still}.webp`} alt="" loading="lazy" width="1600" height="1000" />
        {children}
      </div>
    </section>
  );
}

export function Landing({ bill }: { bill: Bill }) {
  const root = useRef<HTMLDivElement>(null);
  const [first] = bill.jumped;
  const dearest = bill.functions[0];

  useEffect(() => {
    const page = document.documentElement;
    // The page starts as words and stills. It becomes the scene only where that will work.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || page.classList.contains("flat")) return;
    let stop = () => {};
    let gone = false;
    page.classList.add("loading");
    import("./walk")
      .then(({ walk }) => walk(root.current!, bill, () => page.classList.remove("loading")))
      .then((end) => (gone ? end() : (stop = end)))
      .catch((error) => {
        console.warn("Showing the still version:", error);
        page.classList.remove("loading", "live");
      });
    return () => {
      gone = true;
      stop();
    };
  }, [bill]);

  return (
    <div ref={root} className="walk">
      <canvas className="world" aria-hidden="true" />
      <div className="veil" aria-hidden="true">
        <span data-load>$0.00</span>
      </div>

      <header className="bar">
        <a href="#top" className="brand">
          LambdaLens
        </a>
        <nav aria-label="Site">
          <a href="#how">How it decides</a>
          <a href={CODE}>GitHub</a>
          <a href={DEMO} className="go">
            Open the demo
          </a>
        </nav>
      </header>

      <div className="reading" aria-hidden="true">
        <span data-what />
        <b data-amount>{dollars(bill.total)}</b>
      </div>

      <main id="top">
        <Chapter tall={175} still="name">
          <h1 className="name">LambdaLens</h1>
          <Beat from={-1} to={0.62} className="open">
            <p>Finds the AWS function that is running up your bill, then reads its logs to see why.</p>
          </Beat>
          <Beat from={-1} to={0.3} className="cue">
            <p>Scroll to look closer</p>
          </Beat>
        </Chapter>

        <Chapter tall={300} still="bill">
          <Beat from={0.95} to={1.88} className="top">
            <Words text={`${bill.functions.length === 7 ? "Seven" : bill.functions.length} functions, ${bill.hours.length} hours, ${dollars(bill.total)}.`} />
            <p className="late">
              This is the bill of a sample AWS account. The higher the paper rises, the more that hour cost.
            </p>
          </Beat>
        </Chapter>

        <Chapter tall={440} still="spike">
          <Beat from={2.1} to={2.5} className="top">
            <Words text={`${bill.jumped.length === 3 ? "Three" : bill.jumped.length} of them jumped.`} />
            <p className="late">It compares the last six hours of each function with the six before.</p>
            <dl className="jumps late">
              {bill.jumped.map((j) => (
                <div key={j.name}>
                  <dt>{j.name}</dt>
                  <dd>
                    <b>+{j.percent}%</b> {dollars(j.before)} to {dollars(j.after)}
                  </dd>
                </div>
              ))}
            </dl>
          </Beat>
          <Beat from={2.56} to={2.98} className="top">
            <Words text="It picks the one that grew the most." />
            <p className="late">
              That is {bill.found}, up {first.percent}%. {dearest.name} cost more, but it was already the most
              expensive.
            </p>
          </Beat>
        </Chapter>

        <Chapter tall={440} still="logs">
          <Beat from={3.2} to={3.56} className="left">
            <Words text="Up close, every line is a log." />
            <p className="late">
              It asks CloudWatch for that function’s recent errors, timeouts and run reports. The errors are in red.
            </p>
          </Beat>
          <Beat from={3.6} to={3.99} className="left">
            <Words text="The code expected a field that wasn’t there." />
            <code className="quote late">{FIELD.replace(/^ERROR /, "")}</code>
            <p className="late">
              A language model reads the bill and the logs together. It writes the likely cause, the evidence, a fix, and
              how sure it is.
            </p>
          </Beat>
        </Chapter>

        <Chapter tall={300} still="quiet">
          <Beat from={4.24} to={4.93} className="top">
            <Words text="When nothing is wrong, it stays quiet." />
            <p className="late">
              By the last hour of this bill every function was back to its usual cost, so there is nothing to report.
            </p>
          </Beat>
        </Chapter>

        <div data-chapter className="floor">
          <section id="how">
            <h2>How it decides</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">What it looks at</th>
                  <th scope="col">Where</th>
                  <th scope="col">What it takes from there</th>
                </tr>
              </thead>
              <tbody>
                {LOOKS.map(([what, where, rule]) => (
                  <tr key={what}>
                    <th scope="row">{what}</th>
                    <td data-label="Where">{where}</td>
                    <td data-label="Takes">{rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">
              The model, Llama 3.3 70B on Groq, chooses which of these to open and in what order. LangGraph runs the loop
              until it has an answer.
            </p>
          </section>

          <section>
            <h2>The bug that cried wolf</h2>
            <dl className="record">
              <div>
                <dt>4</dt>
                <dd>
                  false alarms in the last hour of the sample bill. The local check set two hours of cost against one, so
                  steady functions looked as if they had doubled.
                </dd>
              </div>
              <div>
                <dt>{bill.lastHour}</dt>
                <dd>after the fix. Both sides now cover the same number of hours, and a test keeps it that way.</dd>
              </div>
            </dl>
          </section>

          <section>
            <h2>What it can’t do yet</h2>
            <ul className="limits">
              <li>It reports one function at a time, even when several jump together.</li>
              <li>A function with no earlier cost counts as 100% growth, so a new one always looks like a spike.</li>
              <li>Nobody has measured how often its explanations are right.</li>
              <li>The demo runs the real check on this sample bill. Its explanations were written in advance, and it doesn’t call the model.</li>
            </ul>
          </section>

          <section className="run">
            <div>
              <h2>Run it yourself</h2>
              <p>
                Starts the app and a local stand-in for AWS. The investigator also needs keys for Groq, Supabase and
                Upstash.
              </p>
            </div>
            <div className="command">
              <code>{RUN}</code>
              <Copy text={RUN} />
            </div>
          </section>

          <a href={DEMO} className="last">
            Open the demo
          </a>

          <footer>
            <span>Built by Ojas Raghav, Krishna Goyal and Keshav Agrawal</span>
            <a href={CODE}>GitHub</a>
          </footer>
        </div>
      </main>
    </div>
  );
}
