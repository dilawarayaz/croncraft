# CronCraft — Cron Expression Builder & Explainer

Stop guessing what `0 9 * * 1-5` means. **CronCraft** builds cron schedules visually, explains any cron expression in plain English, and shows exactly when it will run next — with ready-to-paste code for Node.js, Python, GitHub Actions and Vercel Cron.

**Live demo:** https://croncraft-ten.vercel.app/

## Features

- **Visual builder** — build each of the 5 cron fields (minute, hour, day-of-month, month, day-of-week) with quick-pick chips; no syntax memorisation needed
- **Paste & explain** — type or paste any cron expression and get a plain-English sentence, e.g. `0 9 * * 1-5` → *"At 9:00 AM, every Monday to Friday."*
- **Next run times** — the next 8 runs computed instantly in your browser, with relative times ("in 2h 14m") and a Local / UTC toggle
- **12 one-click presets** — every 5 minutes, weekdays at 9 AM, 1st of the month, work-hours polling, and more
- **Full cron syntax** — `*`, lists (`1,15`), ranges (`1-5`), steps (`*/15`, `10-20/2`) and names (`JAN`, `MON`–`FRI`); Sunday is 0 or 7
- **Clear validation** — field-specific error messages explain exactly what is wrong (out-of-range values, missing fields, extra seconds field)
- **Ready-to-use code snippets** — crontab line, Node.js (`node-cron`), Python (`croniter`), GitHub Actions YAML and Vercel Cron JSON, all with one-click copy
- **Cron field guide** — a quick reference for the 5 fields and the `*` / `/` / `-` / `,` operators
- **100% private** — everything runs client-side; your expressions never leave your browser

## Tech stack

- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS
- No backend, no API keys, no dependencies beyond React/Next

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build

```bash
npm run build
npm start
```

## How cron works (quick recap)

| Field | Values | Example |
|---|---|---|
| Minute | 0–59 | `*/15` = every 15 minutes |
| Hour | 0–23 | `9-17` = 9 AM to 5 PM |
| Day of month | 1–31 | `1,15` = the 1st and 15th |
| Month | 1–12 / JAN–DEC | `1,7` = January and July |
| Day of week | 0–7 / SUN–SAT | `1-5` = Monday to Friday |

When both day-of-month and day-of-week are set, standard cron runs when **either** matches.
