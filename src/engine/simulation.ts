// The local day count: a simulation from O0.
//
// A creature's days are counted, not looked up. Start at the epoch and step
// forward sunset by sunset: every sunset begins the next day. Where the sun
// does not set for a season, or does not rise, the whole season is one long
// day (Addendum 7), and when the sun finally sets the count advances by one.
// So the local count falls behind the sun's own count of days by every day a
// long day absorbs, and stays behind: no resyncs. That offset is a fact
// about the place, the same for anyone who runs the simulation. The
// substrate stays the truth of the instant; the simulation is the truth of
// the local day. Struck by the founder with Dain, 2026-11-24 (spec
// Addendum 10): "NO RESYNCS I HAVE A UNIVERSE SIMULATOR CLOCK HERE."
//
// Counting the sunsets one by one since 1970 would mean searching the sky
// some twenty thousand times for each place. The engine gets the same count
// without that. The sun sets at most once in each turn of the sky, while it
// descends from its highest point to its lowest, so away from long days the
// count runs one-for-one with the sun's own days. Only the long days need
// finding, and every one of them holds a solstice or lies within days of
// one, so the engine looks there, once per solstice, and remembers what it
// finds. The tests check the result against stepping sunset by sunset.

import { Seasons } from "astronomy-engine";
import type { Locality } from "./locality";
import { ORBIT_EPOCH } from "./orbit";
import { arcAt, sunTimeline, sunsetsAround, type Arc } from "./sun";
import { DAY, HOUR, type Instant } from "./substrate";

/**
 * Nearer the equator than this the sun rises and sets in every turn of the
 * sky, so there are no long days to find. (The true limit is about 65.7°
 * today, and was 65.6° in the year 800; the margin covers millennia.)
 */
export const LONG_DAY_LATITUDE = 64.5;

/** Whole days since the epoch, in local mean solar time at a longitude. */
export function localMeanDayNumber(t: Instant, longitude: number): number {
  // The sun crosses a degree of longitude in 4 minutes.
  return Math.floor((t + longitude * 240_000) / DAY);
}

/**
 * The sun's own date of a sunset: the local mean solar date of the turn of
 * the sky it falls in. Sunsets come while the sun descends from its highest
 * point to its lowest, between about 11:44 and 00:16 local mean time, so six
 * hours earlier is always inside that date.
 */
export const sunDateOf = (sunset: Instant, longitude: number): number =>
  localMeanDayNumber(sunset - 6 * HOUR, longitude);

/** A long day: from the sunset before a polar season to the sunset that ends it. */
export interface LongDaySpan {
  /** The sunset that opened it. */
  readonly start: Instant;
  /** The sunset that closed it. */
  readonly end: Instant;
  /** The polar arcs it holds: a midnight sun, a polar night, or near the poles both. */
  readonly seasons: readonly Arc[];
  /** How many of the sun's own days it took the place of, beyond its one. */
  readonly absorbed: number;
}

const placeKey = (place: Locality) => `${place.latitude}|${place.longitude}`;
const cache = new Map<string, Map<number, readonly LongDaySpan[]>>();
const solsticeCache = new Map<number, readonly [Instant, Instant]>();

function solsticesOf(year: number): readonly [Instant, Instant] {
  let s = solsticeCache.get(year);
  if (!s) {
    const seasons = Seasons(year);
    s = [seasons.jun_solstice.date.getTime(), seasons.dec_solstice.date.getTime()];
    solsticeCache.set(year, s);
  }
  return s;
}

/** The long day holding a polar arc: back to the sunset before it, on to the sunset after. */
function spanHolding(arc: Arc, place: Locality): readonly [Instant, Instant] {
  if (arc.kind === "day") return [arcAt(arc.start - 1, place).start, arc.end];
  return [arc.start, arcAt(arc.end, place).end];
}

/** The long days whose polar seasons touch one year's solstices. */
function longDaysOfYear(place: Locality, year: number): readonly LongDaySpan[] {
  const key = placeKey(place);
  const known = cache.get(key) ?? new Map<number, readonly LongDaySpan[]>();
  cache.set(key, known);
  const hit = known.get(year);
  if (hit) return hit;

  const spans = new Map<Instant, { end: Instant; seasons: Arc[] }>();
  for (const solstice of solsticesOf(year))
    for (const arc of sunTimeline(place, solstice - 2 * DAY, solstice + 2 * DAY)) {
      if (arc.source === "horizon") continue;
      const [start, end] = spanHolding(arc, place);
      const span = spans.get(start) ?? { end, seasons: [] };
      if (!span.seasons.some((s) => s.start === arc.start)) span.seasons.push(arc);
      spans.set(start, span);
    }
  const found = [...spans].map(([start, { end, seasons }]): LongDaySpan => ({
    start,
    end,
    seasons: seasons.sort((a, b) => a.start - b.start),
    absorbed: sunDateOf(end, place.longitude) - sunDateOf(start, place.longitude) - 1,
  }));
  known.set(year, found);
  return found;
}

/** Every long day at a place whose opening sunset falls in [from, to), in order. */
export function longDaysBetween(place: Locality, from: Instant, to: Instant): LongDaySpan[] {
  if (Math.abs(place.latitude) < LONG_DAY_LATITUDE || to <= from) return [];
  // A season near the pole can open the year before its solstice.
  const first = new Date(from).getUTCFullYear() - 1;
  const last = new Date(to).getUTCFullYear() + 1;
  const byStart = new Map<Instant, LongDaySpan>();
  for (let year = first; year <= last; year++)
    for (const span of longDaysOfYear(place, year)) {
      if (span.start < from || span.start >= to) continue;
      const seen = byStart.get(span.start);
      byStart.set(
        span.start,
        seen
          ? { ...seen, seasons: [...seen.seasons, ...span.seasons.filter((s) => !seen.seasons.some((t) => t.start === s.start))] }
          : span,
      );
    }
  return [...byStart.values()].sort((a, b) => a.start - b.start);
}

const epochCache = new Map<string, readonly [Instant, Instant]>();

/** The day in progress at O0 at a place: where its simulation starts. */
export function epochDay(place: Locality): readonly [Instant, Instant] {
  const key = placeKey(place);
  let day = epochCache.get(key);
  if (!day) {
    day = sunsetsAround(ORBIT_EPOCH, place);
    epochCache.set(key, day);
  }
  return day;
}

const absorbedIn = (spans: readonly LongDaySpan[]) => spans.reduce((sum, s) => sum + s.absorbed, 0);

/**
 * The local day number of the day from sunset `open` to sunset `close`:
 * days since 1970-01-01 as counted at the place, one per sunset.
 *
 * The day in progress at O0 carries the sun's own date of the sunset that
 * closes it, which for an ordinary day is the date of its daylight. From
 * there the count steps one day per sunset, forward and backward.
 */
export function localDayNumber(open: Instant, close: Instant, place: Locality): number {
  const [epochStart] = epochDay(place);
  const sunDate = sunDateOf(close, place.longitude);
  // Long days after the epoch's day, up to and including this one, have
  // each absorbed days the local count never counted; before it, the
  // count runs back the same way.
  if (open >= epochStart) return sunDate - absorbedIn(longDaysBetween(place, epochStart + 1, open + 1));
  return sunDate + absorbedIn(longDaysBetween(place, open + 1, epochStart + 1));
}
