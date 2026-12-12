// Простые SVG-значки. Цвет — currentColor; aria-hidden, смысл всегда дублируется текстом.
const svg = (body: string, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  boy: svg('<circle cx="10" cy="14" r="5.5"/><path d="M14 10l6-6M15 4h5v5"/>'),
  girl: svg('<circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V22M8.5 18.5h7"/>'),
  both: svg('<circle cx="8" cy="14" r="4"/><circle cx="16" cy="10" r="4"/>'),
  out: svg('<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>'),
  warn: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
  moon: `<svg viewBox="0 0 512 512" aria-hidden="true" focusable="false"><defs><mask id="logo-m"><rect width="512" height="512" fill="#fff"/><circle cx="306" cy="222" r="150" fill="#000"/></mask></defs><rect width="512" height="512" rx="112" fill="#1F2A44"/><circle cx="256" cy="256" r="168" fill="#E0BE55" mask="url(#logo-m)"/><circle cx="372" cy="150" r="9" fill="#F3EEDF"/></svg>`,
};
