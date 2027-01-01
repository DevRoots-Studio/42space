/**
 * A case you carry from machine to machine. The gauge on it is your quota:
 * a little is used, and the rest is open space. Same shapes as public/logo.svg.
 */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M18 15.5v-2A11.5 11.5 0 0 1 29.5 2h5A11.5 11.5 0 0 1 46 13.5v2h-6v-2A5.5 5.5 0 0 0 34.5 8h-5A5.5 5.5 0 0 0 24 13.5v2z" />
      <path
        fillRule="evenodd"
        d="M15 15h34a11 11 0 0 1 11 11v23a11 11 0 0 1-11 11H15A11 11 0 0 1 4 49V26a11 11 0 0 1 11-11zm2 15a5 5 0 0 0-5 5v5a5 5 0 0 0 5 5h30a5 5 0 0 0 5-5v-5a5 5 0 0 0-5-5z"
      />
      <path className="mark-used" d="M17 30h8v15h-8a5 5 0 0 1-5-5v-5a5 5 0 0 1 5-5z" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo" translate="no">
      <Mark />
      42space
    </span>
  );
}
