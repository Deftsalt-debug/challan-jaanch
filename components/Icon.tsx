/** Icons use the same round, two-pixel stroke at every scale. */
const paths = {
  help: 'M9 9a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1-1.4 2.3M12 17v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  language: 'M3 5h11M8 3v2M5 9c1 3 3.2 5.5 6 7M12 5C11 11 8 15 3 17m9 4 4.5-12 4.5 12m-7-5h5',
  message: 'M8 20 3 22l1.2-5.3A9 9 0 1 1 8 20ZM8.5 10h7m-7 4h4',
  receipt: 'M5 3v18l3-1.5 4 1.5 4-1.5 3 1.5V3l-3 1.5L12 3 8 4.5 5 3ZM9 8h6m-6 3h6m-6-3c5 0 5 6 0 6l4 3',
  bank: 'M2 9 12 3l10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M3 21h18',
  play: 'M7 4.7Q7 3 8.5 4L20 11q1.5 1 0 2l-11.5 7Q7 21 7 19.3Z',
  pause: 'M8 5v14M16 5v14',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12',
  shield: 'M12 2C9 4 6 5 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5c-2.5 0-5.5-1-8.5-3ZM8 12l3 3 5-6',
  scan: 'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4M3 15v4q0 2 2 2h4m6 0h4q2 0 2-2v-4M7 12l3.2 3.3L17 8.7',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  down: 'm6 9 6 6 6-6',
  external: 'M5 19 19 5M7 5h12v12',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm2-3v5m10-5v5M3 10h18m-13 5 2.5 2.5L16 13',
  mask: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 3 3 2-2m4-5a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 1 1 17 8ZM13 13h8v4h-8z',
  plate: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8q0-2 2-2ZM6 10v4m4-4v4m4-4v4m4-4v4',
  car: 'M3 16v-4l2-2 2-5h10l2 5 2 2v5H3Zm2-6h14M6 13.5h2m8 0h2M5 17v2m14-2v2',
  photo: 'M3 9q0-2 2-2h3l2-3h4l2 3h3q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  copies: 'M8 10q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2ZM4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1',
  copy: 'M8 10q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2ZM4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1m-4 9h5m-5 3h3',
  check: 'm4 12 5 5L20 6',
  edit: 'M14.5 5.5 18.5 9.5m-14 6L17 3a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L8.5 19.5 3 21z',
  info: 'M12 11v5m0-9v.25M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  warn: 'M12 9v4m0 3.5v.2M10.4 4a1.8 1.8 0 0 1 3.2 0l8 14A1.7 1.7 0 0 1 20 21H4a1.7 1.7 0 0 1-1.6-3Z',
  download: 'M4 16v3q0 2 2 2h12q2 0 2-2v-3M12 3v13m-5-5 5 5 5-5',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  file: 'M14 2H5v20h14V7zm0 0v6h5M9 12h6m-6 4h4',
  phone: 'm8 3 2 5-3 2q2 5 7 7l2-3 5 2v3q0 2-2 2C10 21 3 14 3 5q0-2 2-2z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6M7 10h6m-3-3v6',
  delete: 'M3 6h18m-12 0V3h6v3m-10 0 1.5 15h11L19 6m-9 4v7m4-7v7',
  link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5',
  undo: 'M4 12h10a6 6 0 0 1 0 12M9 7l-5 5 5 5',
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
