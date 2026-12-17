// The engine bench: every number the engine knows about one place and one
// moment, laid out plainly so engineers and reviewers can check it against
// the sky. Nothing here is KAIROS's design; it is a test instrument.

import {
  DAY,
  HOUR,
  arcAt,
  chronosAt,
  creatureDayAt,
  describePlanet,
  formatCreatureDate,
  formatPosition,
  holidaysOn,
  instantIn,
  locality,
  moonClock,
  nightAround,
  nightSky,
  longDayAt,
  polarHistory,
  type LongDay,
  orbitAnniversary,
  perParticipant,
  positionAt,
  speak,
  type Arc,
  type Locality,
} from "../src/engine";

const PLACES: Locality[] = [
  locality(47.6, -122.3, { name: "Seattle", timeZone: "America/Los_Angeles" }),
  locality(40.7, -74.0, { name: "New York", timeZone: "America/New_York" }),
  locality(51.5, -0.1, { name: "London", timeZone: "Europe/London" }),
  locality(35.7, 139.7, { name: "Tokyo", timeZone: "Asia/Tokyo" }),
  locality(-33.9, 151.2, { name: "Sydney", timeZone: "Australia/Sydney" }),
  locality(-0.2, -78.5, { name: "Quito", timeZone: "America/Guayaquil" }),
  locality(69.6, 19.0, { name: "Tromsø", timeZone: "Europe/Oslo" }),
  locality(78.2, 15.6, { name: "Longyearbyen", timeZone: "Arctic/Longyearbyen" }),
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const placeSelect = $<HTMLSelectElement>("place");
const offsetInput = $<HTMLInputElement>("offset");
const dateInput = $<HTMLInputElement>("date");

let places = [...PLACES];
const renderOptions = () => {
  placeSelect.innerHTML = places
    .map((p, i) => `<option value="${i}">${p.name} (${p.latitude}, ${p.longitude})</option>`)
    .join("");
};
renderOptions();

const place = () => places[Number(placeSelect.value)]!;
// A chosen date keeps the present time of day, so the slider still reads as "from now".
const base = () => (dateInput.valueAsNumber ? dateInput.valueAsNumber + (Date.now() % DAY) : Date.now());
const instant = () => base() + Number(offsetInput.value) * HOUR;
const clock = (t: number, p: Locality) => chronosAt(t, p).time;
const when = (t: number, p: Locality) => {
  const c = chronosAt(t, p);
  return `${c.weekday.slice(0, 3)} ${c.time}`;
};
const span = (ms: number) =>
  ms < 2 * HOUR ? `${(ms / 60000).toFixed(0)} min` : ms < 2 * DAY ? `${(ms / HOUR).toFixed(1)} h` : `${(ms / DAY).toFixed(1)} days`;

function renderHere(t: number, p: Locality) {
  const pos = positionAt(t, p);
  const day = creatureDayAt(t, p);
  const holidays = holidaysOn(day);
  const spoken = speak(pos);
  $("here").innerHTML = `
    <h2>Here, now</h2>
    <div class="big ${pos.kind}">${formatPosition(pos)}</div>
    <div>${spoken.short} · ${spoken.long}</div>
    <div>${formatCreatureDate(day, { t, place: p })}${holidays.length ? ` · ${holidays.join(", ")}` : ""}</div>
    <p class="dim">chronos: ${chronosAt(t, p).text}<br />
    one ${pos.kind === "day" ? "Hora" : "Vigilia"} here is ${span(pos.hourLength)};
    one unit is ${pos.hourLength / 100 < 2 * 60000 ? `${(pos.hourLength / 100 / 1000).toFixed(1)} s` : span(pos.hourLength / 100)}<br />
    arc source: ${pos.arc.source}; this ${pos.kind === "day" ? "daylight" : "night"} runs ${span(pos.arc.end - pos.arc.start)}<br />
    O${day.orbit} began at the first sunset after Earth's orbit completed at ${new Date(orbitAnniversary(day.orbit)).toISOString().slice(0, 16).replace("T", " ")} UTC</p>`;
}

function rows(arc: Arc, from: number, to: number, p: Locality, t: number) {
  const out: string[] = [];
  for (let h = 1; h <= 12; h++) {
    const start = instantIn(arc, h);
    const end = h === 12 ? arc.end : instantIn(arc, h + 1);
    if (end <= from || start >= to) continue; // hours that touch the day
    const now = start <= t && t < end;
    const label = `${h}${arc.kind === "day" ? "H" : "V"}`;
    out.push(
      `<tr class="${now ? "now" : ""}"><td class="${arc.kind}">${label}</td><td>${when(start, p)}</td><td class="dim">${span(end - start)}</td></tr>`,
    );
  }
  return out.join("");
}

function renderDay(t: number, p: Locality) {
  const day = creatureDayAt(t, p);
  $("day").innerHTML = `
    <h2>${day.weekdayName}: its hours (from sunset, ${when(day.start, p)}, ${chronosAt(day.start, p).date})</h2>
    <table>${day.arcs.map((arc) => rows(arc, day.start, day.end, p, t)).join("")}</table>
    <div class="dim">closes at sunset, ${when(day.end, p)}, ${chronosAt(day.end, p).date} · ${span(day.end - day.start)}</div>`;
}

function renderPolar(t: number, p: Locality) {
  const day = creatureDayAt(t, p);
  const here = longDayAt(t, p);
  const history = polarHistory(p, t);
  const all = [...history.longDays, ...history.longNights];
  if (all.length === 0) {
    $("polar").innerHTML = `<h2>Polar history</h2><p class="dim">The sun sets here every day: no long days since O0, and the local count is the sun's own.</p>`;
    return;
  }
  const line = (l: LongDay) =>
    `<tr><td>${l.kind} #${l.ordinal}</td><td>${l.day.weekdayName}</td><td class="dim">${chronosAt(l.day.start, p).date} → ${chronosAt(l.day.end, p).date}</td><td class="dim">${span(l.day.end - l.day.start)}</td></tr>`;
  const recent = all.sort((a, b) => a.day.start - b.day.start).slice(-6);
  $("polar").innerHTML = `
    <h2>Polar history since O0</h2>
    ${here.map((l) => `<p>Inside ${p.name}'s ${l.kind} #${l.ordinal}, a ${l.day.weekdayName}.</p>`).join("")}
    <p>${history.longDays.length} long days and ${history.longNights.length} long nights since O0. The local count has absorbed ${history.absorbed.toLocaleString()} of the sun's days: today is local day ${day.localDay.toLocaleString()}, so the weekday runs ${history.absorbed % 7} behind the sun's; the date stays with the sun.</p>
    <table>${recent.map(line).join("")}</table>`;
}

function moonSvg(illuminated: number, brightLimb: number, northPole: number) {
  const r = 46;
  // Drawn with the lit side to the right, then turned so it faces brightLimb
  // (degrees counterclockwise from up).
  const rx = Math.abs(1 - 2 * illuminated) * r;
  const sweep = illuminated > 0.5 ? 1 : 0;
  const lit = `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${sweep} 0 ${-r} Z`;
  const pole = (northPole * Math.PI) / 180;
  return `<svg width="120" height="120" viewBox="-60 -60 120 120" aria-label="the moon as seen here">
    <circle r="${r}" fill="#2b2c33" />
    <path d="${lit}" fill="#e8e4d6" transform="rotate(${270 - brightLimb})" />
    <line x1="0" y1="0" x2="${(-Math.sin(pole) * (r + 10)).toFixed(1)}" y2="${(-Math.cos(pole) * (r + 10)).toFixed(1)}" stroke="#d98c8c" stroke-width="1.5" />
  </svg>`;
}

function renderMoon(t: number, p: Locality) {
  const m = moonClock(t, p);
  const when = (x: number | null) => (x === null ? "—" : `${clock(x, p)} (${formatPosition(positionAt(x, p), "quarter")})`);
  $("moon").innerHTML = `
    <h2>Moon clock</h2>
    <div class="moon">
      ${moonSvg(m.illuminated, m.brightLimb, m.northPole)}
      <div>
        <div>${m.phaseName}, ${(m.illuminated * 100).toFixed(1)}% lit, ${m.age.toFixed(1)} days</div>
        <div>${m.up ? "up" : "below the horizon"}: altitude ${m.altitude.toFixed(1)}°, azimuth ${m.azimuth.toFixed(1)}°</div>
        <div>lit side ${m.brightLimb.toFixed(1)}°, her north ${m.northPole.toFixed(1)}° <span class="dim">(ccw from up; red line)</span></div>
        <div>libration lat ${m.libration.latitude.toFixed(2)}°, lon ${m.libration.longitude.toFixed(2)}°</div>
        <div class="dim">next rise ${when(m.nextRise)}, next set ${when(m.nextSet)}</div>
      </div>
    </div>`;
}

function renderNight(t: number, p: Locality) {
  const night = nightAround(t, p);
  if (!night) {
    $("night").innerHTML = `<h2>Tonight</h2><p>No night: the midnight sun. The sun next sets ${when(arcAt(t, p).end, p)}, ${chronosAt(arcAt(t, p).end, p).date}.</p>`;
    return;
  }
  const sky = nightSky(night, p);
  const lines = sky.planets.map((pl) => describePlanet(pl) ?? `${pl.planet}: not seen tonight`);
  $("night").innerHTML = `
    <h2>Tonight's vigils (from ${clock(sky.night.start, p)})</h2>
    <div class="vigils">${sky.vigils
      .map((v) => `<div class="q-${v.quality}" title="${v.quality}, sun ${v.sunAltitude.toFixed(0)}°, moon ${v.moonAltitude.toFixed(0)}°">${v.vigil}V</div>`)
      .join("")}</div>
    <div class="dim">pale: moonlit (any of the Moon above the horizon) · violet: the Hour of the Ancient Ones (fully dark, no Moon, throughout) · slate: twilight</div>
    <p>${lines.join("<br />")}</p>`;
}

function renderMeeting(t: number) {
  const views = perParticipant(
    { start: t, end: t + HOUR },
    PLACES.map((p) => ({ name: p.name!, place: p })),
  );
  $("meeting").innerHTML = `
    <h2>One instant, every sky (a one-hour meeting starting now)</h2>
    <table>${views
      .map(
        (v) => `<tr><td>${v.participant.name}</td><td class="${v.start.kind}">${formatPosition(v.start, "quarter")}</td><td>${v.day.weekdayName}</td><td class="dim">${clock(t, v.participant.place)}</td><td class="${v.asks === "horae" ? "day" : "night"}">asks for ${v.asks}</td></tr>`,
      )
      .join("")}</table>`;
}

function render() {
  const t = instant();
  const p = place();
  const offset = Number(offsetInput.value);
  const from = dateInput.value ? dateInput.value : "now";
  $("offsetLabel").textContent = offset === 0 && !dateInput.value ? "live" : `${offset >= 0 ? "+" : ""}${offset} h from ${from}`;
  renderHere(t, p);
  renderDay(t, p);
  renderPolar(t, p);
  renderMoon(t, p);
  renderNight(t, p);
  renderMeeting(t);
}

placeSelect.addEventListener("change", render);
offsetInput.addEventListener("input", render);
dateInput.addEventListener("change", render);
$("now").addEventListener("click", () => {
  offsetInput.value = "0";
  dateInput.value = "";
  render();
});
$("mine").addEventListener("click", () => {
  // Asked only on click; snapped to city grain; never leaves the page.
  navigator.geolocation?.getCurrentPosition(
    ({ coords }) => {
      places = [locality(coords.latitude, coords.longitude, { name: "my sky" }), ...PLACES];
      renderOptions();
      placeSelect.value = "0";
      render();
    },
    () => undefined,
    { enableHighAccuracy: false, maximumAge: 3_600_000, timeout: 10_000 },
  );
});

render();
setInterval(() => {
  if (offsetInput.value === "0" && !dateInput.value) render();
}, 10_000);
