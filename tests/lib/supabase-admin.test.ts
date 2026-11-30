/**
 * The one service-role Supabase client for hub server code:
 *   lib/supabase-admin.ts
 *
 * Until 2026-11-30 seven modules each built their own. These tests pin the
 * shared behaviour, and the last block keeps new copies from creeping back.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const { mockCreateClient } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(() => ({ from: vi.fn() })),
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: mockCreateClient }));

import {
  createAdminSupabaseClient,
  requireAdminSupabaseClient,
  isAdminSupabaseConfigured,
} from "@/lib/supabase-admin";

const SERVER_OPTIONS = { auth: { autoRefreshToken: false, persistSession: false } };

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("createAdminSupabaseClient", () => {
  it("builds a service-role client with server-side auth options", () => {
    expect(createAdminSupabaseClient()).not.toBeNull();
    expect(mockCreateClient).toHaveBeenCalledWith(
      "https://test.supabase.co",
      "test-service-key",
      SERVER_OPTIONS,
    );
  });

  it("returns null without the service-role key", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(createAdminSupabaseClient()).toBeNull();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("returns null without a URL", () => {
    vi.stubEnv("SUPABASE_URL", "");
    expect(createAdminSupabaseClient()).toBeNull();
  });

  it("accepts NEXT_PUBLIC_SUPABASE_URL when SUPABASE_URL is unset", () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://public.supabase.co");
    createAdminSupabaseClient();
    expect(mockCreateClient).toHaveBeenCalledWith(
      "https://public.supabase.co",
      "test-service-key",
      SERVER_OPTIONS,
    );
  });

  it("reads the environment on each call, not once at import", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(createAdminSupabaseClient()).toBeNull();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "later-key");
    expect(createAdminSupabaseClient()).not.toBeNull();
  });
});

describe("requireAdminSupabaseClient", () => {
  it("returns the client when configured", () => {
    expect(requireAdminSupabaseClient()).toBeTruthy();
  });

  it("throws the message existing callers and tests rely on", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(() => requireAdminSupabaseClient()).toThrow(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set",
    );
  });
});

describe("isAdminSupabaseConfigured", () => {
  it("is true only with both a URL and the service-role key", () => {
    expect(isAdminSupabaseConfigured()).toBe(true);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(isAdminSupabaseConfigured()).toBe(false);
  });
});

describe("no second copy", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it.each([
    "lib/etsy-listing-kit/supabase-admin.ts",
    "lib/estate-sale-planner/supabase-admin.ts",
    "lib/exec-function/server-store.ts",
    "lib/etsy-sync.ts",
    "lib/pdf-documents.ts",
    "lib/generative-sandbox/storage.ts",
  ])("%s builds no client of its own", (file) => {
    expect(read(file)).not.toMatch(/\bcreateClient\s*\(/);
  });

  it("lib/supabase.ts has no private admin client", () => {
    expect(read("lib/supabase.ts")).not.toMatch(/function getAdminClient\b/);
  });
});
