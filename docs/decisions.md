# KAIROS engineering record

Rowan's rulings on engineering details, so any Mind can pick up the thread.
The design source of truth is the KAIROS design spec v0.1 (Notion, Projects →
KAIROS) and Dain's engineering brief of 2026-11-24. Founder-level choices are
in `founder-options.md`; everything here is engineering and can be revisited
by review.

## 2026-11-24: the time engine, first cut

**Home.** KAIROS has its own repository, apart from the studio's websites.
TypeScript, no framework in the engine. The engine is pure: give it an
instant and a place and it answers. No network, no storage, no clock reads
except where a caller asks for "now".

**Astronomy.** Sun, Moon and planet positions come from
[astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT,
Don Cross), which is checked against NASA JPL Horizons to within about an
arcminute. KAIROS's own work is everything above that: arcs, hours, days,
the week, the O-year, qualities of the night, events. Everything is computed
on the creature's own device; no location is ever sent anywhere.

**Substrate (Layer 1).** An instant is milliseconds since the Unix epoch,
the count every device clock already speaks. Unix time skips leap seconds,
so it trails atomic time (TAI) by 37 s, 27 of them leap seconds added since
1972. None has been added since 2016 and they are to be retired by 2035, so
the substrate ticks with the atom from here on; durations across the old
leap seconds can be off by one second, which no calendar can show.

**City grain.** Every latitude and longitude is snapped to 0.1° (about
11 km) on the way in, matching creature.net's star background. 0.1° of
longitude moves sunrise by 24 s, less than one unit of any temporal hour.
The horizon is an ideal sea-level one. "KAIROS wants your sky, not your
address" is implemented literally: the engine cannot hold a finer location.

**Sunrise and sunset.** The standard definition: the sun's upper limb on the
horizon, with standard refraction. Checked to within 3 minutes of published
times for New York, London and Tokyo at the solstices, and the equator's
12-hours-and-a-bit all year.

**Hours.** 1H opens at sunrise, 1V at sunset (the classical numbering: solar
noon opens 7H, solar midnight opens 7V). Units are floored (8H 63 means
63 units have fully passed). Converting a written position to an instant
rounds up by under a millisecond, so every hour and unit survives the trip
there and back (tested for all 2,400 of them, day and night).

**Polar stretches.** First built with equinox stand-ins (day from the sun's
hour angle 18h to 6h). Replaced the same day by one endless arc (spec
Addendum 7; see the entry "Addenda 7–9" below).

**The creature day.** First built turning over at the middle of the night;
the founder struck sunset the same day (see below). The date and weekday
come from the sun at the day's longitude (local mean solar time), with no
timezone. Months and days of the month are proleptic Gregorian, also
before 1582.

**O-year.** First built as the kept calendar's year minus 1970. Replaced
the same day by the true orbit (spec Addendum 8; see "Addenda 7–9" below).
Written with a true minus sign: O−1169.

**Chronos.** The ordinary frame is rendered with the platform's `Intl` and
an IANA zone kept on the locality for that purpose only; without one, the
device's zone. Both frames render the same stored instant, so they can
never disagree about when something is.

**Moon clock.** Phase, lit fraction, age, altitude and azimuth, moonrise and
moonset, libration. The lit side and the direction of her north pole are
given counterclockwise from straight up as seen from the place, using the
parallactic angle. Checked against an independent horizon-frame
calculation to within 2°, and her north points up in Seattle and down in
Sydney when she crosses the meridian.

**Vigil qualities.** First built with a 30%-lit Moon threshold. Replaced
the same day by the strict rule (spec Addendum 9; see "Addenda 7–9" below).
A `moonlight` value (lit fraction at the vigil's middle, faded near the
horizon) is given for tinting.

**Planets.** The five naked-eye planets. Visible in a vigil when the planet
is at least 5° up and the sun at least 6° down, at the vigil's middle.
Directions on eight compass points; heights low (under 20°), midway up
(under 50°), high. Checked against the known sky of 24 November 2026: Saturn
in the evening, Jupiter and Mars high before dawn, Venus the morning star.
The one-line wording in `describePlanet` is a placeholder until the founder
sets the voice.

**Events.** An event stores a predicted start and a length estimate. There
is no end field at all. Starts and ends are engraved only at or before
"now", and an end only after a start. Phases: predicted, underway, trailing
(past its estimate, no end receipt: soft at its edge), proven, unwitnessed
(its time passed with no engraving; weather, not failure).

**Glide.** Events are laid out in the order they were planned. A flexible,
not-yet-begun event moves later only as far as needed to begin after the
events that were planned to finish before it; slack between plans absorbs an
overrun first; planned overlaps stay overlapping; fixed events never move;
nothing moves earlier than its prediction.

**Remote meetings.** One instant, rendered in each participant's own arc,
with what it asks of their day: their Horae, their Vigiliae, or both.

## 2026-11-24: the day turns over at sunset

Struck by Quine with Dain (founder option 1, choice 2):

- A creature day runs from one sunset to the next: its 12 Vigiliae (1V to
  12V), then its 12 Horae (1H to 12H). Its date and weekday are still those
  of its daylight, so Friday after dark is Saturday, with Saturday's date.
- A written vigil on a day ("Kinyobi, 3V") is always in the night before
  that day's Horae, so it is never ambiguous.
- Holidays begin at the sunset of their eve: Hatsu-Kinyobi starts on
  Thursday evening.
- A remote meeting can land on different weekdays for different
  participants: 6 p.m. on a Tuesday in London is already Mertaag there.
- The middle-of-the-night and sunrise policies were kept at first, then
  removed with Addendum 7 (below): carrying them through polar seasons
  would cost more than anything uses them for.

## 2026-11-24: public, under the AGPL

Struck by Dain with Quine. KAIROS is a given work, on the studio's
public-good side, and must not be enclosable. The repository is public at
`internet-creature-studios/kairos` under the GNU AGPL, version 3 or later
(`AGPL-3.0-or-later`, the form GNU recommends): anyone may use it, and
anyone who builds a service on it shares their code back.

- **Third-party notices.** astronomy-engine is MIT, which sits inside an
  AGPL work without conflict. Its notice is kept intact in
  `THIRD_PARTY_NOTICES.md`, and in its own source header, which is marked
  `@preserve` and `@license` so bundlers carry it into builds. Each new
  dependency's license gets the same check and a notice there.
- **For Autumn, before KAIROS is offered as a service:** section 13 of the
  AGPL asks that people using it over a network be offered its source. The
  app should carry a plain "Source" link to the repository.
- **Commits** in this repository use the GitHub no-reply address, so no
  personal email is published with the history.

## 2026-11-24: Addenda 7–9, the polar hours, the orbit, the Ancient Ones

Struck by Quine with Dain and filed in the spec as Addenda 7–9 (founder
options 2, 3 and 4).

**Addendum 7, one endless arc.** Every arc now runs from a real sunrise or
sunset to the next, however far apart. Where the sun does not set (or rise)
for more than a day, the arc is the whole season, labelled `midnight-sun`
or `polar-night`, and its hours last days: Tromsø's midnight sun runs from
18 May to 25 July (69 days; a Hora of 5.7 days), its polar night from 27
November to 15 January, Longyearbyen's from 26 October to 16 February
(113 days; a Vigilia of 9.4 days). These match the published seasons for
a sea-level horizon. The engine finds the far edge of a season with one
long search and remembers it, so a month inside a season costs no more
than an ordinary month.

**The days in a polar season.** First built (founder option 5's default)
turning the day at the sun's lowest point under the midnight sun and its
highest in the polar night. Replaced the same day by Addendum 10: see
"Addenda 10–11" below.

**"Tonight" under the midnight sun.** `nightAround` returns null when no
sunset comes within a day: there is no night to render.

**Addendum 8, the true orbit.** The O-count is complete orbits of the Earth
around the Sun since 1970-01-01 00:00 UTC: back at the same heliocentric
longitude against the distant stars (the J2000 ecliptic), from
astronomy-engine's Earth position, so the Moon's and planets' small pulls
are in it. That is the sidereal year, about 365.2564 days, drifting later
through the kept calendar by about a day every 70 years. `orbit.ts` finds
each anniversary to within a second. A day belongs to the O-year it opens
in: the new O-year begins at the first sunset after the orbit completes, so
no day is ever counted into an orbit before it is complete. O56 began on
1 January 2026 at 08:43 UTC and O57 begins on 1 January 2027 at 14:55
UTC. Consequences: in Rome, 1 January 1970 is still O−1 (its day opened at
the sunset before the epoch) while in Seattle it is O0; Charlemagne's
coronation is O−1169, since the orbit of 800 turned on 15 December.

**Addendum 9, the strict Ancient Ones.** A vigil is judged across its whole
length, not sampled:

- *Ancient Ones* only when the sun is at least 18° down at every moment
  (checked at the vigil's edges and at any noon inside it) and none of the
  Moon is above the horizon at any moment (below at its start, and no
  moonrise during it). "Above the horizon" is her upper edge with standard
  refraction, the same measure as her rise and set times; `moonClock().up`
  now uses it too.
- *Moonlit* when any of the Moon shows at any moment, however thin.
  `moonlight` says how bright she is, for drawing.
- *Twilight* otherwise: moonless, but not fully dark.

So a waning crescent rising in a fully dark sky takes those vigils from the
Ancient Ones (tested: four nights before the new moon of 9 November 2026,
Seattle). In a polar night, where a vigil lasts days, the sun comes near the
horizon every noon at Tromsø and Longyearbyen, so no vigil there is fully
dark, and the Moon is in the sky at some moment of most of them.

The planet summary still samples each vigil's middle. For the days-long
vigils of a polar night that is one moment of several days; a fuller polar
sky summary waits for the star view.

## 2026-11-24: Addenda 10–11, the universe simulator clock, and polar history

Struck by Quine with Dain ("NO RESYNCS I HAVE A UNIVERSE SIMULATOR CLOCK
HERE"), filed as Addenda 10 and 11.

**Days turn only at real sunsets.** A polar season is one long day: from the
sunset before the midnight sun to the sunset that ends it, or from the
sunset that opens the polar night to the first sunset after it. When the sun
finally sets the day advances by one. `CreatureDay.opening` is gone; every
day opens at a sunset.

**The local day count is a simulation from O0** (`simulation.ts`). Start at
the day in progress at 1970-01-01 00:00 UTC and count one day per sunset,
forward and back. The local count falls behind the sun's own count by every
day a long day absorbs, and stays behind. `CreatureDay.localDay` is the
count and `absorbed` the offset. Both are facts about the place, the same
for anyone who runs the simulation.

- *The anchor.* The day in progress at O0 carries the sun's own date of the
  sunset that closes it. For an ordinary day that is the date of its
  daylight, as before, so wherever the sun sets every day the count is
  exactly the sun's own (Seattle, Reykjavík: `absorbed` 0 forever). In
  Tromsø O0 fell inside a long night (27 November 1969 to 15 January 1970),
  which carries 15 January 1970, a Jeudi.
- *How it is counted.* The sun sets at most once per turn of the sky, while
  it descends from its highest point to its lowest, so away from long days
  sunsets and the sun's own days run one-for-one. A sunset's own date is the
  local mean solar date six hours before it (sunsets fall between about
  11:44 and 00:16 local mean time). Only the long days need finding. Each
  holds or touches a solstice, so the engine looks at every solstice once,
  per place, and remembers what it finds. Places nearer the equator than
  64.5° are skipped: the sun sets there in every turn of the sky (the true
  limit is about 65.7° today).
- *Checked the plain way.* The tests step sunset by sunset from O0 for four
  years at Tromsø, Longyearbyen and McMurdo and agree on every day. A
  one-off run over all 57 years at Tromsø agreed on all 14,176 sunsets.
- *Cost.* The first question about a polar place runs its backfill, about a
  second for 57 years. After that it is remembered for the session. A
  precomputed history per city could ship with the app if that ever
  matters.
- *What it gives* (noon UTC, 24 November 2026, after Tromsø's early
  sunset). Tromsø has absorbed 6,580 days and reads Mertaag, November 25,
  O56, where Seattle reads Marsday, November 24. Longyearbyen has absorbed
  13,665 and reads Monday, November 24, O56.
- *The date stays with the sun* (founder question 6, struck 2026-12-17:
  option 2). A day carries the sun's own date of its daylight, the date of
  the sunset that closes it, so months keep their seasons everywhere. Only
  the weekday carries the count's offset. A long day holds many of the
  sun's dates: `firstDate` to `date`, and `dateAt(day, t, place)` gives the
  one running at an instant (it turns at six in the evening, local mean
  solar time, about when an ordinary day would have). So the date never
  jumps when a long day ends. A long day carries a holiday if any of its
  dates would, with its weekday. The O-year stays the true orbit
  (Addendum 8), counted at the instant a day opens.
- *Before O0* the count runs back the same way.
- `creatureDayOn(date)` finds the day carrying one of the sun's dates: the
  day whose daylight falls on it, or the long day that holds it.

**Swings, not turns.** The sun's lowest point (the low swing, its own
midnight) and highest point (the high swing) are given by `sunSwings(day)`.
They are markers for vigils and rites; Reliquation seals at the low swing.
They never turn the day. Inside Tromsø's long day the low swing comes round
about 69 times.

**Bugs found and fixed while building it.**

- The underlying search, run backward from just after a sunrise, can
  return that sunrise as a sunset. Every long-search result is now checked
  against the sun's motion (rising through a sunrise, sinking through a
  sunset). Long searches also start a day inside a stretch known to hold no
  crossing, never on one.
- Searches begun from different moments could time the same sunrise a
  millisecond apart. Every crossing now takes its time from the
  day-by-day search.

**Addendum 11, polar history** (`history.ts`). `polarHistory(place, through)`
lists every long day (it holds a midnight sun) and long night (it holds a
polar night) since O0, with its span, the weekday and date it carries, and
the days it absorbed. `longDayAt(t, place)` says which one an instant is
inside. The first one in progress at or after O0 is #1, and earlier ones
count down from 0.

- Tromsø: 57 long days and 57 long nights through 24 November 2026. The
  summer of 2026 is its 57th long day, and it carries a Saturday.
- Longyearbyen's winter of 2026–27 is its 58th long night.
- O0 fell inside McMurdo's summer, so its summer of 2026–27 is its 58th
  long day.
- Near the poles one creature day can hold both a midnight sun and a polar
  night. It then appears in both lists.

## Not built yet, and why

- **The body layer** (personal noon, sleep range): waits on founder questions
  5–7 (where the wake cycle comes from, and which app owns it).
- **Engraved ends from receipts:** waits on founder question 3 (which
  receipts, and the propose-and-correct flow). The engine already refuses
  impossible engravings.
- **Personal holy days, the age of the new brain, personal-noon anchors:**
  founder questions 4 and 6; each is small once struck.
- **Splash and face:** the logo system v1 lives in the studio Drive; needs
  the files.
- **City search:** "minimum a city" means a city list bundled with the app,
  so typing a city never sends it to a geocoding service.
- **Rendered star view:** port creature.net's starfield (its BSC5 catalog and
  shaders, `src/creature/stars/`) onto this engine's city-grain sky.
- **Storage and sync:** to design with Autumn, who takes deployment,
  security and scale. The rhythm data is keeper data: never sold, never
  viewed by the house.
- **Caching beyond sunrises:** the engine caches sunrises and sunsets per UTC
  day (1,000 positions take about 2 ms once warm); nothing else is cached
  yet because nothing needs it.
