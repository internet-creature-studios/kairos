import { describe, expect, test } from "vitest";
import {
  DAY,
  creatureDayAt,
  creatureDayOn,
  dateAt,
  formatCreatureDate,
  longDayAt,
  polarHistory,
  sunTimeline,
  type Locality,
} from "../src/engine";
import { longyearbyen, mcmurdo, reykjavik, seattle, tromso, utc } from "./places";

const SLOW = 120_000;

/** The simulation done the plain way: walk every sunset from the epoch's day and count. */
function stepSunsetBySunset(place: Locality, years: number) {
  const first = creatureDayAt(0, place);
  let local = first.localDay;
  let mismatches = 0;
  let sunsets = 0;
  for (const arc of sunTimeline(place, first.end - 1, first.start + years * 365 * DAY)) {
    if (arc.kind !== "night" || arc.start < first.end) continue;
    local += 1;
    sunsets += 1;
    const day = creatureDayAt(arc.start, place);
    if (day.start !== arc.start || day.localDay !== local) mismatches += 1;
  }
  return { sunsets, mismatches };
}

describe("the local day count, a simulation from O0", () => {
  test("stepping sunset by sunset from O0 gives the engine's count, north and south", () => {
    for (const place of [tromso, longyearbyen, mcmurdo]) {
      const { sunsets, mismatches } = stepSunsetBySunset(place, 4);
      expect(sunsets).toBeGreaterThan(300);
      expect(mismatches).toBe(0);
    }
  }, SLOW);

  test("a polar season is one long day, and the count then advances by one", () => {
    const summer = creatureDayAt(utc(2026, 6, 21, 12), tromso);
    // From the sunset of 17 May to the sunset of 25 July (UTC): 69 days.
    expect(summer.start).toBeGreaterThan(utc(2026, 5, 17, 21));
    expect(summer.start).toBeLessThan(utc(2026, 5, 17, 23));
    expect(summer.end).toBeGreaterThan(utc(2026, 7, 25, 21));
    expect(summer.end).toBeLessThan(utc(2026, 7, 25, 23));
    expect(summer.arcs.map((a) => a.source)).toEqual(["horizon", "midnight-sun"]);
    const before = creatureDayAt(summer.start - 1, tromso);
    const after = creatureDayAt(summer.end, tromso);
    expect(before.localDay).toBe(summer.localDay - 1);
    expect(after.localDay).toBe(summer.localDay + 1);
    expect(after.weekday).toBe((summer.weekday + 1) % 7);
    // The day after the long day is ordinary again.
    expect(after.end - after.start).toBeLessThan(1.1 * DAY);
  }, SLOW);

  test("no resyncs: the local count stays behind by the days it absorbed", () => {
    const now = creatureDayAt(utc(2026, 11, 24, 22), tromso);
    // Fifty-seven summers of about 68 days and fifty-seven winters of about
    // 48: some eighteen years absorbed.
    expect(now.absorbed).toBeGreaterThan(6500);
    expect(now.absorbed).toBeLessThan(6700);
    // The months stay with the sun: only the weekday carries the offset.
    expect(now.date).toEqual({ year: 2026, month: 11, day: 25 });
    expect(now.weekday).not.toBe(creatureDayAt(utc(2026, 11, 24, 22), seattle).weekday);
    // Longyearbyen's longer seasons absorb nearly twice as much.
    expect(creatureDayAt(utc(2026, 11, 24, 22), longyearbyen).absorbed).toBeGreaterThan(13_000);
  }, SLOW);

  test("wherever the sun sets every day, the count is the sun's own", () => {
    for (const place of [seattle, reykjavik]) {
      const day = creatureDayAt(utc(2026, 11, 24, 22), place);
      expect(day.absorbed).toBe(0);
      expect(polarHistory(place, utc(2026, 11, 24)).longDays).toHaveLength(0);
    }
  });

  test("the simulation starts from the day in progress at O0", () => {
    // In Tromsø that was a long night, from the sunset of 27 November 1969
    // to the sunset of 15 January 1970, which carries the date it closed on.
    const first = creatureDayAt(0, tromso);
    expect(first.arcs.map((a) => a.source)).toEqual(["polar-night", "horizon"]);
    expect(formatCreatureDate(first)).toBe("Jeudi, January 15, O−1");
    expect(first.absorbed).toBe(0);
  }, SLOW);

  test("any historical instant has its local creature date, and the dates find their days", () => {
    for (const t of [utc(1985, 3, 3, 12), utc(2026, 6, 21, 12), utc(2026, 11, 24, 22)]) {
      const day = creatureDayAt(t, tromso);
      expect(creatureDayOn(day.date, tromso).start).toBe(day.start);
    }
  }, SLOW);

  test("inside a long day the date runs on with the sun while the weekday holds", () => {
    const summer = creatureDayAt(utc(2026, 6, 21, 12), tromso);
    expect(summer.firstDate).toEqual({ year: 2026, month: 5, day: 18 });
    expect(summer.date).toEqual({ year: 2026, month: 7, day: 25 });
    expect(dateAt(summer, utc(2026, 6, 21, 12), tromso)).toEqual({ year: 2026, month: 6, day: 21 });
    expect(dateAt(summer, summer.start, tromso)).toEqual(summer.firstDate);
    expect(dateAt(summer, summer.end - 1, tromso)).toEqual(summer.date);
    expect(formatCreatureDate(summer, { t: utc(2026, 6, 21, 12), place: tromso })).toMatch(/, June 21, O56$/);
    // Every date of the season finds the long day.
    expect(creatureDayOn({ year: 2026, month: 6, day: 1 }, tromso).start).toBe(summer.start);
    // The day after it carries the next of the sun's dates.
    expect(creatureDayAt(summer.end, tromso).date).toEqual({ year: 2026, month: 7, day: 26 });
  }, SLOW);

  test("before O0 the count runs back the same way", () => {
    const first = creatureDayAt(0, tromso);
    const before = creatureDayAt(first.start - 1, tromso);
    expect(before.localDay).toBe(first.localDay - 1);
    const summer1969 = creatureDayAt(utc(1969, 6, 21, 12), tromso);
    const after = creatureDayAt(summer1969.end, tromso);
    expect(after.localDay).toBe(summer1969.localDay + 1);
  }, SLOW);
});

describe("a place's polar history", () => {
  test("Tromsø since O0: its long days and long nights, their spans and weekdays", () => {
    const history = polarHistory(tromso, utc(2026, 11, 24, 22));
    expect(history.longDays).toHaveLength(57);
    expect(history.longNights).toHaveLength(57);
    expect(history.longDays.map((l) => l.ordinal)).toEqual(Array.from({ length: 57 }, (_, i) => i + 1));
    for (const l of history.longDays) {
      expect(l.season.source).toBe("midnight-sun");
      const days = (l.day.end - l.day.start) / DAY;
      expect(days).toBeGreaterThan(65);
      expect(days).toBeLessThan(73);
    }
    for (const l of history.longNights) {
      expect(l.season.source).toBe("polar-night");
      expect((l.day.end - l.day.start) / DAY).toBeGreaterThan(45);
    }
    // The first long night is the one in progress at O0.
    expect(history.longNights[0]!.day.start).toBeLessThan(0);
    expect(history.absorbed).toBe(creatureDayAt(utc(2026, 11, 24, 22), tromso).absorbed);
  }, SLOW);

  test("inside a long day: its place in the history, and the weekday it carries", () => {
    const [here, ...rest] = longDayAt(utc(2026, 6, 21, 12), tromso);
    expect(rest).toHaveLength(0);
    expect(here!.kind).toBe("long day");
    expect(here!.ordinal).toBe(57); // the summer of 2026
    expect(here!.day.weekdayName).toBe(creatureDayAt(utc(2026, 6, 21, 12), tromso).weekdayName);
    // An ordinary spring day is no feature at all.
    expect(longDayAt(utc(2026, 3, 20, 12), tromso)).toEqual([]);
    // In Longyearbyen the long night of the 2026–27 winter is already its 58th.
    expect(longDayAt(utc(2026, 11, 24, 22), longyearbyen).map((l) => [l.kind, l.ordinal])).toEqual([["long night", 58]]);
  }, SLOW);

  test("the south has its own: McMurdo's long day holds the December solstice", () => {
    const [here] = longDayAt(utc(2026, 12, 21, 12), mcmurdo);
    expect(here!.kind).toBe("long day");
    // O0 fell inside McMurdo's summer of 1969–70, so that long day was its
    // first, and the summer of 2026–27 is its 58th.
    expect(here!.ordinal).toBe(58);
    expect(creatureDayAt(0, mcmurdo).arcs.map((a) => a.source)).toEqual(["horizon", "midnight-sun"]);
  }, SLOW);

  test("before O0 they count down from 0", () => {
    expect(longDayAt(utc(1969, 6, 21, 12), tromso).map((l) => l.ordinal)).toEqual([0]);
    expect(longDayAt(utc(1968, 6, 21, 12), tromso).map((l) => l.ordinal)).toEqual([-1]);
  }, SLOW);
});
