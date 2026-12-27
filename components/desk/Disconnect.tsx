"use client";

import { useState } from "react";

export function Disconnect() {
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    const done = await fetch("/api/connect", { method: "DELETE" }).then((r) => r.ok, () => false);
    if (done) location.assign("/dashboard");
    else setBusy(false);
  };
  return (
    <button className="link" onClick={leave} disabled={busy}>
      {busy ? "Disconnecting" : "Disconnect"}
    </button>
  );
}
