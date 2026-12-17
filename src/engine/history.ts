// A place's polar history.
//
// Wherever long days and long nights happen, they are historical features
// of the place, counted since O0: how many there have been, when each one
// ran, and the weekday each one carried. The simulation from O0 finds all of
// it already; this lays it out. Struck by the founder with Dain, 2026-11-24
// (spec Addendum 11). Her example: a visitor learning they are inside a
// place's 57th summer long day ever, and that it is a Kinyobi.
//
// A long day holds a midnight sun: the season the sun does not set. A long
// night holds a polar night: the season it does not rise. Each is one
// creature day, from the sunset before the season to the sunset that ends
// it. Near the poles a single creature day can hold both.

import { creatureDayBetween, type CreatureDay } from "./calendar";
import type { Locality } from "./locality";
import { epochDay, localDayNumber, longDaysBetween, sunDateOf, type LongDaySpan } from "./simulation";
import { sunsetsAround, type Arc } from "./sun";
import type { Instant } from "./substrate";

export type LongDayKind = "long day" | "long night";

export interface LongDay {
  readonly kind: LongDayKind;
  /**
   * Counted at this place from O0: the first one in progress at or after
   * O0 is 1. (Earlier ones count down from 0.)
   */
  readonly ordinal: number;
  /** The creature day itself: its sunsets, and the weekday and date it carries. */
  readonly day: CreatureDay;
  /** The season inside it: the arc of light that did not set, or of dark that did not rise. */
  readonly season: Arc;
  /** How many of the sun's own days it took the place of, beyond its one. */
  readonly absorbed: number;
}

export interface PolarHistory {
  /** Every long day since O0, through the instant asked about, in order. */
  readonly longDays: readonly LongDay[];
  /** Every long night since O0, through the instant asked about, in order. */
  readonly longNights: readonly LongDay[];
  /** How many of the sun's own days the local count has absorbed here since O0. */
  readonly absorbed: number;
}

const kindOf = (season: Arc): LongDayKind => (season.kind === "day" ? "long day" : "long night");

function asLongDays(
  span: LongDaySpan,
  place: Locality,
  ordinals: Map<LongDayKind, number>,
  localDay: number = localDayNumber(span.start, span.end, place),
): LongDay[] {
  const day = creatureDayBetween(span.start, span.end, place, localDay);
  return span.seasons.map((season) => ({
    kind: kindOf(season),
    ordinal: ordinals.get(kindOf(season))!,
    day,
    season,
    absorbed: span.absorbed,
  }));
}

/** The long days and long nights at a place since O0, through `through`. */
export function polarHistory(place: Locality, through: Instant): PolarHistory {
  const [epochStart] = epochDay(place);
  const counts = new Map<LongDayKind, number>([["long day", 0], ["long night", 0]]);
  const all: LongDay[] = [];
  // Walk the simulation forward, keeping the running count of absorbed days
  // (the long day in progress at O0 is where the count starts, so its own
  // absorbed days are not among them).
  let absorbed = 0;
  for (const span of longDaysBetween(place, epochStart, through + 1)) {
    if (span.start > epochStart) absorbed += span.absorbed;
    for (const season of span.seasons) counts.set(kindOf(season), counts.get(kindOf(season))! + 1);
    all.push(...asLongDays(span, place, counts, sunDateOf(span.end, place.longitude) - absorbed));
  }
  return {
    longDays: all.filter((l) => l.kind === "long day"),
    longNights: all.filter((l) => l.kind === "long night"),
    absorbed,
  };
}

/**
 * The long day or long night holding an instant, with its place in the
 * history: "the 57th long day since O0, a Kinyobi". Empty on an ordinary
 * day; near the poles a day can be both.
 */
export function longDayAt(t: Instant, place: Locality): LongDay[] {
  const [open] = sunsetsAround(t, place);
  const [epochStart] = epochDay(place);
  const counts = new Map<LongDayKind, number>([["long day", 0], ["long night", 0]]);
  if (open >= epochStart) {
    const spans = longDaysBetween(place, epochStart, open + 1);
    const here = spans[spans.length - 1];
    if (!here || here.start !== open) return [];
    for (const span of spans)
      for (const season of span.seasons) counts.set(kindOf(season), counts.get(kindOf(season))! + 1);
    return asLongDays(here, place, counts);
  }
  // Before O0, count back: the last one before O0 is 0.
  const spans = longDaysBetween(place, open, epochStart);
  const here = spans[0];
  if (!here || here.start !== open) return [];
  for (const span of spans.slice(1))
    for (const season of span.seasons) counts.set(kindOf(season), counts.get(kindOf(season))! - 1);
  return asLongDays(here, place, counts);
}
