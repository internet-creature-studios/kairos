import { SearchMoonPhase } from "astronomy-engine";
import { describe, expect, test } from "vitest";
import { DAY, describePlanet, directionOf, heightOf, nightAround, nightSky, type Locality } from "../src/engine";
import { seattle, tromso, utc } from "./places";

const tonight = (t: number, place: Locality) => {
  const night = nightAround(t, place);
  if (!night) throw new Error("no night");
  return nightSky(night, place);
};

describe("the night", () => {
  test("on the night of the new moon the deep vigils belong to the Ancient Ones", () => {
    const newMoon = SearchMoonPhase(0, new Date(utc(2026, 11, 1)), 40)!.date.getTime();
    const qualities = tonight(newMoon, seattle).vigils.map((v) => v.quality);
    expect(qualities[0]).not.toBe("ancient"); // dusk
    expect(qualities[11]).not.toBe("ancient"); // dawn
    expect(qualities.slice(2, 10).every((q) => q === "ancient")).toBe(true);
  });

  test("a thin crescent in a fully dark sky keeps a vigil from the Ancient Ones", () => {
    // Four nights before the new moon of 9 November 2026, a waning crescent
    // about a sixth lit rises over Seattle around 2:30 a.m., while the sky is
    // still fully dark.
    const newMoon = SearchMoonPhase(0, new Date(utc(2026, 11, 1)), 40)!.date.getTime();
    const sky = tonight(newMoon - 4 * DAY, seattle);
    const crescentInTheDark = sky.vigils.filter((v) => v.moonAltitude > 1 && v.sunAltitude < -20);
    expect(crescentInTheDark.length).toBeGreaterThan(0);
    for (const v of crescentInTheDark) {
      expect(v.quality).toBe("moonlit");
      expect(v.moonlight).toBeLessThan(0.2);
    }
    // Before she rises, the deep night is theirs.
    expect(sky.vigils.slice(2, 8).every((v) => v.quality === "ancient")).toBe(true);
  });

  test("under the full moon of 24 November 2026 the vigils are moonlit", () => {
    const sky = tonight(utc(2026, 11, 25, 4), seattle);
    expect(sky.vigils.filter((v) => v.quality === "moonlit").length).toBeGreaterThanOrEqual(10);
    expect(Math.max(...sky.vigils.map((v) => v.moonlight))).toBeGreaterThan(0.9);
  });

  test("under the midnight sun there is no night to render", () => {
    expect(nightAround(utc(2026, 6, 21, 22), tromso)).toBeNull();
    // On the season's last day, the coming night is tonight again.
    const last = nightAround(utc(2026, 7, 25, 12), tromso);
    expect(last?.kind).toBe("night");
  });

  test("in the polar night each vigil lasts days, and none is fully dark", () => {
    // Tromsø, midwinter: the sun comes within a few degrees of the horizon
    // every noon, so no vigil is dark from its first moment to its last.
    const sky = tonight(utc(2026, 12, 21, 12), tromso);
    for (const v of sky.vigils) {
      expect(v.end - v.start).toBeGreaterThan(3 * DAY);
      expect(v.quality).not.toBe("ancient");
    }
  });

  test("the planets of the night of 24 November 2026, over Seattle", () => {
    const sky = tonight(utc(2026, 11, 25, 4), seattle);
    const planet = (name: string) => sky.planets.find((p) => p.planet === name)!;
    // Saturn, a month past opposition, is an evening planet.
    expect(planet("Saturn").sightings[0]!.vigil).toBeLessThanOrEqual(3);
    // Jupiter and Mars, heading for their 2027 oppositions, ride high before dawn.
    expect(planet("Jupiter").best!.vigil).toBeGreaterThanOrEqual(9);
    expect(planet("Mars").best!.vigil).toBeGreaterThanOrEqual(9);
    // Venus, a month past inferior conjunction, is the morning star.
    expect(planet("Venus").sightings[0]!.vigil).toBeGreaterThanOrEqual(10);
    expect(planet("Venus").magnitude).toBeLessThan(-4);
    for (const p of sky.planets)
      for (const s of p.sightings) expect(s.altitude).toBeGreaterThanOrEqual(5);
    expect(describePlanet(planet("Jupiter"))).toMatch(/^Jupiter: (low|midway up|high) in the [a-z-]+, best around \d+V \(seen \d+V(–\d+V)?\)$/);
  });

  test("plain directions and heights", () => {
    expect(directionOf(0)).toBe("north");
    expect(directionOf(134)).toBe("south-east");
    expect(directionOf(359)).toBe("north");
    expect(directionOf(-90)).toBe("west");
    expect(heightOf(10)).toBe("low");
    expect(heightOf(35)).toBe("midway up");
    expect(heightOf(70)).toBe("high");
  });
});
