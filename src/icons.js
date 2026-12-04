const PATHS = {
  flower: `
    <path d="M12 21v-5.4"/>
    <path d="M12 15.2c-2.7 0-4.9-2-4.9-4.6s2.2-4.6 4.9-4.6 4.9 2 4.9 4.6-2.2 4.6-4.9 4.6Z"/>
    <path d="M9.7 18.8c-2.5 0-4.3-1.3-5.2-3.3 2.4-.8 4.5.1 5.2 1.9"/>
    <path d="M14.3 18.8c2.5 0 4.3-1.3 5.2-3.3-2.4-.8-4.5.1-5.2 1.9"/>
    <path d="M12 6v2.4"/>
  `,
  house: `
    <path d="M3.2 11.4 12 4l8.8 7.4"/>
    <path d="M5.4 10.6V20h13.2v-9.4"/>
    <path d="M9.3 20v-5.1h5.4V20"/>
    <path d="M2.4 22.2c1.9 0 1.9-1.4 3.8-1.4s1.9 1.4 3.8 1.4 1.9-1.4 3.8-1.4 1.9 1.4 3.8 1.4 1.9-1.4 3.8-1.4 1.9 1.4 3.8 1.4" opacity=".6"/>
  `,
  dice: `
    <path d="m12 3.6 7.3 4.2v8.4L12 20.4l-7.3-4.2V7.8L12 3.6Z"/>
    <path d="m4.9 7.9 7.1 4.2 7.1-4.2M12 12.1v8.1"/>
    <circle cx="9.2" cy="10.2" r=".8" fill="currentColor" stroke="none"/>
    <circle cx="14.8" cy="10.2" r=".8" fill="currentColor" stroke="none"/>
    <circle cx="12" cy="15.2" r=".8" fill="currentColor" stroke="none"/>
  `,
  tree: `
    <path d="M12 21v-6.2"/>
    <path d="M8.7 21c.1-2.3 1.2-3.8 3.3-4.4 2.1.6 3.2 2.1 3.3 4.4"/>
    <path d="M12 3.6c-3.1 0-5.5 2.2-5.5 5 0 2.5 2.4 4.3 5.5 4.3s5.5-1.8 5.5-4.3c0-2.8-2.4-5-5.5-5Z"/>
    <path d="M12 9.6V21" opacity=".5"/>
    <circle cx="8.4" cy="7.2" r=".7" fill="currentColor" stroke="none" opacity=".7"/>
    <circle cx="14.6" cy="9" r=".7" fill="currentColor" stroke="none" opacity=".7"/>
  `,
  letter: `
    <rect x="3.2" y="5.6" width="17.6" height="12.8" rx="2.2"/>
    <path d="m4.3 7.4 7.7 5.6 7.7-5.6"/>
    <path d="M12 13v5.4"/>
    <circle cx="12" cy="15.2" r="1.5" fill="currentColor" stroke="none" opacity=".8"/>
  `,
  bell: `
    <path d="M12 3.8c-3 0-5.2 2.3-5.2 5.3v3.4c0 1.4-.6 2.6-1.5 3.5h13.4c-.9-.9-1.5-2.1-1.5-3.5V9.1c0-3-2.2-5.3-5.2-5.3Z"/>
    <path d="M9.8 19.2a2.2 2.2 0 0 0 4.4 0"/>
    <path d="M12 2.4v1.4M4.8 6.2 3.7 5.1M19.2 6.2l1.1-1.1"/>
  `,
  message: `
    <path d="M4.2 5.4h15.6v10.8H10.2L5.4 20v-3.8H4.2Z"/>
    <path d="M8 9.5h8M8 12.3h5.2"/>
  `,
  boat: `
    <path d="M3.4 14.4h17.2L17.8 20H6.2l-2.8-5.6Z"/>
    <path d="M12 3.2v11.2M12 4.1 5.8 14.4H12M12 4.1l6.2 10.3H12"/>
    <path d="M2 22c1.7 0 1.7-1.2 3.4-1.2S7.1 22 8.8 22s1.7-1.2 3.4-1.2S14 22 15.7 22s1.7-1.2 3.4-1.2S20.8 22 22.5 22" opacity=".5"/>
  `,
  compass: `
    <circle cx="12" cy="12" r="8.6"/>
    <path d="m15.6 8.4-2.2 5-5 2.2 2.2-5 5-2.2Z"/>
    <path d="M12 1.8v2M12 20.2v2M1.8 12h2M20.2 12h2" opacity=".6"/>
  `,
  "sound-on": `
    <path d="M4 9.4v5.2h3.2L12 18.4V5.6L7.2 9.4H4Z"/>
    <path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>
  `,
  "sound-off": `
    <path d="M4 9.4v5.2h3.2L12 18.4V5.6L7.2 9.4H4Z"/>
    <path d="m15.2 9.5 4.6 5M19.8 9.5l-4.6 5"/>
  `,
  "arrow-right": `<path d="M4 12h15M13 6l6 6-6 6"/>`,
  "arrow-down": `<path d="M12 4v15M6 13l6 6 6-6"/>`,
  "other-side": `
    <path d="M4 8h14M14 4l4 4-4 4"/>
    <path d="M20 16H6M10 12l-4 4 4 4"/>
  `,
  close: `<path d="m5 5 14 14M19 5 5 19"/>`,
  plus: `<path d="M12 4v16M4 12h16"/>`,
  heart: `<path d="M12 20.4S4 15.4 4 9.7c0-2.7 2-4.8 4.6-4.8 1.5 0 2.7.7 3.4 1.9.7-1.2 1.9-1.9 3.4-1.9C18 4.9 20 7 20 9.7c0 5.7-8 10.7-8 10.7Z"/>`,
  camera: `
    <path d="M3.5 8.5h3l1.2-2h6.6l1.2 2h3v10h-15v-10Z"/>
    <circle cx="11" cy="13.2" r="2.7"/>
  `,
  mic: `
    <rect x="9" y="3.2" width="6" height="11" rx="3"/>
    <path d="M5.8 11.4a6.2 6.2 0 0 0 12.4 0M12 17.6V21M9.2 21h5.6"/>
  `,
  send: `<path d="m3.5 11.2 17-7.2-7.2 17-2.4-7.4-7.4-2.4Z"/><path d="m11 12.9 4.3-4.3"/>`,
  external: `<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M18 14.5V20H4V6h5.5"/>`,
  copy: `<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,
  check: `<path d="m4.5 12.5 5 5 10-11"/>`,
  spark: `<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>`,
  "chevron-left": `<path d="m14.5 5-7 7 7 7"/>`,
  "chevron-right": `<path d="m9.5 5 7 7-7 7"/>`,
  play: `<path d="M8 5.5v13l10-6.5-10-6.5Z"/>`,
  pause: `<path d="M8 5v14M16 5v14"/>`,
  seal: `
    <circle cx="12" cy="12" r="8.3"/>
    <circle cx="12" cy="12" r="5.5" opacity=".55"/>
    <path d="M12 8.5v7M8.5 12h7" opacity=".7"/>
  `,
  drop: `<path d="M12 3.2c3.4 4.6 5.6 7 5.6 9.9A5.6 5.6 0 0 1 12 18.7a5.6 5.6 0 0 1-5.6-5.6c0-2.9 2.2-5.3 5.6-9.9Z"/>`,
  island: `
    <path d="M2.8 19.2h18.4"/>
    <path d="M4.6 18.2c1.2-2.5 3.8-4.2 7.4-4.2s6.2 1.7 7.4 4.2"/>
    <path d="M12 14V9.4"/>
    <path d="M12 9.8c-2.1 0-3.7-1.2-4.3-3.2 2.1-.7 3.9.2 4.3 1.8.4-1.6 2.2-2.5 4.3-1.8-.6 2-2.2 3.2-4.3 3.2Z"/>
    <path d="M7 20.6c1.1 0 1.1-.8 2.2-.8s1.1.8 2.2.8 1.1-.8 2.2-.8 1.1.8 2.2.8 1.1-.8 2.2-.8 1.1.8 2.2.8" opacity=".5"/>
  `,
  lighthouse: `
    <path d="M9.6 19.5 10.7 8h2.6l1.1 11.5"/>
    <path d="M9.2 15.8h5.6M9.5 11.9h5"/>
    <path d="M8.2 19.5h7.6"/>
    <path d="M9.1 8V6.5h5.8V8"/>
    <path d="M10.6 6.5V4.6h2.8v1.9"/>
    <path d="M11.1 4.3 6.1 2.7M12.9 4.3l5-1.6M11.2 3.6 7.6 1.9M12.8 3.6l3.6-1.7" opacity=".7"/>
    <path d="M3.2 21.4c1.4 0 1.4-.9 2.8-.9s1.4.9 2.8.9 1.4-.9 2.8-.9 1.4.9 2.8.9 1.4-.9 2.8-.9 1.4.9 2.8.9 1.4-.9 2.8-.9" opacity=".5"/>
  `,
  grass: `
    <path d="M3.4 20.2h17.2"/>
    <path d="M4.4 20c.4-4.1 1.3-7.2 3-9.9"/>
    <path d="M8.2 20c.1-5.3.8-9.2 2.6-12.6"/>
    <path d="M12.3 20c.2-4.4 1-7.7 2.8-10.7"/>
    <path d="M16.6 20c.1-3.2.8-5.7 2-7.9"/>
    <path d="M7.4 10.5c-1.5-.7-2.6-.4-3.4.2M11.7 12.2c-1.3-.9-2.4-.9-3.3-.4M15.2 9.6c-1.1-.9-2.1-.9-2.9-.4" opacity=".65"/>
  `,
};

export function icon(name, className = "") {
  const paths = PATHS[name] || PATHS.spark;
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export function boatSVG(className = "") {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${PATHS.boat}</svg>`;
}
