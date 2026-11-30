/**
 * Supabase admin client (service-role) for Estate Sale Planner server routes.
 * Bypasses RLS — server-only (exit, checkout, webhook, sheet page). Never
 * import in client components. The client itself is the hub's shared one
 * (review queue #31); this path stays so the planner's imports and test mocks
 * keep one seam.
 */
export { createAdminSupabaseClient } from "../supabase-admin";
