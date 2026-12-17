// The O-count: complete orbits of the Earth around the Sun since the epoch.
//
// An orbit is complete when the Earth is back at the same place around the
// Sun, measured against the distant stars, as it was at the epoch
// (1970-01-01, 00:00 UTC). That is the sidereal year, about 365.2564 days:
// some twenty minutes longer than the year of the seasons that the kept
// calendar follows, so the anniversary drifts later through the calendar by
// about a day every 70 years. It is the truth of the count. Struck by the
// founder with Dain, 2026-11-24 (spec Addendum 8). January 1st still stands
// for the ordinary calendar; this is the O-year's own turn.
//
// The anniversaries come from the Earth's true position (astronomy-engine),
// so the small pulls of the Moon and the planets are in them too.

import { Body, HelioVector, RotateVector, Rotation_EQJ_ECL, SphereFromVector } from "astronomy-engine";
import { DAY, SECOND, type Instant } from "./substrate";

/** The mean sidereal year, in days. */
export const SIDEREAL_YEAR_DAYS = 365.256363;
/** The count starts at the Unix epoch: O0 begins at 1970-01-01, 00:00 UTC. */
export const ORBIT_EPOCH: Instant = 0;

const ECLIPTIC_J2000 = Rotation_EQJ_ECL();
const YEAR = SIDEREAL_YEAR_DAYS * DAY;
const DEGREES_PER_MS = 360 / YEAR;

/** The Earth's heliocentric longitude, degrees, in the J2000 ecliptic: fixed against the stars. */
function earthLongitude(t: Instant): number {
  const ecliptic = RotateVector(ECLIPTIC_J2000, HelioVector(Body.Earth, new Date(t)));
  return SphereFromVector(ecliptic).lon;
}

const wrap180 = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
const EPOCH_LONGITUDE = earthLongitude(ORBIT_EPOCH);

const anniversaries = new Map<number, Instant>();

/**
 * The instant the Earth completes its nth orbit since the epoch, when O(n)
 * begins. n = 0 is the epoch itself; negative n count back before it.
 */
export function orbitAnniversary(n: number): Instant {
  const known = anniversaries.get(n);
  if (known !== undefined) return known;
  let t = ORBIT_EPOCH + n * YEAR;
  for (let i = 0; i < 10; i++) {
    const step = wrap180(earthLongitude(t) - EPOCH_LONGITUDE) / DEGREES_PER_MS;
    t -= step;
    if (Math.abs(step) < SECOND / 10) break;
  }
  anniversaries.set(n, t);
  return t;
}

/** How many orbits the Earth has completed since the epoch, at an instant. Negative before it. */
export function orbitsCompletedAt(t: Instant): number {
  let n = Math.floor((t - ORBIT_EPOCH) / YEAR);
  while (orbitAnniversary(n) > t) n--;
  while (orbitAnniversary(n + 1) <= t) n++;
  return n;
}
