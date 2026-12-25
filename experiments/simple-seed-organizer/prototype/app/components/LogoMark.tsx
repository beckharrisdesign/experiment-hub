interface LogoMarkProps {
  className?: string;
}

/** The organizer's logo, inline so it never depends on an outside address. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M12 3c-1.2 2.2-3.5 3.8-3.5 6.8 0 1.9 1.1 3.5 2.6 4.4-.9.4-1.6 1.1-2 2-.4-.9-1.1-1.6-2-2 1.5-.9 2.6-2.5 2.6-4.4C9.7 6.8 7.4 5.2 6.2 3c2.1.6 3.8 2.1 4.6 4.1.9-2 2.5-3.5 4.6-4.1z"
        fill="currentColor"
        className="text-[#15803d]"
      />
      <path
        d="M12 14.5c2.2 0 4 1.8 4 4v2.5H8V18.5c0-2.2 1.8-4 4-4z"
        fill="currentColor"
        className="text-[#166534]"
      />
    </svg>
  );
}
