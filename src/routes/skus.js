/**
 * SKU routes — port of get_skus.py
 *
 * GET /api/skus?search=<query>  → list/search SKUs
 */

import { dbRequest } from "../supabase.js";
import { jsonResponse } from "../cors.js";

export async function getSkus(req, env) {
  const url    = new URL(req.url);
  const search = (url.searchParams.get("search") || "").trim();

  let params = "select=sku,material_type,hsn_sac&order=sku.asc&limit=30";
  if (search) params += `&sku=ilike.*${encodeURIComponent(search)}*`;

  try {
    const data = await dbRequest("GET", "top_sku", env, null, params);
    return jsonResponse(data, 200, env);
  } catch (err) {
    console.error("getSkus failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}