interface LineIconProps {
  path: string;
}

/** A 32px outline icon in the text color. Decorative, so it has no label. */
export function LineIcon({ path }: LineIconProps) {
  return (
    <svg
      className="size-8 shrink-0"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d={path}
      />
    </svg>
  );
}
