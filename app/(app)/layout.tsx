import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Outfit } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

const pjs = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-pjs" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

export const metadata: Metadata = {
  title: "LambdaLens dashboard",
  description: "AWS Lambda cost spikes, their logs and their likely causes.",
  icons: "/icon.svg",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark scroll-smooth" suppressHydrationWarning>
      <body className={`${pjs.variable} ${outfit.variable} font-sans antialiased bg-[#0C0C0C] text-slate-100`}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange forcedTheme="dark">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}