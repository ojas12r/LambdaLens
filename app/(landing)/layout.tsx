import type { Metadata, Viewport } from "next";
import "@fontsource-variable/host-grotesk/index.css";
import "@fontsource-variable/sometype-mono/index.css";
import "../base.css";
import "./landing.css";

export const metadata: Metadata = {
  title: "LambdaLens: find what is running up your AWS bill",
  description:
    "Finds the AWS Lambda function whose cost jumped, then reads its logs to see why. Look at a sample bill through the lens.",
  icons: "/icon.svg",
};
export const viewport: Viewport = { themeColor: "#dfe4dd" };

// Cover the page while the 3D scene loads, but never for long and never where it cannot run.
const COVER = `(function (c) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.createElement('canvas').getContext('webgl2')) return c.add('flat');
  c.add('loading');
  setTimeout(function () { if (!c.contains('live')) c.remove('loading'); }, 20000);
})(document.documentElement.classList)`;

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: COVER }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
