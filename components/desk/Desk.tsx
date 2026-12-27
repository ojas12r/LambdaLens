"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { check, firstJump, longest, type Bill } from "@/lib/bill/bill";
import type { AnomalyRecord } from "@/lib/types";
import { Closer } from "./Closer";
import type { Aim } from "./director";
import type { Sheet } from "./sheet";

const SPANS = [1, 2, 3, 6];
const dollars = (n: number) => `$${n.toFixed(2)}`;
export const hours = (n: number) => (n === 1 ? "hour" : `${n} hours`);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`;
const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function Desk({ bill, demo, reports }: { bill: Bill; demo: boolean; reports: AnomalyRecord[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sheet = useRef<Sheet | null>(null);
  const [now, setNow] = useState(bill.hours.length - 1);
  const [wish, setWish] = useState(6);
  const [chosen, setChosen] = useState<string | null>(null);
  const [hinted, setHinted] = useState<string | null>(null);
  const [under, setUnder] = useState<{ strip: number; hour: number } | null>(null);
  const [ready, setReady] = useState(false);

  // The longest span asked for that still has as many hours before it.
  const span = Math.min(wish, SPANS.filter((n) => n <= longest(now)).pop()!);
  const { changes, found } = useMemo(() => check(bill, now, span), [bill, now, span]);
  const start = useMemo(() => firstJump(bill), [bill]);
  const others = changes.filter((c) => c.spike && c.name !== found?.name).map((c) => c.name);
  const strip = useCallback(
    (name: string | null | undefined) => (name ? bill.functions.findIndex((f) => f.name === name) : -1),
    [bill]
  );

  const choose = useCallback((name: string | null, remember = true) => {
    setChosen(name);
    setHinted(null);
    if (remember) history.pushState(null, "", name ? `#${name}` : location.pathname);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start" });
    });
  }, []);

  // The address remembers which function is open, so the back button closes it.
  useEffect(() => {
    const read = () => {
      const name = decodeURIComponent(location.hash.slice(1));
      setChosen(bill.functions.some((f) => f.name && f.name === name) ? name : null);
    };
    read();
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, [bill]);

  const aim: Omit<Aim, "words"> = {
    now,
    span,
    found: strip(found?.name),
    chosen: strip(chosen),
    hinted: strip(hinted),
    jumped: !!changes.find((c) => c.name === chosen)?.spike,
  };
  const latest = useRef({ aim, choose });
  latest.current = { aim, choose };

  useEffect(() => {
    if (document.documentElement.classList.contains("flat")) return;
    let gone = false;
    import("./sheet")
      .then(({ openSheet }) =>
        openSheet({
          canvas: canvas.current!,
          panel: panel.current!,
          bill,
          aim: latest.current.aim,
          onChoose: (i) => bill.functions[i].name && latest.current.choose(bill.functions[i].name),
          onUnder: setUnder,
        })
      )
      .then((made) => {
        if (gone) return made.close();
        sheet.current = made;
        made.aim(latest.current.aim);
        setReady(true);
      })
      .catch((error) => {
        console.warn("Showing the page without the sheet:", error);
        document.documentElement.classList.add("flat");
      });
    return () => {
      gone = true;
      sheet.current?.close();
      sheet.current = null;
    };
  }, [bill]);
  useEffect(() => sheet.current?.aim(aim));

  const spot = under && bill.functions[under.strip]?.name ? under : null;
  const change = changes.find((c) => c.name === chosen);

  return (
    <div className={`desk ${ready ? "ready" : ""} ${chosen ? "close" : ""}`}>
      <div className="sheet" aria-hidden="true">
        <canvas ref={canvas} />
        <p className="reading">
          {spot && (
            <>
              <span>
                {bill.functions[spot.strip].name}, {bill.hours[spot.hour]}
              </span>
              <b>{spot.hour <= now ? dollars(bill.functions[spot.strip].hourly[spot.hour]) : "Not yet"}</b>
            </>
          )}
        </p>
      </div>

      <div ref={panel} className="panel">
        {change ? (
          <Closer
            key={change.name}
            change={change}
            span={span}
            now={bill.hours[now]}
            demo={demo}
            report={reports.find((r) => r.function_name === change.name)}
            heading={heading}
            onBack={() => choose(null)}
          />
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1} aria-live="polite">
              {found ? (
                <>
                  <span className="keep">{found.name}</span> is up <em>{found.percent}%</em>
                </>
              ) : (
                "Nothing to report"
              )}
            </h1>
            <p>
              {found
                ? `It cost ${dollars(found.after)} in the last ${hours(span)} and ${dollars(found.before)} in the ${hours(span)} before.`
                : `In the last ${hours(span)}, no function cost half as much again as in the ${hours(span)} before.`}
              {others.length > 0 && ` ${list(others)} jumped too, but grew less.`}
            </p>
            {found && (
              <button className="go" onClick={() => choose(found.name)}>
                Look closer
              </button>
            )}

            <form className="controls" onSubmit={(e) => e.preventDefault()}>
              <div>
                <label htmlFor="now">
                  Check at <b>{bill.hours[now]}</b>
                </label>
                <input
                  id="now"
                  type="range"
                  min={1}
                  max={bill.hours.length - 1}
                  value={now}
                  aria-valuetext={bill.hours[now]}
                  onChange={(e) => setNow(Number(e.target.value))}
                />
                <div className="ends">
                  <span>{bill.hours[1]}</span>
                  {start !== null && !(now === start && span === 1) && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setNow(start);
                        setWish(1);
                        document.getElementById("now")?.focus();
                      }}
                    >
                      Go to the first jump, {bill.hours[start]}
                    </button>
                  )}
                  <span>{bill.hours[bill.hours.length - 1]}</span>
                </div>
              </div>
              <fieldset>
                <legend>Hours to compare</legend>
                <div className="spans">
                  {SPANS.map((n) => (
                    <label key={n}>
                      <input
                        type="radio"
                        name="span"
                        checked={n === span}
                        disabled={n > longest(now)}
                        onChange={() => setWish(n)}
                      />
                      <span>{n}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </form>

            <table className="functions">
              <thead>
                <tr>
                  <th scope="col">Function</th>
                  <th scope="col">
                    <i className="key before" />
                    Before
                  </th>
                  <th scope="col">
                    <i className="key after" />
                    Last {span === 1 ? "hour" : span + " h"}
                  </th>
                  <th scope="col">Growth</th>
                </tr>
              </thead>
              <tbody>
                {bill.functions
                  .filter((f) => f.name)
                  .map((f) => {
                    const c = changes.find((x) => x.name === f.name)!;
                    return (
                      <tr
                        key={f.name}
                        className={f.name === found?.name ? "found" : c.spike ? "spike" : ""}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setHinted(f.name)}
                        onPointerLeave={() => setHinted(null)}
                        onClick={() => choose(f.name)}
                      >
                        <th scope="row">
                          <button
                            onFocus={(e) => e.target.matches(":focus-visible") && setHinted(f.name)}
                            onBlur={() => setHinted(null)}
                            onClick={(e) => {
                              e.stopPropagation();
                              choose(f.name);
                            }}
                          >
                            {f.name}
                          </button>
                        </th>
                        <td>{dollars(c.before)}</td>
                        <td>{dollars(c.after)}</td>
                        <td>{signed(c.percent)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p className="note">
              A function is reported when it grows by 50% or more and costs over $1. Only the fastest one is.
              {demo && " This runs the project’s own check, here in your browser, on a sample bill."}
            </p>

            <details className="hourly">
              <summary>Every hour as a table</summary>
              <div className="scroll" tabIndex={0} role="region" aria-label="Cost of every hour">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Function</th>
                      {bill.hours.map((h) => (
                        <th scope="col" key={h}>
                          {h}
                        </th>
                      ))}
                      <th scope="col">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bill.functions
                      .filter((f) => f.name)
                      .map((f) => (
                        <tr key={f.name}>
                          <th scope="row">{f.name}</th>
                          {f.hourly.map((c, i) => (
                            <td key={i}>{c.toFixed(2)}</td>
                          ))}
                          <td>{f.total.toFixed(2)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
