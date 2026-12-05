import { describe, it, expect } from "vitest";
import { anthropicHeaders, anthropicWorkspaceId, ANTHROPIC_WORKSPACE_ENV } from "@/lib/anthropic-workspace";

// The org-scoped Anthropic key is refused (400) unless each request names a
// workspace; each hub project names its own so spend stays separate.

describe("anthropic workspace per project", () => {
  it("gives each project its own variable", () => {
    const names = Object.values(ANTHROPIC_WORKSPACE_ENV);
    expect(new Set(names).size).toBe(names.length);
  });

  it("reads the project's workspace ID, trimmed", () => {
    const env = { ANTHROPIC_WORKSPACE_DROPZONE: " wrkspc_dz ", ANTHROPIC_WORKSPACE_ESP: "wrkspc_esp" };
    expect(anthropicWorkspaceId("dropzone", env)).toBe("wrkspc_dz");
    expect(anthropicWorkspaceId("estate-sale-planner", env)).toBe("wrkspc_esp");
  });

  it("never borrows another project's workspace", () => {
    expect(anthropicWorkspaceId("etsy-listing-kit", { ANTHROPIC_WORKSPACE_DROPZONE: "wrkspc_dz" })).toBeUndefined();
  });

  it("sends the header only when a workspace is set", () => {
    expect(anthropicHeaders("dropzone", { ANTHROPIC_WORKSPACE_DROPZONE: "wrkspc_dz" })).toEqual({ "anthropic-workspace-id": "wrkspc_dz" });
    expect(anthropicHeaders("dropzone", { ANTHROPIC_WORKSPACE_DROPZONE: "  " })).toEqual({});
  });
});
