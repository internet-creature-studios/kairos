import { describe, expect, test } from "vitest";
import { DAY, SECOND, SIDEREAL_YEAR_DAYS, orbitAnniversary, orbitsCompletedAt } from "../src/engine";
import { utc } from "./places";

describe("the O-count, by the true orbit", () => {
  test("orbit 0 begins at the epoch", () => {
    expect(Math.abs(orbitAnniversary(0))).toBeLessThan(SECOND);
    expect(orbitsCompletedAt(0)).toBe(0);
    expect(orbitsCompletedAt(-1)).toBe(-1);
  });

  test("each orbit is a sidereal year, give or take the pulls of the Moon and planets", () => {
    for (let n = 50; n < 60; n++) {
      const days = (orbitAnniversary(n + 1) - orbitAnniversary(n)) / DAY;
      expect(Math.abs(days - SIDEREAL_YEAR_DAYS)).toBeLessThan(0.01);
    }
    const mean = (orbitAnniversary(100) - orbitAnniversary(0)) / 100 / DAY;
    expect(Math.abs(mean - SIDEREAL_YEAR_DAYS)).toBeLessThan(0.001);
  });

  test("the anniversary drifts later through the kept calendar", () => {
    // Today it falls on or just after January 1st.
    const o56 = orbitAnniversary(56);
    expect(o56).toBeGreaterThanOrEqual(utc(2026, 1, 1));
    expect(o56).toBeLessThan(utc(2026, 1, 2));
    const o57 = orbitAnniversary(57);
    expect(o57).toBeGreaterThanOrEqual(utc(2027, 1, 1));
    expect(o57).toBeLessThan(utc(2027, 1, 2));
    // Going back, it falls earlier: about a day every 70 years. In 800 the
    // orbit turned in mid-December.
    const charlemagne = orbitAnniversary(-1169);
    expect(charlemagne).toBeGreaterThan(utc(800, 12, 10));
    expect(charlemagne).toBeLessThan(utc(800, 12, 20));
  });

  test("counting orbits at an instant", () => {
    const o57 = orbitAnniversary(57);
    expect(orbitsCompletedAt(o57 - 1)).toBe(56);
    expect(orbitsCompletedAt(o57)).toBe(57);
    expect(orbitsCompletedAt(utc(2026, 11, 24))).toBe(56);
    expect(orbitsCompletedAt(utc(1900, 6, 1))).toBe(-70);
  });
});
