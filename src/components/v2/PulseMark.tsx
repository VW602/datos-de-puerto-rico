/**
 * The v2 mark: a rounded Atlantic Blue square with a white pulse line. The same
 * drawing is the favicon (public/favicon.svg and public/favicon.ico).
 */
export const PULSE_PATH = "M5 17.5h5.2l2.6-6.6 4.1 11.6 3.1-8.4 1.6 3.4H27";

export function PulseMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      <path
        d={PULSE_PATH}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
