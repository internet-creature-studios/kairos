// The arcs of light.
//
// The sun governs the day. Each stretch from sunrise to sunset is a day arc,
// to be divided into 12 Horae; each stretch from sunset to sunrise is a night
// arc, to be divided into 12 Vigiliae. Sunrise and sunset are the standard
// ones: the moment the sun's upper edge meets an ideal sea-level horizon,
// with the usual atmospheric refraction.
//
// Near the poles the sun can stay up, or down, for days or months. Then the
// arc is the whole season: the Horae stretch from the last sunrise to the
// next sunset, the Vigiliae from the last sunset to the next sunrise, and an
// hour may last days. That is how it is up there, and the clock says so.
// Struck by the founder with Dain, 2026-11-24 (spec Addendum 7). Such arcs
// are labelled "midnight-sun" or "polar-night" so a surface can say so too.

import {
  Body,
  Equator,
  Horizon,
  SearchHourAngle,
  SearchRiseSet,
  type Observer,
} from "astronomy-engine";
import { observerAt, type Locality } from "./locality";
import { DAY, HOUR, MINUTE, type Instant } from "./substrate";

export type ArcKind = "day" | "night";

/**
 * "horizon": an ordinary day or night, shorter than one turn of the sky.
 * "midnight-sun": a day arc longer than a day: the sun did not set.
 * "polar-night": a night arc longer than a day: the sun did not rise.
 * Every arc, polar or not, runs from a real sunrise or sunset to the next.
 */
export type ArcSource = "horizon" | "midnight-sun" | "polar-night";

export interface Arc {
  readonly kind: ArcKind;
  /** Inclusive. */
  readonly start: Instant;
  /** Exclusive. */
  readonly end: Instant;
  readonly source: ArcSource;
}

interface Crossing {
  readonly at: Instant;
  /** The kind of arc that starts here: a sunrise begins a day. */
  readonly begins: ArcKind;
}

/** An arc longer than this is a polar season. */
const POLAR_ARC = DAY;
/** How far beyond a requested range to look for the arcs that hold it. */
const MARGIN = 2 * DAY;
/** Far enough to cross any polar season, even at the pole itself. */
const LONGEST_SEASON_DAYS = 400;
const CACHE_LIMIT = 8192;

const placeKey = (observer: Observer) => `${observer.latitude}|${observer.longitude}`;

// Sunrises and sunsets, found one UTC day at a time and remembered, so that
// rendering a week or a month does not search the sky again for each hour.
const crossingCache = new Map<string, readonly Crossing[]>();

function crossingsOnUtcDay(observer: Observer, dayIndex: number): readonly Crossing[] {
  const key = `${placeKey(observer)}|${dayIndex}`;
  const hit = crossingCache.get(key);
  if (hit) return hit;

  const from = dayIndex * DAY;
  const to = from + DAY;
  const found: Crossing[] = [];
  let t = from;
  while (t < to) {
    const limitDays = (to - t) / DAY;
    const rise = SearchRiseSet(Body.Sun, observer, +1, new Date(t), limitDays);
    const set = SearchRiseSet(Body.Sun, observer, -1, new Date(t), limitDays);
    const next: Crossing[] = [];
    if (rise) next.push({ at: rise.date.getTime(), begins: "day" });
    if (set) next.push({ at: set.date.getTime(), begins: "night" });
    if (next.length === 0) break;
    // The first rise and the first set after t are consecutive events: a
    // second rise cannot come before a set, nor a second set before a rise.
    next.sort((a, b) => a.at - b.at);
    for (const c of next) if (c.at < to) found.push(c);
    t = next[next.length - 1]!.at + MINUTE;
  }

  if (crossingCache.size >= CACHE_LIMIT) {
    const oldest = crossingCache.keys().next().value;
    if (oldest !== undefined) crossingCache.delete(oldest);
  }
  crossingCache.set(key, found);
  return found;
}

function horizonCrossings(observer: Observer, from: Instant, to: Instant): Crossing[] {
  const out: Crossing[] = [];
  for (let d = Math.floor(from / DAY); d * DAY < to; d++)
    for (const c of crossingsOnUtcDay(observer, d)) if (c.at >= from && c.at < to) out.push(c);
  return out;
}

/** The nearest sunrise or sunset at or before t (direction −1), or after it (+1). */
function nearestCrossing(observer: Observer, t: Instant, direction: 1 | -1): Crossing {
  const found = searchCrossing(observer, t, direction);
  // A search begun on a crossing can find that crossing itself.
  if (direction > 0 && found.at <= t) return searchCrossing(observer, found.at + MINUTE, direction);
  if (direction < 0 && found.at > t) return searchCrossing(observer, found.at - MINUTE, direction);
  return found;
}

/** Whether the sun really rises (or sets) through a crossing: rising through a sunrise, sinking through a sunset. */
function isTrueCrossing(observer: Observer, c: Crossing): boolean {
  const before = sunAltitude(c.at - 5 * MINUTE, observer);
  const after = sunAltitude(c.at + 5 * MINUTE, observer);
  return c.begins === "day" ? after > before : after < before;
}

/**
 * The nearest true sunrise (or sunset) in one direction from t. Searching
 * backward from just after a sunrise, the underlying search can return that
 * sunrise as a sunset (in reversed time it looks like one), so every result
 * is checked against the sun's motion, and a false one searched past.
 */
function searchKind(observer: Observer, begins: ArcKind, t: Instant, direction: 1 | -1): Crossing | null {
  let from = t;
  for (let tries = 0; tries < 4; tries++) {
    const found = SearchRiseSet(Body.Sun, observer, begins === "day" ? +1 : -1, new Date(from), direction * LONGEST_SEASON_DAYS);
    if (!found) return null;
    const c: Crossing = { at: found.date.getTime(), begins };
    if (isTrueCrossing(observer, c)) return c;
    from = c.at + direction * MINUTE;
  }
  return null;
}

function searchCrossing(observer: Observer, t: Instant, direction: 1 | -1): Crossing {
  const found: Crossing[] = [];
  for (const begins of ["day", "night"] as const) {
    const c = searchKind(observer, begins, t, direction);
    if (c) found.push(c);
  }
  if (found.length === 0)
    throw new Error(`the sun neither rose nor set within a year of ${new Date(t).toISOString()}`);
  found.sort((a, b) => a.at - b.at);
  const nearest = direction > 0 ? found[0]! : found[found.length - 1]!;
  // Searches begun from different moments can land on the same sunrise a
  // millisecond apart. Every crossing takes its time from the day-by-day
  // search, so that each sunrise and sunset has exactly one time.
  const same = crossingsOnUtcDay(observer, Math.floor(nearest.at / DAY)).find(
    (c) => c.begins === nearest.begins && Math.abs(c.at - nearest.at) < MINUTE,
  );
  return same ?? nearest;
}

// Polar seasons, once found, are remembered as the pair of crossings that
// bound them, so a month inside one does not search a year of sky each time.
const seasonCache = new Map<string, Array<readonly [Crossing, Crossing]>>();

/** The sunrise or sunset on either side of t, however far away. */
function seasonAround(observer: Observer, t: Instant): readonly [Crossing, Crossing] {
  const key = placeKey(observer);
  const known = seasonCache.get(key) ?? [];
  const hit = known.find(([a, b]) => a.at <= t && t < b.at);
  if (hit) return hit;
  const season = [nearestCrossing(observer, t, -1), nearestCrossing(observer, t, +1)] as const;
  if (known.length >= 64) known.shift();
  known.push(season);
  seasonCache.set(key, known);
  return season;
}

/** The sun's altitude in degrees (with refraction) at an instant. */
export function sunAltitude(t: Instant, observer: Observer): number {
  const date = new Date(t);
  const eq = Equator(Body.Sun, date, observer, true, true);
  return Horizon(date, observer, eq.ra, eq.dec, "normal").altitude;
}

/**
 * The instants in [from, to) when the sun is at its highest (crossing the
 * meridian, hour angle 0) or its lowest (hour angle 12) at a place.
 */
export function sunCulminations(
  place: Locality,
  from: Instant,
  to: Instant,
  which: "highest" | "lowest",
): Instant[] {
  const observer = observerAt(place);
  const hourAngle = which === "highest" ? 0 : 12;
  const out: Instant[] = [];
  let t = from;
  for (;;) {
    const at = SearchHourAngle(Body.Sun, observer, hourAngle, new Date(t), +1).time.date.getTime();
    if (at >= to) break;
    if (at >= from) out.push(at);
    t = at + HOUR;
  }
  return out;
}

/**
 * The arcs of light at a place, in order and without gaps, covering at
 * least [from, to].
 */
export function sunTimeline(place: Locality, from: Instant, to: Instant = from): Arc[] {
  const observer = observerAt(place);
  let crossings = horizonCrossings(observer, from - MARGIN, to + MARGIN);
  // Inside a polar season the nearest sunrise or sunset can be months away.
  // The long search starts a day inside the stretch known to hold none, so
  // it never begins on a crossing, where it can miss or mislabel one.
  if (!crossings.some((c) => c.at <= from)) crossings = [seasonAround(observer, from - DAY)[0], ...crossings];
  if (!crossings.some((c) => c.at > to)) crossings = [...crossings, seasonAround(observer, to + DAY)[1]];

  const arcs: Arc[] = [];
  for (let i = 0; i + 1 < crossings.length; i++) {
    const a = crossings[i]!;
    const b = crossings[i + 1]!;
    if (b.at <= from || a.at > to) continue;
    const source: ArcSource =
      b.at - a.at <= POLAR_ARC ? "horizon" : a.begins === "day" ? "midnight-sun" : "polar-night";
    arcs.push({ kind: a.begins, start: a.at, end: b.at, source });
  }
  return arcs;
}

/** The arc of light holding an instant at a place. */
export function arcAt(t: Instant, place: Locality): Arc {
  const arc = sunTimeline(place, t, t).find((a) => a.start <= t && t < a.end);
  if (!arc) throw new Error(`no arc of light found at ${new Date(t).toISOString()}`);
  return arc;
}

/** The sunset at or before t and the next one after it, however far apart. */
export function sunsetsAround(t: Instant, place: Locality): readonly [Instant, Instant] {
  const arc = arcAt(t, place);
  if (arc.kind === "night") return [arc.start, arcAt(arc.end, place).end];
  return [arcAt(arc.start - 1, place).start, arc.end];
}
