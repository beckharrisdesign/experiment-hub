/**
 * Which Anthropic workspace each hub project bills to.
 *
 * The vaulted ANTHROPIC_API_KEY is org-scoped: Anthropic refuses its requests
 * (400) unless each one names a workspace in the `anthropic-workspace-id`
 * header. Each project names its own, so spend, limits and logs stay separate
 * per project while the hub keeps one key. The IDs aren't secret; they live as
 * fields on the vault item and sync to Vercel like the key.
 *
 * A project with no workspace set sends no header and gets Anthropic's 400,
 * which its caller already treats as a failed call.
 */
export type AnthropicProject = "dropzone" | "estate-sale-planner" | "etsy-listing-kit";

export const ANTHROPIC_WORKSPACE_ENV: Record<AnthropicProject, string> = {
  dropzone: "ANTHROPIC_WORKSPACE_DROPZONE",
  "estate-sale-planner": "ANTHROPIC_WORKSPACE_ESP",
  "etsy-listing-kit": "ANTHROPIC_WORKSPACE_ELK",
};

type Env = Record<string, string | undefined>;

export function anthropicWorkspaceId(project: AnthropicProject, env: Env = process.env): string | undefined {
  return env[ANTHROPIC_WORKSPACE_ENV[project]]?.trim() || undefined;
}

/** Headers to add to every Anthropic request the project makes. */
export function anthropicHeaders(project: AnthropicProject, env: Env = process.env): Record<string, string> {
  const id = anthropicWorkspaceId(project, env);
  return id ? { "anthropic-workspace-id": id } : {};
}
