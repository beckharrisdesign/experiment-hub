/**
 * Turn a Google Ads API failure into lines a person can act on. The
 * library's own printout collapses error codes to `[_]`, which hid which
 * field Google rejected during the 2026-11-30 walkthrough.
 */

interface FieldPathElement {
  field_name?: string;
  index?: number | null;
}

interface AdsErrorDetail {
  message?: string;
  error_code?: unknown;
  trigger?: { string_value?: string; int64_value?: number | string } | null;
  location?: { field_path_elements?: FieldPathElement[] } | null;
}

function plain(value: unknown): unknown {
  if (value && typeof value === "object" && "toJSON" in value && typeof value.toJSON === "function") {
    return (value as { toJSON: () => unknown }).toJSON();
  }
  return value;
}

function fieldPath(location: AdsErrorDetail["location"]): string {
  const elements = location?.field_path_elements ?? [];
  return elements
    .map((e) => `${e.field_name ?? "?"}${e.index !== null && e.index !== undefined ? `[${e.index}]` : ""}`)
    .join(".");
}

/** One line per Google Ads error, with its code and the field it points at. */
export function describeAdsError(err: unknown): string[] {
  const errors = (err as { errors?: AdsErrorDetail[] } | null)?.errors;
  if (!Array.isArray(errors) || errors.length === 0) {
    return [err instanceof Error ? err.message : String(err)];
  }
  const requestId = (err as { request_id?: string }).request_id;
  const lines = errors.map((e) => {
    const code = JSON.stringify(plain(e.error_code) ?? {});
    const path = fieldPath(e.location);
    const trigger = e.trigger?.string_value ?? e.trigger?.int64_value;
    return [
      e.message ?? "(no message)",
      `code ${code}`,
      path ? `at ${path}` : "",
      trigger !== undefined && trigger !== null && trigger !== "" ? `(value: ${trigger})` : "",
    ]
      .filter(Boolean)
      .join(" ");
  });
  if (requestId) lines.push(`Google request ID: ${requestId}`);
  return lines;
}
