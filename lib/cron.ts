// CronCraft — cron expression engine.
// Parses, validates, explains in plain English and computes next run times.
// Standard 5-field cron: minute hour day-of-month month day-of-week.
// Supports *, lists (1,2,3), ranges (1-5), steps (*/5, 1-30/2) and names
// (JAN-DEC, SUN-SAT). Day-of-week 0 and 7 both mean Sunday.

export interface FieldResult {
  raw: string;
  values: Set<number>;
  isStar: boolean;
  /** e.g. "step", "range", "list", "single", "every" */
  kind: string;
  step?: number;
  range?: [number, number];
  error?: string;
}

export interface ParsedCron {
  minute: FieldResult;
  hour: FieldResult;
  dom: FieldResult;
  month: FieldResult;
  dow: FieldResult;
  expression: string;
}

export interface FieldSpec {
  key: keyof Omit<ParsedCron, "expression">;
  label: string;
  min: number;
  max: number;
  aliases?: Record<string, number>;
  names?: string[]; // display names indexed by value (for month/dow)
}

export const FIELD_SPECS: FieldSpec[] = [
  { key: "minute", label: "Minute", min: 0, max: 59 },
  { key: "hour", label: "Hour", min: 0, max: 23 },
  { key: "dom", label: "Day of month", min: 1, max: 31 },
  {
    key: "month",
    label: "Month",
    min: 1,
    max: 12,
    aliases: { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 },
    names: ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  },
  {
    key: "dow",
    label: "Day of week",
    min: 0,
    max: 7,
    aliases: { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 },
    names: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  },
];

function resolveToken(token: string, spec: FieldSpec): number | null {
  const t = token.trim().toUpperCase();
  if (spec.aliases && t in spec.aliases) return spec.aliases[t];
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  if (n < spec.min || n > spec.max) return null;
  return n;
}

export function parseField(raw: string, spec: FieldSpec): FieldResult {
  const trimmed = raw.trim();
  const fail = (error: string): FieldResult => ({
    raw: trimmed,
    values: new Set(),
    isStar: false,
    kind: "error",
    error,
  });
  if (!trimmed) return fail("Empty field");

  const values = new Set<number>();
  let kind = "every";
  let step: number | undefined;
  let range: [number, number] | undefined;

  const addRange = (from: number, to: number, s = 1): string | null => {
    if (from > to) return `Range ${from}-${to} is backwards`;
    if (s < 1) return "Step must be at least 1";
    for (let v = from; v <= to; v += s) values.add(v);
    return null;
  };

  // Step part: base/step
  const parts = trimmed.split(",");
  if (parts.some((p) => p.trim() === "")) return fail("Empty item in list");

  for (const partRaw of parts) {
    const part = partRaw.trim();
    const slash = part.split("/");
    if (slash.length > 2) return fail(`Too many "/" in "${part}"`);
    const base = slash[0];
    let stepVal = 1;
    if (slash.length === 2) {
      if (!/^\d+$/.test(slash[1])) return fail(`Invalid step "${slash[1]}"`);
      stepVal = parseInt(slash[1], 10);
      if (stepVal < 1) return fail("Step must be at least 1");
      step = stepVal;
      kind = "step";
    }
    if (base === "*") {
      const err = addRange(spec.min, spec.max, stepVal);
      if (err) return fail(err);
      if (kind !== "step") kind = "every";
      continue;
    }
    if (base.includes("-")) {
      const [a, b] = base.split("-");
      if (base.split("-").length !== 2) return fail(`Invalid range "${base}"`);
      const from = resolveToken(a, spec);
      const to = resolveToken(b, spec);
      if (from === null || to === null)
        return fail(`"${base}" is out of range (${spec.min}–${spec.max})`);
      const err = addRange(from, to, stepVal);
      if (err) return fail(err);
      range = [from, to];
      if (kind !== "step") kind = "range";
      continue;
    }
    const v = resolveToken(base, spec);
    if (v === null) return fail(`"${base}" is not valid here (${spec.min}–${spec.max})`);
    const err = addRange(v, v, stepVal);
    if (err) return fail(err);
    if (kind !== "step") kind = parts.length > 1 ? "list" : "single";
  }

  // Normalise Sunday: 7 -> 0 for day-of-week
  if (spec.key === "dow" && values.has(7)) {
    values.delete(7);
    values.add(0);
  }

  return {
    raw: trimmed,
    values,
    isStar: trimmed === "*",
    kind,
    step,
    range,
  };
}

export function parseCron(expression: string): { parsed?: ParsedCron; error?: string } {
  const fields = expression.trim().split(/\s+/);
  if (fields.length < 5) return { error: `Expected 5 fields, got ${fields.length}. Format: minute hour day-of-month month day-of-week` };
  if (fields.length > 5) return { error: `Too many fields (${fields.length}). Standard cron has 5 fields — did you include seconds? Remove them.` };
  const out: Partial<ParsedCron> = {};
  for (let i = 0; i < 5; i++) {
    const spec = FIELD_SPECS[i];
    const res = parseField(fields[i], spec);
    if (res.error) return { error: `${spec.label}: ${res.error}` };
    (out as Record<string, FieldResult>)[spec.key] = res;
  }
  return { parsed: { ...(out as ParsedCron), expression: fields.join(" ") } };
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatHour(h: number): string {
  const ampm = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${ampm}`;
}

export function formatTime(h: number, m: number): string {
  const ampm = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ampm}`;
}

function sortedValues(f: FieldResult): number[] {
  return [...f.values].sort((a, b) => a - b);
}

function isContiguous(vals: number[]): boolean {
  for (let i = 1; i < vals.length; i++) if (vals[i] !== vals[i - 1] + 1) return false;
  return vals.length > 1;
}

function joinNames(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function describeValueSet(f: FieldResult, spec: FieldSpec): string {
  const vals = sortedValues(f);
  if (f.isStar) return `every ${spec.label.toLowerCase()}`;
  if (f.kind === "step" && f.step) {
    const unit =
      spec.key === "minute" ? "minutes" : spec.key === "hour" ? "hours" : spec.label.toLowerCase();
    if (f.range) return `every ${f.step} ${unit} from ${f.range[0]} to ${f.range[1]}`;
    return `every ${f.step} ${unit}`;
  }
  if (f.kind === "range" && f.range) {
    const [a, b] = f.range;
    if (spec.names) return `${spec.names[a]} to ${spec.names[b]}`;
    return `${a} to ${b}`;
  }
  if (spec.names) {
    const names = vals.map((v) => spec.names![v]);
    if (vals.length > 1 && isContiguous(vals)) return `${names[0]} to ${names[names.length - 1]}`;
    return joinNames(names);
  }
  return joinNames(vals.map((v) => String(v)));
}

/** Plain-English explanation, e.g. "At 9:30 AM, Monday to Friday, every month". */
export function explainCron(p: ParsedCron): string {
  const { minute, hour, dom, month, dow } = p;
  const mins = sortedValues(minute);
  const hours = sortedValues(hour);

  let timePart: string;
  if (minute.isStar && hour.isStar) {
    timePart = "Every minute";
  } else if (minute.kind === "step" && hour.isStar) {
    timePart = `Every ${minute.step} minutes`;
  } else if (minute.kind === "step" && minute.range) {
    timePart = `Every ${minute.step} minutes from minute ${minute.range[0]} to ${minute.range[1]}${
      hours.length === 1 ? ` during ${formatHour(hours[0])}` : hour.isStar ? "" : `, hours ${describeValueSet(hour, FIELD_SPECS[1])}`
    }`;
  } else if (minute.kind === "step" && hour.kind === "range" && hour.range) {
    timePart = `Every ${minute.step} minutes, ${formatHour(hour.range[0])} to ${formatHour(hour.range[1])}`;
  } else if (minute.kind === "step" && hours.length > 1) {
    timePart = `Every ${minute.step} minutes during ${joinNames(hours.map(formatHour))}`;
  } else if (minute.kind === "step" && hours.length === 1) {
    timePart = `Every ${minute.step} minutes during ${formatHour(hours[0])}`;
  } else if (minute.isStar && hours.length === 1) {
    timePart = `Every minute during ${formatHour(hours[0])}`;
  } else if (mins.length === 1 && hours.length > 1) {
    timePart = `At ${joinNames(hours.map((h) => formatTime(h, mins[0])))}`;
  } else if (mins.length === 1 && hours.length === 1) {
    timePart = `At ${formatTime(hours[0], mins[0])}`;
  } else if (mins.length === 1 && hour.isStar) {
    timePart = `At minute ${mins[0]} of every hour`;
  } else if (hours.length === 1) {
    timePart = `At ${joinNames(mins.map((m) => formatTime(hours[0], m)))}`;
  } else {
    timePart = `Minutes ${describeValueSet(minute, FIELD_SPECS[0])}, hours ${describeValueSet(hour, FIELD_SPECS[1])}`;
  }

  let dayPart: string;
  const domStar = dom.isStar;
  const dowStar = dow.isStar;
  if (domStar && dowStar) {
    dayPart = "every day";
  } else if (!domStar && dowStar) {
    const vals = sortedValues(dom);
    dayPart = `on the ${joinNames(vals.map(ordinal))} of the month`;
  } else if (domStar && !dowStar) {
    const vals = sortedValues(dow);
    if (vals.length === 1) dayPart = `every ${FIELD_SPECS[4].names![vals[0]]}`;
    else if (isContiguous(vals)) dayPart = `every ${FIELD_SPECS[4].names![vals[0]]} to ${FIELD_SPECS[4].names![vals[vals.length - 1]]}`;
    else dayPart = `on ${joinNames(vals.map((v) => FIELD_SPECS[4].names![v] + "s"))}`;
  } else {
    // Both restricted: standard cron runs when EITHER matches.
    const domVals = sortedValues(dom);
    const dowVals = sortedValues(dow);
    dayPart = `on the ${joinNames(domVals.map(ordinal))} or on ${joinNames(dowVals.map((v) => FIELD_SPECS[4].names![v] + "s"))}`;
  }

  let monthPart = "";
  if (!month.isStar) monthPart = `in ${describeValueSet(month, FIELD_SPECS[3])}`;

  return [timePart, dayPart, monthPart].filter(Boolean).join(", ") + ".";
}

/** Does a date match the parsed cron (local time)? */
function matches(p: ParsedCron, d: Date): boolean {
  if (!p.minute.values.has(d.getMinutes())) return false;
  if (!p.hour.values.has(d.getHours())) return false;
  if (!p.month.values.has(d.getMonth() + 1)) return false;
  const domMatch = p.dom.values.has(d.getDate());
  const dowMatch = p.dow.values.has(d.getDay());
  if (p.dom.isStar && p.dow.isStar) return true;
  if (p.dom.isStar) return dowMatch;
  if (p.dow.isStar) return domMatch;
  return domMatch || dowMatch; // standard cron OR rule
}

/** Next `count` run times after `from` (exclusive), local time. */
export function nextRuns(p: ParsedCron, from: Date, count: number): Date[] {
  const out: Date[] = [];
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  // Safety cap: ~4 years of minutes.
  const maxIterations = 4 * 366 * 24 * 60;
  let i = 0;
  while (out.length < count && i < maxIterations) {
    if (matches(p, d)) out.push(new Date(d));
    d.setMinutes(d.getMinutes() + 1);
    i++;
  }
  return out;
}

/** Human relative time, e.g. "in 2h 14m", "in 3 days". */
export function relativeIn(d: Date, from: Date): string {
  const ms = d.getTime() - from.getTime();
  if (ms < 60_000) return "in under a minute";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const rem = mins % 60;
    return rem === 0 ? `in ${hours}h` : `in ${hours}h ${rem}m`;
  }
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH === 0 ? `in ${days}d` : `in ${days}d ${remH}h`;
}

export const PRESETS: { name: string; expr: string; blurb: string }[] = [
  { name: "Every minute", expr: "* * * * *", blurb: "Runs constantly" },
  { name: "Every 5 minutes", expr: "*/5 * * * *", blurb: "Frequent checks" },
  { name: "Every 15 minutes", expr: "*/15 * * * *", blurb: "Regular polling" },
  { name: "Hourly", expr: "0 * * * *", blurb: "Top of every hour" },
  { name: "Daily at 9 AM", expr: "0 9 * * *", blurb: "Morning job" },
  { name: "Weekdays at 9 AM", expr: "0 9 * * 1-5", blurb: "Workdays only" },
  { name: "Weekdays at 6 PM", expr: "0 18 * * 1-5", blurb: "End-of-day report" },
  { name: "Every Monday 9 AM", expr: "0 9 * * 1", blurb: "Weekly kickoff" },
  { name: "1st of month, 9 AM", expr: "0 9 1 * *", blurb: "Monthly billing" },
  { name: "Every Sunday midnight", expr: "0 0 * * 0", blurb: "Weekly cleanup" },
  { name: "New Year, midnight", expr: "0 0 1 1 *", blurb: "Once a year" },
  { name: "Work hours, every 30 min", expr: "*/30 9-17 * * 1-5", blurb: "Business hours" },
];

export const FIELD_HELP: Record<string, string> = {
  minute: "0–59. * = every minute, */5 = every 5 minutes, 0,30 = at :00 and :30.",
  hour: "0–23 (24-hour clock). * = every hour, 9-17 = 9 AM to 5 PM.",
  dom: "1–31. * = every day of the month. 1 = the 1st, 1,15 = the 1st and 15th.",
  month: "1–12 or JAN–DEC. * = every month. 1,7 = January and July.",
  dow: "0–7 (0 and 7 = Sunday) or SUN–SAT. * = every day. 1-5 = Monday to Friday.",
};
