// Lightweight inline SVG icons using currentColor, matching BozkırEdu stroke weight (1.75px)

function svg(body: string, size = 16): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const icons = {
  contrast: (s = 16) =>
    svg(`<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>`, s),
  palette: (s = 16) =>
    svg(`<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>`, s),
  graph: (s = 16) =>
    svg(`<path d="M3 3v18h18"/><path d="M5 16c2.5-7 5-9 7-4s4.5 2 7-6"/>`, s),
  quadratic: (s = 16) =>
    svg(`<path d="M4 18Q12 2 20 18"/><line x1="3" y1="15" x2="21" y2="15" stroke-dasharray="2 2"/>`, s),
  matrix: (s = 16) =>
    svg(`<path d="M7 4H4v16h3"/><path d="M17 4h3v16h-3"/><circle cx="9.5" cy="9" r="1" fill="currentColor"/><circle cx="14.5" cy="9" r="1" fill="currentColor"/><circle cx="9.5" cy="15" r="1" fill="currentColor"/><circle cx="14.5" cy="15" r="1" fill="currentColor"/>`, s),
  units: (s = 16) =>
    svg(`<path d="M21 6H3"/><path d="M7 6v4"/><path d="M12 6v6"/><path d="M17 6v4"/><path d="M3 16h18"/><path d="M17 13l4 3-4 3"/><path d="M7 19l-4-3 4-3"/>`, s),
  spark: (s = 16) =>
    svg(`<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z"/>`, s),
  folder: (s = 16) =>
    svg(`<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`, s),
  plus: (s = 16) => svg(`<path d="M12 5v14"/><path d="M5 12h14"/>`, s),
  minus: (s = 16) => svg(`<path d="M5 12h14"/>`, s),
  trash: (s = 16) =>
    svg(`<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>`, s),
  eye: (s = 16) =>
    svg(`<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>`, s),
  eyeOff: (s = 16) =>
    svg(`<path d="M3 3l18 18"/><path d="M10.6 10.6A2.5 2.5 0 0 0 13.4 13.4"/><path d="M9.4 5.3A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.8-1.1"/>`, s),
  download: (s = 16) =>
    svg(`<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>`, s),
  upload: (s = 16) =>
    svg(`<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 20h16"/>`, s),
  reset: (s = 16) =>
    svg(`<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>`, s),
  copy: (s = 16) =>
    svg(`<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`, s),
  check: (s = 16) => svg(`<path d="M20 6L9 17l-5-5"/>`, s),
  x: (s = 16) => svg(`<path d="M18 6L6 18"/><path d="M6 6l12 12"/>`, s),
  play: (s = 16) => svg(`<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>`, s),
  pause: (s = 16) => svg(`<rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none"/>`, s),
  save: (s = 16) =>
    svg(`<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>`, s),
  refresh: (s = 16) =>
    svg(`<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>`, s),
  key: (s = 16) =>
    svg(`<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.8 12.2L20 3"/><path d="M17 6l3 3"/><path d="M14.5 8.5l2.5 2.5"/>`, s),
  arrowUpRight: (s = 15) =>
    svg(`<path d="M7 17L17 7"/><path d="M7 7h10v10"/>`, s),
  crosshair: (s = 16) =>
    svg(`<circle cx="12" cy="12" r="7"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M2 12h4"/><path d="M18 12h4"/>`, s),
  sliders: (s = 16) =>
    svg(`<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>`, s),
  wifiOff: (s = 15) =>
    svg(`<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 13a10 10 0 0 1 5.2-2.6"/><path d="M15.3 10.6A10 10 0 0 1 19 13"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>`, s),
};
