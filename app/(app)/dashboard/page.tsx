import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cookies } from "next/headers";
import { Desk } from "@/components/desk/Desk";
import { Disconnect } from "@/components/desk/Disconnect";
import { SSEAutoRefresh } from "@/components/desk/SSEAutoRefresh";
import { makeBill, readBill } from "@/lib/bill/bill";
import { getCostRows, getRecentAnomalies } from "@/lib/db/supabase";

const SAMPLE = readBill(
  readFileSync(join(process.cwd(), "scripts/localstack/data/cost_and_usage_report.csv"), "utf8")
);
const ACCOUNTS: Record<string, string> = { aws: "Your AWS account", vercel: "Your Vercel account" };

export default async function DashboardPage() {
  const provider = cookies().get("aegis_provider")?.value ?? "mock";
  const demo = !(provider in ACCOUNTS);
  const [rows, reports] = demo
    ? [[], []]
    : await Promise.all([getCostRows().catch(() => []), getRecentAnomalies(20).catch(() => [])]);
  const bill = demo ? SAMPLE : rows.length ? makeBill(rows) : null;

  return (
    <>
      <header className="top">
        <a href="/" className="brand">
          LambdaLens
        </a>
        <div className="side">
          <span className="account">{demo ? "Sample account" : ACCOUNTS[provider]}</span>
          {demo ? <a href="/setup">Connect yours</a> : <Disconnect />}
        </div>
      </header>
      <main>
        {bill ? (
          <Desk bill={bill} demo={demo} reports={reports} />
        ) : (
          <div className="empty">
            <h1>No costs to show yet</h1>
            <p>
              LambdaLens has no saved hourly costs for this account.{" "}
              {reports.length ? "Its reports so far are below." : "Reports appear here when a check finds a spike."}
            </p>
            {reports.length > 0 && (
              <ul className="reports">
                {reports.map((r) => (
                  <li key={r.id}>
                    <b>{r.function_name}</b> up {Math.round(r.cost_increase_pct)}%, {r.created_at.slice(0, 10)}.{" "}
                    {r.root_cause ?? "Cause not found yet."}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>
      {!demo && <SSEAutoRefresh />}
    </>
  );
}
