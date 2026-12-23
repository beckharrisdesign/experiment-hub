"use client";

import Link from "next/link";
import { LogoMark } from "./LogoMark";

function ProfileMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"
        fill="currentColor"
        className="text-white"
      />
      <path
        d="M6 19.5v-.5c0-2.2 2-4 6-4s6 1.8 6 4v.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="text-white"
      />
    </svg>
  );
}

/** @figma S8YJQugvMmn5jaRqwFM5XO:13:128 */
interface HeaderProps {
  showProfileLink?: boolean;
}

export function Header({ showProfileLink }: HeaderProps) {
  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 w-full min-w-0 px-8 py-4 text-white"
      style={{ backgroundColor: "var(--brand-primary)" }}
    >
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between">
        <Link
          href="/"
          className="flex h-10 shrink-0 items-center gap-3 transition-opacity hover:opacity-90"
        >
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
            <LogoMark className="size-8" />
          </div>
          <span className="whitespace-nowrap text-[18px] font-semibold leading-7">
            Simple Seed Organizer
          </span>
        </Link>

        <div className="relative flex shrink-0 items-center gap-4 md:gap-6">
          {!showProfileLink && (
            <>
              <nav className="hidden items-center gap-4 sm:flex md:gap-6">
                <Link
                  href="/#features"
                  className="text-sm font-medium text-white/90 transition-colors hover:text-white"
                >
                  Features
                </Link>
                <Link
                  href="/#pricing"
                  className="text-sm font-medium text-white/90 transition-colors hover:text-white"
                >
                  Pricing
                </Link>
              </nav>
              <Link
                href="/login"
                className="text-sm font-medium text-white/90 transition-colors hover:text-white"
              >
                Login
              </Link>
              <Link
                href="/#signup"
                className="hidden sm:inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#166534] transition-colors hover:bg-gray-100"
              >
                Get started
              </Link>
            </>
          )}
          {showProfileLink && (
            <Link
              href="/profile"
              className="flex size-9 items-center justify-center rounded-lg bg-[#15803d] p-2 transition-colors hover:bg-[#166534]"
              aria-label="Profile"
            >
              <ProfileMark className="size-5" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
