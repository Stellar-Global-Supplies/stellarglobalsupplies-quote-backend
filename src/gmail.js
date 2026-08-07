/**
 * Gmail OAuth2 helper for CF Workers.
 * Replaces the urllib-based Gmail calls in send_email.py.
 * Uses fetch() — works natively in the Workers runtime.
 */

import { getSecret } from "./secrets.js";

/**
 * Exchange refresh token for a short-lived access token.
 */
export async function getAccessToken(env) {
    const [clientId, clientSecret, refreshToken] = await Promise.all([
      getSecret(env, "GMAIL_CLIENT_ID"),
      getSecret(env, "GMAIL_CLIENT_SECRET"),
      getSecret(env, "GMAIL_REFRESH_TOKEN"),
    ]);
  
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    });
  
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
  
    const result = await res.json();
    if (!result.access_token) {
      throw new Error(`Failed to get Gmail access token: ${JSON.stringify(result)}`);
    }
    return result.access_token;
  }
  
  /**
   * Build a base64url-encoded RFC 2822 MIME email with optional PDF attachment.
   * Replaces email.mime.* from Python stdlib.
   */
  export function buildRawEmail({ to, cc = [], subject, bodyHtml, pdfBase64, filename, from }) {
    const boundary = `boundary_${Date.now()}`;
    const sender = from || "stellarglobalsupplies@gmail.com";
  
    const ccLine = cc.length ? `Cc: ${cc.join(", ")}\r\n` : "";
  
    let raw = [
      `From: ${sender}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      ...(cc.length ? [`Cc: ${cc.join(", ")}`] : []),
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: multipart/alternative; boundary="alt_${boundary}"`,
      ``,
      `--alt_${boundary}`,
      `Content-Type: text/html; charset="UTF-8"`,
      ``,
      bodyHtml,
      `--alt_${boundary}--`,
    ].join("\r\n");
  
    if (pdfBase64 && filename) {
      raw += [
        ``,
        `--${boundary}`,
        `Content-Type: application/pdf`,
        `Content-Transfer-Encoding: base64`,
        `Content-Disposition: attachment; filename="${filename}"`,
        ``,
        pdfBase64,
        `--${boundary}--`,
      ].join("\r\n");
    } else {
      raw += `\r\n--${boundary}--`;
    }
  
    // base64url encode (Workers have btoa, use manual replace for url-safe)
    return btoa(unescape(encodeURIComponent(raw)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  
  /**
   * Send a pre-built raw email via Gmail API.
   */
  export async function sendViaGmailApi(accessToken, rawEmail) {
    const res = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: rawEmail }),
      }
    );
  
    const result = await res.json();
    if (!res.ok) {
      throw new Error(`Gmail API error ${res.status}: ${JSON.stringify(result)}`);
    }
    return result;
  }
