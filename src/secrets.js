/**
 * Secret resolution helper for CF Workers.
 *
 * In production, `secrets_store_secrets` bindings are Fetcher objects
 * that require `.get()` to retrieve the string value.
 * In local dev (`wrangler dev` with `.dev.vars`), the same bindings
 * are provided as plain strings.
 *
 * This helper transparently handles both cases.
 */

export async function getSecret(env, key) {
  const value = env[key];
  if (typeof value === "string") return value;
  if (value && typeof value.get === "function") return await value.get();
  return value;
}
