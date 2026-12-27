import type { Metadata, Viewport } from "next";
import "@fontsource-variable/host-grotesk/index.css";
import "@fontsource-variable/sometype-mono/index.css";
import "../base.css";
import "./app.css";

export const metadata: Metadata = {
  title: "LambdaLens demo",
  description: "Move a lens over a sample AWS bill, find the function that jumped, and see why.",
  icons: "/icon.svg",
};
export const viewport: Viewport = { themeColor: "#dfe4dd" };

// Without WebGL the page is its words and its tables.
const PLAIN = `document.createElement('canvas').getContext('webgl2') || document.documentElement.classList.add('flat')`;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PLAIN }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
