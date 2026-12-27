"use client";

import { useState } from "react";
import { Markdown } from "./Markdown";

/** A question to the model about one function. Only for connected accounts. */
export function Ask({ name }: { name: string }) {
  const [question, setQuestion] = useState("Why did its cost change?");
  const [answer, setAnswer] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || state === "busy") return;
    setState("busy");
    setAnswer("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: `About the Lambda function ${name}: ${question.trim()}` }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.response) throw new Error(data.error || "No answer came back. Try again.");
      setAnswer(data.response);
      setState("idle");
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "No answer came back. Try again.");
      setState("failed");
    }
  };

  return (
    <section className="ask">
      <h2>Ask about it</h2>
      <form onSubmit={ask}>
        <input aria-label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button className="go" disabled={state === "busy"}>
          {state === "busy" ? "Reading" : "Ask"}
        </button>
      </form>
      <div aria-live="polite" className={state === "failed" ? "error" : ""}>
        {state === "busy" && <p>Reading the bill and the logs. This can take a minute.</p>}
        {answer && <Markdown text={answer} />}
      </div>
    </section>
  );
}
