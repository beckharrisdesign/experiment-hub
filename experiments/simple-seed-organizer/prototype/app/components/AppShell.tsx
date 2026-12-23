"use client";

import { usePathname } from "next/navigation";
import { AppToaster } from "@/components/AppToaster";
import { Header } from "@/components/Header";
import { LandingFooter } from "@/components/LandingFooter";
import { PlcHeader } from "@/components/PlcHeader";
import { useAuth } from "@/lib/auth-context";
import { usesPlcLook } from "@/lib/look";

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Header, page and footer, in the look the page calls for. Both looks keep the
 * same element structure, so signing in on `/` doesn't rebuild the page.
 */
export function AppShell({ children }: AppShellProps) {
  const { user, loading } = useAuth();
  const plc = usesPlcLook(usePathname(), { signedIn: !!user });

  return (
    <div
      data-brand={plc ? "plc" : undefined}
      className="min-h-screen flex flex-col"
    >
      {plc ? (
        <PlcHeader signedIn={!!user} />
      ) : (
        <Header showProfileLink={!!user} />
      )}
      <div className={`flex-1 flex flex-col ${plc ? "" : "bg-[#f9fafb]"}`}>
        {children}
      </div>
      {!loading && !user && <LandingFooter />}
      <AppToaster />
    </div>
  );
}
