/**
 * Email route — port of send_email.py
 *
 * POST /api/email/send  → send quote PDF via Gmail OAuth2
 *
 * Body:
 *   to         string   — recipient email
 *   cc         string[] — optional CC list
 *   subject    string
 *   bodyHtml   string   — HTML body of the email
 *   pdfBase64  string   — base64-encoded PDF bytes
 *   filename   string   — attachment filename e.g. "SGS-25-26-1.pdf"
 */

import { getAccessToken, buildRawEmail, sendViaGmailApi } from "../gmail.js";
import { getSecret } from "../secrets.js";
import { jsonResponse } from "../cors.js";

export async function sendEmail(req, env) {
  let body;
  try { body = await req.json(); }
  catch { return jsonResponse({ error: "Invalid JSON body" }, 400, env); }

  for (const f of ["to", "subject", "bodyHtml", "pdfBase64", "filename"]) {
    if (!body[f]) return jsonResponse({ error: `Missing required field: ${f}` }, 400, env);
  }

  try {
    const accessToken = await getAccessToken(env);
    const sender = await getSecret(env, "GMAIL_SENDER");

    const rawEmail = buildRawEmail({
      to:       body.to,
      cc:       body.cc || [],
      subject:  body.subject,
      bodyHtml: body.bodyHtml,
      pdfBase64: body.pdfBase64,
      filename: body.filename,
      from:     sender || "stellarglobalsupplies@gmail.com",
    });

    const result = await sendViaGmailApi(accessToken, rawEmail);
    console.log("Email sent:", result.id);
    return jsonResponse({ success: true, messageId: result.id }, 200, env);
  } catch (err) {
    console.error("sendEmail failed:", err.message);
    return jsonResponse({ error: err.message }, 500, env);
  }
}
