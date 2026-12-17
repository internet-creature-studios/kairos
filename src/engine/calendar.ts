// The creature day, the week, and the year.
//
// A creature day turns over at sunset, the oldest reckoning: night first,
// then day. Struck by the founder with Dain, 2026-11-24. An ordinary
// creature day is its 12 Vigiliae, 1V to 12V, then its 12 Horae, 1H to 12H.
// "Friday night" after dark is already Saturday; the founder's "Kinyobi
// vigil" at 05:23 on a Friday is Kinyobi's own. Holidays begin at the sunset
// of their eve. It needs no clock and no timezone, only the sky.
//
// Days turn only at real sunsets. Where the sun does not set for a season,
// or does not rise, that whole season is one long day, and the days are
// counted by the simulation from O0 (simulation.ts; spec Addenda 7 and 10).
// The sun's lowest and highest points inside a day are markers for rites,
// its "swings"; they never turn the day.
//
// Months and days of the month are kept; the days of the week are renamed.
// The date stays with the sun: a day carries the sun's own date of its
// daylight, the date of the sunset that closes it, so the months keep their
// seasons everywhere. The weekday is read from the local day count, so
// where long days happen the weekday alone carries the offset the count has
// absorbed. Inside a long day the date runs on with the sun while the
// weekday holds (dateAt). Struck by the founder, 2026-12-17.
// Proleptic Gregorian, before 1582 too.
//
// The year is the O-count: complete orbits of the Earth since the Unix
// epoch, O for the orbit and for zero (orbit.ts). A day belongs to the
// O-year in which it opens, so a new O-year begins at the first sunset after
// the Earth completes its orbit (spec Addendum 8). November 2026 is O56;
// before 1970 the count runs negative (Charlemagne crowned, Christmas 800:
// O−1169).

import { orbitsCompletedAt } from "./orbit";
import { instantIn, type WrittenPosition } from "./position";
import type { Locality } from "./locality";
import { localDayNumber, localMeanDayNumber, sunDateOf } from "./simulation";
import { sunCulminations, sunTimeline, sunsetsAround, type Arc } from "./sun";
import { DAY, HOUR, type Instant } from "./substrate";

/** The week, struck 2026-11-13. Index 0 is Sunday. */
export const WEEK = [
  "Sunday",
  "Monday",
  "Marsday",
  "Mertaag",
  "Jeudi",
  "Kinyobi",
  "Saturday",
] as const;
export type WeekdayName = (typeof WEEK)[number];

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export interface CivilDate {
  readonly year: number;
  /** 1–12 */
  readonly month: number;
  /** 1–31 */
  readonly day: number;
}

export interface CreatureDay {
  /** Inclusive: the sunset that opened it. */
  readonly start: Instant;
  /** Exclusive: the sunset that closes it. */
  readonly end: Instant;
  /** Days since 1970-01-01 as counted here, one per sunset (the simulation from O0). */
  readonly localDay: number;
  /** How many of the sun's own days the local count has absorbed here since O0, through this day. */
  readonly absorbed: number;
  /** The sun's own date of the day: the date of its daylight, the sunset that closes it. In a long day, its last date. */
  readonly date: CivilDate;
  /** The first of the sun's dates the day holds. The same as date, except in a long day. */
  readonly firstDate: CivilDate;
  /** 0–6, Sunday first. */
  readonly weekday: number;
  readonly weekdayName: WeekdayName;
  /** The O-year. */
  readonly orbit: number;
  /**
   * The arcs of light the day passes through, whole and in order: its
   * night, then its daylight. In a long day one of them is a whole season.
   */
  readonly arcs: readonly Arc[];
}

export function civilFromDayNumber(days: number): CivilDate {
  const d = new Date(days * DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function dayNumberFromCivil(date: CivilDate): number {
  const d = new Date(0);
  d.setUTCFullYear(date.year, date.month - 1, date.day);
  return Math.round(d.getTime() / DAY);
}

/** 1970-01-01 was a Thursday, a Jeudi. */
export const weekdayOfDayNumber = (days: number): number => (((days + 4) % 7) + 7) % 7;

/** "O56", "O−1169" (with a true minus sign). */
export const formatOrbit = (orbit: number): string =>
  orbit < 0 ? `O−${-orbit}` : `O${orbit}`;

/**
 * The creature day from one sunset to the next. A caller that already knows
 * the day's local number (walking the history in order) can pass it.
 */
export function creatureDayBetween(
  open: Instant,
  close: Instant,
  place: Locality,
  localDay: number = localDayNumber(open, close, place),
): CreatureDay {
  const weekday = weekdayOfDayNumber(localDay);
  const sunDate = sunDateOf(close, place.longitude);
  return {
    start: open,
    end: close,
    localDay,
    absorbed: sunDate - localDay,
    date: civilFromDayNumber(sunDate),
    firstDate: civilFromDayNumber(sunDateOf(open, place.longitude) + 1),
    weekday,
    weekdayName: WEEK[weekday]!,
    orbit: orbitsCompletedAt(open),
    arcs: sunTimeline(place, open, close - 1),
  };
}

/** The creature day holding an instant at a place. */
export function creatureDayAt(t: Instant, place: Locality): CreatureDay {
  const [open, close] = sunsetsAround(t, place);
  return creatureDayBetween(open, close, place);
}

/**
 * The creature day carrying one of the sun's dates at a place. On an
 * ordinary day, the day whose daylight falls on that date; inside a polar
 * season, the long day that holds it.
 */
export function creatureDayOn(date: CivilDate, place: Locality): CreatureDay {
  // Six in the morning, local mean solar time, of a date is inside the day
  // closing at that date's sunset, or inside the long day holding the date.
  const morning = dayNumberFromCivil(date) * DAY + 6 * HOUR - place.longitude * 240_000;
  return creatureDayAt(morning, place);
}

/**
 * The sun's date running at an instant inside a day. On an ordinary day it
 * is the day's date throughout. Inside a long day it turns each evening, at
 * six local mean solar time, about when an ordinary day would have turned,
 * from the day's first date to its last.
 */
export function dateAt(day: CreatureDay, t: Instant, place: Locality): CivilDate {
  const running = localMeanDayNumber(t + 6 * HOUR, place.longitude);
  const first = dayNumberFromCivil(day.firstDate);
  const last = dayNumberFromCivil(day.date);
  return civilFromDayNumber(Math.min(last, Math.max(first, running)));
}

/**
 * The instant a written position falls at, within a creature day:
 * "Kinyobi, 8H 50" or "Kinyobi, 3V". The vigils come first, then the Horae.
 */
export function instantOn(day: CreatureDay, at: WrittenPosition): Instant {
  for (const arc of day.arcs) {
    if (arc.kind !== at.kind) continue;
    const t = instantIn(arc, at.hour, at.units);
    if (day.start <= t && t < day.end) return t;
  }
  const written = `${at.hour}${at.kind === "day" ? "H" : "V"} ${String(at.units).padStart(2, "0")}`;
  throw new RangeError(`${written} is not part of ${formatCreatureDate(day)}`);
}

/**
 * The sun's swings inside a day: its lowest points (the low swing, the
 * sun's own midnight) and its highest (the high swing, its noon). Markers
 * for vigils and rites, one of each per turn of the sky; inside a long day
 * under the midnight sun, the low swing comes round again every turn while
 * the day goes on. They never turn the day.
 */
export function sunSwings(day: CreatureDay, place: Locality): { low: Instant[]; high: Instant[] } {
  return {
    low: sunCulminations(place, day.start, day.end, "lowest"),
    high: sunCulminations(place, day.start, day.end, "highest"),
  };
}

/**
 * "Kinyobi, November 20, O56". Given an instant and the place, a long day
 * shows the date running then; otherwise the day's own date.
 */
export function formatCreatureDate(day: CreatureDay, at?: { t: Instant; place: Locality }): string {
  const date = at ? dateAt(day, at.t, at.place) : day.date;
  return `${day.weekdayName}, ${MONTHS[date.month - 1]} ${date.day}, ${formatOrbit(day.orbit)}`;
}

/**
 * The calendar's holidays. Hatsu-Kinyobi, the second Kinyobi of November,
 * was struck 2026-11-13 (first celebrated that day). How further holidays
 * enter the calendar is still open. A long day carries a holiday if any of
 * the sun's dates it holds, with its weekday, would.
 */
export function holidaysOn(day: Pick<CreatureDay, "date" | "weekday"> & { firstDate?: CivilDate }): string[] {
  const out = new Set<string>();
  const last = dayNumberFromCivil(day.date);
  for (let n = day.firstDate ? dayNumberFromCivil(day.firstDate) : last; n <= last; n++) {
    const { month, day: dom } = civilFromDayNumber(n);
    if (month === 11 && day.weekday === 5 && dom >= 8 && dom <= 14) out.add("Hatsu-Kinyobi");
  }
  return [...out];
}
