/**
 * CORS helpers — mirrors cors_headers() / cors_response() from supabase_client.py
 */

export function corsHeaders(env) {
    return {
      "Access-Control-Allow-Origin": env.CORS_ORIGIN || "https://quote.stellarglobalsupplies.com",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    };
  }
  
  export function jsonResponse(data, status = 200, env) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(env),
      },
    });
  }
  
  export function preflightResponse(env) {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(env),
    });
  }