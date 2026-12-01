/**
 * Supabase admin client (service-role) for Etsy Listing Kit server routes.
 * Bypasses RLS — server-only (checkout, webhook, fulfillment). Never import
 * in client components. The client itself is the hub's shared one; this path
 * stays so the kit's imports and test mocks keep one seam.
 */
export { createAdminSupabaseClient } from "../supabase-admin";
