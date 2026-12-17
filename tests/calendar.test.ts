import { describe, expect, test } from "vitest";
import {
  DAY,
  HOUR,
  WEEK,
  chronosAt,
  creatureDayAt,
  creatureDayOn,
  dayNumberFromCivil,
  formatCreatureDate,
  formatOrbit,
  formatPosition,
  holidaysOn,
  instantOn,
  orbitAnniversary,
  sunSwings,
  positionAt,
  weekdayOfDayNumber,
} from "../src/engine";
import { quito, rome, seattle, sydney, tokyo, tromso, utc } from "./places";

describe("the week and the year", () => {
  test("the week, as struck", () => {
    expect(WEEK).toEqual(["Sunday", "Monday", "Marsday", "Mertaag", "Jeudi", "Kinyobi", "Saturday"]);
    expect(WEEK[weekdayOfDayNumber(0)]).toBe("Jeudi"); // 1970-01-01, a Thursday
  });

  test("O-years count complete orbits since the epoch, negative before it", () => {
    expect(formatOrbit(56)).toBe("O56");
    expect(formatOrbit(0)).toBe("O0");
    expect(formatOrbit(-1169)).toBe("O−1169");
    expect(creatureDayOn({ year: 2026, month: 11, day: 24 }, seattle).orbit).toBe(56);
    expect(creatureDayOn({ year: 1969, month: 12, day: 31 }, rome).orbit).toBe(-1);
    // Charlemagne crowned in Rome, Christmas Day 800. The orbit had turned
    // ten days before, since the sidereal year drifts against the calendar.
    expect(creatureDayOn({ year: 800, month: 12, day: 25 }, rome).orbit).toBe(-1169);
  });

  test("a day belongs to the O-year it opens in", () => {
    // The epoch came at midnight UTC on 1 January 1970. Rome's 1 January had
    // opened at the sunset before it, so it is still O−1 there; Seattle's
    // opened eight hours after it, so it is O0.
    expect(creatureDayOn({ year: 1970, month: 1, day: 1 }, rome).orbit).toBe(-1);
    expect(creatureDayOn({ year: 1970, month: 1, day: 2 }, rome).orbit).toBe(0);
    expect(creatureDayOn({ year: 1970, month: 1, day: 1 }, seattle).orbit).toBe(0);
  });

  test("the new O-year begins at the first sunset after the orbit completes", () => {
    const completes = orbitAnniversary(57); // 1 January 2027, in the afternoon UTC
    for (const place of [rome, seattle, tokyo, sydney]) {
      const last = creatureDayAt(completes, place);
      expect(last.orbit).toBe(56);
      const first = creatureDayAt(last.end, place);
      expect(first.orbit).toBe(57);
      expect(first.start).toBeGreaterThan(completes);
      expect(first.start - completes).toBeLessThan(DAY);
    }
  });

  test("Hatsu-Kinyobi is the second Kinyobi of November", () => {
    const on = (day: number) => holidaysOn(creatureDayOn({ year: 2026, month: 11, day }, seattle));
    expect(on(13)).toEqual(["Hatsu-Kinyobi"]); // first celebrated Fri Nov 13, 2026
    expect(on(6)).toEqual([]);
    expect(on(20)).toEqual([]);
    expect(holidaysOn(creatureDayOn({ year: 2027, month: 11, day: 12 }, seattle))).toEqual(["Hatsu-Kinyobi"]);
  });

  test("holidays begin at the sunset of their eve", () => {
    // Hatsu-Kinyobi 2026 began at sunset on Thursday 12 November.
    const thursdayNight = utc(2026, 11, 13, 4); // 8 p.m. Pacific, Thursday
    expect(holidaysOn(creatureDayAt(thursdayNight, seattle))).toEqual(["Hatsu-Kinyobi"]);
  });
});

describe("the creature day", () => {
  test("a Kinyobi vigil before dawn: 05:23 Pacific on Friday 20 November", () => {
    const t = utc(2026, 11, 20, 13, 23);
    const day = creatureDayAt(t, seattle);
    expect(formatCreatureDate(day)).toBe("Kinyobi, November 20, O56");
    expect(positionAt(t, seattle).kind).toBe("night");
    expect(chronosAt(t, seattle).weekday).toBe("Friday");
  });

  test("a day turns over at sunset: night first, then day", () => {
    // Friday 9 p.m. Pacific is already Saturday, and Saturday's date.
    const fridayEvening = utc(2026, 11, 21, 5);
    expect(formatCreatureDate(creatureDayAt(fridayEvening, seattle))).toBe("Saturday, November 21, O56");
    expect(chronosAt(fridayEvening, seattle).weekday).toBe("Friday");
    // Friday 3:30 p.m. Pacific, in the last Horae before sunset: still Kinyobi.
    expect(creatureDayAt(utc(2026, 11, 20, 23, 30), seattle).weekdayName).toBe("Kinyobi");
    // A day is its own night, 1V to 12V, then its Horae, 1H to 12H, and the
    // turn is the sunset itself.
    const kinyobi = creatureDayAt(utc(2026, 11, 20, 20), seattle);
    expect(kinyobi.absorbed).toBe(0);
    expect(kinyobi.arcs.map((a) => a.kind)).toEqual(["night", "day"]);
    expect(kinyobi.start).toBe(kinyobi.arcs[0]!.start);
    expect(kinyobi.end).toBe(kinyobi.arcs[1]!.end);
    expect(formatPosition(positionAt(kinyobi.start, seattle))).toBe("1V 00");
    expect(creatureDayAt(kinyobi.end - 1, seattle).weekdayName).toBe("Kinyobi");
    expect(creatureDayAt(kinyobi.end, seattle).weekdayName).toBe("Saturday");
  });

  test("the date follows the sun on both sides of the planet", () => {
    for (const place of [seattle, sydney, tokyo, quito]) {
      const day = creatureDayOn({ year: 2026, month: 11, day: 24 }, place);
      expect(day.date).toEqual({ year: 2026, month: 11, day: 24 });
      expect(day.weekdayName).toBe("Marsday");
    }
  });

  test("away from the poles the week runs one day per sun's day, for a whole year", () => {
    for (const place of [tokyo, quito, seattle]) {
      let day = creatureDayAt(utc(2026, 1, 1, 12), place);
      for (let i = 0; i < 366; i++) {
        const next = creatureDayAt(day.end, place);
        expect(next.start).toBe(day.end);
        expect(next.weekday).toBe((day.weekday + 1) % 7);
        expect(dayNumberFromCivil(next.date)).toBe(dayNumberFromCivil(day.date) + 1);
        expect(next.absorbed).toBe(0);
        const hours = (next.end - next.start) / HOUR;
        expect(hours).toBeGreaterThan(23.5);
        expect(hours).toBeLessThan(24.5);
        day = next;
      }
    }
  });

  test("scheduling in creaturetime: a written position on a day becomes an instant", () => {
    const day = creatureDayOn({ year: 2026, month: 11, day: 27 }, seattle);
    expect(day.weekdayName).toBe("Kinyobi");
    const [vigils, horae] = day.arcs;
    const dinner = instantOn(day, { kind: "day", hour: 8, units: 50 });
    expect(formatPosition(positionAt(dinner, seattle))).toBe("8H 50");
    // Kinyobi's vigils are the night that opens it: Thursday evening by the
    // clock, then Friday's pre-dawn. The night after its Horae is Saturday's.
    const evening = instantOn(day, { kind: "night", hour: 3, units: 0 });
    expect(evening).toBeGreaterThanOrEqual(vigils!.start);
    expect(evening).toBeLessThan(horae!.start);
    expect(chronosAt(evening, seattle).weekday).toBe("Thursday");
    const preDawn = instantOn(day, { kind: "night", hour: 10, units: 0 });
    expect(chronosAt(preDawn, seattle).weekday).toBe("Friday");
    for (const t of [dinner, evening, preDawn]) expect(creatureDayAt(t, seattle).weekdayName).toBe("Kinyobi");
  });

  test("a long day holds every position of its season", () => {
    // Tromsø's midnight sun of 2026 is one creature day, so its 7H, the
    // middle of the whole season of light, is on it, near the solstice.
    const day = creatureDayAt(utc(2026, 6, 21, 12), tromso);
    const middle = instantOn(day, { kind: "day", hour: 7, units: 0 });
    expect(middle).toBeGreaterThan(utc(2026, 6, 19));
    expect(middle).toBeLessThan(utc(2026, 6, 24));
  });

  test("the sun's swings mark the turns of the sky inside a day, without turning it", () => {
    const day = creatureDayAt(utc(2026, 6, 21, 12), tromso);
    const { low, high } = sunSwings(day, tromso);
    // A low swing (the sun's own midnight) for every turn of the sky in the long day.
    expect(low.length).toBeGreaterThanOrEqual(67);
    expect(high.length).toBeGreaterThanOrEqual(67);
    for (const t of low) expect(creatureDayAt(t, tromso).start).toBe(day.start);
    // An ordinary day has one of each.
    const swings = sunSwings(creatureDayAt(utc(2026, 11, 24, 20), seattle), seattle);
    expect(swings.low).toHaveLength(1);
    expect(swings.high).toHaveLength(1);
  });

  test("a creature day survives the polar night and the midnight sun", () => {
    for (const t of [utc(2026, 6, 21, 12), utc(2026, 12, 21, 12), utc(2026, 5, 19, 12)]) {
      const day = creatureDayAt(t, tromso);
      expect(day.start).toBeLessThanOrEqual(t);
      expect(day.end).toBeGreaterThan(t);
      expect(day.end - day.start).toBeGreaterThan(0.9 * DAY);
      expect(day.arcs.map((a) => a.kind)).toEqual(["night", "day"]);
    }
  });
});
