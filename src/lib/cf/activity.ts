export interface CalendarDayCell {
  dateKey: string; // YYYY-MM-DD
  label: string; // e.g. "Dec 11, 2026"
  weekday: number; // 0 = Sun ... 6 = Sat
  weekdayShort: string; // "S", "M", "T", "W", "T", "F", "S"
  monthShort: string; // "Jan", "Feb", ...
  dayOfMonth: number;
  count: number;
  isFuture?: boolean;
}

export interface ActivitySummary {
  weeks: CalendarDayCell[][]; // 53 columns x 7 rows (Sun..Sat)
  monthLabels: { weekIndex: number; label: string }[];
  last7Days: {
    dateKey: string;
    label: string; // "M", "T", ...
    count: number;
    isToday: boolean;
  }[];
  currentStreak: number;
  longestStreak: number;
  activeDaysLastYear: number;
  totalSubsLastYear: number;
  subsLast30Days: number;
  bestDayCount: number;
  bestDayLabel: string;
}

const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function toDateKeyInTimezone(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Resolves a Record<YYYY-MM-DD, uniqueAcceptedCount> from analytics.solvedByDay,
 * or derives it immediately from analytics.solvedSubmissions when cached from an older sync.
 */
export function resolveSolvedByDay(
  solvedByDay?: Record<string, number>,
  solvedSubmissions?: { problemId: string; submittedAt: number }[],
  timezone = "Asia/Kolkata"
): Record<string, number> {
  if (solvedByDay && Object.keys(solvedByDay).length > 0) {
    return solvedByDay;
  }
  const derived: Record<string, number> = {};
  if (solvedSubmissions && solvedSubmissions.length > 0) {
    const seen = new Set<string>();
    for (const sub of solvedSubmissions) {
      if (seen.has(sub.problemId)) continue;
      seen.add(sub.problemId);
      const dayKey = toDateKeyInTimezone(new Date(sub.submittedAt * 1000), timezone);
      derived[dayKey] = (derived[dayKey] ?? 0) + 1;
    }
  }
  return derived;
}

function addDaysUTC(year: number, monthIndex: number, day: number, delta: number): Date {
  return new Date(Date.UTC(year, monthIndex, day + delta));
}

function formatKeyFromUTC(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Builds a true GitHub / Codeforces-style 52-week calendar matrix and accurate
 * consecutive-day streak metrics directly from `activityByDay` (Record<YYYY-MM-DD, number>).
 * Must be called inside useEffect / client-only code to respect Next.js 16 prerender rules.
 */
export function buildRealActivitySummary(
  activityByDay: Record<string, number>,
  timezone = "Asia/Kolkata",
  now: Date = new Date()
): ActivitySummary {
  const todayKey = toDateKeyInTimezone(now, timezone);
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const todayUTC = new Date(Date.UTC(ty, tm - 1, td));

  // 1. Last 7 days (today - 6 -> today) for sidebar quiet habit strip
  const last7Days: ActivitySummary["last7Days"] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const d = addDaysUTC(ty, tm - 1, td, offset);
    const key = formatKeyFromUTC(d);
    last7Days.push({
      dateKey: key,
      label: WEEKDAY_INITIALS[d.getUTCDay()],
      count: activityByDay[key] ?? 0,
      isToday: offset === 0,
    });
  }

  // 2. True current streak (consecutive active days ending today, or ending yesterday if today is 0)
  let currentStreak = 0;
  const todayCount = activityByDay[todayKey] ?? 0;
  let cursorOffset = todayCount > 0 ? 0 : -1;
  while (cursorOffset >= -365) {
    const d = addDaysUTC(ty, tm - 1, td, cursorOffset);
    const key = formatKeyFromUTC(d);
    if ((activityByDay[key] ?? 0) > 0) {
      currentStreak++;
      cursorOffset--;
    } else {
      break;
    }
  }

  // 3. True 365-day metrics + longest consecutive streak
  let longestStreak = 0;
  let running = 0;
  let activeDaysLastYear = 0;
  let totalSubsLastYear = 0;
  let subsLast30Days = 0;
  let bestDayCount = 0;
  let bestDayLabel = "—";

  for (let offset = -364; offset <= 0; offset++) {
    const d = addDaysUTC(ty, tm - 1, td, offset);
    const key = formatKeyFromUTC(d);
    const count = activityByDay[key] ?? 0;

    if (count > 0) {
      activeDaysLastYear++;
      totalSubsLastYear += count;
      if (offset >= -29) subsLast30Days += count;
      running++;
      if (running > longestStreak) longestStreak = running;
      if (count > bestDayCount) {
        bestDayCount = count;
        bestDayLabel = `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
      }
    } else {
      running = 0;
    }
  }

  // 4. Build 53-week (Sun..Sat) calendar grid ending on the Saturday of today's week
  const todayDow = todayUTC.getUTCDay(); // 0=Sun..6=Sat
  const endOffset = 6 - todayDow; // Saturday of current week
  const totalWeeks = 53;
  const startOffset = endOffset - (totalWeeks * 7 - 1);

  const weeks: CalendarDayCell[][] = [];
  const monthLabels: { weekIndex: number; label: string }[] = [];
  let lastLabeledMonth = -1;

  for (let w = 0; w < totalWeeks; w++) {
    const col: CalendarDayCell[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const offset = startOffset + w * 7 + dow;
      const d = addDaysUTC(ty, tm - 1, td, offset);
      const key = formatKeyFromUTC(d);
      const isFuture = offset > 0;
      const monthIdx = d.getUTCMonth();
      const dayNum = d.getUTCDate();

      if (dow === 0 && !isFuture && monthIdx !== lastLabeledMonth) {
        // Avoid crowded label on column 0 if only a few days of that month remain
        if (w > 0 || dayNum <= 14) {
          monthLabels.push({ weekIndex: w, label: MONTH_NAMES[monthIdx] });
        }
        lastLabeledMonth = monthIdx;
      }

      col.push({
        dateKey: key,
        label: `${MONTH_NAMES[monthIdx]} ${dayNum}, ${d.getUTCFullYear()}`,
        weekday: dow,
        weekdayShort: WEEKDAY_INITIALS[dow],
        monthShort: MONTH_NAMES[monthIdx],
        dayOfMonth: dayNum,
        count: isFuture ? 0 : (activityByDay[key] ?? 0),
        isFuture,
      });
    }
    weeks.push(col);
  }

  return {
    weeks,
    monthLabels,
    last7Days,
    currentStreak,
    longestStreak,
    activeDaysLastYear,
    totalSubsLastYear,
    subsLast30Days,
    bestDayCount,
    bestDayLabel,
  };
}
