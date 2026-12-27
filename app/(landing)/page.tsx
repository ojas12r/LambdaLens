import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Landing } from "@/components/landing/Landing";
import { readBill } from "@/lib/landing/bill";

export const dynamic = "force-static";

// Read once, when the site is built.
const REPORT = "scripts/localstack/data/cost_and_usage_report.csv";

export default function Page() {
  return <Landing bill={readBill(readFileSync(join(process.cwd(), REPORT), "utf8"))} />;
}
