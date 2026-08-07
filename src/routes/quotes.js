/**
 * Quote routes — port of save_quote.py, get_quotes.py, delete_quote.py
 *
 * POST   /api/quotes            → create or update a quote
 * GET    /api/quotes            → list quotes (paginated, searchable)
 * DELETE /api/quotes/:id        → delete a quote
 * PATCH  /api/quotes/:id        → update quote status only
 */

import { dbRequest } from "../supabase.js";
import { jsonResponse } from "../cors.js";

const VALID_STATUSES = new Set(["draft", "sent", "accepted", "rejected"]);

// ── helpers ──────────────────────────────────────────────────────────────────

function getFiscalYear() {
  const now = new Date();
  const yearStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1; // April = month 3
  const y1 = String(yearStart).slice(2);
  const y2 = String(yearStart + 1).slice(2);
  return `${y1}-${y2}`;
}

async function getNextQuoteNumber(env) {
  const fy = getFiscalYear();
  const prefix = encodeURIComponent(`SGS/${fy}/`);
  const results = await dbRequest(
    "GET", "quotes", env,
    null,
    `select=quote_number&quote_number=like.${prefix}*&order=created_at.desc&limit=1`
  );
  if (results.length) {
    try {
      const last = parseInt(results[0].quote_number.split("/").pop(), 10);
      return `SGS/${fy}/${last + 1}`;
    } catch (_) {}
  }
  return `SGS/${fy}/1`;
}

async function upsertCustomer(customer, env) {
  const gst = (customer.gst_number || "").trim().toUpperCase();
  const record = {
    company_name:   customer.company_name.trim(),
    gst_number:     gst || null,
    address:        (customer.address || "").trim(),
    city:           (customer.city || "").trim(),
    pin_code:       (customer.pin_code || "").trim(),
    state:          (customer.state || "").trim(),
    state_code:     String(customer.state_code || "").trim(),
    contact_person: (customer.contact_person || "").trim(),
    contact_number: (customer.contact_number || "").trim(),
    email:          (customer.email || "").trim().toLowerCase(),
  };
  const params = gst ? "on_conflict=gst_number" : "";
  const result = await dbRequest("POST", "quote_customers", env, record, params);
  return result[0]?.id;
}

// ── POST /api/quotes ──────────────────────────────────────────────────────────

export async function saveQuote(req, env) {
  let body;
  try { body = await req.json(); }
  catch { return jsonResponse({ error: "Invalid JSON body" }, 400, env); }

  const customer = body.customer || {};
  if (!customer.company_name) return jsonResponse({ error: "customer.company_name is required" }, 400, env);
  if (!body.items?.length)    return jsonResponse({ error: "items is required and must not be empty" }, 400, env);

  try {
    const customerId  = await upsertCustomer(customer, env);
    const now         = new Date().toISOString().split("T")[0];
    const quoteNumber = (body.quote_number || "").trim() || await getNextQuoteNumber(env);

    const quote = {
      quote_number: quoteNumber,
      customer_id:  customerId,
      date:         body.date || now,
      expiry_date:  body.expiry_date || null,
      items:        JSON.stringify(body.items),
      sub_total:    body.sub_total   ?? 0,
      igst_rate:    body.igst_rate   ?? 0,
      cgst_rate:    body.cgst_rate   ?? 9,
      sgst_rate:    body.sgst_rate   ?? 9,
      igst_amount:  body.igst_amount ?? 0,
      cgst_amount:  body.cgst_amount ?? 0,
      sgst_amount:  body.sgst_amount ?? 0,
      grand_total:  body.grand_total ?? 0,
      notes:        body.notes       || "",
      status:       body.status      || "draft",
    };

    const result = await dbRequest(
      "POST", "quotes", env, quote,
      "on_conflict=quote_number",
      "return=representation,resolution=merge-duplicates"
    );

    return jsonResponse({ success: true, quote: result[0] ?? quote, customer_id: customerId }, 200, env);
  } catch (err) {
    console.error("saveQuote failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}

// ── GET /api/quotes ───────────────────────────────────────────────────────────

export async function getQuotes(req, env) {
  const url    = new URL(req.url);
  const limit  = Math.min(parseInt(url.searchParams.get("limit") || "50"), 100);
  const offset = parseInt(url.searchParams.get("offset") || "0");
  const search = (url.searchParams.get("search") || "").trim();

  let params = `select=*,quote_customers(*)&order=created_at.desc&limit=${limit}&offset=${offset}`;
  if (search) params += `&quote_number=ilike.*${encodeURIComponent(search)}*`;

  try {
    const data = await dbRequest("GET", "quotes", env, null, params);
    return jsonResponse(data, 200, env);
  } catch (err) {
    console.error("getQuotes failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}

// ── DELETE /api/quotes/:id ────────────────────────────────────────────────────

export async function deleteQuote(req, env, quoteId) {
  if (!quoteId) return jsonResponse({ error: "Missing quote id" }, 400, env);
  try {
    await dbRequest("DELETE", "quotes", env, null, `id=eq.${quoteId}`, "return=minimal");
    return jsonResponse({ success: true }, 200, env);
  } catch (err) {
    console.error("deleteQuote failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}

// ── PATCH /api/quotes/:id ─────────────────────────────────────────────────────

export async function updateQuoteStatus(req, env, quoteId) {
  if (!quoteId) return jsonResponse({ error: "Missing quote id" }, 400, env);

  let body;
  try { body = await req.json(); }
  catch { return jsonResponse({ error: "Invalid JSON body" }, 400, env); }

  const status = (body.status || "").trim();
  if (!VALID_STATUSES.has(status)) {
    return jsonResponse({ error: `Invalid status. Must be one of: ${[...VALID_STATUSES].join(", ")}` }, 400, env);
  }

  try {
    const result = await dbRequest(
      "PATCH", "quotes", env,
      { status },
      `id=eq.${quoteId}`,
      "return=representation"
    );
    return jsonResponse({ success: true, quote: result[0] ?? {} }, 200, env);
  } catch (err) {
    console.error("updateQuoteStatus failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}