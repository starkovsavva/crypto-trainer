const paths = {
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h.5"/>',
  external: '<path d="M14 4h6v6m0-6-10 10M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  study: '<path d="m2 8 10-5 10 5-10 5zM6 10v6q6 5 12 0v-6m4-2v7"/>',
  bookmark: '<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21z"/>',
  chart: '<path d="M4 20v-7m8 7V4m8 16V9" stroke-width="2.6"/>',
  moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.7 2.5c-1.1.7-1.7 1-1.7 2.5m0 3h.01" stroke-width="2"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 5.3c0-1.75 1.72-2.64 3.2-1.8L21 10.2c1.4.82 1.4 2.78 0 3.6L9.2 20.5c-1.48.84-3.2-.05-3.2-1.8z"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  folder: '<path d="M4 5h5l2 2h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z"/><path d="M2 10h20"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 2v4m-5 3h10m-7-3h4l1 3H9Z"/>',
  paper: '<path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.6ZM14 3v5.5h5.5M8 12h8m-8 4h6"/>',
  checked: '<path d="m5 12 4.5 4.5L19 7"/>',
  close: '<path d="M5 5 19 19M5 19 19 5"/>',
  star: '<path d="m12 2 3.2 6.4 7 1-5.1 5L18.3 21 12 17.8 5.7 21l1.2-6.6-5.1-5 7-1Z"/>',
  repeat: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  book: '<path d="M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14"/>',
  key: '<circle cx="16" cy="8" r="5.5"/><path d="M12 12 3 21m2-2 3 3m0-6 2 2"/>',
  shield: '<path d="M12 2 3.5 5v6q0 6 8.5 11 8.5-5 8.5-11V5Z"/><path d="m8 11 3 3 5-5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 4v3"/>',
  hash: '<path d="M4 9h17M3 15h17M10 3 7 21M17 3l-3 18"/>',
  card: '<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8" cy="10" r="2"/><path d="M5 16q3-5 6 0m3-6h5m-5 4h3"/>',
  award: '<circle cx="12" cy="9" r="6.5"/><path d="M8 14 6 22l6-3 6 3-2-8"/>',
  alert: '<path d="m12 3 10 18H2zM12 9v5m0 3h.01"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>'
};
export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
