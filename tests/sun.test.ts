import { describe, expect, test } from "vitest";
import { DAY, HOUR, arcAt, sunTimeline } from "../src/engine";
import { london, longyearbyen, minutes, newYork, quito, seattle, tokyo, tromso, utc } from "./places";

const within = (actual: number, expected: number, toleranceMinutes: number) =>
  expect(Math.abs(minutes(actual - expected))).toBeLessThanOrEqual(toleranceMinutes);

describe("arcs of light", () => {
  test("sunrise and sunset match the published times", () => {
    // New York, winter solstice: 7:16 EST to 4:31 EST.
    const ny = arcAt(utc(2026, 12, 21, 17), newYork);
    expect(ny.kind).toBe("day");
    within(ny.start, utc(2026, 12, 21, 12, 16), 3);
    within(ny.end, utc(2026, 12, 21, 21, 31), 3);
    // London, winter solstice: 08:04 to 15:53 GMT.
    const ldn = arcAt(utc(2026, 12, 21, 12), london);
    within(ldn.start, utc(2026, 12, 21, 8, 4), 3);
    within(ldn.end, utc(2026, 12, 21, 15, 53), 3);
    // Tokyo, summer solstice: 4:25 to 19:00 JST.
    const tyo = arcAt(utc(2026, 6, 21, 3), tokyo);
    within(tyo.start, utc(2026, 6, 20, 19, 25), 3);
    within(tyo.end, utc(2026, 6, 21, 10, 0), 3);
  });

  test("at the equator a day is a little over twelve hours, all year", () => {
    for (const month of [3, 6, 9, 12]) {
      const arc = arcAt(utc(2026, month, 21, 17), quito);
      expect(arc.kind).toBe("day");
      const hours = (arc.end - arc.start) / HOUR;
      expect(hours).toBeGreaterThan(12.0);
      expect(hours).toBeLessThan(12.2);
    }
  });

  test("arcs alternate day and night with no gaps or overlaps", () => {
    for (const [place, from] of [
      [seattle, utc(2026, 1, 1)],
      [tromso, utc(2026, 5, 1)], // into the midnight sun
      [tromso, utc(2026, 7, 10)], // out of it
      [tromso, utc(2026, 11, 15)], // into the polar night
      [longyearbyen, utc(2026, 4, 1)],
    ] as const) {
      const to = from + 40 * DAY;
      const arcs = sunTimeline(place, from, to);
      expect(arcs[0]!.start).toBeLessThanOrEqual(from);
      expect(arcs[arcs.length - 1]!.end).toBeGreaterThan(to);
      for (let i = 1; i < arcs.length; i++) {
        expect(arcs[i]!.start).toBe(arcs[i - 1]!.end);
        expect(arcs[i]!.kind).not.toBe(arcs[i - 1]!.kind);
        expect(arcs[i]!.end).toBeGreaterThan(arcs[i]!.start);
      }
    }
  });

  test("a polar season is one endless arc, from a real sunrise or sunset to the next", () => {
    // Tromsø's midnight sun: from the sunrise of 18 May to the sunset of
    // 25 July (UTC). One Hora lasts more than five days.
    const summer = arcAt(utc(2026, 6, 21, 12), tromso);
    expect(summer.kind).toBe("day");
    expect(summer.source).toBe("midnight-sun");
    within(summer.start, utc(2026, 5, 17, 23, 0), 30);
    within(summer.end, utc(2026, 7, 25, 22, 28), 30);
    expect((summer.end - summer.start) / 12 / DAY).toBeGreaterThan(5);
    // Its polar night: 27 November to 15 January.
    const winter = arcAt(utc(2026, 12, 21, 12), tromso);
    expect(winter.source).toBe("polar-night");
    within(winter.start, utc(2026, 11, 27, 10, 51), 30);
    within(winter.end, utc(2027, 1, 15, 10, 28), 30);
    // Longyearbyen's sun stays down from late October to mid-February.
    const svalbard = arcAt(utc(2026, 12, 21, 12), longyearbyen);
    expect(svalbard.source).toBe("polar-night");
    expect((svalbard.end - svalbard.start) / DAY).toBeGreaterThan(110);
    // An ordinary Tromsø spring day still has its own sunrise and sunset.
    expect(arcAt(utc(2026, 3, 20, 12), tromso).source).toBe("horizon");
    // A month inside the midnight sun is all one arc.
    expect(sunTimeline(tromso, utc(2026, 6, 1), utc(2026, 7, 1))).toEqual([summer]);
  });

  test("an arc holds the instant it was asked about", () => {
    for (let t = utc(2026, 11, 1); t < utc(2026, 11, 4); t += 37 * 60_000) {
      const arc = arcAt(t, seattle);
      expect(arc.start).toBeLessThanOrEqual(t);
      expect(arc.end).toBeGreaterThan(t);
    }
  });
});
