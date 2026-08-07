/**
 * Customer routes — port of get_customers.py and save_customer.py
 *
 * GET  /api/customers          → list/search customers
 * POST /api/customers          → create or upsert a customer
 */

import { dbRequest } from "../supabase.js";
import { jsonResponse } from "../cors.js";

// ── GET /api/customers ────────────────────────────────────────────────────────

export async function getCustomers(req, env) {
  const url    = new URL(req.url);
  const search = (url.searchParams.get("search") || "").trim();

  let params = "select=*&order=company_name.asc&limit=30";
  if (search) params += `&company_name=ilike.*${encodeURIComponent(search)}*`;

  try {
    const data = await dbRequest("GET", "quote_customers", env, null, params);
    return jsonResponse(data, 200, env);
  } catch (err) {
    console.error("getCustomers failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}

// ── POST /api/customers ───────────────────────────────────────────────────────

export async function saveCustomer(req, env) {
  let body;
  try { body = await req.json(); }
  catch { return jsonResponse({ error: "Invalid JSON body" }, 400, env); }

  for (const f of ["company_name", "gst_number", "address", "state", "state_code"]) {
    if (!body[f]) return jsonResponse({ error: `Missing required field: ${f}` }, 400, env);
  }

  const record = {
    company_name:   body.company_name.trim(),
    gst_number:     body.gst_number.trim().toUpperCase(),
    address:        (body.address || "").trim(),
    city:           (body.city || "").trim(),
    pin_code:       (body.pin_code || "").trim(),
    state:          body.state.trim(),
    state_code:     String(body.state_code).trim(),
    contact_person: (body.contact_person || "").trim(),
    contact_number: (body.contact_number || "").trim(),
    email:          (body.email || "").trim().toLowerCase(),
  };

  try {
    const result = await dbRequest("POST", "quote_customers", env, record, "on_conflict=gst_number");
    return jsonResponse({ success: true, customer: result[0] ?? record }, 200, env);
  } catch (err) {
    console.error("saveCustomer failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}