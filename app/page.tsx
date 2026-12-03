"use client";

import { useMemo, useState } from "react";
import {
  FIELD_SPECS,
  FIELD_HELP,
  PRESETS,
  explainCron,
  formatTime,
  nextRuns,
  parseCron,
  relativeIn,
} from "../lib/cron";

const FIELD_CHIPS: Record<string, string[]> = {
  minute: ["*", "0", "*/5", "*/15", "*/30", "0,30"],
  hour: ["*", "0", "9", "12", "18", "9-17"],
  dom: ["*", "1", "15", "1,15"],
  month: ["*", "1", "1,7", "1-6"],
  dow: ["*", "1-5", "0", "6,0", "1"],
};

const FIELD_PLACEHOLDERS: Record<string, string> = {
  minute: "0-59",
  hour: "0-23",
  dom: "1-31",
  month: "1-12",
  dow: "0-7",
};

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
    >
      {copied ? "✓ Copied" : label}
    </button>
  );
}

function snippets(expr: string): { label: string; lang: string; code: string }[] {
  return [
    {
      label: "crontab",
      lang: "bash",
      code: `# Add with: crontab -e\n${expr} /path/to/your/script.sh`,
    },
    {
      label: "Node.js (node-cron)",
      lang: "javascript",
      code: `import cron from "node-cron";\n\ncron.schedule("${expr}", () => {\n  console.log("Job ran at", new Date().toISOString());\n  // your task here\n});`,
    },
    {
      label: "Python (croniter)",
      lang: "python",
      code: `from croniter import croniter\nfrom datetime import datetime\n\ncron = croniter("${expr}", datetime.now())\nprint("Next run:", cron.get_next(datetime))`,
    },
    {
      label: "GitHub Actions",
      lang: "yaml",
      code: `name: Scheduled job\non:\n  schedule:\n    - cron: "${expr}"  # UTC\njobs:\n  run:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo "Hello from cron!"`,
    },
    {
      label: "Vercel Cron",
      lang: "json",
      code: `// vercel.json\n{\n  "crons": [\n    {\n      "path": "/api/my-job",\n      "schedule": "${expr}"\n    }\n  ]\n}`,
    },
  ];
}

export default function Home() {
  const [fields, setFields] = useState<string[]>(["0", "9", "*", "*", "1-5"]);
  const [exprInput, setExprInput] = useState("0 9 * * 1-5");
  const [activePreset, setActivePreset] = useState<string | null>("Weekdays at 9 AM");
  const [showUtc, setShowUtc] = useState(false);
  const [snippetTab, setSnippetTab] = useState(0);

  const expression = fields.join(" ");
  const parsed = useMemo(() => parseCron(expression), [expression]);
  const explanation = parsed.parsed ? explainCron(parsed.parsed) : null;

  const now = useMemo(() => new Date(), []);
  const runs = useMemo(
    () => (parsed.parsed ? nextRuns(parsed.parsed, now, 8) : []),
    [parsed, now]
  );
  const snippetList = useMemo(() => snippets(expression), [expression]);

  const setField = (i: number, value: string) => {
    const next = [...fields];
    next[i] = value;
    setFields(next);
    setExprInput(next.join(" "));
    setActivePreset(null);
  };

  const applyExpression = (value: string) => {
    setExprInput(value);
    const parts = value.trim().split(/\s+/);
    if (parts.length === 5) {
      setFields(parts);
      setActivePreset(null);
    }
  };

  const applyPreset = (expr: string, name: string) => {
    const parts = expr.split(" ");
    setFields(parts);
    setExprInput(expr);
    setActivePreset(name);
  };

  const fmtRun = (d: Date) =>
    showUtc
      ? d.toUTCString().replace(" GMT", " UTC")
      : d.toLocaleString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      {/* Header */}
      <header className="text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          ⏰ CRON EXPRESSION BUILDER
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Cron<span className="text-indigo-600">Craft</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
          Build cron schedules visually, read any cron expression in plain
          English, and see exactly when it will run next — no more guessing
          what <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm font-mono">0 9 * * 1-5</code> means.
        </p>
      </header>

      {/* Expression bar */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Cron expression <span className="font-normal text-slate-400">(type or paste one — the builder below follows it)</span>
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={exprInput}
            onChange={(e) => applyExpression(e.target.value)}
            spellCheck={false}
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-lg font-bold tracking-wide text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            aria-label="Cron expression"
          />
          <CopyButton text={expression} label="Copy expression" />
        </div>

        {parsed.error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="font-semibold">⚠ Invalid expression — </span>
            {parsed.error}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Plain English</p>
            <p className="mt-1 text-lg font-semibold leading-snug text-emerald-900">{explanation}</p>
            <p className="mt-1 text-xs text-emerald-700">
              Note: when both day-of-month and day-of-week are set, cron runs when <em>either</em> matches.
            </p>
          </div>
        )}
      </section>

      {/* Field builder */}
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Build it field by field</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FIELD_SPECS.map((spec, i) => {
            const fieldError = parsed.error?.startsWith(spec.label) ? parsed.error : null;
            return (
              <div
                key={spec.key}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-baseline justify-between">
                  <label className="text-sm font-bold text-slate-800">{spec.label}</label>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                    {spec.min}–{spec.max}
                  </span>
                </div>
                <input
                  value={fields[i]}
                  onChange={(e) => setField(i, e.target.value)}
                  spellCheck={false}
                  placeholder={FIELD_PLACEHOLDERS[spec.key]}
                  className={`mt-2 w-full rounded-lg border px-3 py-2 font-mono text-base font-semibold outline-none focus:ring-2 ${
                    fieldError
                      ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-200"
                      : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
                  }`}
                  aria-label={spec.label}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(FIELD_CHIPS[spec.key] || []).map((chip) => (
                    <button
                      key={chip}
                      onClick={() => setField(i, chip)}
                      className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold transition ${
                        fields[i] === chip
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">{FIELD_HELP[spec.key]}</p>
                {fieldError && <p className="mt-1 text-xs font-semibold text-red-600">{fieldError}</p>}
              </div>
            );
          })}
          {/* 6th card: quick reset */}
          <div className="flex flex-col justify-between rounded-2xl border border-dashed border-indigo-300 bg-indigo-50 p-4">
            <div>
              <p className="text-sm font-bold text-indigo-900">Start over?</p>
              <p className="mt-1 text-xs leading-relaxed text-indigo-700">
                Reset to “every minute” or pick a preset below. Everything
                runs in your browser — nothing is sent anywhere.
              </p>
            </div>
            <button
              onClick={() => applyPreset("* * * * *", "Every minute")}
              className="mt-3 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Reset to * * * * *
            </button>
          </div>
        </div>
      </section>

      {/* Next runs */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Next runs</h2>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="text-slate-500">Times in</span>
            <button
              onClick={() => setShowUtc(false)}
              className={`rounded-full px-3 py-1 ${!showUtc ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              Local time
            </button>
            <button
              onClick={() => setShowUtc(true)}
              className={`rounded-full px-3 py-1 ${showUtc ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              UTC
            </button>
          </div>
        </div>
        {parsed.error ? (
          <p className="mt-3 text-sm text-slate-500">Fix the expression above to see upcoming runs.</p>
        ) : runs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No runs found in the next 4 years — check the expression.</p>
        ) : (
          <ol className="mt-3 divide-y divide-slate-100">
            {runs.map((d, idx) => (
              <li key={d.toISOString()} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-3">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${idx === 0 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    {idx + 1}
                  </span>
                  <span className="text-sm font-medium text-slate-800">{fmtRun(d)}</span>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {relativeIn(d, now)}
                </span>
              </li>
            ))}
          </ol>
        )}
        {parsed.parsed && (
          <p className="mt-3 text-xs text-slate-400">
            First run today:{" "}
            {runs[0] ? `${formatTime(runs[0].getHours(), runs[0].getMinutes())} local time` : "—"} ·{" "}
            {runs.length} upcoming runs shown
          </p>
        )}
      </section>

      {/* Presets */}
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Common schedules — one click</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => applyPreset(p.expr, p.name)}
              className={`rounded-2xl border p-4 text-left shadow-sm transition ${
                activePreset === p.name
                  ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200"
                  : "border-slate-200 bg-white hover:border-indigo-300"
              }`}
            >
              <span className="block text-sm font-bold text-slate-900">{p.name}</span>
              <code className="mt-1 block font-mono text-sm font-semibold text-indigo-600">{p.expr}</code>
              <span className="mt-1 block text-xs text-slate-500">{p.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Code snippets */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Use it in your code</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {snippetList.map((s, i) => (
            <button
              key={s.label}
              onClick={() => setSnippetTab(i)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                snippetTab === i ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative mt-3">
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-[13px] leading-relaxed text-slate-100">
            {snippetList[snippetTab].code}
          </pre>
          <div className="absolute right-3 top-3">
            <CopyButton text={snippetList[snippetTab].code} label="Copy code" />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          GitHub Actions and Vercel Cron schedules run in UTC — convert from local time if needed.
        </p>
      </section>

      {/* How it works */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">How a cron expression works</h2>
        <div className="mt-3 grid gap-2 font-mono text-sm sm:grid-cols-5">
          {[
            ["minute", "0–59"],
            ["hour", "0–23"],
            ["day of month", "1–31"],
            ["month", "1–12"],
            ["day of week", "0–7"],
          ].map(([label, range]) => (
            <div key={label} className="rounded-xl bg-slate-100 px-3 py-2 text-center">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
              <span className="block text-sm font-bold text-slate-800">{range}</span>
            </div>
          ))}
        </div>
        <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
          <li><code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">*</code> means “every” — <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">* * * * *</code> runs every minute.</li>
          <li><code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">*/5</code> means “every 5” — <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">*/15 * * * *</code> runs every 15 minutes.</li>
          <li><code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">1-5</code> is a range and <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">1,15</code> is a list — combine them: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">0 9 1,15 * 1-5</code>.</li>
          <li>Months and weekdays accept names: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">JAN</code>, <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">MON</code>, <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">FRI</code>. Sunday is 0 or 7.</li>
        </ul>
      </section>

      <footer className="mt-10 text-center text-xs text-slate-400">
        CronCraft — built with Next.js, React, TypeScript &amp; Tailwind CSS. 100% client-side: your expressions never leave your browser.
      </footer>
    </main>
  );
}
