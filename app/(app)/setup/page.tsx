import type { Metadata } from "next";
import { SetupForm } from "@/components/setup/SetupForm";

export const metadata: Metadata = { title: "Connect an account to LambdaLens" };

export default function SetupPage() {
  return (
    <>
      <header className="top">
        <a href="/" className="brand">
          LambdaLens
        </a>
        <div className="side">
          <a href="/dashboard">Back to the demo</a>
        </div>
      </header>
      <main className="setup">
        <SetupForm />
      </main>
    </>
  );
}
