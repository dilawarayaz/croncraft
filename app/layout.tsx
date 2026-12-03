import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CronCraft — Cron Expression Builder & Explainer",
  description:
    "Build cron expressions visually, understand any cron schedule in plain English, and see the next run times instantly. With code snippets for Node.js, Python, GitHub Actions and Vercel. Free, no sign-up, 100% client-side.",
  keywords: [
    "cron expression builder",
    "cron generator",
    "cron explainer",
    "cron schedule",
    "crontab generator",
    "cron job",
    "next cron run",
  ],
  openGraph: {
    title: "CronCraft — Build & Understand Cron Expressions",
    description:
      "Build cron schedules visually, read them in plain English, and see exactly when they will run next. Free, no sign-up.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
