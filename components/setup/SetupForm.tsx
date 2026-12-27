"use client";

import { useState } from "react";

const REGIONS = [
  "us-east-1",
  "us-east-2",
  "us-west-1",
  "us-west-2",
  "eu-west-1",
  "eu-central-1",
  "ap-south-1",
  "ap-southeast-1",
  "ap-northeast-1",
];
type Provider = "aws" | "vercel";

export function SetupForm() {
  const [provider, setProvider] = useState<Provider>("aws");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { provider: chosen, ...fields } = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const credentials = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()]));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: chosen, credentials }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "That did not work. Try again.");
      location.assign("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work. Try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={connect}>
      <h1>Connect an account</h1>
      <p>
        Your keys stay in HTTP-only cookies in this browser for a week, or until you disconnect. They are not encrypted,
        so use a key that can only read.
      </p>
      <fieldset>
        <legend>Where your functions run</legend>
        <div className="spans">
          {(["aws", "vercel"] as const).map((p) => (
            <label key={p}>
              <input
                type="radio"
                name="provider"
                value={p}
                checked={provider === p}
                onChange={() => {
                  setProvider(p);
                  setError("");
                }}
              />
              <span>{p === "aws" ? "AWS" : "Vercel"}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {provider === "aws" ? (
        <div className="fields" key="aws">
          <label>
            Access key ID
            <input name="accessKeyId" required autoComplete="off" spellCheck={false} placeholder="AKIA…" />
          </label>
          <label>
            Secret access key
            <input name="secretAccessKey" type="password" required autoComplete="off" />
          </label>
          <label>
            Region
            <select name="region" defaultValue="us-east-1">
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="fields" key="vercel">
          <label>
            API token
            <input name="apiToken" type="password" required autoComplete="off" />
          </label>
          <label>
            Team ID, if you have one
            <input name="teamId" autoComplete="off" spellCheck={false} placeholder="team_…" />
          </label>
          <p>
            Make a token at <a href="https://vercel.com/account/tokens">vercel.com/account/tokens</a>. Vercel usage is not
            read yet, so the page will be empty for now.
          </p>
        </div>
      )}

      <p role="alert" className="error">
        {error}
      </p>
      <button className="go" disabled={busy}>
        {busy ? "Connecting" : "Connect"}
      </button>
    </form>
  );
}
