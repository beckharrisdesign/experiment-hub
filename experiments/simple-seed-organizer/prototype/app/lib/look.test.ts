import { describe, expect, it } from "vitest";
import { usesPlcLook } from "./look";

const SHARED = [
  "/pricing",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/privacy",
  "/terms",
];

describe("usesPlcLook", () => {
  it.each(SHARED)("%s has the blog's look, signed in or out", (path) => {
    expect(usesPlcLook(path, { signedIn: false })).toBe(true);
    // A password reset link signs people in before they pick a new password.
    expect(usesPlcLook(path, { signedIn: true })).toBe(true);
  });

  it("splits the home page by who is looking", () => {
    expect(usesPlcLook("/", { signedIn: false })).toBe(true);
    expect(usesPlcLook("/", { signedIn: true })).toBe(false);
  });

  it.each(["/add", "/import", "/profile", "/seeds/1", "/seeds/1/edit"])(
    "%s keeps the current look until round two",
    (path) => {
      expect(usesPlcLook(path, { signedIn: true })).toBe(false);
      expect(usesPlcLook(path, { signedIn: false })).toBe(false);
    },
  );
});
