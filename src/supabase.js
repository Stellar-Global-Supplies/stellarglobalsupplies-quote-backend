/**
 * Supabase client helper for CF Workers.
 * Secrets are pulled from Cloudflare Secrets Store via env bindings —
 * no SSM, no wrangler secret put required.
 * Key name: SUPABASE_SERVICE_KEY (matches the stored secret name).
 */

export function getSupabaseHeaders(env) {
    return {
      apikey:        env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer:        "return=representation,resolution=merge-duplicates",
    };
  }
  
  /**
   * Make a Supabase REST API call.
   * @param {string} method   GET | POST | PATCH | DELETE
   * @param {string} table    table or view name
   * @param {object} env      CF Workers env bindings (secrets injected by runtime)
   * @param {object} [data]   request body (for POST/PATCH)
   * @param {string} [params] query string without leading ?
   * @param {string} [prefer] override Prefer header
   */
  export async function dbRequest(method, table, env, data = null, params = "", prefer = null) {
    const url = params
      ? `${env.SUPABASE_URL}/rest/v1/${table}?${params}`
      : `${env.SUPABASE_URL}/rest/v1/${table}`;
  
    const headers = getSupabaseHeaders(env);
    if (prefer) headers["Prefer"] = prefer;
  
    const res = await fetch(url, {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });
  
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Supabase ${method} ${table} → ${res.status}: ${text}`);
    }
    return text ? JSON.parse(text) : [];
  }