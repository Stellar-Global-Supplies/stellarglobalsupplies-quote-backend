/**
 * SGS Quote — Cloudflare Worker (Production)
 *
 * Routes:
 *   GET    /api/quotes           → list quotes
 *   POST   /api/quotes           → create / update quote
 *   DELETE /api/quotes/:id       → delete quote
 *   PATCH  /api/quotes/:id       → update quote status
 *
 *   GET    /api/customers        → list / search customers
 *   POST   /api/customers        → create / upsert customer
 *
 *   GET    /api/skus             → list / search SKUs
 *
 *   POST   /api/email/send       → send quote PDF via Gmail
 *
 *   GET    /health               → health check
 */

import { saveQuote, getQuotes, deleteQuote, updateQuoteStatus } from "./routes/quotes.js";
import { getCustomers, saveCustomer }                           from "./routes/customers.js";
import { getSkus }                                              from "./routes/skus.js";
import { sendEmail }                                            from "./routes/email.js";
import { preflightResponse, jsonResponse }                      from "./cors.js";

export default {
  async fetch(request, env) {
    const url    = new URL(request.url);
    const method = request.method.toUpperCase();
    const path   = url.pathname;

    // ── CORS preflight ──────────────────────────────────────────────────────
    if (method === "OPTIONS") {
      return preflightResponse(env);
    }

    // ── Health check ────────────────────────────────────────────────────────
    if (path === "/health" && method === "GET") {
      return jsonResponse({ status: "ok", service: "sgs-quote-worker" }, 200, env);
    }

    // ── /api/quotes/:id ─────────────────────────────────────────────────────
    const quoteIdMatch = path.match(/^\/api\/quotes\/([^/]+)$/);
    if (quoteIdMatch) {
      const quoteId = quoteIdMatch[1];
      if (method === "DELETE") return deleteQuote(request, env, quoteId);
      if (method === "PATCH")  return updateQuoteStatus(request, env, quoteId);
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    // ── /api/quotes ─────────────────────────────────────────────────────────
    if (path === "/api/quotes") {
      if (method === "GET")  return getQuotes(request, env);
      if (method === "POST") return saveQuote(request, env);
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    // ── /api/customers ──────────────────────────────────────────────────────
    if (path === "/api/customers") {
      if (method === "GET")  return getCustomers(request, env);
      if (method === "POST") return saveCustomer(request, env);
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    // ── /api/skus ───────────────────────────────────────────────────────────
    if (path === "/api/skus") {
      if (method === "GET") return getSkus(request, env);
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    // ── /api/email/send ─────────────────────────────────────────────────────
    if (path === "/api/email/send") {
      if (method === "POST") return sendEmail(request, env);
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    return jsonResponse({ error: "Not found" }, 404, env);
  },
};