/**
 * The real moon over the lake.
 *
 * The phase is calculated from the current date using the synodic month
 * (29.530588853 days) and a known new moon. The lit shape is drawn as an SVG
 * path: a semicircular limb plus an elliptical terminator, so crescents,
 * quarters, and gibbous moons all keep the correct silhouette.
 *
 * Both shores (Philippines and India) are in the northern hemisphere, so the
 * waxing moon is lit on the right and the waning moon on the left.
 */

const SYNODIC_MONTH = 29.530588853;
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

const PHASE_NAMES = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];

function phaseName(phase) {
  if (phase < 0.03 || phase > 0.97) return PHASE_NAMES[0];
  if (phase < 0.22) return PHASE_NAMES[1];
  if (phase < 0.28) return PHASE_NAMES[2];
  if (phase < 0.47) return PHASE_NAMES[3];
  if (phase < 0.53) return PHASE_NAMES[4];
  if (phase < 0.72) return PHASE_NAMES[5];
  if (phase < 0.78) return PHASE_NAMES[6];
  return PHASE_NAMES[7];
}

export function getMoonInfo(date = new Date()) {
  const days = (date.getTime() - NEW_MOON_MS) / 86_400_000;
  const phase = (((days / SYNODIC_MONTH) % 1) + 1) % 1;
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  return {
    phase,
    illumination,
    waxing: phase < 0.5,
    name: phaseName(phase),
  };
}

/**
 * The lit region. At new moon the path collapses to nothing; at full moon it
 * becomes the whole disc. In between, the terminator is an ellipse whose
 * horizontal radius is the cosine of the phase angle.
 */
function litPath(info, radius = 44, centre = 50) {
  const { phase, illumination, waxing } = info;
  if (illumination < 0.005) return "";
  if (illumination > 0.995) {
    return `M ${centre} ${centre - radius} A ${radius} ${radius} 0 1 1 ${centre} ${
      centre + radius
    } A ${radius} ${radius} 0 1 1 ${centre} ${centre - radius} Z`;
  }

  const top = centre - radius;
  const bottom = centre + radius;
  const cos = Math.cos(2 * Math.PI * phase);
  const offset = (waxing ? 1 : -1) * radius * cos;
  const terminatorRadius = Math.max(0.01, Math.abs(offset));
  const terminatorSweep = offset >= 0 ? 0 : 1;
  const limb = waxing
    ? `A ${radius} ${radius} 0 0 1 ${centre} ${bottom}`
    : `A ${radius} ${radius} 0 0 0 ${centre} ${bottom}`;

  return `M ${centre} ${top} ${limb} A ${terminatorRadius} ${radius} 0 0 ${terminatorSweep} ${centre} ${top} Z`;
}

function moonMarkup(info) {
  const lit = litPath(info);
  const craters = lit
    ? `<g clip-path="url(#moon-lit-clip)" opacity=".2" fill="#8f7a58">
        <circle cx="36" cy="37" r="6.5"/>
        <circle cx="60" cy="50" r="8"/>
        <circle cx="45" cy="67" r="4.5"/>
        <circle cx="65" cy="30" r="3.2"/>
        <circle cx="32" cy="56" r="3"/>
        <circle cx="55" cy="72" r="2.6"/>
      </g>`
    : "";

  return `<span class="moon__disc">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="moon-lit" cx="38%" cy="30%" r="76%">
          <stop offset="0" stop-color="#fffdf4"/>
          <stop offset=".55" stop-color="#f4e8c9"/>
          <stop offset="1" stop-color="#d8c49a"/>
        </radialGradient>
        <radialGradient id="moon-dark" cx="42%" cy="38%" r="72%">
          <stop offset="0" stop-color="#3b4152"/>
          <stop offset="1" stop-color="#202634"/>
        </radialGradient>
        <clipPath id="moon-lit-clip"><path d="${lit}"/></clipPath>
        <filter id="moon-soft"><feGaussianBlur stdDeviation=".35"/></filter>
      </defs>
      <circle cx="50" cy="50" r="45" fill="url(#moon-dark)"/>
      ${lit ? `<path d="${lit}" fill="url(#moon-lit)" filter="url(#moon-soft)"/>` : ""}
      ${craters}
      <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,248,226,.24)" stroke-width=".8"/>
    </svg>
  </span>
  <span class="moon__phase">${info.name}</span>`;
}

let lastKey = "";

export function paintMoon() {
  const element = document.getElementById("moon");
  if (!element) return;
  const info = getMoonInfo();
  const key = `${info.name}:${info.illumination.toFixed(3)}`;
  if (key !== lastKey) {
    element.innerHTML = moonMarkup(info);
    element.dataset.phase = info.name;
    element.title = `${info.name} over the lake`;
    lastKey = key;
  }
}
