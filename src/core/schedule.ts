/**
 * Read-only story clock + agenda helpers. Pure, deterministic, and zero-LLM.
 *
 * Lumi Scribe owns Schedule extraction and mutation; Spatial Map only keeps
 * a synced mirror and reads it for the decision-pipeline place pin.
 */
import type {
  AgendaItem,
  AgendaRecurrence,
  AgendaSlot,
  StoryClock,
  StoryClockSlot,
} from "./schema.ts";

export const AGENDA_SLOTS: readonly AgendaSlot[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
  "tomorrow",
];

/** Default duration when an exact start is supplied without an end. */
export const DEFAULT_AGENDA_DURATION_MINUTES = 30;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAY_ALIASES: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

export function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.floor(value);
  return ((rounded % 1440) + 1440) % 1440;
}

export function formatClockTime(minutes: number): string {
  const normalized = clampMinutes(minutes);
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function normalizeWeekday(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const index = WEEKDAY_ALIASES[value.trim().toLowerCase()];
  return index === undefined ? undefined : WEEKDAYS[index];
}

export function inferStorySlot(minutes: number): StoryClockSlot {
  const normalized = clampMinutes(minutes);
  const hour = Math.floor(normalized / 60);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

/**
 * Resolve a 12/24-hour clock pair. Without an explicit meridiem, a short
 * unpadded hour (1..7) is treated as afternoon/evening and 8..11 as morning;
 * zero-padded hours and hours >= 13 stay 24-hour.
 */
export function resolveClockMinutes(
  hour: number,
  minute: number,
  meridiem?: string,
  options: { paddedHour?: boolean } = {},
): number | undefined {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return undefined;
  if (minute < 0 || minute > 59) return undefined;
  const lower = meridiem?.trim().toLowerCase();
  if (lower === "am" || lower === "pm") {
    if (hour < 1 || hour > 12) return undefined;
    const resolved =
      lower === "am"
        ? hour === 12
          ? 0
          : hour
        : hour === 12
          ? 12
          : hour + 12;
    return resolved * 60 + minute;
  }
  if (hour < 0 || hour > 23) return undefined;
  if (hour === 0 || hour >= 13) return hour * 60 + minute;
  if (hour === 12) return 12 * 60 + minute;
  if (options.paddedHour) return hour * 60 + minute;
  return (hour <= 7 ? hour + 12 : hour) * 60 + minute;
}

function leadingZeroHour(raw: string): boolean {
  return /^0\d/.test(raw.trim());
}

export interface StoryDataFooter {
  day: number;
  weekday?: string;
  minutes: number;
  slot: StoryClockSlot;
  raw: string;
}

/**
 * Parse a Story Data footer such as
 * `[ 🕰️ 05:45 PM | CanonDay#2 - Tuesday | 📍 Peck's estate - Playroom ]`.
 * Scans bracket blocks in order and returns the last valid footer.
 */
export function parseStoryDataFooter(text: string): StoryDataFooter | null {
  if (!text) return null;
  let latest: StoryDataFooter | null = null;
  for (const match of text.matchAll(/\[([^\]\n]{1,500})\]/g)) {
    const body = match[1]!;
    const dayMatch = /\bCanonDay\s*#?\s*(\d+)\b/i.exec(body);
    if (!dayMatch) continue;
    const day = Number(dayMatch[1]);
    if (!Number.isInteger(day) || day < 1 || day > 100000) continue;
    const timeMatch = /~?\s*(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(body);
    if (!timeMatch) continue;
    const hourRaw = timeMatch[1]!;
    const minutes = resolveClockMinutes(
      Number(hourRaw),
      Number(timeMatch[2]),
      timeMatch[3],
      { paddedHour: leadingZeroHour(hourRaw) },
    );
    if (minutes === undefined) continue;
    const weekdayMatch =
      /\bCanonDay\s*#?\s*\d+\s*(?:[-–—|]\s*)?(Sun(?:day)?|Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?)\b/i.exec(
        body,
      );
    const weekday = weekdayMatch ? normalizeWeekday(weekdayMatch[1]) : undefined;
    latest = {
      day,
      ...(weekday ? { weekday } : {}),
      minutes,
      slot: inferStorySlot(minutes),
      raw: match[0],
    };
  }
  return latest;
}

export function latestStoryDataFooter(
  messages: readonly { content?: string | null; is_user?: boolean }[],
): StoryDataFooter | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]!;
    if (message.is_user) continue;
    const content = typeof message.content === "string" ? message.content : "";
    if (!content) continue;
    const footer = parseStoryDataFooter(content);
    if (footer) return footer;
  }
  return null;
}

export function storyClockFromFooter(footer: StoryDataFooter): StoryClock {
  return {
    day: footer.day,
    ...(footer.weekday ? { weekday: footer.weekday } : {}),
    minutes: footer.minutes,
    slot: footer.slot,
    source: "story_data",
    pinned: false,
  };
}

/** Manual clocks pin the clock; legacy manual clocks without a flag stay pinned. */
export function isStoryClockPinned(clock: StoryClock | null | undefined): boolean {
  if (!clock) return false;
  if (clock.pinned === true) return true;
  if (clock.pinned === false) return false;
  return clock.source === "manual";
}

export function storyClocksEqual(
  a: StoryClock | null | undefined,
  b: StoryClock | null | undefined,
): boolean {
  if (!a || !b) return a === b;
  return (
    a.day === b.day &&
    a.weekday === b.weekday &&
    a.minutes === b.minutes &&
    (a.slot ?? inferStorySlot(a.minutes)) === (b.slot ?? inferStorySlot(b.minutes)) &&
    (a.source ?? "manual") === (b.source ?? "manual")
  );
}

export function slotLabel(slot: AgendaSlot): string {
  switch (slot) {
    case "morning":
      return "Morning";
    case "afternoon":
      return "Afternoon";
    case "evening":
      return "Evening";
    case "night":
      return "Night";
    case "tomorrow":
      return "Tomorrow";
  }
}

export type AgendaStatusKind =
  | "now"
  | "upcoming"
  | "overdue"
  | "slot"
  | "done";

export interface AgendaStatusResult {
  kind: AgendaStatusKind;
  label: string;
  /** Remaining minutes for an active window. */
  minutesLeft?: number;
  /** Minutes past the window end for overdue items. */
  overdueBy?: number;
  /** Minutes until the start for upcoming items. */
  minutesUntilStart?: number;
}

export function formatAgendaRecurrence(recurrence: AgendaRecurrence): string {
  if (recurrence.label) return recurrence.label;
  if (recurrence.frequency === "daily") {
    return recurrence.slot ? `Every ${recurrence.slot}` : "Daily";
  }
  const weekdays = recurrence.weekdays ?? [];
  if (
    weekdays.length === 5 &&
    weekdays.every((day, index) => day === index + 1)
  ) {
    return "Every weekday";
  }
  if (weekdays.length > 0) {
    return `Every ${weekdays.map((day) => WEEKDAYS[day]).join("/")}`;
  }
  return "Weekly";
}

function clockWeekdayIndex(clock: StoryClock): number | undefined {
  if (!clock.weekday) return undefined;
  return WEEKDAY_ALIASES[clock.weekday.trim().toLowerCase()];
}

/**
 * Day offset of the next occurrence of a recurring item. Recurring rows never
 * expire; when today's occurrence has passed, the next day/week is used.
 */
export function agendaRecurrenceNextOffset(
  item: AgendaItem,
  clock: StoryClock | null | undefined,
): number {
  if (!item.recurrence || !clock) return 0;
  const now = clampMinutes(clock.minutes);
  const time = item.timeMinutes;
  const duration = Math.max(
    0,
    item.durationMinutes ?? DEFAULT_AGENDA_DURATION_MINUTES,
  );
  const activeToday =
    time !== undefined && time <= now && now < time + duration;
  if (item.recurrence.frequency === "daily") {
    if (time === undefined || activeToday || time > now) return 0;
    return 1;
  }
  const current = clockWeekdayIndex(clock);
  const weekdays =
    item.recurrence.weekdays && item.recurrence.weekdays.length > 0
      ? item.recurrence.weekdays
      : current !== undefined
        ? [current]
        : [];
  if (weekdays.length === 0 || current === undefined) {
    if (time !== undefined && !activeToday && time <= now) return 7;
    return 0;
  }
  let best = Number.MAX_SAFE_INTEGER;
  for (const day of weekdays) {
    let offset = (day - current + 7) % 7;
    if (offset === 0 && time !== undefined && !activeToday && time <= now) {
      offset = 7;
    }
    if (offset < best) best = offset;
  }
  return best === Number.MAX_SAFE_INTEGER ? 0 : best;
}

/**
 * Pulled rows with an absolute story day strictly before the current story
 * clock are stale. Manual rows are never considered expired.
 */
export function isAgendaItemExpired(
  item: AgendaItem,
  clock: StoryClock | null | undefined,
): boolean {
  return Boolean(
    clock &&
      !item.recurrence &&
      item.source === "pulled" &&
      item.storyDay !== undefined &&
      item.storyDay < clock.day,
  );
}

/**
 * Soft status relative to the story clock.
 *
 * - Active window: `NOW · Xm left`
 * - Upcoming: `in Xm`, `in Xh Ym`, `tomorrow HH:MM`
 * - Past window, not done: `OVERDUE by Xm`
 * - No exact start (or no clock): slot label fallback
 */
export function agendaItemStatus(
  item: AgendaItem,
  clock: StoryClock | null | undefined,
): AgendaStatusResult {
  if (item.status === "done") return { kind: "done", label: "Done" };
  if (isAgendaItemExpired(item, clock)) {
    return { kind: "done", label: "Past" };
  }
  if (item.recurrence) {
    const recurrenceLabel = formatAgendaRecurrence(item.recurrence);
    if (!clock) {
      return {
        kind: "slot",
        label:
          item.timeMinutes !== undefined
            ? `${recurrenceLabel} · ${formatClockTime(item.timeMinutes)}`
            : recurrenceLabel,
      };
    }
    if (item.timeMinutes === undefined) {
      if (
        item.slot !== "tomorrow" &&
        recurrenceLabel.toLowerCase().includes(item.slot)
      ) {
        return { kind: "slot", label: recurrenceLabel };
      }
      return {
        kind: "slot",
        label: `${recurrenceLabel} · ${slotLabel(item.slot)}`,
      };
    }
    const dayOffset = agendaRecurrenceNextOffset(item, clock);
    const now = clampMinutes(clock.minutes);
    const start = dayOffset * 1440 + clampMinutes(item.timeMinutes);
    const duration = Math.max(
      0,
      item.durationMinutes ?? DEFAULT_AGENDA_DURATION_MINUTES,
    );
    const end = start + duration;
    if (start <= now && now < end) {
      const minutesLeft = Math.ceil(end - now);
      return {
        kind: "now",
        label: `${recurrenceLabel} · NOW · ${minutesLeft}m left`,
        minutesLeft,
      };
    }
    if (start > now) {
      const minutesUntilStart = start - now;
      if (dayOffset === 1) {
        return {
          kind: "upcoming",
          label: `${recurrenceLabel} · tomorrow ${formatClockTime(item.timeMinutes)}`,
          minutesUntilStart,
        };
      }
      if (dayOffset > 1) {
        const days = Math.floor(minutesUntilStart / 1440);
        const hours = Math.floor((minutesUntilStart % 1440) / 60);
        return {
          kind: "upcoming",
          label: `${recurrenceLabel} · in ${days}d ${hours}h`,
          minutesUntilStart,
        };
      }
      if (minutesUntilStart < 60) {
        return {
          kind: "upcoming",
          label: `${recurrenceLabel} · in ${minutesUntilStart}m`,
          minutesUntilStart,
        };
      }
      return {
        kind: "upcoming",
        label: `${recurrenceLabel} · in ${Math.floor(minutesUntilStart / 60)}h ${
          minutesUntilStart % 60
        }m`,
        minutesUntilStart,
      };
    }
    return {
      kind: "slot",
      label: `${recurrenceLabel} · ${formatClockTime(item.timeMinutes)}`,
    };
  }
  if (!clock || item.timeMinutes === undefined) {
    return { kind: "slot", label: slotLabel(item.slot) };
  }
  const dayOffset = agendaItemDayOffset(item, clock);
  const now = clampMinutes(clock.minutes);
  const start = dayOffset * 1440 + clampMinutes(item.timeMinutes);
  const duration = Math.max(
    0,
    item.durationMinutes ?? DEFAULT_AGENDA_DURATION_MINUTES,
  );
  const end = start + duration;

  if (start <= now && now < end) {
    const minutesLeft = Math.ceil(end - now);
    return {
      kind: "now",
      label: `NOW · ${minutesLeft}m left`,
      minutesLeft,
    };
  }
  if (start > now) {
    const minutesUntilStart = start - now;
    if (dayOffset === 1) {
      return {
        kind: "upcoming",
        label: `tomorrow ${formatClockTime(item.timeMinutes)}`,
        minutesUntilStart,
      };
    }
    if (dayOffset > 1) {
      const days = Math.floor(minutesUntilStart / 1440);
      const hours = Math.floor((minutesUntilStart % 1440) / 60);
      return {
        kind: "upcoming",
        label: `in ${days}d ${hours}h`,
        minutesUntilStart,
      };
    }
    if (minutesUntilStart < 60) {
      return {
        kind: "upcoming",
        label: `in ${minutesUntilStart}m`,
        minutesUntilStart,
      };
    }
    const hours = Math.floor(minutesUntilStart / 60);
    const mins = minutesUntilStart % 60;
    return {
      kind: "upcoming",
      label: `in ${hours}h ${mins}m`,
      minutesUntilStart,
    };
  }
  const overdueBy = Math.max(0, Math.floor(now - end));
  return { kind: "overdue", label: `OVERDUE by ${overdueBy}m`, overdueBy };
}

export function isAgendaNowOrOverdue(
  item: AgendaItem,
  clock: StoryClock | null | undefined,
): boolean {
  if (item.status === "done") return false;
  const status = agendaItemStatus(item, clock);
  return status.kind === "now" || status.kind === "overdue";
}

export function agendaItemDayOffset(
  item: AgendaItem,
  clock?: StoryClock | null,
): number {
  if (clock && item.recurrence) return agendaRecurrenceNextOffset(item, clock);
  if (clock && item.storyDay !== undefined) return item.storyDay - clock.day;
  return item.dayOffset ?? (item.slot === "tomorrow" ? 1 : 0);
}

/** Stable sort for UI/pin: active NOW/OVERDUE first, then soonest. */
export function sortActiveAgendaItems(
  items: readonly AgendaItem[],
  clock: StoryClock | null | undefined,
): AgendaItem[] {
  const rank = (item: AgendaItem): number => {
    const status = agendaItemStatus(item, clock);
    if (status.kind === "now") return 0;
    if (status.kind === "overdue") return 1;
    if (status.kind === "upcoming") return 2;
    return 3;
  };
  return items
    .filter(
      (item) =>
        item.status !== "done" &&
        !isAgendaItemExpired(item, clock),
    )
    .slice()
    .sort((a, b) => {
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
      const aStart =
        a.timeMinutes !== undefined
          ? agendaItemDayOffset(a, clock) * 1440 + a.timeMinutes
          : Number.MAX_SAFE_INTEGER;
      const bStart =
        b.timeMinutes !== undefined
          ? agendaItemDayOffset(b, clock) * 1440 + b.timeMinutes
          : Number.MAX_SAFE_INTEGER;
      if (aStart !== bStart) return aStart - bStart;
      const slotOrder = AGENDA_SLOTS.indexOf(a.slot) - AGENDA_SLOTS.indexOf(b.slot);
      if (slotOrder !== 0) return slotOrder;
      return a.id.localeCompare(b.id);
    });
}
